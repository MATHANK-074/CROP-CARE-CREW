const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');
const FarmSetting = require('../models/FarmSetting');
const FarmPreference = require('../models/FarmPreference');
const profilePreferencesRoutes = require('../routes/profilePreferences');
const { convertLandArea, fromCanonicalAcres, toCanonicalAcres } = require('../utils/areaUnits');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_farm_preferences_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fp';

let server;
let baseUrl;
let user1Id;
let user2Id;
let userNoFarmsId;
let token1;
let token2;
let tokenNoFarms;
const farmAId = 'farm_fp_a';
const farmBId = 'farm_fp_b';
const farmCId = 'farm_fp_c_archived';
const farmUser2Id = 'farm_fp_u2';
const fieldA1Id = 'plot_fp_a1';
const fieldB1Id = 'plot_fp_b1';

async function api(method, path, body, token = token1) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([
    FarmSetting.syncIndexes(),
    FarmPreference.syncIndexes(),
    FarmPlot.syncIndexes(),
    PhysicalPlot.syncIndexes(),
  ]);
  await Promise.all([
    FarmPreference.deleteMany({}),
    FarmSetting.deleteMany({}),
    PhysicalPlot.deleteMany({ plotId: { $in: [fieldA1Id, fieldB1Id] } }),
    FarmPlot.deleteMany({ farmId: { $in: [farmAId, farmBId, farmCId, farmUser2Id] } }),
    User.deleteMany({ email: { $in: ['fp_1@example.com', 'fp_2@example.com', 'fp_nofarm@example.com'] } }),
  ]);

  const [u1, u2, u3] = await User.create([
    { name: 'FP Farmer 1', phone: '9999990001', email: 'fp_1@example.com', password: 'pw1' },
    { name: 'FP Farmer 2', phone: '9999990002', email: 'fp_2@example.com', password: 'pw2' },
    { name: 'FP No Farm', phone: '9999990003', email: 'fp_nofarm@example.com', password: 'pw3' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  userNoFarmsId = u3._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);
  tokenNoFarms = jwt.sign({ id: userNoFarmsId.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farmAId, userId: user1Id, name: 'Farm A', area: 3, areaUnit: 'acres', standardizedAreaAcres: 3, cultivationStatus: 'active' },
    { farmId: farmBId, userId: user1Id, name: 'Farm B', area: 4, areaUnit: 'acres', standardizedAreaAcres: 4, cultivationStatus: 'active' },
    { farmId: farmCId, userId: user1Id, name: 'Archived Farm C', area: 2, areaUnit: 'acres', standardizedAreaAcres: 2, cultivationStatus: 'archived' },
    { farmId: farmUser2Id, userId: user2Id, name: 'User2 Farm', area: 5, areaUnit: 'acres', standardizedAreaAcres: 5, cultivationStatus: 'active' },
  ]);

  await PhysicalPlot.create([
    { plotId: fieldA1Id, farmId: farmAId, userId: user1Id, name: 'Field A1', area: 2, areaUnit: 'acres', canonicalAreaAcres: 2, status: 'active' },
    { plotId: fieldB1Id, farmId: farmBId, userId: user1Id, name: 'Field B1', area: 2.5, areaUnit: 'acres', canonicalAreaAcres: 2.5, status: 'active' },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/profile', profilePreferencesRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Default preferences for new user & Section 25 two-farm functional scenario', async () => {
  // Unauthenticated rejected
  const unauth = await api('GET', '/api/profile/farm-preferences', undefined, null);
  assert.equal(unauth.status, 401);

  // User with no farms
  const noFarmInit = await api('GET', '/api/profile/farm-preferences/initial-farm', undefined, tokenNoFarms);
  assert.equal(noFarmInit.status, 200);
  assert.equal(noFarmInit.json.initialFarmId, null);
  assert.equal(noFarmInit.json.reason, 'no_farms');

  // Initial defaults for user1
  const defRes = await api('GET', `/api/profile/farm-preferences?farmId=${farmAId}`);
  assert.equal(defRes.status, 200);
  assert.equal(defRes.json.userPreferences.defaultFarmId, null);
  assert.equal(defRes.json.userPreferences.rememberLastActiveFarm, true);
  assert.equal(defRes.json.userPreferences.landMeasurement, 'acre');
  assert.equal(defRes.json.farmPreferences.preferredCropId, null);

  // Configure Farm A: Default Farm = Farm A, Remember Last Active = true, Field A1, Paddy (rice), Organic, Drip
  const updA = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmAId,
    defaultFarmId: farmAId,
    rememberLastActiveFarm: true,
    preferredCropId: 'rice',
    defaultFieldId: fieldA1Id,
    farmingMethod: 'organic',
    irrigationMethod: 'drip',
    idempotencyKey: 'fp-scen-a',
  });
  assert.equal(updA.status, 200, JSON.stringify(updA.json));
  assert.equal(updA.json.userPreferences.defaultFarmId, farmAId);
  assert.equal(updA.json.farmPreferences.preferredCropId, 'rice');
  assert.equal(updA.json.farmPreferences.defaultFieldId, fieldA1Id);
  assert.equal(updA.json.farmPreferences.farmingMethod, 'organic');
  assert.equal(updA.json.farmPreferences.irrigationMethod, 'drip');

  // Configure Farm B: Field B1, Coconut, Conventional, Sprinkler (without changing defaultFarmId = Farm A)
  const updB = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmBId,
    preferredCropId: 'coconut',
    defaultFieldId: fieldB1Id,
    farmingMethod: 'conventional',
    irrigationMethod: 'sprinkler',
    idempotencyKey: 'fp-scen-b',
  });
  assert.equal(updB.status, 200, JSON.stringify(updB.json));

  // Select Farm B as active farm -> record last active farm
  const recLast = await api('PATCH', '/api/profile/farm-preferences/last-active-farm', { farmId: farmBId });
  assert.equal(recLast.status, 200);
  assert.equal(recLast.json.lastActiveFarmId, farmBId);

  // Simulate session init with rememberLastActiveFarm = true -> restores Farm B
  const init1 = await api('GET', '/api/profile/farm-preferences/initial-farm');
  assert.equal(init1.status, 200);
  assert.equal(init1.json.initialFarmId, farmBId);
  assert.equal(init1.json.reason, 'last_active_farm');
  assert.equal(init1.json.defaultFarmId, farmAId);

  // Verify Farm B loads its own independent preferences
  const getB = await api('GET', `/api/profile/farm-preferences?farmId=${farmBId}`);
  assert.equal(getB.json.farmPreferences.preferredCropId, 'coconut');
  assert.equal(getB.json.farmPreferences.defaultFieldId, fieldB1Id);
  assert.equal(getB.json.farmPreferences.farmingMethod, 'conventional');
  assert.equal(getB.json.farmPreferences.irrigationMethod, 'sprinkler');

  // Disable rememberLastActiveFarm -> session init restores Farm A (defaultFarm)
  const disRem = await api('PATCH', '/api/profile/farm-preferences', {
    rememberLastActiveFarm: false,
    idempotencyKey: 'fp-scen-dis-rem',
  });
  assert.equal(disRem.status, 200);

  const init2 = await api('GET', '/api/profile/farm-preferences/initial-farm');
  assert.equal(init2.status, 200);
  assert.equal(init2.json.initialFarmId, farmAId);
  assert.equal(init2.json.reason, 'default_farm');

  // Verify Farm A still has Paddy, Field A1, Organic, Drip
  const getA = await api('GET', `/api/profile/farm-preferences?farmId=${farmAId}`);
  assert.equal(getA.json.farmPreferences.preferredCropId, 'rice');
  assert.equal(getA.json.farmPreferences.defaultFieldId, fieldA1Id);
  assert.equal(getA.json.farmPreferences.farmingMethod, 'organic');
  assert.equal(getA.json.farmPreferences.irrigationMethod, 'drip');
});

test('2. Land measurement conversion preserves physical stored field area', async () => {
  const updCent = await api('PATCH', '/api/profile/farm-preferences', {
    landMeasurement: 'cent',
    idempotencyKey: 'fp-meas-cent',
  });
  assert.equal(updCent.status, 200);
  assert.equal(updCent.json.effectiveLandMeasurement, 'cent');

  // Stored PhysicalPlot Field A1 remains 2 acres
  const plotA1 = await PhysicalPlot.findOne({ plotId: fieldA1Id }).lean();
  assert.equal(plotA1.area, 2);
  assert.equal(plotA1.canonicalAreaAcres, 2);

  // Verify exact conversions for 2 acres
  assert.equal(convertLandArea(2, 'acre', 'cent'), 200);
  assert.equal(convertLandArea(2, 'acre', 'sqft'), 87120);
  assert.equal(convertLandArea(2, 'acre', 'hectare'), 0.8094);
  assert.equal(fromCanonicalAcres(1, 'sqm'), 4046.86);
  assert.equal(toCanonicalAcres(100, 'cent'), 1);
});

test('3. Security, validation, cross-farm field rejection, cross-user & archived farm protection', async () => {
  // Cross-farm field association: assign Field B1 to Farm A -> 400 INVALID_FIELD_ASSOCIATION
  const crossField = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmAId,
    defaultFieldId: fieldB1Id,
  });
  assert.equal(crossField.status, 400);
  assert.equal(crossField.json.code, 'INVALID_FIELD_ASSOCIATION');

  // Unauthorized farm (belongs to user2) -> 403 UNAUTHORIZED_FARM
  const unauthFarm = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmUser2Id,
    preferredCropId: 'tomato',
  });
  assert.equal(unauthFarm.status, 403);

  // Cross-user GET -> 404 FARM_NOT_FOUND
  const crossGet = await api('GET', `/api/profile/farm-preferences?farmId=${farmAId}`, undefined, token2);
  assert.equal(crossGet.status, 404);

  // Archived farm rejected -> 403
  const archFarm = await api('PATCH', '/api/profile/farm-preferences', {
    defaultFarmId: farmCId,
  });
  assert.equal(archFarm.status, 403);

  // Invalid crop ID -> 400 INVALID_CROP_ID
  const badCrop = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmAId,
    preferredCropId: 'not_a_real_crop_xyz',
  });
  assert.equal(badCrop.status, 400);
  assert.equal(badCrop.json.code, 'INVALID_CROP_ID');

  // Unsupported field / NoSQL injection -> 400
  const badField = await api('PATCH', '/api/profile/farm-preferences', {
    $set: { defaultFarmId: farmUser2Id },
  });
  assert.equal(badField.status, 400);
});

test('4. Optimistic concurrency version conflict, idempotency replay & reset isolation', async () => {
  const cur = await api('GET', `/api/profile/farm-preferences?farmId=${farmAId}`);
  const uv = cur.json.userPreferences.version;

  // Stale version rejected with 409 PREFERENCES_VERSION_CONFLICT
  const stale = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farmAId,
    userVersion: uv + 99,
    rememberLastActiveFarm: true,
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'PREFERENCES_VERSION_CONFLICT');
  assert.ok(stale.json.latest);

  // Idempotent replay
  const idemPayload = {
    farmId: farmAId,
    preferredCropId: 'turmeric',
    userVersion: uv,
    idempotencyKey: 'fp-idem-1',
  };
  const r1 = await api('PATCH', '/api/profile/farm-preferences', idemPayload);
  assert.equal(r1.status, 200);
  assert.equal(r1.json.farmPreferences.preferredCropId, 'turmeric');

  const r2 = await api('PATCH', '/api/profile/farm-preferences', idemPayload);
  assert.equal(r2.status, 200);
  assert.equal(r2.json.idempotentHit, true);

  // Reset Farm A-specific preferences -> clears Farm A only, preserves Farm B, preserves landMeasurement='cent' & actual farm/field docs
  const resetA = await api('POST', '/api/profile/farm-preferences/reset', {
    farmId: farmAId,
    scope: 'farm',
  });
  assert.equal(resetA.status, 200);
  assert.equal(resetA.json.farmPreferences.preferredCropId, null);
  assert.equal(resetA.json.farmPreferences.defaultFieldId, null);
  assert.equal(resetA.json.effectiveLandMeasurement, 'cent');

  const checkB = await api('GET', `/api/profile/farm-preferences?farmId=${farmBId}`);
  assert.equal(checkB.json.farmPreferences.preferredCropId, 'coconut');
  assert.equal(checkB.json.farmPreferences.defaultFieldId, fieldB1Id);

  const farmCount = await FarmPlot.countDocuments({ userId: user1Id, cultivationStatus: 'active' });
  const plotCount = await PhysicalPlot.countDocuments({ userId: user1Id, status: 'active' });
  assert.equal(farmCount, 2);
  assert.equal(plotCount, 2);
});
