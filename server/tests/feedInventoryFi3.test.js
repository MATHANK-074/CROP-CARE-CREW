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

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi3_usage_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi3';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
let cow1Id;
let cow2Id;
const farm1Id = 'farm_fi3_1';
const farm1bId = 'farm_fi3_1b';
const farm2Id = 'farm_fi3_2';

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
    User.deleteMany({ email: { $in: ['fi3_1@example.com', 'fi3_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI3 Farmer 1', phone: '9999910001', email: 'fi3_1@example.com', password: 'pw1' },
    { name: 'FI3 Farmer 2', phone: '9999910002', email: 'fi3_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI3 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI3 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI3 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const [c1, c2] = await Livestock.create([
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'FI3-COW-1',
      name: 'Lakshmi',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
    },
    {
      user: user2Id,
      farmId: farm2Id,
      tagId: 'FI3-COW-2',
      name: 'Meena',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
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

test('1. Manual verification scenario, multi-ingredient deduction, and idempotency', async () => {
  const today = todayIso();

  // Add 100 kg Napier CO 4 (Green Fodder) and 20 kg Wheat Bran (or Rice Bran / rice_bran)
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'opening_stock',
      quantity: 100,
      unit: 'kg',
      lowStockThreshold: 85,
      recordedDate: today,
      idempotencyKey: 'fi3_init_gf',
    }),
  });
  await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      stockSource: 'opening_stock',
      quantity: 20,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi3_init_rb',
    }),
  });

  const usagePayload = {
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
    notes: 'Manual verification',
    idempotencyKey: 'fi3_manual_1',
  };

  const res1 = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(usagePayload),
  });
  assert.equal(res1.status, 201);
  const d1 = await res1.json();
  assert.equal(d1.movements.length, 2);
  assert.equal(d1.movements[0].quantityAdded, -10);
  assert.equal(d1.movements[1].quantityAdded, -2);

  // Verify balances: 90 kg & 18 kg
  const invRes = await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const inv = await invRes.json();
  const gf = inv.items.find((i) => i.ingredientId === 'napier_co4');
  const rb = inv.items.find((i) => i.ingredientId === 'rice_bran');
  assert.equal(gf.quantity, 90);
  assert.equal(rb.quantity, 18);

  // Repeat identical request -> 200 idempotentHit, balances stay 90 & 18
  const resDup = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(usagePayload),
  });
  assert.equal(resDup.status, 200);
  const dDup = await resDup.json();
  assert.equal(dDup.idempotentHit, true);

  const invAfterDup = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(invAfterDup.items.find((i) => i.ingredientId === 'napier_co4').quantity, 90);
  assert.equal(invAfterDup.items.find((i) => i.ingredientId === 'rice_bran').quantity, 18);

  // Conflicting payload with same idempotencyKey -> 409
  const conflict = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      ...usagePayload,
      ingredients: [{ ingredientId: 'napier_co4', quantity: 5, unit: 'kg' }],
    }),
  });
  assert.equal(conflict.status, 409);
});

test('2. Validation, unit conversions, insufficient stock, unrecorded stock, and isolation', async () => {
  const today = todayIso();

  // Grams conversion: 500 g rice_bran -> 18 - 0.5 = 17.5 kg
  const gramRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 500, unit: 'g' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_gram_1',
    }),
  });
  assert.equal(gramRes.status, 201);

  // Incompatible unit, zero/negative, future timestamp -> 400
  for (const badBody of [
    {
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 1, unit: 'liters' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_bad_u',
    },
    {
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 0, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_bad_z',
    },
    {
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 1, unit: 'kg' }],
      feedingDate: '2099-01-01',
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_bad_dt',
    },
  ]) {
    const r = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify(badBody),
    });
    assert.equal(r.status, 400);
  }

  // Insufficient stock -> 409
  const insuff = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 999, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_insuff_1',
    }),
  });
  assert.equal(insuff.status, 409);

  // Unrecorded ingredient -> 400
  const unrec = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'paddy_straw', quantity: 2, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_unrec_1',
    }),
  });
  assert.equal(unrec.status, 400);

  // Cross-user cattle ownership & cross-farm isolation -> 404
  const crossCow = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow2Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 1, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:05',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_cross_cow',
    }),
  });
  assert.equal(crossCow.status, 404);
});

test('3. Multi-ingredient & ledger failure compensation, concurrency, low/out-of-stock statuses, and recommendation safety', async () => {
  const today = todayIso();

  // Simulate ledger failure on 2nd ingredient -> 1st ingredient (napier_co4 at 90 kg) must be restored to 90 kg!
  const failRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [
        { ingredientId: 'napier_co4', quantity: 5, unit: 'kg' },
        { ingredientId: 'rice_bran', quantity: 1, unit: 'kg' },
      ],
      feedingDate: today,
      feedingTime: '00:06',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_fail_comp_1',
      __simulateLedgerFailureForIngredient: 'rice_bran',
    }),
  });
  assert.equal(failRes.status, 500);

  const detAfterFail = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(detAfterFail.item.quantity, 90);

  // Concurrent usage (5 kg + 5 kg on napier_co4=90 kg -> 80 kg, triggers low_stock since threshold=85)
  const [cu1, cu2] = await Promise.all([
    fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        recipientType: 'individual',
        cattleIds: [cow1Id],
        ingredients: [{ ingredientId: 'napier_co4', quantity: 5, unit: 'kg' }],
        feedingDate: today,
        feedingTime: '00:07',
        feedingSession: 'Morning',
        idempotencyKey: 'fi3_conc_u1',
      }),
    }),
    fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        recipientType: 'individual',
        cattleIds: [cow1Id],
        ingredients: [{ ingredientId: 'napier_co4', quantity: 5, unit: 'kg' }],
        feedingDate: today,
        feedingTime: '00:09',
        feedingSession: 'Morning',
        idempotencyKey: 'fi3_conc_u2',
      }),
    }),
  ]);
  assert.equal(cu1.status, 201);
  assert.equal(cu2.status, 201);

  const detLow = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(detLow.item.quantity, 80);
  assert.equal(detLow.item.stockStatus, 'low_stock');

  // Consume all remaining rice_bran (17.5 kg) -> out_of_stock
  const outRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'individual',
      cattleIds: [cow1Id],
      ingredients: [{ ingredientId: 'rice_bran', quantity: 17.5, unit: 'kg' }],
      feedingDate: today,
      feedingTime: '00:08',
      feedingSession: 'Morning',
      idempotencyKey: 'fi3_out_1',
    }),
  });
  assert.equal(outRes.status, 201);
  const detOut = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/rice_bran?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(detOut.item.quantity, 0);
  assert.equal(detOut.item.stockStatus, 'out_of_stock');

  // Recommendation preview never deducts stock
  await fetch(`${baseUrl}/api/livestock/${cow1Id}/feed-recommendation?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const afterRec = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(afterRec.item.quantity, 80);
});
