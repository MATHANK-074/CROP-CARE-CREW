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
const MedicalRecord = require('../models/MedicalRecord');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_record_health_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_record_health';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_rh_1';
const farm2Id = 'farm_rh_2';

function todayIsoKolkata() {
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
  await Promise.all([Livestock.syncIndexes(), Task.syncIndexes(), MedicalRecord.syncIndexes()]);
  await Promise.all([
    MedicalRecord.deleteMany({}),
    Task.deleteMany({}),
    Livestock.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['rh1@example.com', 'rh2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'RH Farmer 1', phone: '9999970001', email: 'rh1@example.com', password: 'pw1' },
    { name: 'RH Farmer 2', phone: '9999970002', email: 'rh2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'RH Farm 1', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user2Id, name: 'RH Farm 2', landArea: 2, landAreaUnit: 'acres' },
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

test('1. Auth, cross-farmer isolation, validation, and contradiction guards', async () => {
  const calf = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'RH-CALF-1',
    name: 'Ragul',
    species: 'Cattle',
    category: 'Calf',
    cattleStage: 'newborn_calf',
    sex: 'male',
  });

  const unauth = await fetch(`${baseUrl}/api/livestock/${calf._id}/health-records`);
  assert.equal(unauth.status, 401);

  const cross = await fetch(`${baseUrl}/api/livestock/${calf._id}/health-records`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(cross.status, 404);

  const futureDate = '2099-01-01';
  const futureRes = await fetch(`${baseUrl}/api/livestock/${calf._id}/health-records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      observationDate: futureDate,
      generalCondition: 'no_concerns',
      idempotencyKey: 'rh_future_1',
    }),
  });
  assert.equal(futureRes.status, 400);

  const contradictRes = await fetch(`${baseUrl}/api/livestock/${calf._id}/health-records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      observationDate: todayIsoKolkata(),
      generalCondition: 'no_concerns',
      observedSymptoms: ['fever_suspected'],
      idempotencyKey: 'rh_contra_1',
    }),
  });
  assert.equal(contradictRes.status, 400);

  const tempUriRes = await fetch(`${baseUrl}/api/livestock/${calf._id}/health-records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      observationDate: todayIsoKolkata(),
      generalCondition: 'showing_symptoms',
      observedSymptoms: ['cough'],
      photos: ['file:///data/user/0/temp.jpg'],
      idempotencyKey: 'rh_uri_1',
    }),
  });
  assert.equal(tempUriRes.status, 400);
});

test('2. Save, idempotency, history filters, and selective care task completion', async () => {
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'RH-COW-1',
    name: 'Lakshmi',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });

  const today = todayIsoKolkata();
  const healthTask = await Task.create({
    taskId: 'task_rh_health_1',
    user: user1Id,
    farmId: farm1Id,
    animalId: cow._id,
    taskDomain: 'cattle_care',
    careTemplateId: 'care_health_observation',
    title: 'Lakshmi: General Health Observation',
    description: 'Check appetite and behaviour',
    category: 'general',
    dueDate: new Date(),
    scheduledLocalDate: today,
    status: 'pending',
  });
  const feedTask = await Task.create({
    taskId: 'task_rh_feed_1',
    user: user1Id,
    farmId: farm1Id,
    animalId: cow._id,
    taskDomain: 'cattle_feeding',
    careTemplateId: 'care_adult_feeding_routine',
    title: 'Lakshmi: Morning Feeding',
    description: 'Feed green fodder',
    category: 'fertilization',
    dueDate: new Date(),
    scheduledLocalDate: today,
    status: 'pending',
  });

  const payload = {
    farmId: farm1Id,
    observationDate: today,
    generalCondition: 'showing_symptoms',
    appetite: 'reduced',
    activityLevel: 'weak',
    observedSymptoms: ['fever_suspected', 'breathing_difficulty'],
    temperatureValue: 39.4,
    weightValue: 365,
    notes: 'Monitoring breathing',
    vetConsulted: 'yes',
    vetDetails: { nameOrContact: 'Dr. Kumar', advice: 'Keep hydrated' },
    followUpDate: '2026-12-26',
    linkedTaskId: healthTask.taskId,
    idempotencyKey: 'rh_save_idem_1',
  };

  const createRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/health-records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(payload),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.record.hasUrgentConcern, true);
  assert.equal(created.completedTaskId, healthTask.taskId);

  // Duplicate idempotencyKey -> 200 idempotentHit
  const dupRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/health-records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify(payload),
  });
  assert.equal(dupRes.status, 200);
  const dup = await dupRes.json();
  assert.equal(dup.idempotentHit, true);

  // Verify feeding task was NOT touched
  const feedCheck = await Task.findOne({ taskId: feedTask.taskId }).lean();
  assert.equal(feedCheck.status, 'pending');

  // Verify history filter
  const histRes = await fetch(
    `${baseUrl}/api/livestock/${cow._id}/health-records?farmId=${farm1Id}&filter=follow_up`,
    { headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(histRes.status, 200);
  const hist = await histRes.json();
  assert.equal(hist.records.length, 1);
});
