require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const Livestock = require('../models/Livestock');
const Task = require('../models/Task');
const MedicalRecord = require('../models/MedicalRecord');
const FeedQualityInspection = require('../models/FeedQualityInspection');
const FeedStock = require('../models/FeedStock');

let app;
let server;
let baseUrl;
let tokenA;
let tokenB;
let userA;
let userB;
let farmA;
let farmB;
let cowA;
let cowB;

async function apiCall(method, path, token, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, body: data };
}

test.before(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-task-workflow';
  const baseUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/agritech';
  const dbName = `krishiguard_test_task_wf_${Date.now()}`;
  await mongoose.connect(baseUri, { dbName });

  app = express();
  app.use(express.json());
  app.use('/api/livestock', require('../routes/livestock'));
  app.use('/api/farms/:farmId', require('../routes/farmModules'));

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  userA = await User.create({
    name: 'Farmer A',
    email: `farmera_${Date.now()}@test.local`,
    phone: '9876543210',
    password: 'Password123456789!',
  });
  userB = await User.create({
    name: 'Farmer B',
    email: `farmerb_${Date.now()}@test.local`,
    phone: '9876543211',
    password: 'Password123456789!',
  });
  tokenA = jwt.sign({ id: userA._id.toString() }, process.env.JWT_SECRET);
  tokenB = jwt.sign({ id: userB._id.toString() }, process.env.JWT_SECRET);

  farmA = await FarmPlot.create({
    farmId: 'farm-wf-a',
    userId: userA._id,
    name: 'Farm A',
    district: 'Erode',
    state: 'Tamil Nadu',
  });
  farmB = await FarmPlot.create({
    farmId: 'farm-wf-b',
    userId: userB._id,
    name: 'Farm B',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
  });

  cowA = await Livestock.create({
    user: userA._id,
    farmId: farmA.farmId,
    tagId: 'KG-WF-01',
    name: 'ragul',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  cowB = await Livestock.create({
    user: userB._id,
    farmId: farmB.farmId,
    tagId: 'KG-WF-02',
    name: 'kaveri',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection?.db) {
    await mongoose.connection.db.dropDatabase().catch(() => {});
  }
  await mongoose.disconnect();
});

test('1. Mandatory cattle activity task without activity record is rejected, while routine check acknowledgement succeeds cleanly', async () => {
  const milkTask = await Task.create({
    taskId: 'task-milk-mandatory-1',
    farmId: farmA.farmId,
    user: userA._id,
    title: 'ragul: Morning Milk Recording',
    description: 'Record morning milk yield',
    category: 'general',
    uiCategory: 'personal',
    taskDomain: 'cattle_care',
    taskSource: 'cattle_farmer_configured',
    careTemplateId: 'care_morning_milk_recording',
    careCategory: 'milk_production',
    animalId: cowA._id,
    animalName: 'ragul',
    dueDate: new Date(),
    scheduledLocalDate: new Date().toISOString().slice(0, 10),
    status: 'pending',
  });

  const res = await apiCall(
    'POST',
    `/api/farms/${farmA.farmId}/tasks/${milkTask.taskId}/confirm-activity`,
    tokenA,
    { outcome: 'routine_completed', routineCheck: true }
  );

  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'ACTIVITY_RECORD_REQUIRED');

  const putRes = await apiCall(
    'PUT',
    `/api/farms/${farmA.farmId}/tasks/${milkTask.taskId}`,
    tokenA,
    { status: 'done' }
  );
  assert.equal(putRes.status, 400);
  assert.equal(putRes.body.code, 'ACTIVITY_RECORD_REQUIRED');

  const stillPending = await Task.findOne({ taskId: milkTask.taskId }).lean();
  assert.equal(stillPending.status, 'pending');

  // Routine General Health Observation can be acknowledged in one tap without creating a MedicalRecord
  const healthTask = await Task.create({
    taskId: 'task-health-1',
    farmId: farmA.farmId,
    user: userA._id,
    title: 'ragul: General Health Observation',
    description: 'Check cow health',
    category: 'general',
    uiCategory: 'personal',
    taskDomain: 'cattle_care',
    taskSource: 'cattle_auto_care',
    careTemplateId: 'care_general_health_inspection',
    careCategory: 'health_and_hygiene',
    animalId: cowA._id,
    animalName: 'ragul',
    dueDate: new Date(),
    scheduledLocalDate: new Date().toISOString().slice(0, 10),
    status: 'pending',
  });

  const routineRes = await apiCall(
    'POST',
    `/api/farms/${farmA.farmId}/tasks/${healthTask.taskId}/confirm-activity`,
    tokenA,
    {
      outcome: 'routine_completed',
      routineCheck: true,
      idempotencyKey: 'idem-routine-health-1',
    }
  );
  assert.equal(routineRes.status, 200);
  assert.equal(routineRes.body.task.status, 'done');
  assert.equal(routineRes.body.task.activityRecordType, 'routine_acknowledgement');
  assert.equal(await MedicalRecord.countDocuments({ user: userA._id, linkedTaskId: healthTask.taskId }), 0);

  // Duplicate routine retry is idempotent
  const dupRoutine = await apiCall(
    'POST',
    `/api/farms/${farmA.farmId}/tasks/${healthTask.taskId}/confirm-activity`,
    tokenA,
    {
      outcome: 'routine_completed',
      routineCheck: true,
      idempotencyKey: 'idem-routine-health-1',
    }
  );
  assert.equal(dupRoutine.status, 200);
  assert.equal(dupRoutine.body.deduplicated, true);
});

test('2. Manual General Health Observation creates MedicalRecord and completes linked task', async () => {
  const manualHealthTask = await Task.create({
    taskId: 'task-health-manual-2',
    farmId: farmA.farmId,
    user: userA._id,
    title: 'ragul: General Health Observation',
    description: 'Check cow health',
    category: 'general',
    uiCategory: 'personal',
    taskDomain: 'cattle_care',
    taskSource: 'cattle_auto_care',
    careTemplateId: 'care_general_health_inspection',
    careCategory: 'health_and_hygiene',
    animalId: cowA._id,
    animalName: 'ragul',
    dueDate: new Date(),
    scheduledLocalDate: new Date().toISOString().slice(0, 10),
    status: 'pending',
  });

  const res = await apiCall('POST', `/api/livestock/${cowA._id}/health-records`, tokenA, {
    farmId: farmA.farmId,
    observationDate: new Date().toISOString().slice(0, 10),
    generalCondition: 'no_concerns',
    appetite: 'normal',
    activityLevel: 'active',
    observedSymptoms: [],
    notes: 'Alert and eating well',
    linkedTaskId: manualHealthTask.taskId,
    idempotencyKey: 'idem-health-wf-1',
  });

  assert.equal(res.status, 201);
  assert.ok(res.body.record);
  assert.equal(res.body.completedTaskId, manualHealthTask.taskId);

  const task = await Task.findOne({ taskId: manualHealthTask.taskId }).lean();
  assert.equal(task.status, 'done');
  assert.equal(task.activityRecordType, 'MedicalRecord');
  assert.equal(task.activityRecordId, String(res.body.record._id));
  assert.equal(String(task.completedBy), String(userA._id));

  // Duplicate retry is idempotent
  const dupRes = await apiCall('POST', `/api/livestock/${cowA._id}/health-records`, tokenA, {
    farmId: farmA.farmId,
    observationDate: new Date().toISOString().slice(0, 10),
    generalCondition: 'no_concerns',
    appetite: 'normal',
    activityLevel: 'active',
    observedSymptoms: [],
    linkedTaskId: manualHealthTask.taskId,
    idempotencyKey: 'idem-health-wf-1',
  });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.idempotentHit, true);
  assert.equal(await MedicalRecord.countDocuments({ user: userA._id, idempotencyKey: 'idem-health-wf-1' }), 1);
});

test('3. Feed Quality Inspection creates record, completes task, and does NOT deduct FeedStock', async () => {
  await FeedStock.create({
    user: userA._id,
    farmId: farmA.farmId,
    ingredientId: 'napier_grass',
    feedName: 'Napier Grass',
    feedType: 'Green Fodder',
    category: 'green_fodder',
    quantity: 120,
    unit: 'kg',
  });

  const inspTask = await Task.create({
    taskId: 'task-feed-insp-1',
    farmId: farmA.farmId,
    user: userA._id,
    title: 'ragul: Feed Quality Inspection',
    description: 'Inspect fodder quality',
    category: 'fertilization',
    uiCategory: 'nutrition',
    taskDomain: 'cattle_feeding',
    taskSource: 'cattle_auto_care',
    careTemplateId: 'care_feed_quality_inspection',
    careCategory: 'feeding_and_nutrition',
    animalId: cowA._id,
    animalName: 'ragul',
    dueDate: new Date(),
    scheduledLocalDate: new Date().toISOString().slice(0, 10),
    status: 'pending',
  });

  // Validation error leaves task pending
  const badRes = await apiCall('POST', '/api/livestock/feed/inspections', tokenA, {
    farmId: farmA.farmId,
    animalId: String(cowA._id),
    freshness: 'invalid_val',
    linkedTaskId: inspTask.taskId,
    idempotencyKey: 'idem-insp-bad',
  });
  assert.equal(badRes.status, 400);
  const stillPending = await Task.findOne({ taskId: inspTask.taskId }).lean();
  assert.equal(stillPending.status, 'pending');

  // Valid save completes task without changing FeedStock
  const okRes = await apiCall('POST', '/api/livestock/feed/inspections', tokenA, {
    farmId: farmA.farmId,
    animalId: String(cowA._id),
    feedId: 'napier_grass',
    feedName: 'Napier Grass',
    inspectionDate: new Date().toISOString().slice(0, 10),
    freshness: 'fresh',
    visibleMold: false,
    unusualSmell: false,
    moistureObservation: 'dry',
    storageCondition: 'clean_dry',
    inspectionResult: 'safe_to_feed',
    notes: 'Clean green fodder',
    linkedTaskId: inspTask.taskId,
    idempotencyKey: 'idem-insp-1',
  });

  assert.equal(okRes.status, 201);
  assert.equal(okRes.body.completedTaskId, inspTask.taskId);

  const stockAfter = await FeedStock.findOne({ user: userA._id, farmId: farmA.farmId, ingredientId: 'napier_grass' }).lean();
  assert.equal(stockAfter.quantity, 120);

  const doneTask = await Task.findOne({ taskId: inspTask.taskId }).lean();
  assert.equal(doneTask.status, 'done');
  assert.equal(doneTask.activityRecordType, 'FeedQualityInspection');

  // Duplicate retry is idempotent
  const dupRes = await apiCall('POST', '/api/livestock/feed/inspections', tokenA, {
    farmId: farmA.farmId,
    animalId: String(cowA._id),
    inspectionDate: new Date().toISOString().slice(0, 10),
    freshness: 'fresh',
    visibleMold: false,
    unusualSmell: false,
    moistureObservation: 'dry',
    storageCondition: 'clean_dry',
    inspectionResult: 'safe_to_feed',
    linkedTaskId: inspTask.taskId,
    idempotencyKey: 'idem-insp-1',
  });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.idempotentHit, true);
  assert.equal(await FeedQualityInspection.countDocuments({ user: userA._id, idempotencyKey: 'idem-insp-1' }), 1);
});

test('4. Cross-farm / cross-user activity linking is rejected and Do it later preserves pending status', async () => {
  const crossTask = await Task.create({
    taskId: 'task-cross-1',
    farmId: farmA.farmId,
    user: userA._id,
    title: 'ragul: Feed Quality Inspection',
    description: 'Inspect fodder quality',
    category: 'fertilization',
    uiCategory: 'nutrition',
    taskDomain: 'cattle_feeding',
    taskSource: 'cattle_auto_care',
    careTemplateId: 'care_feed_quality_inspection',
    careCategory: 'feeding_and_nutrition',
    animalId: cowA._id,
    animalName: 'ragul',
    dueDate: new Date(),
    scheduledLocalDate: new Date().toISOString().slice(0, 10),
    status: 'pending',
  });

  // User B trying to link User A's task or Farm A
  const crossRes = await apiCall('POST', '/api/livestock/feed/inspections', tokenB, {
    farmId: farmB.farmId,
    animalId: String(cowB._id),
    inspectionDate: new Date().toISOString().slice(0, 10),
    freshness: 'fresh',
    visibleMold: false,
    unusualSmell: false,
    moistureObservation: 'dry',
    storageCondition: 'clean_dry',
    inspectionResult: 'safe_to_feed',
    linkedTaskId: crossTask.taskId,
    idempotencyKey: 'idem-cross-1',
  });
  assert.equal(crossRes.status, 404);

  // Do it later (postpone) keeps task non-completed and creates no activity
  const postponeRes = await apiCall(
    'POST',
    `/api/farms/${farmA.farmId}/tasks/${crossTask.taskId}/postpone`,
    tokenA,
    { mode: 'tomorrow', remarks: 'Will inspect tomorrow' }
  );
  assert.equal(postponeRes.status, 200);
  assert.equal(postponeRes.body.task.status, 'postponed');
  assert.equal(postponeRes.body.task.activityRecordId || '', '');
});
