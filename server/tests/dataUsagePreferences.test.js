const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmSetting = require('../models/FarmSetting');
const profilePreferencesRoutes = require('../routes/profilePreferences');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_data_usage_prefs_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_du';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;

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
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await FarmSetting.syncIndexes();
  await Promise.all([User.deleteMany({}), FarmSetting.deleteMany({})]);

  const [u1, u2] = await User.create([
    { name: 'DU Farmer 1', email: 'du1@example.com', phone: '9876543240', password: 'pw1', role: 'farmer' },
    { name: 'DU Farmer 2', email: 'du2@example.com', phone: '9876543241', password: 'pw2', role: 'farmer' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET, { expiresIn: '1h' });
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET, { expiresIn: '1h' });

  const app = express();
  app.use(express.json());
  app.use('/api/profile', profilePreferencesRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Default Data Usage preferences and authentication enforcement', async () => {
  const unauth = await api('GET', '/api/profile/data-usage-preferences', undefined, null);
  assert.equal(unauth.status, 401);

  const initial = await api('GET', '/api/profile/data-usage-preferences');
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.json.preferences, {
    dataSaverMode: true,
    autoDownloadMedia: false,
    preloadContent: false,
    imageUploadQuality: 'standard',
  });
  assert.equal(initial.json.version, 1);
  assert.deepEqual(initial.json.availableQualities, ['low', 'standard', 'high']);
});

test('2. Strict validation rejects invalid booleans, invalid image quality, and unsafe keys', async () => {
  const badQuality = await api('PATCH', '/api/profile/data-usage-preferences', {
    imageUploadQuality: 'ultra',
  });
  assert.equal(badQuality.status, 400);

  const badBool = await api('PATCH', '/api/profile/data-usage-preferences', {
    dataSaverMode: 'true',
  });
  assert.equal(badBool.status, 400);

  const badKey = await api('PATCH', '/api/profile/data-usage-preferences', {
    wifiOnlyMediaUploads: true,
  });
  assert.equal(badKey.status, 400);

  const unsafeKey = await api('PATCH', '/api/profile/data-usage-preferences', {
    $set: { dataSaverMode: false },
  });
  assert.equal(unsafeKey.status, 400);
});

test('3. Cross-user isolation, optimistic concurrency 409, idempotent retry, persistence, and reset', async () => {
  const updated = await api('PATCH', '/api/profile/data-usage-preferences', {
    dataSaverMode: false,
    autoDownloadMedia: true,
    preloadContent: true,
    imageUploadQuality: 'high',
    version: 1,
    idempotencyKey: 'du-idem-1',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.version, 2);
  assert.deepEqual(updated.json.preferences, {
    dataSaverMode: false,
    autoDownloadMedia: true,
    preloadContent: true,
    imageUploadQuality: 'high',
  });

  // Duplicate idempotencyKey replay does not bump version
  const replay = await api('PATCH', '/api/profile/data-usage-preferences', {
    dataSaverMode: false,
    version: 1,
    idempotencyKey: 'du-idem-1',
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.version, 2);

  // Stale version fails with 409
  const stale = await api('PATCH', '/api/profile/data-usage-preferences', {
    imageUploadQuality: 'low',
    version: 1,
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'VERSION_CONFLICT');

  // User 2 remains unaffected
  const u2 = await api('GET', '/api/profile/data-usage-preferences', undefined, token2);
  assert.equal(u2.json.preferences.dataSaverMode, true);
  assert.equal(u2.json.preferences.imageUploadQuality, 'standard');

  // Verify MongoDB persistence & reset
  const doc = await FarmSetting.findOne({ user: user1Id }).lean();
  assert.equal(doc.dataSaverMode, false);
  assert.equal(doc.imageUploadQuality, 'high');

  const reset = await api('POST', '/api/profile/data-usage-preferences/reset', {});
  assert.equal(reset.status, 200);
  assert.equal(reset.json.version, 3);
  assert.deepEqual(reset.json.preferences, {
    dataSaverMode: true,
    autoDownloadMedia: false,
    preloadContent: false,
    imageUploadQuality: 'standard',
  });
});
