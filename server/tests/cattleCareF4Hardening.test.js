const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const User = require('../models/User');
const Task = require('../models/Task');
const CattleFeedPlan = require('../models/CattleFeedPlan');
const livestockRoutes = require('../routes/livestock');
const farmModulesRoutes = require('../routes/farmModules');
const {
  getLocalDateIso,
  reconcileCattleCareTasksForFarm,
} = require('../services/livestock/cattleCareTaskService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f4_v2_hardening_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f4_v2';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f4v2_1';
const farm2Id = 'farm_f4v2_2';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([Livestock.syncIndexes(), Task.syncIndexes(), CattleFeedPlan.syncIndexes()]);
  await Promise.all([
    Task.deleteMany({}),
    Livestock.deleteMany({}),
    CattleFeedPlan.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['f4v2_1@example.com', 'f4v2_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F4V2 Farmer 1', phone: '9999960001', email: 'f4v2_1@example.com', password: 'pw1' },
    { name: 'F4V2 Farmer 2', phone: '9999960002', email: 'f4v2_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'F4V2 Farm 1', landArea: 5, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'F4V2 Farm 2', landArea: 2, landAreaUnit: 'acres' },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);
  app.use('/api/farms/:farmId', farmModulesRoutes);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('1. Database partial unique index for generationKey exists', async () => {
  const indexes = await Task.collection.indexes();
  const genIdx = indexes.find((idx) => idx.key && idx.key.generationKey === 1);
  assert.ok(genIdx, 'Expected generationKey index on tasks collection');
  assert.equal(genIdx.unique, true);
  assert.ok(genIdx.partialFilterExpression);
});

test('2. Security audit: unauthenticated, cross-owner, invalid IDs, routine whitelist, and vet reminder cancellation', async () => {
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4V2-SEC-1',
    name: 'SecCow',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });

  // Unauthenticated -> 401
  const unauth = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-summary`);
  assert.equal(unauth.status, 401);

  // Cross-owner -> 404
  const crossSummary = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-summary`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossSummary.status, 404);

  // Invalid ID -> 404
  const badId = await fetch(`${baseUrl}/api/livestock/not-an-id/care-summary`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(badId.status, 404);

  // Clinical template injection in configuredRoutines -> 400 INVALID_ROUTINE_TEMPLATE
  const badRoutine = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ configuredRoutines: { care_farmer_vaccination_followup: true } }),
  });
  assert.equal(badRoutine.status, 400);
  assert.equal((await badRoutine.json()).code, 'INVALID_ROUTINE_TEMPLATE');

  // Add documented vet reminder, then cancel it -> task is cancelled
  const todayIst = getLocalDateIso(new Date(), 'Asia/Kolkata');
  const addVet = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      veterinaryReminder: {
        templateId: 'care_farmer_vaccination_followup',
        confirmedBy: 'Dr. Kumar',
        scheduledDate: todayIst,
        notes: 'Booster shot',
      },
    }),
  });
  assert.equal(addVet.status, 200);
  const vetData = await addVet.json();
  assert.equal(vetData.animal.veterinaryReminders[0].sourceClassification, 'farmer_reported_veterinary_instruction');

  const remId = vetData.animal.veterinaryReminders[0].reminderId;
  const cancelVet = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ cancelVeterinaryReminderId: remId }),
  });
  assert.equal(cancelVet.status, 200);
  const vetTask = await Task.findOne({
    user: user1Id,
    animalId: cow._id,
    careTemplateId: 'care_farmer_vaccination_followup',
  }).lean();
  assert.equal(vetTask.status, 'cancelled');

  // Care summary endpoint returns accurate counts
  const sumRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/care-summary`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(sumRes.status, 200);
  const sum = await sumRes.json();
  assert.ok(sum.todayPendingTasks.length >= 6);
  assert.equal(sum.completionPercent, 0);
});

test('3. Performance benchmark: 1, 5, 20, and 50 cows batch reconciliation', async () => {
  const perfResults = [];
  for (const count of [1, 5, 20, 50]) {
    const perfFarmId = `farm_perf_${count}`;
    await Task.deleteMany({ farmId: perfFarmId });
    await Livestock.deleteMany({ farmId: perfFarmId });
    await FarmPlot.deleteMany({ farmId: perfFarmId });

    const farm = await FarmPlot.create({
      farmId: perfFarmId,
      userId: user1Id,
      name: `Perf Farm ${count}`,
      landArea: 10,
      landAreaUnit: 'acres',
    });

    const cows = [];
    for (let i = 0; i < count; i += 1) {
      cows.push({
        user: user1Id,
        farmId: perfFarmId,
        tagId: `PERF-${count}-${i}`,
        name: `Cow ${i + 1}`,
        species: 'Cattle',
        category: 'Cow',
        cattleStage: 'adult_cow',
        sex: 'female',
        lactationStatus: i % 2 === 0 ? 'lactating' : 'dry',
      });
    }
    await Livestock.insertMany(cows);

    const t0 = performance.now();
    const res = await reconcileCattleCareTasksForFarm({
      userId: user1Id,
      farm: farm.toObject(),
    });
    const t1 = performance.now();

    const t2 = performance.now();
    const resRepeat = await reconcileCattleCareTasksForFarm({
      userId: user1Id,
      farm: farm.toObject(),
    });
    const t3 = performance.now();

    assert.equal(resRepeat.createdCount, 0);
    perfResults.push({
      cows: count,
      tasksCreated: res.createdCount,
      initialMs: Math.round(t1 - t0),
      idempotentReconcileMs: Math.round(t3 - t2),
    });
  }
  console.log('F4_V2_PERF_BENCHMARK:', JSON.stringify(perfResults));
  assert.ok(perfResults.every((r) => r.initialMs < 5000));
});
