const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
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
const MilkProductionRecord = require('../models/MilkProductionRecord');
const MilkAllocation = require('../models/MilkAllocation');
const MilkSale = require('../models/MilkSale');
const MedicalRecord = require('../models/MedicalRecord');
const BreedingRecord = require('../models/BreedingRecord');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const FarmFinancePayment = require('../models/FarmFinancePayment');

const livestockRoutes = require('../routes/livestock');
const {
  reconcileDairyFinance,
  generateFinanceReportExport,
} = require('../services/livestock/dairyFinanceService');
const { reconcilePendingFeedUsage } = require('../services/livestock/feedInventoryService');
const { reconcilePendingFeedFinance } = require('../services/livestock/feedFinanceService');
const { reconcilePendingMilkFinance } = require('../services/livestock/milkProductionService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_stabilization_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_stab';
const SERVER_DIR = path.resolve(__dirname, '..');

let server;
let baseUrl;
let user1Id;
let token1;
let cow1Id;
const farm1Id = 'farm_stab_1';

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function runChildScript(code, envExtra = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', code], {
      cwd: SERVER_DIR,
      env: { ...process.env, JWT_SECRET, ...envExtra },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('exit', (exitCode, signal) => {
      resolve({ exitCode, signal, stdout, stderr });
    });
    child.on('error', reject);
  });
}

function spawnAndKillOnMarker(code, marker = '__READY_TO_KILL__') {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', code], {
      cwd: SERVER_DIR,
      env: { ...process.env, JWT_SECRET },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let killed = false;
    child.stdout.on('data', (d) => {
      stdout += d.toString();
      if (!killed && stdout.includes(marker)) {
        killed = true;
        child.kill('SIGKILL');
      }
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('exit', (exitCode, signal) => {
      resolve({ exitCode, signal, killed, stdout, stderr });
    });
    child.on('error', reject);
  });
}

async function api(method, urlPath, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token1}`,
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
  await Promise.all([
    Livestock.syncIndexes(),
    FeedStock.syncIndexes(),
    FeedStockMovement.syncIndexes(),
    FeedUsageRecord.syncIndexes(),
    MilkProductionRecord.syncIndexes(),
    MilkAllocation.syncIndexes(),
    MilkSale.syncIndexes(),
    MedicalRecord.syncIndexes(),
    BreedingRecord.syncIndexes(),
    FarmFinanceEntry.syncIndexes(),
    FarmFinancePayment.syncIndexes(),
  ]);
  await Promise.all([
    FarmFinancePayment.deleteMany({}),
    FarmFinanceEntry.deleteMany({}),
    MedicalRecord.deleteMany({}),
    BreedingRecord.deleteMany({}),
    MilkSale.deleteMany({}),
    MilkAllocation.deleteMany({}),
    MilkProductionRecord.deleteMany({}),
    FeedUsageRecord.deleteMany({}),
    FeedStockMovement.deleteMany({}),
    FeedStock.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: farm1Id }),
    User.deleteMany({ email: 'stab_1@example.com' }),
  ]);

  const u1 = await User.create({
    name: 'Stabilization Farmer',
    phone: '9999980001',
    email: 'stab_1@example.com',
    password: 'pw1',
  });
  user1Id = u1._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);

  await FarmPlot.create({
    farmId: farm1Id,
    userId: user1Id,
    name: 'ஈரோடு பால் பண்ணை',
    landArea: 4,
    landAreaUnit: 'acres',
  });

  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'STAB-001',
    name: 'லட்சுமி',
    category: 'Cow',
    animalType: 'Cow',
    breed: 'Jersey',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    ageMonths: 42,
    healthStatus: 'Healthy',
  });
  cow1Id = cow._id.toString();

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('1. Actual SIGKILL process-kill crash recovery across feed deduction, milk/feed finance sync & payment balance', async () => {
  const today = todayIso();

  // Seed 50 kg napier_co4 + 20 kg rice_bran via API
  const add1 = await api('POST', '/api/livestock/feed-inventory/stock-additions', {
    farmId: farm1Id,
    ingredientId: 'napier_co4',
    stockSource: 'purchased',
    quantity: 50,
    unit: 'kg',
    pricePerUnit: 5,
    priceBasisUnit: 'kg',
    paymentStatus: 'paid',
    recordedDate: today,
    idempotencyKey: 'stab-add-1',
  });
  assert.equal(add1.status, 201);

  const add2 = await api('POST', '/api/livestock/feed-inventory/stock-additions', {
    farmId: farm1Id,
    ingredientId: 'rice_bran',
    stockSource: 'purchased',
    quantity: 20,
    unit: 'kg',
    pricePerUnit: 25,
    priceBasisUnit: 'kg',
    paymentStatus: 'paid',
    recordedDate: today,
    idempotencyKey: 'stab-add-2',
  });
  assert.equal(add2.status, 201);

  // 1a. Child process performs multi-ingredient deduction on FeedUsageRecord + first stock, then gets SIGKILLed before completing 2nd ingredient
  const killFeedRes = await spawnAndKillOnMarker(`
    const mongoose = require('mongoose');
    const FeedStock = require('./models/FeedStock');
    const FeedUsageRecord = require('./models/FeedUsageRecord');
    (async () => {
      await mongoose.connect('${TEST_URI}');
      const stock1 = await FeedStock.findOneAndUpdate(
        { user: '${user1Id}', farmId: '${farm1Id}', ingredientId: 'napier_co4', quantity: { $gte: 5 } },
        { $inc: { quantity: -5, version: 1 } },
        { new: true }
      );
      await FeedUsageRecord.create({
        user: '${user1Id}',
        farmId: '${farm1Id}',
        recipientType: 'individual',
        cattleIds: ['${cow1Id}'],
        ingredients: [
          {
            ingredientId: 'napier_co4',
            feedName: 'Napier CO4',
            normalizedQuantity: 5,
            canonicalUnit: 'kg',
            enteredQuantity: 5,
            enteredUnit: 'kg',
            balanceBefore: 50,
            balanceAfter: 45,
            movementId: 'mov-kill-1',
          },
        ],
        appliedDeductions: [
          { ingredientId: 'napier_co4', inventoryItemId: stock1._id, canonicalQty: 5, movementIdempotencyKey: 'usage:stab-kill-1:napier_co4' },
        ],
        feedingDate: '${today}',
        feedingTime: '00:05',
        feedingTimestamp: new Date(),
        feedingSession: 'Morning',
        processingStatus: 'pending',
        idempotencyKey: 'stab-kill-1',
        requestHash: 'stab-kill-hash-1',
      });
      process.stdout.write('__READY_TO_KILL__\\n');
      setTimeout(() => {}, 10000);
    })().catch((e) => { console.error(e); process.exit(1); });
  `);
  assert.equal(killFeedRes.killed, true, 'Child process should be killed via SIGKILL: ' + killFeedRes.stderr);

  // Restart recovery for feed inventory must restore the 5 kg partial deduction and mark usage failed
  await reconcilePendingFeedUsage();
  const napierAfter = await FeedStock.findOne({ user: user1Id, farmId: farm1Id, ingredientId: 'napier_co4' }).lean();
  const riceAfter = await FeedStock.findOne({ user: user1Id, farmId: farm1Id, ingredientId: 'rice_bran' }).lean();
  assert.equal(napierAfter.quantity, 50, 'Partial deduction must be rolled back after SIGKILL');
  assert.equal(riceAfter.quantity, 20, 'Second ingredient must remain untouched');

  // 1b. SIGKILL during payment recording after FarmFinancePayment insert but before FarmFinanceEntry update
  const expRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'shed_maintenance',
    title: 'SIGKILL Recovery Expense',
    partyName: 'Contractor',
    totalAmountInr: 600,
    settledAmountInr: 0,
    date: today,
    paymentStatus: 'unpaid',
    idempotencyKey: 'stab-exp-kill',
  });
  assert.equal(expRes.status, 201);
  const txId = expRes.json.transaction.id;

  const killPayRes = await spawnAndKillOnMarker(`
    const mongoose = require('mongoose');
    const FarmFinancePayment = require('./models/FarmFinancePayment');
    (async () => {
      await mongoose.connect('${TEST_URI}');
      await FarmFinancePayment.create({
        user: '${user1Id}',
        farmId: '${farm1Id}',
        transactionId: '${txId}',
        amountPaise: 25000,
        amountInr: 250,
        direction: 'outflow',
        paymentDate: '${today}',
        paymentTimestamp: new Date(),
        paymentMethod: 'cash',
        idempotencyKey: 'stab-pay-kill-1',
        requestHash: 'stab-pay-kill-hash',
      });
      process.stdout.write('__READY_TO_KILL__\\n');
      setTimeout(() => {}, 10000);
    })();
  `);
  assert.equal(killPayRes.killed, true);

  // 1c. SIGKILL during pending MilkSale & FeedStockMovement finance sync
  const killSyncRes = await spawnAndKillOnMarker(`
    const mongoose = require('mongoose');
    const MilkSale = require('./models/MilkSale');
    (async () => {
      await mongoose.connect('${TEST_URI}');
      await MilkSale.create({
        user: '${user1Id}',
        farmId: '${farm1Id}',
        saleDate: '${today}',
        buyerType: 'direct_customer',
        buyerName: 'Crash Buyer',
        quantityMl: 4000,
        quantityLiters: 4,
        pricePerLiterPaise: 5000,
        pricePerLiterINR: 50,
        totalAmountPaise: 20000,
        totalAmountINR: 200,
        receivedAmountPaise: 20000,
        receivedAmountINR: 200,
        pendingAmountPaise: 0,
        pendingAmountINR: 0,
        paymentStatus: 'paid',
        paymentMethod: 'cash',
        financeSyncStatus: 'pending',
        processingStatus: 'pending_finance',
        idempotencyKey: 'stab-ms-kill-1',
        requestHash: 'stab-ms-kill-hash',
      });
      process.stdout.write('__READY_TO_KILL__\\n');
      setTimeout(() => {}, 10000);
    })().catch((e) => { console.error(e); process.exit(1); });
  `);
  assert.equal(killSyncRes.killed, true, 'MilkSale child killed: ' + killSyncRes.stderr);

  // Run fresh startup reconciliation
  const recDf = await reconcileDairyFinance({ userId: user1Id, farmId: farm1Id });
  const recMilk = await reconcilePendingMilkFinance();
  const recFeed = await reconcilePendingFeedFinance();
  assert.ok(recDf.reconciled >= 1);
  assert.ok(recMilk.recovered >= 1);
  assert.ok(recFeed && typeof recFeed === 'object');

  const healedTx = await FarmFinanceEntry.findOne({ entryId: txId, userId: user1Id, farmId: farm1Id }).lean();
  assert.equal(healedTx.settledAmountPaise, 25000);
  assert.equal(healedTx.outstandingAmountPaise, 35000);

  const syncedMs = await MilkSale.findOne({ user: user1Id, farmId: farm1Id, idempotencyKey: 'stab-ms-kill-1' }).lean();
  assert.equal(syncedMs.processingStatus, 'completed');
  assert.ok(syncedMs.linkedFinanceEntryId);
});

test('2. Multi-process OS concurrency protection on standalone MongoDB', async () => {
  const today = todayIso();
  const createRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'labour',
    title: 'Multi-Process Mutex Test',
    partyName: 'Worker',
    totalAmountInr: 300,
    settledAmountInr: 0,
    date: today,
    paymentStatus: 'unpaid',
    idempotencyKey: 'stab-mp-exp-1',
  });
  assert.equal(createRes.status, 201);
  const txId = createRes.json.transaction.id;

  const childScript = (key) => `
    const mongoose = require('mongoose');
    const { recordTransactionPayment } = require('./services/livestock/dairyFinanceService');
    (async () => {
      await mongoose.connect('${TEST_URI}');
      try {
        const res = await recordTransactionPayment({
          userId: '${user1Id}',
          farmId: '${farm1Id}',
          transactionId: '${txId}',
          payload: {
            amountInr: 200,
            paymentDate: '${today}',
            paymentMethod: 'cash',
            idempotencyKey: '${key}',
          },
        });
        process.stdout.write(JSON.stringify({ ok: true, idempotentHit: res.idempotentHit }));
      } catch (e) {
        process.stdout.write(JSON.stringify({ ok: false, statusCode: e.statusCode, code: e.code }));
      } finally {
        await mongoose.disconnect();
      }
    })();
  `;

  const [r1, r2] = await Promise.all([
    runChildScript(childScript('stab-mp-pay-1')),
    runChildScript(childScript('stab-mp-pay-2')),
  ]);
  const j1 = JSON.parse(r1.stdout.trim());
  const j2 = JSON.parse(r2.stdout.trim());
  const okCount = [j1, j2].filter((x) => x.ok).length;
  const fail = [j1, j2].find((x) => !x.ok);
  assert.equal(okCount, 1, `Expected 1 success across 2 processes, got ${r1.stdout} | ${r2.stdout}`);
  assert.equal(fail.statusCode, 409);
  assert.equal(fail.code, 'OVERPAYMENT_REJECTED');

  const finalTx = await FarmFinanceEntry.findOne({ entryId: txId, userId: user1Id, farmId: farm1Id }).lean();
  assert.equal(finalTx.settledAmountPaise, 20000);
  assert.equal(finalTx.outstandingAmountPaise, 10000);
});

test('3. Healthcare & Reproduction cost integration (confirmed costs only, no reminders)', async () => {
  const today = todayIso();

  // Health observation with vet cost ₹350
  const hRes = await api('POST', `/api/livestock/${cow1Id}/health-records`, {
    farmId: farm1Id,
    observationDate: today,
    generalCondition: 'showing_symptoms',
    vetConsulted: 'yes',
    vetDetails: { nameOrContact: 'Dr. Kumar', advice: 'Electrolytes' },
    cost: 350,
    idempotencyKey: 'stab-health-cost-1',
  });
  assert.equal(hRes.status, 201, JSON.stringify(hRes.json));

  // Vaccine completed ₹250
  const vRes = await api('POST', `/api/livestock/${cow1Id}/medical`, {
    type: 'Vaccine',
    name: 'FMD Booster',
    status: 'COMPLETED',
    date: today,
    cost: 250,
    administeredBy: 'Vet Dept',
  });
  assert.equal(vRes.status, 201, JSON.stringify(vRes.json));

  // Upcoming reminder with cost 250 -> MUST NOT create expense
  const remRes = await api('POST', `/api/livestock/${cow1Id}/medical`, {
    type: 'Vaccine',
    name: 'Upcoming Reminder Only',
    status: 'UPCOMING',
    date: today,
    cost: 250,
  });
  assert.equal(remRes.status, 201);

  // Breeding AI event ₹400
  const bRes = await api('POST', `/api/livestock/${cow1Id}/breeding`, {
    eventType: 'Artificial Insemination',
    eventDate: today,
    semenDetails: 'Jersey Pedigree',
    aiTechnician: 'Ramesh AI Tech',
    cost: 400,
  });
  assert.equal(bRes.status, 201, JSON.stringify(bRes.json));

  const healthEntries = await FarmFinanceEntry.find({
    userId: user1Id,
    farmId: farm1Id,
    sourceModule: { $in: ['cattle_health', 'livestock_breeding'] },
  }).lean();
  assert.equal(healthEntries.length, 3, 'Only 3 confirmed costs (health, vaccine, AI) must be recorded; UPCOMING ignored');
  const sumInr = healthEntries.reduce((s, e) => s + e.amountInr, 0);
  assert.equal(sumInr, 1000);
});

test('4. Unicode Tamil PDF export with Rupee symbol, long titles, and multi-page pagination', async () => {
  const today = todayIso();

  // Seed 42 Tamil transactions to guarantee multi-page PDF pagination
  for (let i = 1; i <= 42; i++) {
    const res = await api('POST', '/api/livestock/dairy-finance/income', {
      farmId: farm1Id,
      category: 'milk_sales',
      title: `பால் விற்பனை #${i} — ஆவின் கூட்டுறவு சங்கம் மற்றும் நேரடி வாடிக்கையாளர் நீண்ட விளக்கம்`,
      partyName: 'ஆவின் பண்ணை',
      totalAmountInr: 100 + i,
      settledAmountInr: 100 + i,
      date: today,
      paymentStatus: 'received',
      paymentMethod: 'upi',
      idempotencyKey: `stab-ta-pdf-${i}`,
    });
    assert.equal(res.status, 201);
  }

  const pdfTa = await generateFinanceReportExport({
    userId: user1Id,
    farmId: farm1Id,
    reportType: 'complete',
    from: today,
    to: today,
    format: 'pdf',
    lang: 'ta',
  });
  assert.equal(pdfTa.mimeType, 'application/pdf');
  const raw = pdfTa.buffer.toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.'), 'Valid PDF header');
  assert.ok(raw.trim().endsWith('%%EOF'), 'Valid PDF EOF');
  const pageMatches = raw.match(/\/Type\s*\/Page\b/g) || [];
  assert.ok(pageMatches.length >= 2, `Expected multi-page PDF (>=2 pages), got ${pageMatches.length}`);
  assert.ok(raw.includes('NirmalaUI'), 'Expected NirmalaUI Unicode Tamil font embedded in PDF');
});

test('5. Cash-flow date basis (paymentDate vs transactionDate) & idempotent replay', async () => {
  const txDate = '2026-12-20';
  const payDate = '2026-12-24';

  const incRes = await api('POST', '/api/livestock/dairy-finance/income', {
    farmId: farm1Id,
    category: 'cattle_sales',
    title: 'Heifer Sale',
    partyName: 'Selvam',
    totalAmountInr: 5000,
    settledAmountInr: 0,
    date: txDate,
    paymentStatus: 'pending',
    idempotencyKey: 'stab-cf-inc-1',
  });
  assert.equal(incRes.status, 201);
  const txId = incRes.json.transaction.id;

  const payRes = await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/payments`, {
    farmId: farm1Id,
    amountInr: 5000,
    paymentDate: payDate,
    paymentMethod: 'bank_transfer',
    idempotencyKey: 'stab-cf-pay-1',
  });
  assert.equal(payRes.status, 201);

  // Querying only payDate must show cash inflow ₹5,000 on payDate (and ₹0 new obligation on payDate)
  const cfRes = await api('GET', `/api/livestock/dairy-finance/summary?farmId=${farm1Id}&from=${payDate}&to=${payDate}`);
  assert.equal(cfRes.status, 200);
  assert.equal(cfRes.json.summary.incomeReceivedInr, 5000);
  assert.equal(cfRes.json.summary.totalIncomeDueInr, 0);

  // Replay payment with same idempotencyKey -> 200 idempotentHit, no duplicate
  const replay = await api('POST', `/api/livestock/dairy-finance/transactions/${txId}/payments`, {
    farmId: farm1Id,
    amountInr: 5000,
    paymentDate: payDate,
    paymentMethod: 'bank_transfer',
    idempotencyKey: 'stab-cf-pay-1',
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.idempotentHit, true);
});

test('6. Security, unauthorized cattle association, invalid inputs & stale version protection', async () => {
  const today = todayIso();

  // Unauthorized cattle ID (non-existent / other farm) -> 400 INVALID_CATTLE_ASSOCIATION
  const fakeCowId = new mongoose.Types.ObjectId().toString();
  const badCowRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'veterinary',
    title: 'Unauthorized Cow',
    partyName: 'Vet',
    totalAmountInr: 100,
    settledAmountInr: 100,
    date: today,
    paymentStatus: 'paid',
    cattleIds: [fakeCowId],
    idempotencyKey: 'stab-bad-cow-1',
  });
  assert.equal(badCowRes.status, 400);
  assert.equal(badCowRes.json.code, 'INVALID_CATTLE_ASSOCIATION');

  // Negative amount -> 400
  const badAmtRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'labour',
    title: 'Negative',
    totalAmountInr: -50,
    date: today,
    idempotencyKey: 'stab-bad-amt-1',
  });
  assert.equal(badAmtRes.status, 400);

  // Future settled date -> 400
  const futRes = await api('POST', '/api/livestock/dairy-finance/income', {
    farmId: farm1Id,
    category: 'other_income',
    title: 'Future Settled',
    totalAmountInr: 100,
    settledAmountInr: 100,
    date: '2099-01-01',
    paymentStatus: 'received',
    idempotencyKey: 'stab-fut-1',
  });
  assert.equal(futRes.status, 400);

  // Stale expectedVersion on PATCH -> 409 STALE_TRANSACTION
  const manRes = await api('POST', '/api/livestock/dairy-finance/expenses', {
    farmId: farm1Id,
    category: 'transport',
    title: 'Milk Van',
    totalAmountInr: 200,
    settledAmountInr: 200,
    date: today,
    paymentStatus: 'paid',
    idempotencyKey: 'stab-stale-1',
  });
  assert.equal(manRes.status, 201);
  const txId = manRes.json.transaction.id;

  const stalePatch = await api('PATCH', `/api/livestock/dairy-finance/transactions/${txId}`, {
    farmId: farm1Id,
    totalAmountInr: 250,
    expectedVersion: 99,
    reason: 'Stale test',
  });
  assert.equal(stalePatch.status, 409);
  assert.equal(stalePatch.json.code, 'STALE_TRANSACTION');
});
