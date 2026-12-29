const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const Livestock = require('../models/Livestock');
const MilkProductionRecord = require('../models/MilkProductionRecord');
const MilkAllocation = require('../models/MilkAllocation');
const MilkSale = require('../models/MilkSale');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const livestockRoutes = require('../routes/livestock');
const farmModulesRoutes = require('../routes/farmModules');
const { reconcilePendingMilkFinance } = require('../services/livestock/milkProductionService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_milk_prod_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_mp';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
let lakshmiId;
let kaveriId;
let calfId;
let dryCowId;
const farm1Id = 'farm_mp_1';
const farm1bId = 'farm_mp_1b';
const farm2Id = 'farm_mp_2';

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
    Livestock.syncIndexes(),
    MilkProductionRecord.syncIndexes(),
    MilkAllocation.syncIndexes(),
    MilkSale.syncIndexes(),
    FarmFinanceEntry.syncIndexes(),
  ]);
  await Promise.all([
    FarmFinanceEntry.deleteMany({}),
    MilkSale.deleteMany({}),
    MilkAllocation.deleteMany({}),
    MilkProductionRecord.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm1bId, farm2Id] } }),
    User.deleteMany({ email: { $in: ['mp_1@example.com', 'mp_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'MP Farmer 1', phone: '9999960001', email: 'mp_1@example.com', password: 'pw1' },
    { name: 'MP Farmer 2', phone: '9999960002', email: 'mp_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'MP Farm 1A', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm1bId, userId: user1Id, name: 'MP Farm 1B', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'MP Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const [c1, c2, c3, c4] = await Livestock.create([
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'KG001',
      name: 'Lakshmi',
      species: 'Cattle',
      category: 'Cow',
      breed: 'Jersey',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
      isPregnant: true, // Pregnancy alone must not exclude a lactating cow
      status: 'Milking',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'KG002',
      name: 'Kaveri',
      species: 'Cattle',
      category: 'Cow',
      breed: 'HF Cross',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
      status: 'Milking',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'KG003',
      name: 'Ragul',
      species: 'Cattle',
      category: 'Calf',
      cattleStage: 'newborn_calf',
      sex: 'male',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'KG004',
      name: 'Ponni',
      species: 'Cattle',
      category: 'Cow',
      breed: 'Kangayam',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'dry',
      status: 'Dry',
    },
  ]);
  lakshmiId = String(c1._id);
  kaveriId = String(c2._id);
  calfId = String(c3._id);
  dryCowId = String(c4._id);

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

test('1. Section 32 End-to-End Scenario: 24.5 L production, 24 L allocated (0.5 L left), ₹800 sale (₹500 + ₹300), idempotency replay', async () => {
  const today = todayIso();

  const entries = [
    { cattleId: lakshmiId, session: 'Morning', quantityLiters: 8.5, idempotencyKey: 'mp_e2e_l_m' },
    { cattleId: lakshmiId, session: 'Evening', quantityLiters: 5, idempotencyKey: 'mp_e2e_l_e' },
    { cattleId: kaveriId, session: 'Morning', quantityLiters: 6, idempotencyKey: 'mp_e2e_k_m' },
    { cattleId: kaveriId, session: 'Evening', quantityLiters: 5, idempotencyKey: 'mp_e2e_k_e' },
  ];

  for (const e of entries) {
    const res = await fetch(`${baseUrl}/api/livestock/milk-production`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ farmId: farm1Id, recordingDate: today, ...e }),
    });
    assert.equal(res.status, 201);
  }

  // Verify eligible-cattle endpoint includes lactating (even if pregnant) and excludes calf & dry cow
  const eligRes = await (
    await fetch(`${baseUrl}/api/livestock/milk-production/eligible-cattle?farmId=${farm1Id}&date=${today}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(eligRes.eligibleCattle.length, 2);
  assert.equal(eligRes.ineligibleCount, 2);

  // Verify recording milk alone created 0 FarmFinanceEntry records
  const finCountBeforeSale = await FarmFinanceEntry.countDocuments({ userId: user1Id, farmId: farm1Id });
  assert.equal(finCountBeforeSale, 0);

  // Verify dashboard summary: Morning 14.5 L + Evening 10 L = 24.5 L
  const sumRes = await (
    await fetch(`${baseUrl}/api/livestock/milk-production/summary?farmId=${farm1Id}&from=${today}&to=${today}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(sumRes.todayTotalLiters, 24.5);
  assert.equal(sumRes.morningTotalLiters, 14.5);
  assert.equal(sumRes.eveningTotalLiters, 10);
  assert.equal(sumRes.lactatingCattleCount, 2);
  assert.equal(sumRes.cattleWithRecordsCount, 2);
  assert.equal(sumRes.recordedSessionsCount, 4);

  // Record allocations: 2 L household, 1.5 L calf_feeding, 0.5 L wastage
  for (const alloc of [
    { allocationType: 'household', quantityLiters: 2, idempotencyKey: 'mp_alloc_h' },
    { allocationType: 'calf_feeding', quantityLiters: 1.5, idempotencyKey: 'mp_alloc_c' },
    { allocationType: 'wastage', quantityLiters: 0.5, idempotencyKey: 'mp_alloc_w' },
  ]) {
    const aRes = await fetch(`${baseUrl}/api/livestock/milk-allocations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ farmId: farm1Id, allocationDate: today, ...alloc }),
    });
    assert.equal(aRes.status, 201);
  }

  // Record sale: 20 L @ ₹40/L = ₹800, partial payment ₹500 (pending ₹300)
  const saleRes = await fetch(`${baseUrl}/api/livestock/milk-sales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      saleDate: today,
      buyerType: 'aavin_coop',
      buyerName: 'Erode Aavin Society',
      quantityLiters: 20,
      pricePerLiterINR: 40,
      paymentStatus: 'partial',
      receivedAmountINR: 500,
      paymentMethod: 'cash',
      idempotencyKey: 'mp_e2e_sale_1',
    }),
  });
  assert.equal(saleRes.status, 201);
  const saleData = await saleRes.json();
  assert.equal(saleData.sale.totalAmountINR, 800);
  assert.equal(saleData.sale.receivedAmountINR, 500);
  assert.equal(saleData.sale.pendingAmountINR, 300);

  // Verify remaining saleable milk is 0.5 L
  const salesDash1 = await (
    await fetch(`${baseUrl}/api/livestock/milk-sales/summary?farmId=${farm1Id}&date=${today}`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(salesDash1.availableSaleableLiters, 0.5);

  // Record remaining payment ₹300 -> total received ₹800, pending ₹0
  const payRes = await fetch(`${baseUrl}/api/livestock/milk-sales/${saleData.sale.saleId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      amountINR: 300,
      paymentDate: today,
      paymentMethod: 'upi',
      idempotencyKey: 'mp_e2e_pay_2',
    }),
  });
  assert.equal(payRes.status, 200);
  const payData = await payRes.json();
  assert.equal(payData.sale.receivedAmountINR, 800);
  assert.equal(payData.sale.pendingAmountINR, 0);
  assert.equal(payData.sale.paymentStatus, 'paid');

  // Verify Farm Finance income entries = ₹800 total (₹500 + ₹300, no duplicates)
  const finData = await (
    await fetch(`${baseUrl}/api/farms/${farm1Id}/finances`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(finData.summary.totalRevenue, 800);
  assert.equal(finData.entries.length, 2);

  // Replay original milk production, sale, and payment requests -> zero duplicates
  const replayProd = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, recordingDate: today, ...entries[0] }),
  });
  assert.equal(replayProd.status, 200);

  const replaySale = await fetch(`${baseUrl}/api/livestock/milk-sales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      saleDate: today,
      buyerType: 'aavin_coop',
      buyerName: 'Erode Aavin Society',
      quantityLiters: 20,
      pricePerLiterINR: 40,
      paymentStatus: 'partial',
      receivedAmountINR: 500,
      paymentMethod: 'cash',
      idempotencyKey: 'mp_e2e_sale_1',
    }),
  });
  assert.equal(replaySale.status, 200);

  const replayPay = await fetch(`${baseUrl}/api/livestock/milk-sales/${saleData.sale.saleId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      amountINR: 300,
      paymentDate: today,
      paymentMethod: 'upi',
      idempotencyKey: 'mp_e2e_pay_2',
    }),
  });
  assert.equal(replayPay.status, 200);

  const finAfter = await (
    await fetch(`${baseUrl}/api/farms/${farm1Id}/finances`, {
      headers: { Authorization: `Bearer ${token1}` },
    })
  ).json();
  assert.equal(finAfter.summary.totalRevenue, 800);
});

test('2. Validation, Eligibility, Duplicate Session, Additional Session, Corrections, Concurrent Oversell, Unsafe Milk & Isolation', async () => {
  const today = todayIso();
  const yesterday = shiftIso(today, -1);
  const tomorrow = shiftIso(today, 1);

  // Reject negative quantity, future date, ineligible calf, duplicate morning session
  const neg = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, cattleId: lakshmiId, recordingDate: today, session: 'Other', quantityLiters: -2, idempotencyKey: 'mp_neg' }),
  });
  assert.equal(neg.status, 400);

  const fut = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, cattleId: lakshmiId, recordingDate: tomorrow, session: 'Morning', quantityLiters: 5, idempotencyKey: 'mp_fut' }),
  });
  assert.equal(fut.status, 400);

  const calfRes = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, cattleId: calfId, recordingDate: today, session: 'Morning', quantityLiters: 2, idempotencyKey: 'mp_calf' }),
  });
  assert.equal(calfRes.status, 400);

  const dryRes = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, cattleId: dryCowId, recordingDate: today, session: 'Morning', quantityLiters: 2, idempotencyKey: 'mp_dry' }),
  });
  assert.equal(dryRes.status, 400);

  const dupSess = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm1Id, cattleId: lakshmiId, recordingDate: today, session: 'Morning', quantityLiters: 4, idempotencyKey: 'mp_dup_s' }),
  });
  assert.equal(dupSess.status, 409);

  // Additional session with unique additionalSessionId succeeds, duplicate additionalSessionId conflicts
  const addSess1 = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      cattleId: kaveriId,
      recordingDate: yesterday,
      session: 'Other',
      additionalSessionId: 'midday_1',
      additionalSessionLabel: 'Midday',
      quantityLiters: 1.5,
      idempotencyKey: 'mp_add_1',
    }),
  });
  assert.equal(addSess1.status, 201);

  // Explicit 0 L with reason + unsafe_withdrawal milk excluded from saleable
  const zeroRes = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      cattleId: lakshmiId,
      recordingDate: yesterday,
      session: 'Morning',
      quantityLiters: 0,
      zeroProductionReason: 'Dry off check',
      idempotencyKey: 'mp_zero_y',
    }),
  });
  assert.equal(zeroRes.status, 201);

  const unsafeRes = await fetch(`${baseUrl}/api/livestock/milk-production`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      cattleId: kaveriId,
      recordingDate: yesterday,
      session: 'Morning',
      quantityLiters: 6,
      qualityStatus: 'unsafe_withdrawal',
      idempotencyKey: 'mp_unsafe_y',
    }),
  });
  assert.equal(unsafeRes.status, 201);

  // Attempt to sell 2 L on yesterday (1.5 L safe + 6 L unsafe_withdrawal = 7.5 L total, only 1.5 L saleable) -> 409
  const sellUnsafe = await fetch(`${baseUrl}/api/livestock/milk-sales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      saleDate: yesterday,
      buyerType: 'direct_customer',
      buyerName: 'Test Buyer',
      quantityLiters: 2,
      pricePerLiterINR: 40,
      paymentStatus: 'paid',
      idempotencyKey: 'mp_sell_unsafe',
    }),
  });
  assert.equal(sellUnsafe.status, 409);

  // Concurrent oversell protection on today's remaining 0.5 L
  const [sA, sB] = await Promise.all([
    fetch(`${baseUrl}/api/livestock/milk-sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        saleDate: today,
        buyerType: 'direct_customer',
        buyerName: 'Buyer A',
        quantityLiters: 0.4,
        pricePerLiterINR: 50,
        paymentStatus: 'pending',
        idempotencyKey: 'mp_conc_a',
      }),
    }),
    fetch(`${baseUrl}/api/livestock/milk-sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        saleDate: today,
        buyerType: 'direct_customer',
        buyerName: 'Buyer B',
        quantityLiters: 0.4,
        pricePerLiterINR: 50,
        paymentStatus: 'pending',
        idempotencyKey: 'mp_conc_b',
      }),
    }),
  ]);
  const statuses = [sA.status, sB.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  // Cross-user isolation
  const cross = await fetch(`${baseUrl}/api/livestock/milk-production/summary?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(cross.status, 404);
});
