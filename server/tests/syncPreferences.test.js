const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmSetting = require('../models/FarmSetting');
const profilePreferencesRoutes = require('../routes/profilePreferences');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_sync_preferences_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_sync_prefs';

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
  await FarmSetting.syncIndexes();
  await Promise.all([User.deleteMany({}), FarmSetting.deleteMany({})]);

  const [u1, u2] = await User.create([
    { name: 'Sync Farmer 1', email: 'sync1@example.com', phone: '9876543220', password: 'pw1', role: 'farmer' },
    { name: 'Sync Farmer 2', email: 'sync2@example.com', phone: '9876543221', password: 'pw2', role: 'farmer' },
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

test('1. Default sync preference retrieval and authentication enforcement', async () => {
  const unauth = await api('GET', '/api/profile/sync-settings', undefined, null);
  assert.equal(unauth.status, 401);

  const initial = await api('GET', '/api/profile/sync-settings');
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.json.preferences, {
    automaticSyncEnabled: true,
    syncOnReconnect: true,
    backgroundSyncEnabled: true,
    preferredSyncIntervalMinutes: 15,
  });
  assert.equal(initial.json.preferences.wifiOnlyMediaUploads, undefined);
  assert.equal(initial.json.version, 1);
  assert.deepEqual(initial.json.availableIntervals, [15, 30, 60]);
});

test('2. Strict validation rejects invalid intervals, non-boolean flags, and unsafe keys; obsolete wifiOnlyMediaUploads is safely ignored', async () => {
  const badInterval = await api('PATCH', '/api/profile/sync-settings', { preferredSyncIntervalMinutes: 45 });
  assert.equal(badInterval.status, 400);

  const badBool = await api('PATCH', '/api/profile/sync-settings', { automaticSyncEnabled: 'yes' });
  assert.equal(badBool.status, 400);

  const badKey = await api('PATCH', '/api/profile/sync-settings', { unknownProp: true });
  assert.equal(badKey.status, 400);

  const unsafeKey = await api('PATCH', '/api/profile/sync-settings', { $set: { automaticSyncEnabled: false } });
  assert.equal(unsafeKey.status, 400);

  // Obsolete wifiOnlyMediaUploads field in legacy client payload is safely ignored and never stored/returned
  const legacyPayload = await api('PATCH', '/api/profile/sync-settings', {
    wifiOnlyMediaUploads: true,
    preferredSyncIntervalMinutes: 30,
    version: 1,
  });
  assert.equal(legacyPayload.status, 200);
  assert.equal(legacyPayload.json.preferences.preferredSyncIntervalMinutes, 30);
  assert.equal(legacyPayload.json.preferences.wifiOnlyMediaUploads, undefined);
  assert.equal(legacyPayload.json.version, 2);
});

test('3. Cross-user isolation, optimistic concurrency 409, idempotent retry, persistence, and reset', async () => {
  const u2Initial = await api('GET', '/api/profile/sync-settings', undefined, token2);
  assert.equal(u2Initial.status, 200);
  assert.equal(u2Initial.json.preferences.preferredSyncIntervalMinutes, 15);

  // Stale version conflict
  const stale = await api('PATCH', '/api/profile/sync-settings', {
    automaticSyncEnabled: false,
    version: 1,
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'VERSION_CONFLICT');
  assert.equal(stale.json.latest.version, 2);

  // Idempotent update
  const updated = await api('PATCH', '/api/profile/sync-settings', {
    automaticSyncEnabled: false,
    syncOnReconnect: false,
    backgroundSyncEnabled: false,
    preferredSyncIntervalMinutes: 60,
    version: 2,
    idempotencyKey: 'sync-idem-1',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.version, 3);
  assert.deepEqual(updated.json.preferences, {
    automaticSyncEnabled: false,
    syncOnReconnect: false,
    backgroundSyncEnabled: false,
    preferredSyncIntervalMinutes: 60,
  });

  // Replay with same idempotencyKey does not bump version
  const replay = await api('PATCH', '/api/profile/sync-settings', {
    automaticSyncEnabled: false,
    version: 2,
    idempotencyKey: 'sync-idem-1',
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.version, 3);

  // Verify persistence in MongoDB
  const doc = await FarmSetting.findOne({ user: user1Id }).lean();
  assert.equal(doc.automaticSyncEnabled, false);
  assert.equal(doc.preferredSyncIntervalMinutes, 60);
  assert.equal(doc.syncSettingsVersion, 3);

  // Reset to defaults
  const reset = await api('POST', '/api/profile/sync-settings/reset', {});
  assert.equal(reset.status, 200);
  assert.equal(reset.json.version, 4);
  assert.deepEqual(reset.json.preferences, {
    automaticSyncEnabled: true,
    syncOnReconnect: true,
    backgroundSyncEnabled: true,
    preferredSyncIntervalMinutes: 15,
  });
});
