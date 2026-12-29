const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const FarmSetting = require('../models/FarmSetting');
const FarmPreference = require('../models/FarmPreference');
const profilePreferencesRoutes = require('../routes/profilePreferences');
const {
  convertLandArea,
  convertWeight,
  convertLiquidVolume,
  convertTemperature,
  normalizeWeightUnit,
  normalizeLiquidVolumeUnit,
  normalizeTemperatureUnit,
} = require('../utils/unitConversions');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_units_format_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_uf';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_uf_1';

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
  ]);

  await Promise.all([
    User.deleteMany({}),
    FarmPlot.deleteMany({}),
    FarmSetting.deleteMany({}),
    FarmPreference.deleteMany({}),
  ]);

  const [u1, u2] = await User.create([
    { name: 'Units Farmer 1', email: 'uf1@example.com', phone: '9876543210', password: 'password123', role: 'farmer' },
    { name: 'Units Farmer 2', email: 'uf2@example.com', phone: '9876543211', password: 'password123', role: 'farmer' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;

  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET, { expiresIn: '1h' });
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET, { expiresIn: '1h' });

  await FarmPlot.create({
    userId: user1Id,
    farmId: farm1Id,
    name: 'Canonical Area Farm',
    standardizedAreaAcres: 2.5,
    area: 2.5,
    areaUnit: 'acres',
    cultivationStatus: 'active',
  });

  const app = express();
  app.use(express.json());
  app.use('/api/profile', profilePreferencesRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Pure conversion utilities convert land, weight, liquid volume, and temperature deterministically', () => {
  assert.equal(convertLandArea(1, 'acre', 'cent'), 100);
  assert.ok(Math.abs(convertLandArea(1, 'acre', 'hectare') - 0.404686) < 0.0001);
  assert.equal(convertLandArea(2, 'acre', 'sqft'), 87120);

  assert.equal(convertWeight(50, 'kg', 'g'), 50000);
  assert.equal(convertWeight(2500, 'kg', 'tonne'), 2.5);
  assert.equal(convertWeight(1.5, 'tonne', 'kg'), 1500);

  assert.equal(convertLiquidVolume(24500, 'ml', 'litre'), 24.5);
  assert.equal(convertLiquidVolume(12.5, 'litre', 'ml'), 12500);

  assert.equal(convertTemperature(30, 'celsius', 'fahrenheit'), 86);
  assert.equal(convertTemperature(86, 'fahrenheit', 'celsius'), 30);

  assert.equal(normalizeWeightUnit('t'), 'tonne');
  assert.equal(normalizeLiquidVolumeUnit('L'), 'litre');
  assert.equal(normalizeTemperatureUnit('F'), 'fahrenheit');
});

test('2. API enforces authentication, strict validation, and user isolation', async () => {
  const unauth = await api('GET', '/api/profile/units-format', undefined, null);
  assert.equal(unauth.status, 401);

  const initial = await api('GET', '/api/profile/units-format');
  assert.equal(initial.status, 200);
  assert.equal(initial.json.preferences.landMeasurement, 'acre');
  assert.equal(initial.json.preferences.weightUnit, 'kg');
  assert.equal(initial.json.preferences.liquidVolumeUnit, 'litre');
  assert.equal(initial.json.preferences.temperatureUnit, 'celsius');
  assert.equal(initial.json.preferences.dateFormat, 'DD/MM/YYYY');
  assert.equal(initial.json.preferences.timeFormat, '12h');
  assert.equal(initial.json.preferences.numberFormat, 'indian');
  assert.equal(initial.json.preferences.decimalPrecision, 2);
  assert.equal(initial.json.preferences.currency, 'INR');
  assert.equal(initial.json.version, 1);

  const badWeight = await api('PATCH', '/api/profile/units-format', { weightUnit: 'pound' });
  assert.equal(badWeight.status, 400);

  const badPrecision = await api('PATCH', '/api/profile/units-format', { decimalPrecision: 5 });
  assert.equal(badPrecision.status, 400);

  const badCurrency = await api('PATCH', '/api/profile/units-format', { currency: 'USD' });
  assert.equal(badCurrency.status, 400);

  const badKey = await api('PATCH', '/api/profile/units-format', { unknownField: 'abc' });
  assert.equal(badKey.status, 400);

  const unsafeKey = await api('PATCH', '/api/profile/units-format', { $set: { currency: 'USD' } });
  assert.equal(unsafeKey.status, 400);

  const u2 = await api('GET', '/api/profile/units-format', undefined, token2);
  assert.equal(u2.status, 200);
  assert.equal(u2.json.preferences.landMeasurement, 'acre');
});

test('3. Shared Land Area stays synchronized between Units & Format and Farm Preferences without mutating FarmPlot canonical acres', async () => {
  const patchUnits = await api('PATCH', '/api/profile/units-format', {
    landMeasurement: 'cent',
    version: 1,
    idempotencyKey: 'uf-shared-1',
  });
  assert.equal(patchUnits.status, 200);
  assert.equal(patchUnits.json.preferences.landMeasurement, 'cent');
  assert.equal(patchUnits.json.version, 2);

  // Duplicate idempotencyKey does not double-increment version
  const replay = await api('PATCH', '/api/profile/units-format', {
    landMeasurement: 'cent',
    version: 1,
    idempotencyKey: 'uf-shared-1',
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.version, 2);

  // Farm Preferences reflects the exact same landMeasurement
  const fpGet = await api('GET', `/api/profile/farm-preferences?farmId=${farm1Id}`);
  assert.equal(fpGet.status, 200);
  assert.equal(fpGet.json.effectiveLandMeasurement, 'cent');
  assert.equal(fpGet.json.userPreferences.landMeasurement, 'cent');

  // Updating landMeasurement via Farm Preferences updates Units & Format too
  const fpPatch = await api('PATCH', '/api/profile/farm-preferences', {
    farmId: farm1Id,
    landMeasurement: 'sqft',
  });
  assert.equal(fpPatch.status, 200);

  const ufGet = await api('GET', '/api/profile/units-format');
  assert.equal(ufGet.status, 200);
  assert.equal(ufGet.json.preferences.landMeasurement, 'sqft');

  // Verify FarmPlot canonical acres in MongoDB remain untouched
  const farmDoc = await FarmPlot.findOne({ userId: user1Id, farmId: farm1Id }).lean();
  assert.equal(farmDoc.standardizedAreaAcres, 2.5);
  assert.equal(farmDoc.area, 2.5);
  assert.equal(farmDoc.areaUnit, 'acres');

  // Verify user2 was unaffected
  const u2Get = await api('GET', '/api/profile/units-format', undefined, token2);
  assert.equal(u2Get.json.preferences.landMeasurement, 'acre');
});

test('4. Section 42 two-state functional scenario, optimistic concurrency 409, and reset to defaults', async () => {
  const current = await api('GET', '/api/profile/units-format');
  const currentVersion = current.json.version;

  // Stale version fails with 409 CONFLICT
  const stale = await api('PATCH', '/api/profile/units-format', {
    weightUnit: 'g',
    version: currentVersion + 99,
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'VERSION_CONFLICT');
  assert.ok(stale.json.latest);

  // State A: custom units & formats
  const updated = await api('PATCH', '/api/profile/units-format', {
    landMeasurement: 'hectare',
    weightUnit: 'tonne',
    liquidVolumeUnit: 'ml',
    temperatureUnit: 'fahrenheit',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24h',
    numberFormat: 'international',
    decimalPrecision: 3,
    version: currentVersion,
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.preferences.landMeasurement, 'hectare');
  assert.equal(updated.json.preferences.weightUnit, 'tonne');
  assert.equal(updated.json.preferences.liquidVolumeUnit, 'ml');
  assert.equal(updated.json.preferences.temperatureUnit, 'fahrenheit');
  assert.equal(updated.json.preferences.dateFormat, 'YYYY-MM-DD');
  assert.equal(updated.json.preferences.timeFormat, '24h');
  assert.equal(updated.json.preferences.numberFormat, 'international');
  assert.equal(updated.json.preferences.decimalPrecision, 3);
  assert.equal(updated.json.version, currentVersion + 1);

  // State B: reset to defaults
  const reset = await api('POST', '/api/profile/units-format/reset', {});
  assert.equal(reset.status, 200);
  assert.equal(reset.json.preferences.landMeasurement, 'acre');
  assert.equal(reset.json.preferences.weightUnit, 'kg');
  assert.equal(reset.json.preferences.liquidVolumeUnit, 'litre');
  assert.equal(reset.json.preferences.temperatureUnit, 'celsius');
  assert.equal(reset.json.preferences.dateFormat, 'DD/MM/YYYY');
  assert.equal(reset.json.preferences.timeFormat, '12h');
  assert.equal(reset.json.preferences.numberFormat, 'indian');
  assert.equal(reset.json.preferences.decimalPrecision, 2);
  assert.equal(reset.json.preferences.currency, 'INR');
});
