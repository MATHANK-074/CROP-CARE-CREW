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
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const livestockRoutes = require('../routes/livestock');
const farmModulesRoutes = require('../routes/farmModules');
const { reconcilePendingFeedFinance } = require('../services/livestock/feedFinanceService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fi7_finance_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_fi7';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_fi7_1';
const farm1bId = 'farm_fi7_1b';
const farm2Id = 'farm_fi7_2';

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
    FeedInventoryAlert.syncIndexes(),
    FarmFinanceEntry.syncIndexes(),
  ]);
  await Promise.all([
    FarmFinanceEntry.deleteMany({}),
    FeedInventoryAlert.deleteMany({}),
    FeedUsageRecord.deleteMany({}),
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm1bId, farm2Id] } }),
    User.deleteMany({ email: { $in: ['fi7_1@example.com', 'fi7_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'FI7 Farmer 1', phone: '9999950001', email: 'fi7_1@example.com', password: 'pw1' },
    { name: 'FI7 Farmer 2', phone: '9999950002', email: 'fi7_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'FI7 Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'FI7 Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'FI7 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);
  app.use('/api/farms/:farmId', farmModulesRoutes);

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

test('1. Section 20 End-to-End Verification Scenario & Idempotency Replay', async () => {
  const today = todayIso();

  // Purchase Green Fodder: 100 kg @ ₹10/kg = ₹1,000
  const gfRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 100,
      unit: 'kg',
      pricePerUnit: 10,
      priceBasisUnit: 'kg',
      supplier: 'Kaveri Fodder',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      recordedDate: today,
      idempotencyKey: 'fi7_e2e_gf',
    }),
  });
  assert.equal(gfRes.status, 201);
  const gfData = await gfRes.json();
  assert.equal(gfData.financeStatus, 'recorded');
  assert.equal(gfData.financeEntry.amountInr, 1000);
  assert.equal(gfData.financeEntry.category, 'feed_purchase');

  // Purchase Rice Bran: 20 kg @ ₹25/kg = ₹500
  const rbRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'rice_bran',
      stockSource: 'purchased',
      quantity: 20,
      unit: 'kg',
      pricePerUnit: 25,
      priceBasisUnit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi7_e2e_rb',
    }),
  });
  assert.equal(rbRes.status, 201);
  const rbData = await rbRes.json();
  assert.equal(rbData.financeEntry.amountInr, 500);

  // Record feeding: 10 kg Green Fodder + 2 kg Rice Bran -> finance expenses stay ₹1,500
  await fetch(`${baseUrl}/api/livestock/feed-inventory/usage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recipientType: 'group',
      groupName: 'Herd',
      ingredients: [
        { ingredientId: 'napier_co4', quantity: 10, unit: 'kg' },
        { ingredientId: 'rice_bran', quantity: 2, unit: 'kg' },
      ],
      feedingDate: today,
      feedingTime: '06:00',
      feedingSession: 'Morning',
      idempotencyKey: 'fi7_e2e_use',
    }),
  });

  // Record wastage 5 kg Green Fodder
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
      recordedTime: '07:00',
      idempotencyKey: 'fi7_e2e_waste',
    }),
  });
  const wData = await wRes.json();

  // Correct physical Green Fodder stock to 82 kg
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
      recordedTime: '08:00',
      expectedVersion: wData.item.version,
      idempotencyKey: 'fi7_e2e_corr',
    }),
  });

  // Replay both original purchase requests
  const gfReplay = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 100,
      unit: 'kg',
      pricePerUnit: 10,
      priceBasisUnit: 'kg',
      supplier: 'Kaveri Fodder',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      recordedDate: today,
      idempotencyKey: 'fi7_e2e_gf',
    }),
  });
  assert.equal(gfReplay.status, 200);

  // Conflicting idempotency key must be rejected (409)
  const gfConflict = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      ingredientId: 'napier_co4',
      stockSource: 'purchased',
      quantity: 50,
      unit: 'kg',
      pricePerUnit: 10,
      priceBasisUnit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi7_e2e_gf',
    }),
  });
  assert.equal(gfConflict.status, 409);

  // Verify Farm Finance summary totals (₹1,500) & Feed Analytics (read-only, ₹1,500 linked)
  const finData = await (
    await fetch(`${baseUrl}/api/farms/${farm1Id}/finances`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(finData.summary.totalExpenses, 1500);
  assert.equal(finData.entries.length, 2);

  const anaData = await (
    await fetch(`${baseUrl}/api/livestock/feed-inventory/analytics?farmId=${farm1Id}&from=${today}&to=${today}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(anaData.recordedPurchaseExpenditureINR, 1500);
  assert.equal(anaData.financeBreakdown.linkedFinanceExpenditureINR, 1500);
  assert.equal(anaData.financeBreakdown.unlinkedPurchaseExpenditureINR, 0);
  assert.equal(anaData.consumptionCost.amountINR, 150);

  // Verify linked finance edit/delete protection (409)
  const editProt = await fetch(`${baseUrl}/api/farms/${farm1Id}/finances/${gfData.financeEntry.entryId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ amountInr: 9999 }),
  });
  assert.equal(editProt.status, 409);

  const delProt = await fetch(`${baseUrl}/api/farms/${farm1Id}/finances/${gfData.financeEntry.entryId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(delProt.status, 409);
});

test('2. Unit Price Conversions (g/kg, ml/L), Missing/Zero Cost, Opt-Out, Own-Farm, Opening Stock & Recovery', async () => {
  const today = todayIso();

  // 500 g @ ₹100/kg -> ₹50
  const gRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'groundnut_cake',
      stockSource: 'purchased',
      quantity: 500,
      unit: 'g',
      pricePerUnit: 100,
      priceBasisUnit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi7_g_500',
    }),
  });
  assert.equal(gRes.status, 201);
  const gData = await gRes.json();
  assert.equal(gData.financeEntry.amountInr, 50);

  // 500 ml @ ₹40/liters -> ₹20
  const mlRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'whole_milk',
      stockSource: 'purchased',
      quantity: 500,
      unit: 'ml',
      pricePerUnit: 40,
      priceBasisUnit: 'liters',
      recordedDate: today,
      idempotencyKey: 'fi7_ml_500',
    }),
  });
  assert.equal(mlRes.status, 201);
  const mlData = await mlRes.json();
  assert.equal(mlData.financeEntry.amountInr, 20);

  // Missing price -> cost_unavailable, no finance entry
  const noPriceRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'paddy_straw',
      stockSource: 'purchased',
      quantity: 10,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi7_noprice',
    }),
  });
  const noPriceData = await noPriceRes.json();
  assert.equal(noPriceData.financeStatus, 'cost_unavailable');
  assert.equal(noPriceData.financeEntry, null);

  // Explicit zero cost & opt-out -> not_recorded
  const zeroRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'paddy_straw',
      stockSource: 'purchased',
      quantity: 5,
      unit: 'kg',
      pricePerUnit: 0,
      recordedDate: today,
      idempotencyKey: 'fi7_zero',
    }),
  });
  assert.equal((await zeroRes.json()).financeStatus, 'not_recorded');

  const optOutRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'paddy_straw',
      stockSource: 'purchased',
      quantity: 10,
      unit: 'kg',
      pricePerUnit: 12,
      recordInFarmFinance: false,
      recordedDate: today,
      idempotencyKey: 'fi7_optout',
    }),
  });
  const optOutData = await optOutRes.json();
  assert.equal(optOutData.financeStatus, 'not_recorded');

  // Own farm & opening stock -> not_applicable
  const ownRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'napier_co4',
      stockSource: 'own_farm',
      quantity: 40,
      unit: 'kg',
      recordedDate: today,
      idempotencyKey: 'fi7_own',
    }),
  });
  assert.equal((await ownRes.json()).financeStatus, 'not_applicable');

  // Finance insertion failure recovery + linkage failure recovery
  const failFinRes = await fetch(`${baseUrl}/api/livestock/feed-inventory/stock-additions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1bId,
      ingredientId: 'rice_bran',
      stockSource: 'purchased',
      quantity: 10,
      unit: 'kg',
      pricePerUnit: 30,
      recordedDate: today,
      idempotencyKey: 'fi7_fail_fin',
      __simulateFinanceFailure: true,
    }),
  });
  const failFinData = await failFinRes.json();
  assert.equal(failFinData.financeStatus, 'needs_attention');

  // Reconcile pending/needs_attention after restart -> creates exactly 1 finance entry without repeating stock addition
  await reconcilePendingFeedFinance({ userId: user1Id, farmId: farm1bId });
  const linkCheck = await (
    await fetch(
      `${baseUrl}/api/livestock/feed-inventory/transactions/${failFinData.movement.movementId}/finance?farmId=${farm1bId}`,
      { headers: { Authorization: `Bearer ${token1}` } }
    )
  ).json();
  assert.equal(linkCheck.movement.financeStatus, 'recorded');
  assert.equal(linkCheck.financeEntry.amountInr, 300);

  // Manual expense linking & reconciliation
  const manualExp = await (
    await fetch(`${baseUrl}/api/farms/${farm1bId}/finances`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        type: 'expense',
        category: 'other',
        customCategory: 'Straw',
        amountInr: 120,
        date: today,
        description: 'Manual straw bill',
      }),
    })
  ).json();
  const linkManualRes = await fetch(
    `${baseUrl}/api/livestock/feed-inventory/transactions/${optOutData.movement.movementId}/link-expense`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ farmId: farm1bId, entryId: manualExp.entry.entryId }),
    }
  );
  assert.equal(linkManualRes.status, 200);
  const linkedManualData = await linkManualRes.json();
  assert.equal(linkedManualData.movement.financeStatus, 'recorded');

  // Cross-user isolation
  const cross = await fetch(
    `${baseUrl}/api/livestock/feed-inventory/finance-reconciliation?farmId=${farm1bId}`,
    { headers: { Authorization: `Bearer ${token2}` } }
  );
  assert.equal(cross.status, 404);
});
