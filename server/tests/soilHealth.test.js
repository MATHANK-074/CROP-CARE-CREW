const assert = require('assert');
const http = require('http');
const crypto = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const SoilTestRecord = require('../models/SoilTestRecord');
const SoilAdvisory = require('../models/SoilAdvisory');
const SoilImprovementPlan = require('../models/SoilImprovementPlan');

function requestJson(baseUrl, method, path, token, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function run() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krishiguard';
  await mongoose.connect(mongoUri, { family: 4 });

  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use('/api/tools/soil', require('../routes/toolsSoilHealth'));

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const uid1 = new mongoose.Types.ObjectId();
  const uid2 = new mongoose.Types.ObjectId();
  const farmId = `test-soil-farm-${Date.now()}`;
  const idemKey = `idem-soil-${crypto.randomUUID()}`;

  await User.create([
    {
      _id: uid1,
      name: 'Soil Test User 1',
      phone: `98${String(Date.now()).slice(-8)}`,
      email: `soil1-${Date.now()}@example.com`,
      password: 'hashedpassword123',
    },
    {
      _id: uid2,
      name: 'Soil Test User 2',
      phone: `97${String(Date.now()).slice(-8)}`,
      email: `soil2-${Date.now()}@example.com`,
      password: 'hashedpassword123',
    },
  ]);
  await FarmPlot.create({
    farmId,
    userId: uid1,
    name: 'Erode Soil Farm',
    district: 'Erode',
    totalArea: 2,
    areaUnit: 'acres',
  });

  const secret = process.env.JWT_SECRET || 'fallback_secret';
  const token1 = jwt.sign({ id: uid1.toString() }, secret, { expiresIn: '1h' });
  const token2 = jwt.sign({ id: uid2.toString() }, secret, { expiresIn: '1h' });

  try {
    // 1. Auth required
    const unauth = await requestJson(baseUrl, 'GET', `/api/tools/soil/tests?farmId=${farmId}`);
    assert.strictEqual(unauth.status, 401);

    // 2. Farm isolation check
    const otherUser = await requestJson(baseUrl, 'GET', `/api/tools/soil/tests?farmId=${farmId}`, token2);
    assert.strictEqual(otherUser.status, 404);

    // 3. Analyze & persist SoilTestRecord + SoilAdvisory (with idempotency)
    const analyzeRes = await requestJson(baseUrl, 'POST', '/api/tools/soil/analyze', token1, {
      farmId,
      cropName: 'Turmeric',
      sampleLocation: 'North Block',
      sampleDepthCm: 15,
      n: 210,
      p: 9.2,
      k: 180,
      ec: 0.6,
      ph: 7.2,
      oc: 0.55,
      labFertilizerPrescription: 'SHC: 60:30:60 NPK kg/ha',
      idempotencyKey: idemKey,
    });
    assert.strictEqual(analyzeRes.status, 201);
    assert.strictEqual(analyzeRes.body.success, true);
    assert(analyzeRes.body.test.testId);
    assert(analyzeRes.body.advisory.advisoryId);

    // 4. Duplicate idempotencyKey returns deduplicated 200
    const dupRes = await requestJson(baseUrl, 'POST', '/api/tools/soil/analyze', token1, {
      farmId,
      n: 210,
      idempotencyKey: idemKey,
    });
    assert.strictEqual(dupRes.status, 200);
    assert.strictEqual(dupRes.body.deduplicated, true);

    // 5. Create & update SoilImprovementPlan
    const planRes = await requestJson(baseUrl, 'POST', '/api/tools/soil/plans', token1, {
      farmId,
      advisoryId: analyzeRes.body.advisory.advisoryId,
      testId: analyzeRes.body.test.testId,
      cropName: 'Turmeric',
      steps: [
        { titleEn: 'Apply FYM 5t/ha', titleTa: 'தொழுஉரம் 5 டன்/ஹெக்டர் இடவும்' },
      ],
    });
    assert.strictEqual(planRes.status, 201);
    const planId = planRes.body.plan.planId;
    const stepId = planRes.body.plan.steps[0].stepId;

    const patchRes = await requestJson(baseUrl, 'PATCH', `/api/tools/soil/plans/${planId}`, token1, {
      stepId,
      stepStatus: 'completed',
      progressNote: 'Completed FYM application',
    });
    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual(patchRes.body.plan.status, 'completed');
    assert.strictEqual(patchRes.body.plan.progressLogs.length, 1);

    console.log('PASS: All Soil Health API & MongoDB integration tests passed.');
  } finally {
    await SoilImprovementPlan.deleteMany({ farmId });
    await SoilAdvisory.deleteMany({ farmId });
    await SoilTestRecord.deleteMany({ farmId });
    await FarmPlot.deleteMany({ farmId });
    await User.deleteMany({ _id: { $in: [uid1, uid2] } });
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
