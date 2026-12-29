const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const SoilTestRecord = require('../models/SoilTestRecord');
const SoilAdvisory = require('../models/SoilAdvisory');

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
  app.use('/api', require('../routes/tnCropRecommendations'));

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const uid1 = new mongoose.Types.ObjectId();
  const uid2 = new mongoose.Types.ObjectId();
  const farmA1 = `e2e-cs-farm-a1-${Date.now()}`;
  const farmA2 = `e2e-cs-farm-a2-${Date.now()}`;

  await User.create([
    {
      _id: uid1,
      name: 'CS E2E User 1',
      phone: `96${String(Date.now()).slice(-8)}`,
      email: `cse2e1-${Date.now()}@example.com`,
      password: 'hashedpassword123',
    },
    {
      _id: uid2,
      name: 'CS E2E User 2',
      phone: `95${String(Date.now()).slice(-8)}`,
      email: `cse2e2-${Date.now()}@example.com`,
      password: 'hashedpassword123',
    },
  ]);

  await FarmPlot.create([
    {
      farmId: farmA1,
      userId: uid1,
      name: 'Erode E2E Farm',
      district: 'Erode',
      soilType: 'Red Loam',
      drainageCondition: 'good',
      area: 2.5,
      areaUnit: 'acres',
    },
    {
      farmId: farmA2,
      userId: uid1,
      name: 'Thanjavur E2E Farm',
      district: 'Thanjavur',
      soilType: 'Alluvial',
      drainageCondition: 'good',
      area: 3.0,
      areaUnit: 'acres',
    },
  ]);

  const secret = process.env.JWT_SECRET || 'fallback_secret';
  const token1 = jwt.sign({ id: uid1.toString() }, secret, { expiresIn: '1h' });
  const token2 = jwt.sign({ id: uid2.toString() }, secret, { expiresIn: '1h' });

  try {
    // 1. Record optimal SoilTestRecord (pH 6.5) on farmA1
    const soil1 = await requestJson(baseUrl, 'POST', '/api/tools/soil/analyze', token1, {
      farmId: farmA1,
      ph: 6.5,
      soilTexture: 'Red Loam',
      n: 240,
      p: 18,
      k: 190,
      idempotencyKey: `e2e-soil-1-${crypto.randomUUID()}`,
    });
    assert.strictEqual(soil1.status, 201);

    // 2. Calculate suitability on farmA1
    const rec1 = await requestJson(baseUrl, 'POST', `/api/farms/${farmA1}/crop-recommendation`, token1, {
      sowingMonth: 6,
      waterAvailability: 'HIGH',
      selectedCropId: 'turmeric',
    });
    assert.strictEqual(rec1.status, 200);
    assert.strictEqual(rec1.body.soilContext.sourceModel, 'SoilTestRecord');
    assert.strictEqual(rec1.body.provenance.soilPh, 'soil_test_record');
    const turmeric1 = rec1.body.allEvaluations.find((c) => c.cropId === 'turmeric');
    assert.strictEqual(turmeric1.recommendationGroup, 'HIGHLY_SUITABLE');

    // 3. Farm isolation: farmA2 has no soil test -> INSUFFICIENT_DATA
    const recA2 = await requestJson(baseUrl, 'POST', `/api/farms/${farmA2}/crop-recommendation`, token1, {
      sowingMonth: 8,
      waterAvailability: 'HIGH',
    });
    assert.strictEqual(recA2.status, 200);
    assert.strictEqual(recA2.body.soilContext.sourceModel, null);
    assert.strictEqual(recA2.body.status, 'INSUFFICIENT_DATA');

    // 4. Cross-user access denied (404)
    const unauthFarm = await requestJson(baseUrl, 'POST', `/api/farms/${farmA1}/crop-recommendation`, token2, {
      sowingMonth: 6,
    });
    assert.strictEqual(unauthFarm.status, 404);

    // 5. Record alkaline SoilTestRecord (pH 9.2) -> turmeric becomes NOT_RECOMMENDED_CONSTRAINTS with alternatives
    const soil2 = await requestJson(baseUrl, 'POST', '/api/tools/soil/analyze', token1, {
      farmId: farmA1,
      ph: 9.2,
      sampleDate: new Date(Date.now() + 60_000).toISOString(),
      idempotencyKey: `e2e-soil-2-${crypto.randomUUID()}`,
    });
    assert.strictEqual(soil2.status, 201);

    const rec2 = await requestJson(baseUrl, 'POST', `/api/farms/${farmA1}/crop-recommendation`, token1, {
      sowingMonth: 6,
      waterAvailability: 'HIGH',
      selectedCropId: 'turmeric',
    });
    assert.strictEqual(rec2.status, 200);
    const turmeric2 = rec2.body.allEvaluations.find((c) => c.cropId === 'turmeric');
    assert.strictEqual(turmeric2.recommendationGroup, 'NOT_RECOMMENDED_CONSTRAINTS');
    assert.strictEqual(rec2.body.alternativeIntelligence.needsAlternatives, true);

    console.log('PASS: CS2.4.1 End-to-End Integration (Farm -> SoilTestRecord -> Suitability -> Isolation -> Alternatives)');
  } finally {
    await SoilAdvisory.deleteMany({ farmId: { $in: [farmA1, farmA2] } });
    await SoilTestRecord.deleteMany({ farmId: { $in: [farmA1, farmA2] } });
    await FarmPlot.deleteMany({ farmId: { $in: [farmA1, farmA2] } });
    await User.deleteMany({ _id: { $in: [uid1, uid2] } });
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
