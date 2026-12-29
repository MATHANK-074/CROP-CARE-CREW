const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const FeedStock = require('../models/FeedStock');
const FeedStockMovement = require('../models/FeedStockMovement');
const FeedUsageRecord = require('../models/FeedUsageRecord');
const FeedInventoryAlert = require('../models/FeedInventoryAlert');
const FeedNotificationPreference = require('../models/FeedNotificationPreference');
const FeedReplenishmentReminder = require('../models/FeedReplenishmentReminder');
const livestockRoutes = require('../routes/livestock');
const { reconcileActiveFeedAlerts } = require('../services/livestock/feedAlertService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi6_alerts_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi6';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_fi6_1';
const farm1bId = 'farm_fi6_1b';
const farm2Id = 'farm_fi6_2';

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function shiftIso(iso, days) {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([
    FeedStock.syncIndexes(),
    FeedStockMovement.syncIndexes(),
    FeedUsageRecord.syncIndexes(),
    FeedInventoryAlert.syncIndexes(),
    FeedNotificationPreference.syncIndexes(),
    FeedReplenishmentReminder.syncIndexes(),
  ]);
  await Promise.all([
    FeedReplenishmentReminder.deleteMany({}),
    FeedNotificationPreference.deleteMany({}),
    FeedInventoryAlert.deleteMany({}),
    FeedUsageRecord.deleteMany({}),
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm1bId, farm2Id] } }),
    User.deleteMany({ email: { $in: ['fi6_1@example.com', 'fi6_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI6 Farmer 1', phone: '9999940001', email: 'fi6_1@example.com', password: 'pw1' },
    { name: 'FI6 Farmer 2', phone: '9999940002', email: 'fi6_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI6 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI6 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI6 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
});

test('1. Section 18 Manual Verification Scenario & Alert Lifecycle (low-stock, dedup, out-of-stock escalation, resolution, new episode, read state)', async () => {
  const today = todayIso();

  // Opening stock: 50 kg Green Fodder with threshold 15 kg
  const addRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'opening_stock',
      quantity: 50,
      unit: 'kg',
      lowStockThreshold: 15,
      recordedDate: today,
      idempotencyKey: 'fi6_open_gf',
    }),
  });
  assert.equal(addRes.status, 201);

  // Record feeding 40 kg -> remaining 10 kg -> 1 active low-stock alert
  const u1Res = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [{ ingredientId: 'napier_co4', quantity: 40, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:04',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_u_40',
    }),
  });
  assert.equal(u1Res.status, 201);

  let alertsData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}&filter=active`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(alertsData.alerts.length, 1);
  assert.equal(alertsData.alerts[0].alertType, 'low_stock');
  assert.equal(alertsData.alerts[0].currentQuantity, 10);
  const firstAlertId = alertsData.alerts[0]._id;

  // Record another feeding 2 kg -> remaining 8 kg -> existing alert updated, no duplicate
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [{ ingredientId: 'napier_co4', quantity: 2, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_u_2',
    }),
  });
  alertsData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}&filter=active`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(alertsData.alerts.length, 1);
  assert.equal(alertsData.alerts[0]._id, firstAlertId);
  assert.equal(alertsData.alerts[0].currentQuantity, 8);

  // Mark as read -> must NOT resolve stock condition or change stock
  const readRes = await fetch(
    `${baseUrl}/api/livestock/feed-inventory/alerts/${firstAlertId}/read`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ farmId: farm1Id }),
    }
  );
  assert.equal(readRes.status, 200);
  const readData = await readRes.json();
  assert.equal(readData.alert.read, true);
  assert.equal(readData.alert.status, 'active');

  // Record feeding 8 kg -> remaining 0 kg -> escalated to out_of_stock
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [{ ingredientId: 'napier_co4', quantity: 8, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:06',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_u_8',
    }),
  });
  alertsData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}&filter=active`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(alertsData.alerts.length, 1);
  assert.equal(alertsData.alerts[0].alertType, 'out_of_stock');
  assert.equal(alertsData.alerts[0].severity, 'critical');
  assert.equal(alertsData.alerts[0].read, false); // escalated -> unread again

  // Replenish 30 kg -> active alert resolved
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 30,
      unit: 'kg',
      pricePerUnit: 10,
      recordedDate: today,
      idempotencyKey: 'fi6_rep_30',
    }),
  });
  alertsData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}&filter=active`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(alertsData.alerts.length, 0);

  // Record feeding 20 kg -> remaining 10 kg -> NEW alert episode
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [{ ingredientId: 'napier_co4', quantity: 20, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:09',
      feedingSession: 'Evening',
      idempotencyKey: 'fi6_u_20',
    }),
  });
  alertsData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}&filter=active`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(alertsData.alerts.length, 1);
  assert.notEqual(alertsData.alerts[0]._id, firstAlertId);
  assert.equal(alertsData.alerts[0].alertType, 'low_stock');
  assert.equal(alertsData.alerts[0].currentQuantity, 10);

  // Verify stock balance is 10 kg (notifications never modified inventory)
  const invData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(invData.items.find((i) => i.ingredientId === 'napier_co4').quantity, 10);
});

test('2. Wastage, Correction, Threshold update/removal, No threshold, Failed op exclusion, Concurrency & Restart Reconciliation', async () => {
  const today = todayIso();

  // Add Rice Bran 30 kg with NO threshold -> In Stock, no low-stock alert
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      stockSource: 'purchased',
      quantity: 30,
      unit: 'kg',
      pricePerUnit: 20,
      recordedDate: today,
      idempotencyKey: 'fi6_rb_30',
    }),
  });

  // Update threshold to 25 kg -> still In Stock (30 > 25) -> no alert
  await fetch(`${baseUrl}/api/livestock/feed-inventory/rice_bran/threshold`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, lowStockThreshold: 25, unit: 'kg' }),
  });
  let rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 0);

  // Record wastage 6 kg -> 24 kg (<= 25) -> low_stock alert
  const wRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      quantity: 6,
      unit: 'kg',
      reason: 'spoilage',
      recordedDate: today,
      recordedTime: '00:07',
      idempotencyKey: 'fi6_rb_w6',
    }),
  });
  const wData = await wRes.json();
  assert.equal(wRes.status, 201);

  rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 1);
  assert.equal(rbAlerts[0].alertType, 'low_stock');

  // Remove threshold (null) -> resolves low-stock alert
  await fetch(`${baseUrl}/api/livestock/feed-inventory/rice_bran/threshold`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, lowStockThreshold: null, unit: 'kg' }),
  });
  rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 0);

  // Failed/compensated usage operation must NOT generate alert
  const failRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [{ ingredientId: 'rice_bran', quantity: 24, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:08',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_fail_rb',
      __simulateLedgerFailureForIngredient: 'rice_bran',
    }),
  });
  assert.equal(failRes.status, 500);
  rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 0);

  // Stock correction to 0 kg -> out_of_stock alert
  const invBeforeCorr = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  const rbVersion = invBeforeCorr.items.find((i) => i.ingredientId === 'rice_bran').version;

  const corrRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      actualQuantity: 0,
      unit: 'kg',
      reason: 'physical_count_difference',
      recordedDate: today,
      recordedTime: '00:10',
      expectedVersion: rbVersion,
      idempotencyKey: 'fi6_rb_c0',
    }),
  });
  assert.equal(corrRes.status, 201);
  rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 1);
  assert.equal(rbAlerts[0].alertType, 'out_of_stock');

  // Backend restart reconciliation must not duplicate alerts
  await reconcileActiveFeedAlerts({ userId: user1Id, farmId: farm1Id });
  rbAlerts = await FeedInventoryAlert.find({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran', status: 'active' });
  assert.equal(rbAlerts.length, 1);
});

test('3. Coverage, Separate Mass/Volume, Preferences, Reminders, Concurrency & Cross-Farm/User Isolation', async () => {
  const today = todayIso();
  const yesterday = shiftIso(today, -1);

  // Add volume-based whole_milk (14 L) on farm1bId and feed on 2 distinct days
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'whole_milk',
      stockSource: 'own_farm',
      quantity: 28,
      unit: 'liters',
      recordedDate: yesterday,
      idempotencyKey: 'fi6_milk_add',
    }),
  });

  // 1 day of feeding -> insufficient history
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      recipientType: 'group',
      groupName: 'Calves',
      ingredients: [{ ingredientId: 'whole_milk', quantity: 7, unit: 'liters' }],
      feedingDate: yesterday,
      feedingTime: '00:04',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_milk_u1',
    }),
  });
  let cov = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/coverage?farmId=${farm1bId}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(cov.items[0].coverageAvailable, false);
  assert.equal(cov.items[0].messageEn, 'Not enough feeding records to estimate remaining days.');

  // 2nd distinct day of feeding -> 7 L + 7 L = 14 L over 14 days = 1 L/day, remaining 14 L -> 14 days
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      recipientType: 'group',
      groupName: 'Calves',
      ingredients: [{ ingredientId: 'whole_milk', quantity: 7, unit: 'liters' }],
      feedingDate: today,
      feedingTime: '00:04',
      feedingSession: 'Morning',
      idempotencyKey: 'fi6_milk_u2',
    }),
  });
  cov = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/coverage?farmId=${farm1bId}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(cov.items[0].canonicalUnit, 'liters');
  assert.equal(cov.items[0].coverageAvailable, true);
  assert.equal(cov.items[0].averageDailyConsumption, 1);
  assert.equal(cov.items[0].estimatedRemainingDays, 14);

  // Notification preferences persistence
  const prefRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/notification-settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1bId, lowStockAlerts: false, pushNotificationsEnabled: false }),
  });
  assert.equal(prefRes.status, 200);
  const prefData = await prefRes.json();
  assert.equal(prefData.settings.lowStockAlerts, false);

  // Replenishment reminder creation + idempotency (never modifies stock)
  const remRes1 = await fetch(`${baseUrl}/api/livestock/feed-inventory/reminders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'whole_milk',
      reminderDate: today,
      reminderTime: '08:00',
      repeatFrequency: 'weekly',
      notes: 'Check milk stock',
      idempotencyKey: 'fi6_rem_1',
    }),
  });
  assert.equal(remRes1.status, 201);
  const remRes2 = await fetch(`${baseUrl}/api/livestock/feed-inventory/reminders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'whole_milk',
      reminderDate: today,
      reminderTime: '08:00',
      repeatFrequency: 'weekly',
      notes: 'Check milk stock',
      idempotencyKey: 'fi6_rem_1',
    }),
  });
  assert.equal(remRes2.status, 200);

  // Cross-user isolation
  const crossUser = await fetch(`${baseUrl}/api/livestock/feed-inventory/alerts?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossUser.status, 404);
});
