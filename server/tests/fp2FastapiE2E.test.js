const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const AuthSession = require('../models/AuthSession');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const CropDiagnosis = require('../models/CropDiagnosis');
const toolsDiseaseRoutes = require('../routes/toolsDisease');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fp2_e2e_test';
const JWT_SECRET = process.env.JWT_SECRET || 'fp2_test_jwt_secret';

let server;
let baseUrl;
let token;
let userId;
let farmId;
let cultivationId;
const createdImageFiles = [];

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.DISEASE_AI_ENABLED = 'true';
  process.env.DISEASE_AI_PROVIDER = 'mesabo';
  process.env.DISEASE_AI_BASE_URL = 'http://127.0.0.1:8000';

  await mongoose.connect(TEST_URI);
  await Promise.all([
    User.deleteMany({}),
    AuthSession.deleteMany({}),
    FarmPlot.deleteMany({}),
    CultivationCycle.deleteMany({}),
    CropDiagnosis.deleteMany({}),
  ]);

  const user = await User.create({
    name: 'FP2 Test Farmer',
    email: 'fp2_farmer@example.com',
    password: 'StrongPasswordForFP2Test123!',
    phone: '9876543210',
    authVersion: 1,
  });
  userId = String(user._id);

  const session = await AuthSession.create({
    userId: user._id,
    sessionId: 'fp2-test-session',
    deviceName: 'FP2 Test Runner',
    platform: 'test',
    expiresAt: new Date(Date.now() + 3600 * 1000),
  });

  token = jwt.sign(
    { id: user._id, sid: session.sessionId, av: 1 },
    JWT_SECRET,
    { expiresIn: '1h' }
  );

  farmId = 'fp2-farm-1';
  await FarmPlot.create({
    userId: user._id,
    farmId,
    name: 'FP2 Erode Plot',
    area: 2,
    administrativeLocation: { districtName: 'Erode', stateName: 'Tamil Nadu' },
  });

  const cycle = await CultivationCycle.create({
    userId: user._id,
    farmId,
    cycleId: 'fp2-cycle-1',
    cropId: 'tomato',
    cropName: 'Tomato',
    status: 'active',
    sowingDate: new Date('2026-11-15'),
    landUsed: 1,
  });
  cultivationId = cycle.cycleId;

  const app = express();
  app.use(express.json());
  app.use('/api/tools/disease', toolsDiseaseRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  for (const rel of createdImageFiles) {
    const abs = path.resolve(__dirname, '../uploads', rel);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Supported crops endpoint returns 14 Mesabo crops and live FastAPI readiness', async () => {
  const res = await fetch(`${baseUrl}/api/tools/disease/supported-crops`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.localServiceReachable, true);
  assert.equal(json.totalClassificationClasses ?? json.totalClasses ?? json.total_classes, 38);
  assert.equal(json.crops.length, 14);
});

test('2. Real Express -> FastAPI -> M05 ResNet-50 E2E image analysis and MongoDB persistence', async () => {
  const imgDir = path.resolve(__dirname, '../../models/disease_v3_datasets/final_test/tomato/early_blight');
  const firstImg = fs.readdirSync(imgDir).find((f) => /\.(jpg|jpeg|png)$/i.test(f));
  assert.ok(firstImg);
  const imgBytes = fs.readFileSync(path.join(imgDir, firstImg));

  const fd = new FormData();
  fd.append('image', new Blob([imgBytes], { type: 'image/jpeg' }), firstImg);
  fd.append('farmId', farmId);
  fd.append('cultivationId', cultivationId);
  fd.append('language', 'en');

  const t0 = performance.now();
  const res = await fetch(`${baseUrl}/api/tools/disease/predict`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: fd,
  });
  const e2eMs = Math.round((performance.now() - t0) * 100) / 100;

  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  const diag = json.result || json.diagnosis;
  assert.ok(diag);
  assert.equal(diag.provider, 'mesabo_local_resnet50');
  assert.equal(diag.modelId, 'M05');
  assert.equal(diag.cropId, 'tomato');
  assert.ok(Array.isArray(diag.topPredictions));
  assert.ok(diag.topPredictions.length > 0);
  assert.ok(diag.imageUrl);

  const saved = await CropDiagnosis.findOne({ diagnosisId: diag.diagnosisId }).lean();
  assert.ok(saved);
  if (saved.imageReference) createdImageFiles.push(saved.imageReference);

  // Image retrieval route works with auth
  const imgRes = await fetch(`${baseUrl}${diag.imageUrl}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(imgRes.status, 200);
  console.log('E2E Express->FastAPI->M05 latency ms:', e2eMs, 'status:', diag.predictionStatus);
});

test('3. Unauthenticated request and invalid/corrupted upload are rejected cleanly', async () => {
  const unauth = await fetch(`${baseUrl}/api/tools/disease/supported-crops`);
  assert.equal(unauth.status, 401);

  const fd = new FormData();
  fd.append('image', new Blob([Buffer.from('corrupt_bytes')], { type: 'image/jpeg' }), 'bad.jpg');
  fd.append('farmId', farmId);
  fd.append('cultivationId', cultivationId);

  const badRes = await fetch(`${baseUrl}/api/tools/disease/predict`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: fd,
  });
  assert.equal(badRes.status, 400);
  const badJson = await badRes.json();
  assert.equal(badJson.predictionStatus, 'invalid_image');
});
