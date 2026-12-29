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
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi2_inventory_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi2';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_fi2_1';
const farm1bId = 'farm_fi2_1b';
const farm2Id = 'farm_fi2_2';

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
    Livestock.syncIndexes(),
  ]);
  await Promise.all([
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm1bId, farm2Id] } }),
    User.deleteMany({ email: { $in: ['fi2_1@example.com', 'fi2_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI2 Farmer 1', phone: '9999990001', email: 'fi2_1@example.com', password: 'pw1' },
    { name: 'FI2 Farmer 2', phone: '9999990002', email: 'fi2_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI2 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI2 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI2 Farm 2', landArea: 2, landAreaUnit: 'acres' },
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

test('1. Catalogue integrity, legacy preservation, unit conversions, and validation guards', async () => {
  // Legacy user-level stock (farmId: null) must stay preserved and unassigned
  await FeedStock.create({
    user: user1Id,
    farmId: null,
    ingredientId: null,
    feedType: 'Green Fodder',
    feedName: 'Legacy Grass',
    quantity: 45,
    unit: 'kg',
  });

  const catRes = await fetch(`${baseUrl}/api/livestock/feed-catalogue?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(catRes.status, 200);
  const cat = await catRes.json();
  assert.equal(cat.feeds.length, 30);

  const invInit = await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(invInit.status, 200);
  const invData = await invInit.json();
  assert.equal(invData.items.length, 0);
  assert.equal(invData.legacyUnassignedCount, 1);

  const today = todayIso();

  // Incompatible unit rejection (liters on mass-based napier_co4)
  const badUnit = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 10,
      unit: 'liters',
      recordedDate: today,
      idempotencyKey: 'fi2_bad_unit_1',
    }),
  });
  assert.equal(badUnit.status, 400);

  // Future date & negative quantity -> 400
  const futureRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 10,
      unit: 'kg',
      recordedDate: '2099-01-01',
      idempotencyKey: 'fi2_future_1',
    }),
  });
  assert.equal(futureRes.status, 400);

  const negRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: -5,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi2_neg_1',
    }),
  });
  assert.equal(negRes.status, 400);

  // Cross-user access -> 404
  const crossRes = await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossRes.status, 404);
});

test('2. First addition, additive balance, opening-stock guard, grams/ml conversion, idempotency, concurrency, isolation, and thresholds', async () => {
  const today = todayIso();

  // First stock addition (opening_stock: 20 kg)
  const add1 = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'opening_stock',
      quantity: 20,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi2_open_1',
    }),
  });
  assert.equal(add1.status, 201);
  const d1 = await add1.json();
  assert.equal(d1.item.quantity, 20);
  assert.equal(d1.movement.balanceBefore, 0);
  assert.equal(d1.movement.balanceAfter, 20);

  // Duplicate opening_stock on existing balance -> 409
  const dupOpen = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'opening_stock',
      quantity: 10,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi2_open_2',
    }),
  });
  assert.equal(dupOpen.status, 409);

  // Purchased addition: 50 kg @ ₹4/kg = ₹200 -> updated 70 kg
  const add2Payload = {
    farmId: farm1Id,
    ingredientId: 'napier_co4',
    stockSource: 'purchased',
    quantity: 50,
    unit: 'kg',
    pricePerUnit: 4,
    supplier: 'Sri Feeds',
    recordedDate: today,
    idempotencyKey: 'fi2_purch_1',
  };
  const add2 = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(add2Payload),
  });
  assert.equal(add2.status, 201);
  const d2 = await add2.json();
  assert.equal(d2.item.quantity, 70);
  assert.equal(d2.movement.totalPurchaseCost, 200);

  // Idempotent retry -> 200 idempotentHit, balance stays 70 kg
  const retry = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(add2Payload),
  });
  assert.equal(retry.status, 200);
  const retryData = await retry.json();
  assert.equal(retryData.idempotentHit, true);
  assert.equal(retryData.item.quantity, 70);

  // Conflicting payload with same idempotencyKey -> 409
  const conflict = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ ...add2Payload, quantity: 99 }),
  });
  assert.equal(conflict.status, 409);

  // Kilogram-to-gram conversion: 500 g -> +0.5 kg (70.5 kg)
  const addGram = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'own_farm',
      quantity: 500,
      unit: 'g',
      recordedDate: today,
      idempotencyKey: 'fi2_gram_1',
    }),
  });
  assert.equal(addGram.status, 201);
  const dGram = await addGram.json();
  assert.equal(dGram.item.quantity, 70.5);
  assert.equal(dGram.movement.totalPurchaseCost, null);

  // Concurrent additions: 10 kg + 15 kg -> final 95.5 kg
  const [c1, c2] = await Promise.all([
    fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        ingredientId: 'napier_co4',
        stockSource: 'own_farm',
        quantity: 10,
        unit: 'kg',
        recordedDate: today,
        idempotencyKey: 'fi2_conc_1',
      }),
    }),
    fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        ingredientId: 'napier_co4',
        stockSource: 'own_farm',
        quantity: 15,
        unit: 'kg',
        recordedDate: today,
        idempotencyKey: 'fi2_conc_2',
      }),
    }),
  ]);
  assert.equal(c1.status, 201);
  assert.equal(c2.status, 201);

  const detRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const det = await detRes.json();
  assert.equal(det.item.quantity, 95.5);

  // Cross-farm isolation: farm1b has 0 items
  const farmBRes = await fetch(`${baseUrl}/api/livestock/feed-inventory?farmId=${farm1bId}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const farmB = await farmBRes.json();
  assert.equal(farmB.items.length, 0);

  // Configure threshold = 100 kg -> low_stock; remove threshold -> in_stock
  const thSet = await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4/threshold`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, lowStockThreshold: 100, unit: 'kg' }),
  });
  assert.equal(thSet.status, 200);
  const thSetData = await thSet.json();
  assert.equal(thSetData.item.stockStatus, 'low_stock');

  const thClear = await fetch(`${baseUrl}/api/livestock/feed-inventory/napier_co4/threshold`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, lowStockThreshold: null }),
  });
  assert.equal(thClear.status, 200);
  const thClearData = await thClear.json();
  assert.equal(thClearData.item.stockStatus, 'in_stock');

  // Feed recommendation compatibility check
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'FI2-COW-1',
    name: 'Lakshmi',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  const recRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-recommendation?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(recRes.status, 200);
});
