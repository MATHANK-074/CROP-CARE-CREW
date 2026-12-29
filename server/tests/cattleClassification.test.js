const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const {
  classifyCattle,
  detectFeedProfileChanges,
  calculateCattleAge,
} = require('../services/livestock/cattleClassificationService');
const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const User = require('../models/User');
const FeedPlanOverride = require('../models/FeedPlanOverride');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f2_classification_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f2';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f2_test_1';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Livestock.syncIndexes();
  await Promise.all([
    Livestock.deleteMany({}),
    FeedPlanOverride.deleteMany({}),
    FarmPlot.deleteMany({ farmId: farm1Id }),
    User.deleteMany({ email: { $in: ['f2test1@example.com', 'f2test2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F2 Farmer 1', phone: '9999910001', email: 'f2test1@example.com', password: 'pw1' },
    { name: 'F2 Farmer 2', phone: '9999910002', email: 'f2test2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create({
    farmId: farm1Id,
    userId: user1Id,
    name: 'F2 Dairy Farm',
    landArea: 2,
    landAreaUnit: 'acres',
  });

  const app = express();
  app.use(express.json());
  app.use('/api/livestock', livestockRoutes);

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

test('1-5. Calves and confirmed heifer classifications', () => {
  const nbMale = classifyCattle({
    _id: 'nb_m',
    cattleStage: 'newborn_calf',
    sex: 'male',
    birthDate: '2026-12-20',
    birthWeight: 26,
  });
  assert.equal(nbMale.lifeStage, 'newborn_calf');
  assert.equal(nbMale.sex, 'male');
  assert.deepEqual(nbMale.feedProfiles, ['NEWBORN_CALF']);
  assert.equal(nbMale.lactationStatus, 'not_applicable');
  assert.equal(nbMale.pregnancyStatus, 'not_applicable');
  assert.notEqual(nbMale.malePurpose, 'breeding');

  const nbFemale = classifyCattle({
    _id: 'nb_f',
    cattleStage: 'newborn_calf',
    sex: 'female',
    birthDate: '2026-12-22',
    birthWeight: 25,
  });
  assert.equal(nbFemale.lifeStage, 'newborn_calf');
  assert.equal(nbFemale.sex, 'female');
  assert.deepEqual(nbFemale.feedProfiles, ['NEWBORN_CALF']);

  const growMale = classifyCattle({
    _id: 'gr_m',
    cattleStage: 'growing_calf',
    sex: 'male',
    approxAgeMonths: 7,
    currentWeight: 110,
    weaningStatus: 'weaned',
  });
  assert.equal(growMale.lifeStage, 'growing_calf');
  assert.deepEqual(growMale.feedProfiles, ['GROWING_CALF']);

  const growFemale = classifyCattle({
    _id: 'gr_f',
    cattleStage: 'growing_calf',
    sex: 'female',
    approxAgeMonths: 9,
    currentWeight: 130,
  });
  assert.equal(growFemale.lifeStage, 'growing_calf');
  assert.deepEqual(growFemale.feedProfiles, ['GROWING_CALF']);

  const heifer = classifyCattle({
    _id: 'heifer_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'heifer',
    approxAgeMonths: 18,
    currentWeight: 260,
    breedingSummary: { pregnancyStatus: 'not_pregnant' },
  });
  assert.equal(heifer.lifeStage, 'heifer');
  assert.deepEqual(heifer.feedProfiles, ['HEIFER_GROWTH']);
  assert.equal(heifer.lactationStatus, 'not_applicable');
});

test('6-9. Adult female combinations (lactating, lactating+pregnant, dry+pregnant, dry non-pregnant)', () => {
  const lacOnly = classifyCattle({
    _id: 'lac_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    baselineMorningMilkLiters: 5,
    baselineEveningMilkLiters: 4,
    breedingSummary: { pregnancyStatus: 'not_pregnant' },
  });
  assert.deepEqual(lacOnly.feedProfiles, ['LACTATING_COW']);
  assert.equal(lacOnly.milkYieldLPerDay, 9);

  const lacPreg = classifyCattle({
    _id: 'lac_preg',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    baselineMorningMilkLiters: 4,
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.deepEqual(lacPreg.feedProfiles, ['LACTATING_COW', 'PREGNANT_COW']);
  assert.equal(lacPreg.requiresFeedPlanReview, true);
  assert.ok(lacPreg.reasonCodes.includes('ACTIVE_LACTATION'));
  assert.ok(lacPreg.reasonCodes.includes('CONFIRMED_PREGNANCY'));

  const dryPreg = classifyCattle({
    _id: 'dry_preg',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.deepEqual(dryPreg.feedProfiles, ['DRY_COW', 'PREGNANT_COW']);

  const dryNonPreg = classifyCattle({
    _id: 'dry_np',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
    breedingSummary: { pregnancyStatus: 'not_pregnant' },
    currentWeight: 380,
    approxAgeYears: 5,
    healthSummary: { farmerReportedStatus: 'healthy' },
  });
  assert.deepEqual(dryNonPreg.feedProfiles, ['DRY_COW']);
  assert.equal(dryNonPreg.classificationStatus, 'classified');
});

test('10-12. Adult male maintenance, breeding bull, and working bullock', () => {
  const maleMaint = classifyCattle({
    _id: 'bull_m',
    cattleStage: 'adult_cow',
    sex: 'male',
    malePurpose: 'maintenance',
  });
  assert.deepEqual(maleMaint.feedProfiles, ['MALE_MAINTENANCE']);

  const breedingBull = classifyCattle({
    _id: 'bull_b',
    cattleStage: 'adult_cow',
    sex: 'male',
    malePurpose: 'breeding',
  });
  assert.deepEqual(breedingBull.feedProfiles, ['BREEDING_BULL']);

  const workingBullock = classifyCattle({
    _id: 'bull_w',
    cattleStage: 'adult_cow',
    sex: 'male',
    malePurpose: 'agricultural_work',
  });
  assert.deepEqual(workingBullock.feedProfiles, ['WORKING_BULLOCK']);
});

test('13-17. Unknown sex, missing DOB, future DOB, missing milk records, conflicting male pregnancy', () => {
  const unknownSex = classifyCattle({
    _id: 'unk_sex',
    cattleStage: 'adult_cow',
    sex: 'unknown',
  });
  assert.equal(unknownSex.classificationStatus, 'insufficient_data');
  assert.deepEqual(unknownSex.feedProfiles, ['INSUFFICIENT_DATA']);
  assert.ok(unknownSex.missingInputs.includes('sex'));

  const missingDob = classifyCattle({
    _id: 'no_dob',
    cattleStage: 'growing_calf',
    sex: 'female',
  });
  assert.equal(missingDob.age.source, 'unknown');
  assert.equal(missingDob.age.ageDays, null);
  assert.ok(missingDob.missingInputs.includes('age_or_dob'));
  assert.equal(missingDob.bodyWeightKg, null);

  const futureDob = calculateCattleAge({ birthDate: '2099-05-01' }, new Date('2026-12-24T09:00:00Z'));
  assert.equal(futureDob.valid, false);
  assert.equal(futureDob.errorCode, 'FUTURE_BIRTH_DATE');

  const futureClassified = classifyCattle(
    { _id: 'fut_cow', cattleStage: 'adult_cow', sex: 'female', birthDate: '2099-05-01', lactationStatus: 'not_sure' },
    {},
    new Date('2026-12-24T09:00:00Z')
  );
  assert.equal(futureClassified.classificationStatus, 'conflicting_data');
  assert.ok(futureClassified.reasonCodes.includes('FUTURE_BIRTH_DATE'));

  // Missing milk records must NOT assume dry period
  const missingMilk = classifyCattle({
    _id: 'no_milk',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'not_sure',
  });
  assert.equal(missingMilk.lactationStatus, 'unknown');
  assert.equal(missingMilk.classificationStatus, 'insufficient_data');
  assert.ok(missingMilk.reasonCodes.includes('LACTATION_CLARIFICATION_REQUIRED'));

  const malePregConflict = classifyCattle({
    _id: 'bad_male',
    cattleStage: 'adult_cow',
    sex: 'male',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.equal(malePregConflict.classificationStatus, 'conflicting_data');
  assert.ok(malePregConflict.reasonCodes.includes('CONFLICT_MALE_PREGNANCY'));
});

test('18-22. Lifecycle transitions, milk yield review, legacy compatibility, and cross-farmer API rejection', async () => {
  // 21. Legacy cattle record compatibility (no cattleStage/sex fields)
  const legacyCow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'LEGACY-001',
    species: 'Cattle',
    category: 'Cow',
    gender: 'Female',
    status: 'Milking',
    lifeStage: 'Adult',
    weight: 390,
  });

  // Create an approved feed plan override that must NEVER be overwritten
  await FeedPlanOverride.create({
    user: user1Id,
    livestock: legacyCow._id,
    feedType: 'Napier CO 4',
    originalAIQty: 15,
    modifiedQty: 18,
    modifiedBy: 'Veterinarian',
  });

  const legacyRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/classification`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(legacyRes.status, 200);
  const legacyData = await legacyRes.json();
  assert.equal(legacyData.lifeStage, 'adult');
  assert.equal(legacyData.lactationStatus, 'lactating');
  assert.deepEqual(legacyData.feedProfiles, ['LACTATING_COW']);

  // 22. Cross-farmer access rejected (404)
  const crossRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/classification`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossRes.status, 404);

  // 20. Milk yield change triggers review without changing lactation status
  const milkUpdateRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ baselineMorningMilkLiters: 7.5 }),
  });
  assert.equal(milkUpdateRes.status, 200);
  const milkUpdateData = await milkUpdateRes.json();
  assert.equal(milkUpdateData.classification.lactationStatus, 'lactating');
  assert.equal(milkUpdateData.changeDetection.classificationChanged, false);
  assert.equal(milkUpdateData.changeDetection.requiresFeedPlanReview, true);
  assert.ok(milkUpdateData.changeDetection.changeReasons.includes('MILK_YIELD_CHANGED_REVIEW_REQUIRED'));
  assert.equal(milkUpdateData.changeDetection.preservesApprovedFeedPlan, true);

  // Verify FeedPlanOverride was NOT overwritten
  const overrideStillExists = await FeedPlanOverride.findOne({ livestock: legacyCow._id }).lean();
  assert.equal(overrideStillExists.modifiedQty, 18);

  // 19. Lactating-to-dry lifecycle transition
  const dryRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ lactationStatus: 'dry' }),
  });
  assert.equal(dryRes.status, 200);
  const dryData = await dryRes.json();
  assert.equal(dryData.classification.lactationStatus, 'dry_period');
  assert.deepEqual(dryData.classification.feedProfiles, ['DRY_COW']);
  assert.equal(dryData.changeDetection.classificationChanged, true);

  // 18. Confirmed calf weaning
  const calfDoc = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'CALF-001',
    species: 'Cattle',
    category: 'Calf',
    cattleStage: 'growing_calf',
    sex: 'female',
    gender: 'Female',
    weaningStatus: 'milk_dependent',
  });
  const weanRes = await fetch(`${baseUrl}/api/livestock/${calfDoc._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ weaningStatus: 'weaned' }),
  });
  assert.equal(weanRes.status, 200);
  const weanData = await weanRes.json();
  assert.equal(weanData.classification.weaningStatus, 'weaned');
  assert.ok(weanData.classification.reasonCodes.includes('WEANING_CONFIRMED'));
  assert.ok(weanData.changeDetection.changeReasons.includes('WEANING_STATUS_CHANGED'));
});

test('23. English and Tamil classification labels exist for all profiles, statuses, and reason codes', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const labelSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/services/cattleClassificationLabels.ts'),
    'utf8'
  );
  const requiredKeys = [
    'NEWBORN_CALF',
    'GROWING_CALF',
    'HEIFER_GROWTH',
    'LACTATING_COW',
    'PREGNANT_COW',
    'DRY_COW',
    'ADULT_MAINTENANCE',
    'MALE_MAINTENANCE',
    'BREEDING_BULL',
    'WORKING_BULLOCK',
    'INSUFFICIENT_DATA',
    'classified',
    'partial',
    'insufficient_data',
    'conflicting_data',
    'FUTURE_BIRTH_DATE',
    'CONFLICT_MALE_PREGNANCY',
    'ACTIVE_LACTATION',
    'CONFIRMED_PREGNANCY',
    'LACTATION_CLARIFICATION_REQUIRED',
  ];
  for (const key of requiredKeys) {
    assert.ok(labelSrc.includes(key), `Missing label key ${key}`);
  }
  assert.ok(/ta:\s*'[^']+'/.test(labelSrc), 'Tamil labels must be non-empty');
});
