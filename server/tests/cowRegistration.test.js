const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const User = require('../models/User');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_cow_reg_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_cow_reg';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_test_cow_1';
const farm2Id = 'farm_test_cow_2';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Livestock.syncIndexes();
  await Livestock.deleteMany({});
  await FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } });
  await User.deleteMany({ email: { $in: ['cowtest1@example.com', 'cowtest2@example.com'] } });

  const u1 = await User.create({
    name: 'Cow Test 1',
    phone: '9999900001',
    email: 'cowtest1@example.com',
    password: 'hashed_password_1',
  });
  const u2 = await User.create({
    name: 'Cow Test 2',
    phone: '9999900002',
    email: 'cowtest2@example.com',
    password: 'hashed_password_2',
  });
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    {
      farmId: farm1Id,
      userId: user1Id,
      name: 'Erode Farm',
      cultivationStatus: 'active',
    },
    {
      farmId: farm2Id,
      userId: user2Id,
      name: 'Other User Farm',
      cultivationStatus: 'active',
    },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await Livestock.deleteMany({});
  await FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } });
  await User.deleteMany({ email: { $in: ['cowtest1@example.com', 'cowtest2@example.com'] } });
  await mongoose.disconnect();
});

async function postCow(token, body) {
  const res = await fetch(`${baseUrl}/api/livestock/cows`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('1. Registers cow with full details and enforces idempotency', async () => {
  const idem = 'idem_test_1';
  const r1 = await postCow(token1, {
    farmId: farm1Id,
    cowId: 'cow_test_1',
    idempotencyKey: idem,
    name: 'Cow 1',
    earTag: 'TN-1001',
    breedOption: 'kangayam',
    ageInputType: 'approx',
    approxAgeYears: 4,
    approxAgeMonths: 2,
    lactationStatus: 'lactating',
    baselineMorningMilkLiters: 4.5,
    baselineEveningMilkLiters: 3.5,
    healthSummary: { farmerReportedStatus: 'not_recorded' },
  });
  assert.equal(r1.status, 201);
  assert.equal(r1.data.name, 'Cow 1');
  assert.equal(r1.data.earTag, 'TN-1001');
  assert.equal(r1.data.baselineMorningMilkLiters, 4.5);
  assert.equal(r1.data.healthSummary.farmerReportedStatus, 'not_recorded');

  // Repeat with same idempotencyKey -> returns 200 without duplicate
  const r2 = await postCow(token1, {
    farmId: farm1Id,
    cowId: 'cow_test_1',
    idempotencyKey: idem,
    name: 'Cow 1',
    earTag: 'TN-1001',
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.data._id, r1.data._id);
});

test('2. Registers cow without ear tag, breed, or age and rejects duplicate ear tag', async () => {
  const minimal = await postCow(token1, {
    farmId: farm1Id,
    name: 'Cow 2',
  });
  assert.equal(minimal.status, 201);
  assert.equal(minimal.data.earTag, null);
  assert.equal(minimal.data.breedOption, 'not_sure');

  const dup = await postCow(token1, {
    farmId: farm1Id,
    name: 'Cow 3',
    earTag: 'TN-1001',
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.data.code, 'DUPLICATE_EAR_TAG');
});

test('3. Rejects future birthDate, negative milk quantity, and cross-user farm access', async () => {
  const futureDate = await postCow(token1, {
    farmId: farm1Id,
    name: 'Cow Future',
    ageInputType: 'dob',
    birthDate: '2099-01-01',
  });
  assert.equal(futureDate.status, 400);
  assert.equal(futureDate.data.code, 'INVALID_BIRTH_DATE');

  const negMilk = await postCow(token1, {
    farmId: farm1Id,
    name: 'Cow Neg',
    lactationStatus: 'lactating',
    baselineMorningMilkLiters: -2,
  });
  assert.equal(negMilk.status, 400);
  assert.equal(negMilk.data.code, 'INVALID_MILK_QUANTITY');

  const crossUser = await postCow(token1, {
    farmId: farm2Id,
    name: 'Unauthorized Cow',
  });
  assert.equal(crossUser.status, 404);
  assert.equal(crossUser.data.code, 'FARM_NOT_FOUND');

  // Verify GET /api/livestock?farmId=farm1Id isolates by farm
  const listRes = await fetch(`${baseUrl}/api/livestock?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const list = await listRes.json();
  assert.equal(list.length, 2);
  assert.ok(list.every((c) => c.farmId === farm1Id));
});

test('4. Registers newborn female and male calves without adult dairy/pregnancy fields', async () => {
  const femaleCalf = await postCow(token1, {
    farmId: farm1Id,
    cattleStage: 'newborn_calf',
    sex: 'female',
    name: 'Calf 1',
    motherCowId: 'cow_test_1',
    breedOption: 'kangayam',
    ageInputType: 'dob',
    birthDate: new Date().toISOString().slice(0, 10),
    birthWeight: 26.5,
    lactationStatus: 'lactating', // should be ignored/stripped for calf
    baselineMorningMilkLiters: 5,
    breedingSummary: { pregnancyStatus: 'pregnant' },
  });
  assert.equal(femaleCalf.status, 201);
  assert.equal(femaleCalf.data.cattleStage, 'newborn_calf');
  assert.equal(femaleCalf.data.sex, 'female');
  assert.equal(femaleCalf.data.motherCowId, 'cow_test_1');
  assert.equal(femaleCalf.data.birthWeight, 26.5);
  assert.equal(femaleCalf.data.baselineMorningMilkLiters, null);
  assert.equal(femaleCalf.data.lactationStatus, 'not_sure');
  assert.equal(femaleCalf.data.breedingSummary?.pregnancyStatus, 'not_recorded');

  const maleCalf = await postCow(token1, {
    farmId: farm1Id,
    cattleStage: 'newborn_calf',
    sex: 'male',
    name: 'Bull Calf 1',
    breedOption: 'gir',
    birthWeight: 28,
  });
  assert.equal(maleCalf.status, 201);
  assert.equal(maleCalf.data.cattleStage, 'newborn_calf');
  assert.equal(maleCalf.data.sex, 'male');
  assert.equal(maleCalf.data.baselineMorningMilkLiters, null);
});

test('5. Registers growing calf and progresses life stage while preserving permanent IDs', async () => {
  const growing = await postCow(token1, {
    farmId: farm1Id,
    cattleStage: 'growing_calf',
    sex: 'female',
    name: 'Heifer 1',
    breedOption: 'jersey',
    ageInputType: 'approx',
    approxAgeMonths: 8,
    currentWeight: 115,
  });
  assert.equal(growing.status, 201);
  assert.equal(growing.data.cattleStage, 'growing_calf');
  assert.equal(growing.data.currentWeight, 115);

  const originalCowId = growing.data.cowId;
  const originalTagId = growing.data.tagId;

  const patchRes = await fetch(
    `${baseUrl}/api/livestock/cows/${growing.data._id}/life-stage`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify({
        farmId: farm1Id,
        cattleStage: 'adult_cow',
        lactationStatus: 'dry',
      }),
    }
  );
  assert.equal(patchRes.status, 200);
  const updated = await patchRes.json();
  assert.equal(updated.cattleStage, 'adult_cow');
  assert.equal(updated.cowId, originalCowId);
  assert.equal(updated.tagId, originalTagId);
  assert.equal(updated.lactationStatus, 'dry');
});
