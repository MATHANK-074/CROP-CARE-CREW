const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const Livestock = require('../models/Livestock');
const FeedStock = require('../models/FeedStock');
const FeedStockMovement = require('../models/FeedStockMovement');
const FeedUsageRecord = require('../models/FeedUsageRecord');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi5_analytics_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi5';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
let cow1Id;
let cow2Id;
const farm1Id = 'farm_fi5_1';
const farm1bId = 'farm_fi5_1b';
const farm2Id = 'farm_fi5_2';

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([
    FeedStock.syncIndexes(),
    FeedStockMovement.syncIndexes(),
    FeedUsageRecord.syncIndexes(),
    Livestock.syncIndexes(),
  ]);
  await Promise.all([
    FeedUsageRecord.deleteMany({}),
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm1bId, farm2Id] } }),
    User.deleteMany({ email: { $in: ['fi5_1@example.com', 'fi5_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI5 Farmer 1', phone: '9999930001', email: 'fi5_1@example.com', password: 'pw1' },
    { name: 'FI5 Farmer 2', phone: '9999930002', email: 'fi5_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI5 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI5 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI5 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const [c1, c2] = await Livestock.create([
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'FI5-COW-1',
      name: 'Lakshmi',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'FI5-COW-2',
      name: 'Meena',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'dry',
    },
  ]);
  cow1Id = String(c1._id);
  cow2Id = String(c2._id);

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

test('1. Section 17 Manual Verification Scenario: purchases, consumption, wastage, correction, wastage share, and read-only safety', async () => {
  const today = todayIso();

  // Purchase 100 kg Green Fodder @ ₹10/kg, 20 kg Rice Bran @ ₹25/kg
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 100,
      unit: 'kg',
      pricePerUnit: 10,
      recordedDate: today,
      idempotencyKey: 'fi5_p_gf',
    }),
  });
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      stockSource: 'purchased',
      quantity: 20,
      unit: 'kg',
      pricePerUnit: 25,
      recordedDate: today,
      idempotencyKey: 'fi5_p_rb',
    }),
  });

  // Record feeding: 10 kg Green Fodder + 2 kg Rice Bran
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [
        { ingredientId: 'napier_co4', quantity: 10, unit: 'kg' },
        { ingredientId: 'rice_bran', quantity: 2, unit: 'kg' },
      ],
      feedingDate: today,
      feedingTime: '06:30',
      feedingSession: 'Morning',
      idempotencyKey: 'fi5_u_1',
    }),
  });

  // Record wastage: 5 kg Green Fodder
  const wRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      quantity: 5,
      unit: 'kg',
      reason: 'spoilage',
      recordedDate: today,
      recordedTime: '00:05',
      idempotencyKey: 'fi5_w_1',
    }),
  });
  const wData = await wRes.json();

  // Record stock correction: -3 kg Green Fodder (85 -> 82 kg)
  await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      actualQuantity: 82,
      unit: 'kg',
      reason: 'physical_count_difference',
      recordedDate: today,
      recordedTime: '00:06',
      expectedVersion: wData.item.version,
      idempotencyKey: 'fi5_c_1',
    }),
  });

  const aRes = await fetch(
    `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}`,
    { headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(aRes.status, 200);
  const a = await aRes.json();

  assert.equal(a.purchasedTotals.massKg, 120);
  assert.equal(a.recordedPurchaseExpenditureINR, 1500);
  assert.equal(a.consumedTotals.massKg, 12);
  assert.equal(a.wastedTotals.massKg, 5);
  assert.equal(a.correctionNetTotals.massKg, -3);
  assert.equal(a.wastageShare.massPct, 29.41);
  assert.equal(a.consumptionCost.available, true);
  assert.equal(a.consumptionCost.amountINR, 150);

  // Refreshing analytics must not modify inventory
  await fetch(
    `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}`,
    { headers: { Authorization: `Bearer ${token1}` } }
  );
  const invAfter = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(invAfter.items.find((i) => i.ingredientId === 'napier_co4').quantity, 82);
  assert.equal(invAfter.items.find((i) => i.ingredientId === 'rice_bran').quantity, 18);
});

test('2. Unpriced/own-farm valuation fallback, separate volume totals, cattle filter, empty farm, and isolation', async () => {
  const today = todayIso();

  // Add unpriced own-farm Green Fodder & volume-based calf milk (cow_milk)
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'own_farm',
      quantity: 20,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi5_own_1',
    }),
  });
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'whole_milk',
      stockSource: 'own_farm',
      quantity: 10,
      unit: 'liters',
      recordedDate: today,
      idempotencyKey: 'fi5_milk_add_1',
    }),
  });

  // Group/multi feeding for cow1 & cow2 using 4 L milk
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'multiple',
      cattleIds: [cow1Id, cow2Id],
      ingredients: [{ ingredientId: 'whole_milk', quantity: 4, unit: 'liters' }],
      feedingDate: today,
      feedingTime: '00:07',
      feedingSession: 'Morning',
      idempotencyKey: 'fi5_milk_use_1',
    }),
  });

  const aAll = await (
    await fetch(
      `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}`,
      { headers: { Authorization: `Bearer ${token1}` } }
    )
  ).json();
  // Mass and volume remain strictly separate
  assert.equal(aAll.consumedTotals.massKg, 12);
  assert.equal(aAll.consumedTotals.volumeLiters, 4);
  // Unpriced own-farm stock makes consumption cost unavailable
  assert.equal(aAll.consumptionCost.available, false);

  // Cattle-specific filter for cow2 -> only 4 L milk record
  const aCow2 = await (
    await fetch(
      `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}&cattleId=${cow2Id}`,
      { headers: { Authorization: `Bearer ${token1}` } }
    )
  ).json();
  assert.equal(aCow2.consumedTotals.massKg, 0);
  assert.equal(aCow2.consumedTotals.volumeLiters, 4);

  // Empty farm1b -> zero totals, null averages/wastage share
  const aEmpty = await (
    await fetch(
      `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1bId}&from=${today}&to=${today}`,
      { headers: { Authorization: `Bearer ${token1}` } }
    )
  ).json();
  assert.equal(aEmpty.consumedTotals.massKg, 0);
  assert.equal(aEmpty.wastageShare.massPct, null);

  // Cross-user isolation -> 404
  const cross = await fetch(
    `${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}`,
    { headers: { Authorization: `Bearer ${token2}` } }
  );
  assert.equal(cross.status, 404);
});
