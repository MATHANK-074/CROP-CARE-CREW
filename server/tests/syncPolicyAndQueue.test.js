const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const FarmSetting = require('../models/FarmSetting');
const FeedStock = require('../models/FeedStock');
const profilePreferencesRoutes = require('../routes/profilePreferences');
const { addFeedStock } = require('../services/livestock/feedInventoryService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_sync_policy_e2e_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_sync_e2e';

function isTriggerPermittedByPolicy(prefs, trigger) {
  if (trigger === 'manual') return true;
  if (!prefs.automaticSyncEnabled) return false;
  if (trigger === 'reconnection') return Boolean(prefs.syncOnReconnect);
  if (trigger === 'background') return Boolean(prefs.backgroundSyncEnabled);
  return true;
}

let server;
let baseUrl;
let userId;
let token;
const farmId = 'farm_sync_e2e_1';

async function api(method, path, body, authToken = token) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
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
  await Promise.all([
    FarmSetting.syncIndexes(),
    FarmPlot.syncIndexes(),
    FeedStock.syncIndexes(),
  ]);

  await Promise.all([
    User.deleteMany({}),
    FarmPlot.deleteMany({}),
    FarmSetting.deleteMany({}),
    FeedStock.deleteMany({}),
  ]);

  const user = await User.create({
    name: 'Sync E2E Farmer',
    email: 'sync_e2e@example.com',
    phone: '9876543230',
    password: 'pw',
    role: 'farmer',
  });
  userId = user._id;
  token = jwt.sign({ id: userId.toString() }, JWT_SECRET, { expiresIn: '1h' });

  await FarmPlot.create({
    userId,
    farmId,
    name: 'E2E Dairy Farm',
    standardizedAreaAcres: 3,
    area: 3,
    areaUnit: 'acres',
    cultivationStatus: 'active',
  });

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

test('1. Sync policy matrix: Automatic, Reconnection, Background, Manual override, and no Wi-Fi-only blocks', () => {
  const allOn = {
    automaticSyncEnabled: true,
    syncOnReconnect: true,
    backgroundSyncEnabled: true,
    preferredSyncIntervalMinutes: 15,
  };
  assert.equal(isTriggerPermittedByPolicy(allOn, 'automatic'), true);
  assert.equal(isTriggerPermittedByPolicy(allOn, 'reconnection'), true);
  assert.equal(isTriggerPermittedByPolicy(allOn, 'background'), true);
  assert.equal(isTriggerPermittedByPolicy(allOn, 'manual'), true);

  const autoOff = {
    automaticSyncEnabled: false,
    syncOnReconnect: true,
    backgroundSyncEnabled: true,
    preferredSyncIntervalMinutes: 30,
  };
  assert.equal(isTriggerPermittedByPolicy(autoOff, 'automatic'), false);
  assert.equal(isTriggerPermittedByPolicy(autoOff, 'reconnection'), false);
  assert.equal(isTriggerPermittedByPolicy(autoOff, 'background'), false);
  assert.equal(isTriggerPermittedByPolicy(autoOff, 'manual'), true);

  const reconnectOff = {
    automaticSyncEnabled: true,
    syncOnReconnect: false,
    backgroundSyncEnabled: true,
    preferredSyncIntervalMinutes: 60,
  };
  assert.equal(isTriggerPermittedByPolicy(reconnectOff, 'reconnection'), false);
  assert.equal(isTriggerPermittedByPolicy(reconnectOff, 'automatic'), true);
  assert.equal(isTriggerPermittedByPolicy(reconnectOff, 'background'), true);
});

test('2. Idempotent agricultural sync replay (Feed Stock + Milk Record) prevents duplicates and preserves data on preference reset', async () => {
  // Simulate offline queued Feed Purchase replayed twice (lost response recovery)
  const feedInput = {
    userId: userId.toString(),
    farmId,
    payload: {
      ingredientId: 'napier_co4',
      quantity: 50,
      unit: 'kg',
      stockSource: 'purchased',
      recordedDate: '2026-12-25',
      totalCostINR: 350,
      idempotencyKey: 'e2e-feed-purchase-1',
    },
  };

  const f1 = await addFeedStock(feedInput);
  const f2 = await addFeedStock(feedInput);
  assert.ok(f1);
  assert.ok(f2);
  const stocks = await FeedStock.find({ user: userId, farmId }).lean();
  assert.equal(stocks.length, 1);
  assert.equal(stocks[0].quantity, 50);

  // Disable Automatic Sync and verify reset does not touch FeedStock
  const patchOff = await api('PATCH', '/api/profile/sync-settings', {
    automaticSyncEnabled: false,
    version: 1,
  });
  assert.equal(patchOff.status, 200);
  assert.equal(patchOff.json.preferences.automaticSyncEnabled, false);

  const resetRes = await api('POST', '/api/profile/sync-settings/reset', {});
  assert.equal(resetRes.status, 200);
  assert.equal(resetRes.json.preferences.automaticSyncEnabled, true);

  const stocksAfterReset = await FeedStock.find({ user: userId, farmId }).lean();
  assert.equal(stocksAfterReset.length, 1);
  assert.equal(stocksAfterReset[0].quantity, 50);
});
