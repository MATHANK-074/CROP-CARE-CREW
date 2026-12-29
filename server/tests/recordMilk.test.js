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
const MilkLog = require('../models/MilkLog');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_record_milk_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_record_milk';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_rm_1';
const farm2Id = 'farm_rm_2';

function todayIsoKolkata() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function yesterdayIsoKolkata() {
  const d = new Date(`${todayIsoKolkata()}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([Livestock.syncIndexes(), Task.syncIndexes(), MilkLog.syncIndexes()]);
  await Promise.all([
    MilkLog.deleteMany({}),
    Task.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['rm1@example.com', 'rm2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'RM Farmer 1', phone: '9999980001', email: 'rm1@example.com', password: 'pw1' },
    { name: 'RM Farmer 2', phone: '9999980002', email: 'rm2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'RM Farm 1', landArea: 4, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'RM Farm 2', landArea: 2, landAreaUnit: 'acres' },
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

test('1. Auth, cross-farmer isolation, animal eligibility, and quantity/date validation', async () => {
  const [calf, bull, dryCow, histDryCow] = await Livestock.create([
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'RM-CALF-1',
      name: 'Ragul',
      species: 'Cattle',
      category: 'Calf',
      cattleStage: 'newborn_calf',
      sex: 'male',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'RM-BULL-1',
      name: 'Karthik',
      species: 'Cattle',
      category: 'Bull',
      cattleStage: 'adult_cow',
      sex: 'male',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'RM-DRY-1',
      name: 'Muthu',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'dry',
      status: 'Dry',
    },
    {
      user: user1Id,
      farmId: farm1Id,
      tagId: 'RM-HIST-1',
      name: 'Kaveri',
      species: 'Cattle',
      category: 'Cow',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'dry',
      status: 'Dry',
      breedingSummary: { lastCalvingDate: '2026-01-01' },
    },
  ]);

  const today = todayIsoKolkata();
  const yesterday = yesterdayIsoKolkata();

  // Unauth -> 401
  const unauth = await fetch(`${baseUrl}/api/livestock/${calf._id}/milk`);
  assert.equal(unauth.status, 401);

  // Cross-farmer -> 404
  const cross = await fetch(`${baseUrl}/api/livestock/${calf._id}/milk`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(cross.status, 404);

  // Calf & male excluded -> 400
  for (const ineligible of [calf, bull, dryCow]) {
    const res = await fetch(`${baseUrl}/api/livestock/${ineligible._id}/milk/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        farmId: farm1Id,
        recordingDate: today,
        session: 'Morning',
        yieldLiters: 4,
        idempotencyKey: `rm_inelig_${ineligible._id}`,
      }),
    });
    assert.equal(res.status, 400);
  }

  // Historical dry cow with prior calving date succeeds -> 201
  const histRes = await fetch(`${baseUrl}/api/livestock/${histDryCow._id}/milk/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recordingDate: yesterday,
      session: 'Morning',
      yieldLiters: 0, // explicit zero supported
      idempotencyKey: 'rm_hist_zero_1',
    }),
  });
  assert.equal(histRes.status, 201);

  // Future date -> 400
  const futureRes = await fetch(`${baseUrl}/api/livestock/${histDryCow._id}/milk/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recordingDate: '2099-01-01',
      session: 'Morning',
      yieldLiters: 3,
      idempotencyKey: 'rm_future_1',
    }),
  });
  assert.equal(futureRes.status, 400);

  // Negative & missing quantity -> 400
  const negRes = await fetch(`${baseUrl}/api/livestock/${histDryCow._id}/milk/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recordingDate: yesterday,
      session: 'Evening',
      yieldLiters: -1,
      idempotencyKey: 'rm_neg_1',
    }),
  });
  assert.equal(negRes.status, 400);
});

test('2. Decimal save, duplicate prevention, edit, history summary, dashboard Milk Today, and session-scoped task completion', async () => {
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'RM-LACT-1',
    name: 'Lakshmi',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    status: 'Milking',
  });

  const today = todayIsoKolkata();
  const morningTask = await Task.create({
    taskId: 'task_rm_am_1',
    user: user1Id,
    farmId: farm1Id,
    animalId: cow._id,
    taskDomain: 'cattle_care',
    careTemplateId: 'care_morning_milk_recording',
    title: 'Lakshmi: Morning Milk Recording',
    description: 'Record morning yield',
    category: 'general',
    session: 'morning',
    dueDate: new Date(),
    scheduledLocalDate: today,
    status: 'pending',
  });
  const eveningTask = await Task.create({
    taskId: 'task_rm_pm_1',
    user: user1Id,
    farmId: farm1Id,
    animalId: cow._id,
    taskDomain: 'cattle_care',
    careTemplateId: 'care_evening_milk_recording',
    title: 'Lakshmi: Evening Milk Recording',
    description: 'Record evening yield',
    category: 'general',
    session: 'evening',
    dueDate: new Date(),
    scheduledLocalDate: today,
    status: 'pending',
  });

  const resAm = await fetch(`${baseUrl}/api/livestock/${cow._id}/milk/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recordingDate: today,
      session: 'Morning',
      yieldLiters: 4.75,
      notes: 'Good flow',
      linkedTaskId: morningTask.taskId,
      idempotencyKey: 'rm_am_idem_1',
    }),
  });
  assert.equal(resAm.status, 201);
  const amData = await resAm.json();
  assert.equal(amData.record.yieldLiters, 4.75);
  assert.equal(amData.completedTaskId, morningTask.taskId);

  // Evening task must remain pending
  const pmCheck = await Task.findOne({ taskId: eveningTask.taskId }).lean();
  assert.equal(pmCheck.status, 'pending');

  // Duplicate animal/date/session with different key -> 409
  const dupRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/milk/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      recordingDate: today,
      session: 'Morning',
      yieldLiters: 5.0,
      idempotencyKey: 'rm_am_idem_2',
    }),
  });
  assert.equal(dupRes.status, 409);

  // Edit record -> 200
  const editRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/milk/${amData.record._id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ yieldLiters: 5.25 }),
  });
  assert.equal(editRes.status, 200);

  // History summary -> 5.25 L, 1 recorded day, 5.25 avg
  const histRes = await fetch(
    `${baseUrl}/api/livestock/${cow._id}/milk?farmId=${farm1Id}&period=week&withSummary=1`,
    { headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(histRes.status, 200);
  const hist = await histRes.json();
  assert.equal(hist.summary.totalMilkLiters, 5.25);
  assert.equal(hist.summary.recordedDays, 1);
  assert.equal(hist.summary.averagePerRecordedDayLiters, 5.25);

  // Dashboard GET /api/livestock reflects todayMilkLiters: 5.25
  const listRes = await fetch(`${baseUrl}/api/livestock?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(listRes.status, 200);
  const animals = await listRes.json();
  const lakshmi = animals.find((a) => a._id === String(cow._id));
  assert.equal(lakshmi.todayMilkLiters, 5.25);
});
