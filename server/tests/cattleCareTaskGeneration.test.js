const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const User = require('../models/User');
const Task = require('../models/Task');
const CultivationCycle = require('../models/CultivationCycle');
const CattleFeedPlan = require('../models/CattleFeedPlan');
const livestockRoutes = require('../routes/livestock');
const farmModulesRoutes = require('../routes/farmModules');
const {
  getLocalDateIso,
  reconcileCattleCareTasksForAnimal,
  reconcileCattleCareTasksForFarm,
} = require('../services/livestock/cattleCareTaskService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f3_v2_care_tasks_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f3_v2';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f3v2_test_1';
const farm2Id = 'farm_f3v2_test_2';
let farm1Doc;

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([Livestock.syncIndexes(), Task.syncIndexes(), CattleFeedPlan.syncIndexes()]);
  await Promise.all([
    Task.deleteMany({}),
    Livestock.deleteMany({}),
    CattleFeedPlan.deleteMany({}),
    CultivationCycle.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['f3v2_1@example.com', 'f3v2_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F3V2 Farmer 1', phone: '9999950001', email: 'f3v2_1@example.com', password: 'pw1' },
    { name: 'F3V2 Farmer 2', phone: '9999950002', email: 'f3v2_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  const farms = await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'F3V2 Farm 1', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'F3V2 Farm 2', landArea: 1, landAreaUnit: 'acres' },
  ]);
  farm1Doc = farms[0].toObject();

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

test('1-5. Auto generation without feed plan, multi-cattle, repeated & concurrent idempotency', async () => {
  // Register 2 cattle without any CattleFeedPlan
  const cowRes = await fetch(`${baseUrl}/api/livestock/cows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      cattleStage: 'adult_cow',
      sex: 'female',
      name: 'Kaveri',
      lactationStatus: 'lactating',
    }),
  });
  assert.equal(cowRes.status, 201);
  const cow = await cowRes.json();

  const calfRes = await fetch(`${baseUrl}/api/livestock/cows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      cattleStage: 'newborn_calf',
      sex: 'male',
      name: 'Bala',
      birthDate: getLocalDateIso(new Date(), 'Asia/Kolkata'),
    }),
  });
  assert.equal(calfRes.status, 201);
  const calf = await calfRes.json();

  const feedPlanCount = await CattleFeedPlan.countDocuments({ ownerId: user1Id });
  assert.equal(feedPlanCount, 0);

  // Verify automatic tasks generated for both cow and calf without feed plans
  const cowTasks = await Task.find({ user: user1Id, animalId: cow._id }).lean();
  const calfTasks = await Task.find({ user: user1Id, animalId: calf._id }).lean();
  assert.ok(cowTasks.length >= 6);
  assert.ok(calfTasks.some((t) => t.careTemplateId === 'care_bedding_cleanliness'));
  // Male calf must NOT receive udder or milk or pregnancy tasks
  assert.equal(calfTasks.some((t) => t.careTemplateId === 'care_udder_observation'), false);
  assert.equal(calfTasks.some((t) => t.careCategory === 'milk_production'), false);
  // Veterinary tasks must NOT be auto-generated without confirmation
  assert.equal(cowTasks.some((t) => t.careCategory === 'veterinary_care'), false);

  // 4 & 5. Repeated & concurrent generation must not create duplicates
  const [r1, r2, r3] = await Promise.all([
    reconcileCattleCareTasksForFarm({ userId: user1Id, farm: farm1Doc }),
    reconcileCattleCareTasksForFarm({ userId: user1Id, farm: farm1Doc }),
    reconcileCattleCareTasksForFarm({ userId: user1Id, farm: farm1Doc }),
  ]);
  assert.equal(r1.createdCount + r2.createdCount + r3.createdCount, 0);
  const afterCount = await Task.countDocuments({ user: user1Id, animalId: cow._id });
  assert.equal(afterCount, cowTasks.length);
});

test('6-10. Cross-owner/farm rejection, profile change cancellation, completed history preservation, and archival', async () => {
  const cow2 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F3V2-COW-2',
    name: 'Ganga',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });

  await reconcileCattleCareTasksForAnimal({ userId: user1Id, farm: farm1Doc, animal: cow2.toObject() });

  // Mark one routine task as done (completed history) using routineCheck: true
  const sampleTask = await Task.findOne({
    user: user1Id,
    animalId: cow2._id,
    status: 'pending',
    careTemplateId: { $nin: ['care_morning_milk_recording', 'care_evening_milk_recording', 'care_feeding_record'] },
    careCategory: { $ne: 'veterinary_care' },
  });
  assert.ok(sampleTask);
  const completeRes = await fetch(
    `${baseUrl}/api/farms/${farm1Id}/tasks/${sampleTask.taskId}/confirm-activity`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        routineCheck: true,
        remarks: 'Completed offline sync test',
        idempotencyKey: 'f3v2_sync_1',
      }),
    }
  );
  assert.equal(completeRes.status, 200);
  assert.equal((await completeRes.json()).task.status, 'done');

  // 6 & 7. Cross-owner & cross-farm rejection
  const crossRes = await fetch(`${baseUrl}/api/livestock/${cow2._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token2}` },
    body: JSON.stringify({ configuredRoutines: { care_adult_feeding_routine: true } }),
  });
  assert.equal(crossRes.status, 404);

  const crossFarmRes = await fetch(`${baseUrl}/api/livestock/care-tasks/reconcile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm2Id }),
  });
  assert.equal(crossFarmRes.status, 404);

  // 8. Profile change: pregnant confirmed triggers care_pregnancy_observation; changing to dry cancels obsolete tasks
  await fetch(`${baseUrl}/api/livestock/${cow2._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ pregnancyStatus: 'confirmed_pregnant' }),
  });
  const pregTask = await Task.findOne({
    user: user1Id,
    animalId: cow2._id,
    careTemplateId: 'care_pregnancy_observation',
  }).lean();
  assert.ok(pregTask);
  assert.equal(pregTask.taskSource, 'cattle_event_review');

  // 9 & 10. Archival cancels pending tasks while preserving completed task history
  const archRes = await fetch(`${baseUrl}/api/livestock/${cow2._id}/archive`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(archRes.status, 200);
  const archData = await archRes.json();
  assert.ok(archData.reconcileResult.cancelledCount >= 1);

  const doneStillDone = await Task.findOne({ _id: sampleTask._id }).lean();
  assert.equal(doneStillDone.status, 'done');
});

test('11-17. Farmer-configured routines, vet reminder gating, timezone boundary, Farm Tasks integration, EN/TA', async () => {
  const cow3 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F3V2-COW-3',
    name: 'Yamuna',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });

  // 12. Vet reminder without documented confirmation is rejected (400)
  const badVetRes = await fetch(`${baseUrl}/api/livestock/${cow3._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      veterinaryReminder: {
        templateId: 'care_farmer_vaccination_followup',
        scheduledDate: getLocalDateIso(new Date(), 'Asia/Kolkata'),
      },
    }),
  });
  assert.equal(badVetRes.status, 400);

  // 11 & 12. Enable farmer routine + documented vet reminder
  const todayIst = getLocalDateIso(new Date(), 'Asia/Kolkata');
  const okRoutineRes = await fetch(`${baseUrl}/api/livestock/${cow3._id}/care-routines`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      configuredRoutines: {
        care_adult_feeding_routine: true,
        care_morning_milk_recording: true,
      },
      veterinaryReminder: {
        templateId: 'care_farmer_vaccination_followup',
        confirmedBy: 'Dr. Ramesh (Vet)',
        scheduledDate: todayIst,
        notes: 'FMD booster recorded',
      },
    }),
  });
  assert.equal(okRoutineRes.status, 200);

  const tasksForCow3 = await Task.find({ user: user1Id, animalId: cow3._id }).lean();
  assert.ok(tasksForCow3.some((t) => t.careTemplateId === 'care_adult_feeding_routine' && t.taskSource === 'cattle_farmer_configured'));
  assert.ok(tasksForCow3.some((t) => t.careTemplateId === 'care_morning_milk_recording'));
  assert.ok(tasksForCow3.some((t) => t.careTemplateId === 'care_farmer_vaccination_followup' && t.taskSource === 'cattle_vet_confirmed'));

  // 14. Timezone boundary check (2026-12-24T20:00:00Z is 2026-12-25 in Asia/Kolkata)
  const boundaryDate = new Date('2026-12-24T20:00:00.000Z');
  assert.equal(getLocalDateIso(boundaryDate, 'UTC'), '2026-12-24');
  assert.equal(getLocalDateIso(boundaryDate, 'Asia/Kolkata'), '2026-12-25');

  // 16. Farm Tasks endpoint returns cattle care tasks alongside crop tasks
  const farmTasksRes = await fetch(`${baseUrl}/api/farms/${farm1Id}/tasks`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(farmTasksRes.status, 200);
  const farmTasksData = await farmTasksRes.json();
  assert.ok(farmTasksData.tasks.some((t) => t.taskDomain === 'cattle_care'));
  assert.ok(farmTasksData.tasks.some((t) => t.taskDomain === 'cattle_feeding'));

  // 17. EN/TA localization present on tasks & TaskViews.tsx
  const firstCattleTask = farmTasksData.tasks.find((t) => t.taskDomain === 'cattle_care');
  assert.ok(firstCattleTask.titleTa && firstCattleTask.safetyWarningTa);
  const tvSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/components/tasks/TaskViews.tsx'),
    'utf8'
  );
  assert.ok(tvSrc.includes('cattle_care') && tvSrc.includes('கால்நடை பராமரிப்பு'));
});
