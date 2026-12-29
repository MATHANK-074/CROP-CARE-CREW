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

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi4_wastage_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi4';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
let cow1Id;
const farm1Id = 'farm_fi4_1';
const farm1bId = 'farm_fi4_1b';
const farm2Id = 'farm_fi4_2';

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
    User.deleteMany({ email: { $in: ['fi4_1@example.com', 'fi4_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI4 Farmer 1', phone: '9999920001', email: 'fi4_1@example.com', password: 'pw1' },
    { name: 'FI4 Farmer 2', phone: '9999920002', email: 'fi4_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI4 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI4 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI4 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const c1 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'FI4-COW-1',
    name: 'Lakshmi',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  cow1Id = String(c1._id);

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

test('1. Section 15 Verification Scenario: 100 kg -> -10 feeding -> -5 wastage -> 82 kg physical (-3 correction) & idempotent replays', async () => {
  const today = todayIso();

  // Initial stock: 100 kg
  const addPayload = {
    farmId: farm1Id,
    ingredientId: 'napier_co4',
    stockSource: 'opening_stock',
    quantity: 100,
    unit: 'kg',
    lowStockThreshold: 84,
    recordedDate: today,
    idempotencyKey: 'fi4_scen_open_1',
  };
  const rOpen = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(addPayload),
  });
  assert.equal(rOpen.status, 201);

  // Record actual feeding: 10 kg -> 90 kg
  const feedPayload = {
    farmId: farm1Id,
    recipientType: 'individual',
    cattleIds: [cow1Id],
    ingredients: [{ ingredientId: 'napier_co4', quantity: 10, unit: 'kg' }],
    feedingDate: today,
    feedingTime: '06:30',
    feedingSession: 'Morning',
    idempotencyKey: 'fi4_scen_feed_1',
  };
  const rFeed = await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(feedPayload),
  });
  assert.equal(rFeed.status, 201);

  // Record wastage: 5 kg -> 85 kg
  const wastePayload = {
    farmId: farm1Id,
    ingredientId: 'napier_co4',
    quantity: 5,
    unit: 'kg',
    reason: 'spoilage',
    recordedDate: today,
    recordedTime: '00:05',
    idempotencyKey: 'fi4_scen_waste_1',
  };
  const rWaste = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(wastePayload),
  });
  assert.equal(rWaste.status, 201);
  const wData = await rWaste.json();
  assert.equal(wData.item.quantity, 85);

  // Physical stock count: 82 kg -> correction -3 kg -> final 82 kg (low_stock since <= 84)
  const corrPayload = {
    farmId: farm1Id,
    ingredientId: 'napier_co4',
    actualQuantity: 82,
    unit: 'kg',
    reason: 'physical_count_difference',
    recordedDate: today,
    recordedTime: '00:06',
    expectedVersion: wData.item.version,
    idempotencyKey: 'fi4_scen_corr_1',
  };
  const rCorr = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(corrPayload),
  });
  assert.equal(rCorr.status, 201);
  const cData = await rCorr.json();
  assert.equal(cData.item.quantity, 82);
  assert.equal(cData.item.stockStatus, 'low_stock');
  assert.equal(cData.movement.quantityAdded, -3);

  // Replay wastage & correction -> 200 idempotentHit, balance stays 82 kg
  const replayW = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(wastePayload),
  });
  assert.equal(replayW.status, 200);
  const replayC = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(corrPayload),
  });
  assert.equal(replayC.status, 200);

  const det = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(det.item.quantity, 82);

  // Feeding history contains ONLY the 10 kg feeding record
  const usageHist = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/usage?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(usageHist.records.length, 1);
  assert.equal(usageHist.records[0].ingredients[0].normalizedQuantity, 10);
});

test('2. Positive correction, zero stock, stale correction rejection, unit conversions, and recovery', async () => {
  const today = todayIso();

  // Positive correction: 82 kg -> 88 kg (+6 kg)
  const det1 = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();

  const posCorr = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      actualQuantity: 88,
      unit: 'kg',
      reason: 'incorrect_previous_entry',
      recordedDate: today,
      recordedTime: '00:07',
      expectedVersion: det1.item.version,
      idempotencyKey: 'fi4_pos_corr_1',
    }),
  });
  assert.equal(posCorr.status, 201);
  const posData = await posCorr.json();
  assert.equal(posData.item.quantity, 88);
  assert.equal(posData.item.stockStatus, 'in_stock');
  assert.equal(posData.movement.quantityAdded, 6);

  // Stale stock correction using old version -> 409 STALE_STOCK_CORRECTION
  const staleCorr = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      actualQuantity: 75,
      unit: 'kg',
      reason: 'physical_count_difference',
      recordedDate: today,
      recordedTime: '00:09',
      expectedVersion: det1.item.version, // stale!
      idempotencyKey: 'fi4_stale_corr_1',
    }),
  });
  assert.equal(staleCorr.status, 409);

  // Unit conversion wastage: 500 g -> -0.5 kg (87.5 kg)
  const gramWaste = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      quantity: 500,
      unit: 'g',
      reason: 'spillage',
      recordedDate: today,
      recordedTime: '00:10',
      idempotencyKey: 'fi4_gram_waste_1',
    }),
  });
  assert.equal(gramWaste.status, 201);
  assert.equal((await gramWaste.json()).item.quantity, 87.5);

  // Ledger failure recovery -> balance remains 87.5 kg
  const simFail = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      quantity: 10,
      unit: 'kg',
      reason: 'spillage',
      recordedDate: today,
      recordedTime: '00:11',
      idempotencyKey: 'fi4_sim_fail_1',
      __simulateLedgerFailure: true,
    }),
  });
  assert.equal(simFail.status, 500);
  const afterFail = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(afterFail.item.quantity, 87.5);

  // Zero remaining stock via correction -> out_of_stock
  const zeroCorr = await fetch(`${baseUrl}/api/livestock/feed-inventory/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      actualQuantity: 0,
      unit: 'kg',
      reason: 'unrecorded_loss',
      recordedDate: today,
      recordedTime: '00:12',
      expectedVersion: afterFail.item.version,
      idempotencyKey: 'fi4_zero_corr_1',
    }),
  });
  assert.equal(zeroCorr.status, 201);
  assert.equal((await zeroCorr.json()).item.stockStatus, 'out_of_stock');

  // Cross-farm & cross-user isolation -> 404
  const crossUser = await fetch(`${baseUrl}/api/livestock/feed-inventory/wastage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token2}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      quantity: 1,
      unit: 'kg',
      reason: 'spoilage',
      recordedDate: today,
      recordedTime: '00:13',
      idempotencyKey: 'fi4_cross_1',
    }),
  });
  assert.equal(crossUser.status, 404);
});
