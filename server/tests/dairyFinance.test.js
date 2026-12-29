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
const FeedStock = require('../models/FeedStock');
const FeedStockMovement = require('../models/FeedStockMovement');
const FeedUsageRecord = require('../models/FeedUsageRecord');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const FarmFinancePayment = require('../models/FarmFinancePayment');

const livestockRoutes = require('../routes/livestock');
const farmModulesRoutes = require('../routes/farmModules');
const { reconcileDairyFinance } = require('../services/livestock/dairyFinanceService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_dairy_finance_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_df';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
let cow1Id;
const farm1Id = 'farm_df_1';
const farm2Id = 'farm_df_2';

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function api(method, path, body, token = token1, expectRaw = false) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (expectRaw) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer: buf };
  }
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
  await Promise.all([
    Livestock.syncIndexes(),
    MilkProductionRecord.syncIndexes(),
    MilkAllocation.syncIndexes(),
    MilkSale.syncIndexes(),
    FeedStock.syncIndexes(),
    FeedStockMovement.syncIndexes(),
    FeedUsageRecord.syncIndexes(),
    FarmFinanceEntry.syncIndexes(),
    FarmFinancePayment.syncIndexes(),
  ]);
  await Promise.all([
    FarmFinancePayment.deleteMany({}),
    FarmFinanceEntry.deleteMany({}),
    MilkSale.deleteMany({}),
    MilkAllocation.deleteMany({}),
    MilkProductionRecord.deleteMany({}),
    FeedUsageRecord.deleteMany({}),
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['df_1@example.com', 'df_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'DF Farmer 1', phone: '9999970001', email: 'df_1@example.com', password: 'pw1' },
    { name: 'DF Farmer 2', phone: '9999970002', email: 'df_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'DF Farm 1', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'DF Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'DF-KG001',
    name: 'Lakshmi',
    category: 'Cow',
    animalType: 'Cow',
    breed: 'Jersey',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    ageMonths: 48,
    healthStatus: 'Healthy',
  });
  cow1Id = cow._id.toString();

  // Seed a crop finance entry on farm1Id to verify enterpriseType isolation
  await FarmFinanceEntry.create({
    userId: user1Id,
    farmId: farm1Id,
    enterpriseType: 'crop',
    type: 'expense',
    category: 'fertilizer',
    amountInr: 4000,
    totalAmountPaise: 400000,
    settledAmountPaise: 400000,
    outstandingAmountPaise: 0,
    description: 'Turmeric NPK fertilizer',
    date: todayIso(),
    transactionDate: todayIso(),
  });

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);
  app.use('/api/farms/:farmId', farmModulesRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('1. End-to-end dairy finance lifecycle: milk sale, feed purchase, usage non-duplication, vet, manure & summary', async () => {
  const today = todayIso();

  // 1a. Record 20 L morning milk production for Lakshmi so 16 L can be sold
  const milkRes = await api('POST', '/api/livestock/milk-production', {
    farmId: farm1Id,
    cattleId: cow1Id,
    recordingDate: today,
    session: 'Morning',
    quantityLiters: 20,
    idempotencyKey: 'df-milk-1',
  });
  assert.equal(milkRes.status, 201, JSON.stringify(milkRes.json));

  // 1b. Sell 16 L @ ₹50 = ₹800, partial ₹500 received, ₹300 pending
  const saleRes = await api('POST', '/api/livestock/milk-sales', {
    farmId: farm1Id,
    saleDate: today,
    buyerType: 'aavin_coop',
    buyerName: 'Aavin Society',
    quantityLiters: 16,
    pricePerLiterINR: 50,
    paymentStatus: 'partial',
    receivedAmountINR: 500,
    paymentMethod: 'upi',
    idempotencyKey: 'df-sale-1',
  });
  assert.equal(saleRes.status, 201, JSON.stringify(saleRes.json));
  assert.equal(saleRes.json.sale.totalAmountINR, 800);
  assert.equal(saleRes.json.sale.pendingAmountINR, 300);

  // 1c. Receive remaining ₹300 via milk-sales payment endpoint
  const payMilkRes = await api(
    'POST',
    `/api/livestock/milk-sales/${saleRes.json.sale.saleId}/payments`,
    {
      farmId: farm1Id,
      amountINR: 300,
      paymentDate: today,
      paymentMethod: 'bank',
      idempotencyKey: 'df-pay-milk-rem',
    }
  );
  assert.equal(payMilkRes.status, 200, JSON.stringify(payMilkRes.json));
  assert.equal(payMilkRes.json.sale.pendingAmountINR, 0);

  // 1d. Record feed purchase: 50 kg @ ₹25 = ₹1,250, unpaid (₹0 paid, ₹1,250 payable) or partial
  const stockRes = await api('POST', '/api/livestock/feed-inventory/stock-additions', {
    farmId: farm1Id,
    ingredientId: 'rice_bran',
    stockSource: 'purchased',
    quantity: 50,
    unit: 'kg',
    pricePerUnit: 25,
    priceBasisUnit: 'kg',
    supplier: 'Erode Agro Feeds',
    paymentStatus: 'pending',
    paymentMethod: 'cash',
    recordedDate: today,
    idempotencyKey: 'df-feed-buy-1',
  });
  assert.equal(stockRes.status, 201, JSON.stringify(stockRes.json));

  // Verify payables list includes ₹1,250 feed purchase
  const payablesRes = await api('GET', `/api/livestock/dairy-finance/payables?farmId=${farm1Id}`);
  assert.equal(payablesRes.status, 200);
  const feedTx = payablesRes.json.payables.find((t) => t.sourceModule === 'livestock_feed_inventory');
  assert.ok(feedTx, 'Expected feed purchase transaction in payables');
  assert.equal(feedTx.totalAmountInr, 1250);
  assert.equal(feedTx.settledAmountInr, 0);
  assert.equal(feedTx.outstandingAmountInr, 1250);

  // Pay ₹750 partial first
  const payFeed1Res = await api(
    'POST',
    `/api/livestock/dairy-finance/transactions/${feedTx.id}/payments`,
    {
      farmId: farm1Id,
      amountInr: 750,
      paymentDate: today,
      paymentMethod: 'cash',
      idempotencyKey: 'df-pay-feed-part',
    }
  );
  assert.equal(payFeed1Res.status, 201, JSON.stringify(payFeed1Res.json));
  assert.equal(payFeed1Res.json.transaction.outstandingAmountInr, 500);

  // 1e. Record 10 kg feed usage -> MUST NOT create duplicate FarmFinanceEntry
  const beforeCount = await FarmFinanceEntry.countDocuments({ userId: user1Id, farmId: farm1Id, enterpriseType: 'dairy' });
  const usageRes = await api('POST', '/api/livestock/feed-inventory/usage', {
    farmId: farm1Id,
    recipientType: 'individual',
    cattleIds: [cow1Id],
    ingredients: [{ ingredientId: 'rice_bran', quantity: 10, unit: 'kg' }],
    feedingDate: today,
    feedingTime: '07:00',
    feedingSession: 'Morning',
    idempotencyKey: 'df-feed-use-1',
  });
  assert.equal(usageRes.status, 201, JSON.stringify(usageRes.json));
  const afterCount = await FarmFinanceEntry.countDocuments({ userId: user1Id, farmId: farm1Id, enterpriseType: 'dairy' });
  assert.equal(afterCount, beforeCount, 'Feed usage must not duplicate purchase expense');

  // 1f. Pay remaining ₹500 for feed purchase
  const payFeedRes = await api(
    'POST',
    `/api/livestock/dairy-finance/transactions/${feedTx.id}/payments`,
    {
      farmId: farm1Id,
      amountInr: 500,
      paymentDate: today,
      paymentMethod: 'upi',
      idempotencyKey: 'df-pay-feed-rem',
    }
  );
  assert.equal(payFeedRes.status, 201, JSON.stringify(payFeedRes.json));
  assert.equal(payFeedRes.json.transaction.outstandingAmountInr, 0);
  assert.equal(payFeedRes.json.transaction.paymentStatus, 'paid');

  // 1g. Record veterinary consultation ₹300 (paid)
  const vetRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'veterinary',
    title: 'Veterinary Consultation',
    partyName: 'Dr. Murugan Vet Clinic',
    totalAmountInr: 300,
    settledAmountInr: 300,
    date: today,
    paymentStatus: 'paid',
    paymentMethod: 'cash',
    recipientScope: 'individual',
    cattleId: cow1Id,
    idempotencyKey: 'df-vet-1',
  });
  assert.equal(vetRes.status, 201, JSON.stringify(vetRes.json));

  // 1h. Record manure sale ₹200 (received)
  const manureRes = await api('POST', '/api/livestock/dairy-finance/income', {
    farmId: farm1Id,
    category: 'manure_sales',
    title: 'Compost Manure Sale',
    partyName: 'Local Organic Farm',
    totalAmountInr: 200,
    settledAmountInr: 200,
    date: today,
    paymentStatus: 'received',
    paymentMethod: 'cash',
    idempotencyKey: 'df-manure-1',
  });
  assert.equal(manureRes.status, 201, JSON.stringify(manureRes.json));

  // 1i. Verify Summary: Income ₹1,000, Expenses ₹1,550, Net -₹550, Receivables ₹0, Payables ₹0
  const sumRes = await api('GET', `/api/livestock/dairy-finance/summary?farmId=${farm1Id}`);
  assert.equal(sumRes.status, 200);
  assert.equal(sumRes.json.summary.totalIncomeDueInr, 1000);
  assert.equal(sumRes.json.summary.incomeReceivedInr, 1000);
  assert.equal(sumRes.json.summary.totalExpensesDueInr, 1550);
  assert.equal(sumRes.json.summary.expensesPaidInr, 1550);
  assert.equal(sumRes.json.summary.netCashSurplusInr, -550);
  assert.equal(sumRes.json.summary.outstandingReceivablesInr, 0);
  assert.equal(sumRes.json.summary.outstandingPayablesInr, 0);
});

test('2. Idempotency replay & payload mismatch protection', async () => {
  const today = todayIso();
  const payload = {
    farmId: farm1Id,
    category: 'other_income',
    title: 'Dairy Training Stipend',
    partyName: 'Agri Dept',
    totalAmountInr: 500,
    settledAmountInr: 500,
    date: today,
    paymentStatus: 'received',
    paymentMethod: 'bank',
    idempotencyKey: 'df-idem-test-1',
  };
  const first = await api('POST', '/api/livestock/dairy-finance/income', payload);
  assert.equal(first.status, 201);

  const replay = await api('POST', '/api/livestock/dairy-finance/income', payload);
  assert.equal(replay.status, 200);
  assert.equal(replay.json.transaction.id, first.json.transaction.id);

  const conflict = await api('POST', '/api/livestock/dairy-finance/income', {
    ...payload,
    totalAmountInr: 650,
    settledAmountInr: 650,
  });
  assert.equal(conflict.status, 409);

  // Void this extra test entry so later tests stay clean
  const voidRes = await api(
    'POST',
    `/api/livestock/dairy-finance/transactions/${first.json.transaction.id}/void`,
    { farmId: farm1Id, reason: 'Cleanup test entry' }
  );
  assert.equal(voidRes.status, 200);
});

test('3. Concurrent overpayment protection with per-transaction mutex', async () => {
  const today = todayIso();
  const createRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'labour',
    title: 'Shed Cleaning Labour',
    partyName: 'Raju',
    totalAmountInr: 300,
    settledAmountInr: 0,
    date: today,
    paymentStatus: 'unpaid',
    idempotencyKey: 'df-conc-exp-1',
  });
  assert.equal(createRes.status, 201);
  const txId = createRes.json.transaction.id;

  const [p1, p2] = await Promise.all([
    api('POST', `/api/livestock/dairy-finance/transactions/${txId}/payments`, {
      farmId: farm1Id,
      amountInr: 200,
      paymentDate: today,
      paymentMethod: 'cash',
      idempotencyKey: 'df-conc-pay-1',
    }),
    api('POST', `/api/livestock/dairy-finance/transactions/${txId}/payments`, {
      farmId: farm1Id,
      amountInr: 200,
      paymentDate: today,
      paymentMethod: 'cash',
      idempotencyKey: 'df-conc-pay-2',
    }),
  ]);

  const statuses = [p1.status, p2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409], `Expected one 201 and one 409, got ${JSON.stringify([p1.json, p2.json])}`);

  const detail = await api('GET', `/api/livestock/dairy-finance/transactions/${txId}?farmId=${farm1Id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.json.transaction.settledAmountInr, 200);
  assert.equal(detail.json.transaction.outstandingAmountInr, 100);

  // Void to restore ₹1,000 / ₹1,550 baseline
  await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/void`, {
    farmId: farm1Id,
    reason: 'Cleanup concurrency test',
  });
});

test('4. Source-linked protection, manual correction, and void exclusion', async () => {
  const today = todayIso();
  const listRes = await api('GET', `/api/livestock/dairy-finance/transactions?farmId=${farm1Id}`);
  assert.equal(listRes.status, 200);
  const milkTx = listRes.json.transactions.find((t) => t.sourceModule === 'livestock_milk_sale');
  assert.ok(milkTx);

  // Editing or voiding source-linked entry must return 409
  const patchLinked = await api(
    'PATCH',
    `/api/livestock/dairy-finance/transactions/${milkTx.id}`,
    { farmId: farm1Id, title: 'Tampered Milk Sale' }
  );
  assert.equal(patchLinked.status, 409);

  const voidLinked = await api(
    'POST',
    `/api/livestock/dairy-finance/transactions/${milkTx.id}/void`,
    { farmId: farm1Id, reason: 'Try voiding source-linked' }
  );
  assert.equal(voidLinked.status, 409);

  // Create manual expense, correct it, verify audit trail, then void
  const manualRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'water_electricity',
    title: 'Borewell Pump Electricity',
    partyName: 'TANGEDCO',
    totalAmountInr: 450,
    settledAmountInr: 450,
    date: today,
    paymentStatus: 'paid',
    paymentMethod: 'upi',
    idempotencyKey: 'df-manual-corr-1',
  });
  assert.equal(manualRes.status, 201);
  const txId = manualRes.json.transaction.id;

  const patchRes = await api('PATCH', `/api/livestock/dairy-finance/transactions/${txId}`, {
    farmId: farm1Id,
    totalAmountInr: 480,
    settledAmountInr: 480,
    reason: 'Corrected meter reading charge',
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.json.transaction.totalAmountInr, 480);
  assert.equal(patchRes.json.transaction.correctionHistory.length, 1);

  const voidRes = await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/void`, {
    farmId: farm1Id,
    reason: 'Duplicate bill',
  });
  assert.equal(voidRes.status, 200);
  assert.equal(voidRes.json.transaction.recordStatus, 'voided');

  // Voided transaction must be excluded from summary
  const sumRes = await api('GET', `/api/livestock/dairy-finance/summary?farmId=${farm1Id}`);
  assert.equal(sumRes.json.summary.totalExpensesDueInr, 1550);
});

test('5. CSV formula-injection sanitization and PDF export validation', async () => {
  const today = todayIso();
  const formulaRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'other_expenses',
    title: "=cmd|'/C calc'!A0",
    partyName: '+SUM(1,2)',
    totalAmountInr: 10,
    settledAmountInr: 10,
    date: today,
    paymentStatus: 'paid',
    paymentMethod: 'cash',
    idempotencyKey: 'df-csv-formula-1',
  });
  assert.equal(formulaRes.status, 201);

  const csvOut = await api(
    'GET',
    `/api/livestock/dairy-finance/reports/export?farmId=${farm1Id}&format=csv&reportType=complete`,
    undefined,
    token1,
    true
  );
  assert.equal(csvOut.status, 200);
  const csvText = csvOut.buffer.toString('utf8');
  assert.ok(csvText.includes("'=cmd|'/C calc'!A0"), 'CSV must prefix = formula with single quote');
  assert.ok(csvText.includes("'+SUM(1,2)"), 'CSV must prefix + formula with single quote');

  const pdfOut = await api(
    'GET',
    `/api/livestock/dairy-finance/reports/export?farmId=${farm1Id}&format=pdf&reportType=complete`,
    undefined,
    token1,
    true
  );
  assert.equal(pdfOut.status, 200);
  assert.ok(pdfOut.buffer.toString('latin1').startsWith('%PDF-1.'), 'PDF export must start with %PDF-1.');

  await api('POST', `/api/livestock/dairy-finance/transactions/${formulaRes.json.transaction.id}/void`, {
    farmId: farm1Id,
    reason: 'Cleanup CSV test',
  });
});

test('6. Crash-recovery reconciliation restores interrupted payment balance without duplicates', async () => {
  const today = todayIso();
  const createRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'shed_maintenance',
    title: 'Shed Roof Repair',
    partyName: 'Muthu',
    totalAmountInr: 500,
    settledAmountInr: 0,
    date: today,
    paymentStatus: 'unpaid',
    idempotencyKey: 'df-crash-rec-exp',
  });
  assert.equal(createRes.status, 201);
  const txId = createRes.json.transaction.id;

  // Simulate crash after FarmFinancePayment.create before FarmFinanceEntry balance update
  const payRes = await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/payments`, {
    farmId: farm1Id,
    amountInr: 200,
    paymentDate: today,
    paymentMethod: 'cash',
    idempotencyKey: 'df-crash-rec-pay',
    __simulateBalanceFailure: true,
  });
  assert.equal(payRes.status, 201);

  const stale = await FarmFinanceEntry.findOne({ entryId: txId, userId: user1Id, farmId: farm1Id }).lean();
  assert.equal(stale.settledAmountPaise, 0);
  assert.equal(stale.outstandingAmountPaise, 50000);

  const recSummary = await reconcileDairyFinance({ userId: user1Id, farmId: farm1Id });
  assert.ok(recSummary.reconciled >= 1, JSON.stringify(recSummary));

  const healed = await FarmFinanceEntry.findOne({ entryId: txId, userId: user1Id, farmId: farm1Id }).lean();
  assert.equal(healed.settledAmountPaise, 20000);
  assert.equal(healed.outstandingAmountPaise, 30000);
  assert.equal(healed.dairyPaymentStatus, 'partially_paid');

  // Running reconciliation again must be idempotent
  const recAgain = await reconcileDairyFinance({ userId: user1Id, farmId: farm1Id });
  assert.equal(recAgain.reconciled, 0);

  await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/void`, {
    farmId: farm1Id,
    reason: 'Cleanup crash recovery test',
  });
});

test('7. Enterprise isolation (crop vs dairy) and cross-user isolation', async () => {
  const cropRes = await api('GET', `/api/farms/${farm1Id}/finances?enterpriseType=crop`);
  assert.equal(cropRes.status, 200);
  assert.equal(cropRes.json.entries.length, 1);
  assert.equal(cropRes.json.entries[0].enterpriseType, 'crop');

  const dairyRes = await api('GET', `/api/farms/${farm1Id}/finances?enterpriseType=dairy`);
  assert.equal(dairyRes.status, 200);
  assert.ok(dairyRes.json.entries.length >= 4);
  assert.ok(dairyRes.json.entries.every((e) => e.enterpriseType === 'dairy'));

  // Cross-user access must fail
  const crossUserRes = await api('GET', `/api/livestock/dairy-finance/summary?farmId=${farm1Id}`, undefined, token2);
  assert.ok([403, 404].includes(crossUserRes.status), `Expected 403/404, got ${crossUserRes.status}`);
});
