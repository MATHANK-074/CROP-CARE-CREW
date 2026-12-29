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
const CattleFeedPlan = require('../models/CattleFeedPlan');
const Task = require('../models/Task');
const livestockRoutes = require('../routes/livestock');
const {
  buildCattleCareProfile,
  detectCareProfileChanges,
} = require('../services/livestock/cattleCareProfileService');
const { FEED_PROFILES } = require('../services/livestock/cattleClassificationService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f2_v2_care_profile_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f2_v2';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f2v2_test_1';
const farm2Id = 'farm_f2v2_test_2';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([Livestock.syncIndexes(), CattleFeedPlan.syncIndexes()]);
  await Promise.all([
    CattleFeedPlan.deleteMany({}),
    Livestock.deleteMany({}),
    Task.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['f2v2_1@example.com', 'f2v2_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F2V2 Farmer 1', phone: '9999940001', email: 'f2v2_1@example.com', password: 'pw1' },
    { name: 'F2V2 Farmer 2', phone: '9999940002', email: 'f2v2_2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'F2V2 Farm 1', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user1Id, name: 'F2V2 Farm 2', landArea: 1, landAreaUnit: 'acres' },
  ]);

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

test('1-14. All 11 cattle profiles, newborn/growing/heifer/lactating/dry/combined/bull/bullock', () => {
  const nbMale = buildCattleCareProfile({
    _id: 'nb_m',
    cattleStage: 'newborn_calf',
    sex: 'male',
    birthDate: '2026-12-23',
  });
  assert.deepEqual(nbMale.feedProfiles, ['NEWBORN_CALF']);
  assert.equal(nbMale.requiresFeedPlan, false);
  assert.ok(nbMale.automaticCareEligible.some((a) => a.templateId === 'care_bedding_cleanliness'));
  assert.equal(
    nbMale.automaticCareEligible.some((a) => a.activityCategory === 'milk_production'),
    false
  );

  const nbFemale = buildCattleCareProfile({
    _id: 'nb_f',
    cattleStage: 'newborn_calf',
    sex: 'female',
    birthDate: '2026-12-23',
  });
  assert.deepEqual(nbFemale.feedProfiles, ['NEWBORN_CALF']);

  const grow = buildCattleCareProfile({
    _id: 'gr_1',
    cattleStage: 'growing_calf',
    sex: 'female',
    weaningStatus: 'milk_dependent',
    approxAgeMonths: 4,
  });
  assert.deepEqual(grow.feedProfiles, ['GROWING_CALF']);

  const heifer = buildCattleCareProfile({
    _id: 'hf_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'heifer',
    approxAgeMonths: 18,
  });
  assert.deepEqual(heifer.feedProfiles, ['HEIFER_GROWTH']);

  const lac = buildCattleCareProfile({
    _id: 'lc_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  assert.deepEqual(lac.feedProfiles, ['LACTATING_COW']);
  assert.ok(lac.farmerConfigurationRequired.some((a) => a.templateId === 'care_morning_milk_recording'));

  const dry = buildCattleCareProfile({
    _id: 'dr_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
  });
  assert.deepEqual(dry.feedProfiles, ['DRY_COW']);
  assert.equal(dry.automaticCareEligible.some((a) => a.activityCategory === 'milk_production'), false);
  assert.equal(dry.farmerConfigurationRequired.some((a) => a.activityCategory === 'milk_production'), false);

  // 10. Pregnant + lactating combined
  const lacPreg = buildCattleCareProfile({
    _id: 'lp_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.deepEqual(lacPreg.feedProfiles, ['LACTATING_COW', 'PREGNANT_COW']);

  // 11. Pregnant + dry combined
  const dryPreg = buildCattleCareProfile({
    _id: 'dp_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.deepEqual(dryPreg.feedProfiles, ['DRY_COW', 'PREGNANT_COW']);

  // 12-14. Male maintenance, breeding bull, working bullock
  for (const [purpose, expectedProfile] of [
    ['maintenance', 'MALE_MAINTENANCE'],
    ['breeding', 'BREEDING_BULL'],
    ['agricultural_work', 'WORKING_BULLOCK'],
  ]) {
    const bull = buildCattleCareProfile({
      _id: `b_${purpose}`,
      cattleStage: 'adult_cow',
      sex: 'male',
      malePurpose: purpose,
    });
    assert.deepEqual(bull.feedProfiles, [expectedProfile]);
    assert.equal(bull.automaticCareEligible.some((a) => a.activityCategory === 'milk_production'), false);
    assert.equal(bull.reviewOnlyActivities.some((a) => a.templateId === 'care_pregnancy_observation'), false);
  }

  // Verify all 11 F2 profiles exist in FEED_PROFILES
  assert.equal(Object.keys(FEED_PROFILES).length, 11);
});

test('15-21. Deduplication, conflicts, vet restriction precedence, missing weight, unknown milk, unverified templates', () => {
  const lacPreg = buildCattleCareProfile({
    _id: 'dup_chk',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  const allIds = [
    ...lacPreg.automaticCareEligible,
    ...lacPreg.farmerConfigurationRequired,
    ...lacPreg.additionalInformationRequired,
    ...lacPreg.reviewOnlyActivities,
    ...lacPreg.veterinaryConfirmationRequired,
  ].map((x) => x.templateId);
  assert.equal(allIds.length, new Set(allIds).size);

  // 16. Conflicting physiological info
  const conflict = buildCattleCareProfile({
    _id: 'conf_1',
    cattleStage: 'adult_cow',
    sex: 'male',
    breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
  });
  assert.equal(conflict.careProfileStatus, 'conflicting_data');
  assert.equal(conflict.automaticCareEligible.length, 0);

  // 17. Veterinary restriction precedence
  const vet = buildCattleCareProfile({
    _id: 'vet_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
    dietaryRestriction: { status: 'veterinary_restriction', note: 'Low grain' },
  });
  assert.equal(vet.careProfileStatus, 'review_required');
  assert.ok(vet.veterinaryConfirmationRequired.some((x) => x.reasonCode === 'VETERINARY_RESTRICTION_ACTIVE'));

  // 18-19. Missing weight does NOT block basic care; unknown milk stays unknown
  const noWeight = buildCattleCareProfile({
    _id: 'nw_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'not_sure',
  });
  assert.equal(noWeight.lactationStatus, 'unknown');
  assert.ok(noWeight.missingInputs.includes('body_weight'));

  const noWeightDry = buildCattleCareProfile({
    _id: 'nwd_1',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
  });
  assert.ok(noWeightDry.automaticCareEligible.some((a) => a.templateId === 'care_general_health_inspection'));

  // 20-21. Unverified templates never become automaticCareEligible; farmer routines stay in farmerConfigurationRequired
  assert.equal(
    lacPreg.automaticCareEligible.some((a) => a.templateId === 'care_pregnancy_observation'),
    false
  );
  assert.ok(
    lacPreg.farmerConfigurationRequired.some((a) => a.templateId === 'care_adult_feeding_routine')
  );
});

test('22-29. API integration: legacy cattle, no feed plan required, lifecycle update, cross-farmer & farm isolation, no Task creation', async () => {
  const legacyCow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F2V2-LEG-1',
    name: 'Legacy Cow',
    species: 'Cattle',
    category: 'Cow',
    gender: 'Female',
    status: 'Milking',
    lifeStage: 'Adult',
  });

  // Create an active feed plan to confirm it remains untouched
  const plan = await CattleFeedPlan.create({
    planId: 'plan_f2v2_keep_1',
    planGroupId: 'grp_f2v2_1',
    ownerId: user1Id,
    farmId: farm1Id,
    animalId: legacyCow._id,
    planName: 'Existing Plan',
    effectiveStartDate: '2026-12-24',
    status: 'active',
    entries: [{ entryId: 'e1', feedId: 'napier_co4', feedName: { en: 'Napier CO 4', ta: 'N' }, category: 'green_fodder', quantity: 10, unit: 'kg', session: 'morning' }],
  });

  const cpRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/care-profile`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(cpRes.status, 200);
  const cpData = await cpRes.json();
  assert.equal(cpData.careProfile.requiresFeedPlan, false);
  assert.equal(cpData.careProfile.hasActiveFeedPlan, true);
  assert.deepEqual(cpData.careProfile.feedProfiles, ['LACTATING_COW']);

  // Farm list endpoint
  const farmRes = await fetch(`${baseUrl}/api/livestock/care-profiles?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(farmRes.status, 200);
  const farmData = await farmRes.json();
  assert.equal(farmData.careProfiles.length, 1);

  // 22. Lifecycle change updates care profile
  const beforeProfile = cpData.careProfile;
  await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ lactationStatus: 'dry' }),
  });
  const afterRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/care-profile`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const afterProfile = (await afterRes.json()).careProfile;
  const diff = detectCareProfileChanges(beforeProfile, afterProfile);
  assert.equal(diff.careProfileChanged, true);
  assert.deepEqual(afterProfile.feedProfiles, ['DRY_COW']);

  // 25. Existing feed plan preserved (entries unchanged)
  const planAfter = await CattleFeedPlan.findById(plan._id).lean();
  assert.equal(planAfter.entries[0].quantity, 10);

  // 26. Cross-farmer rejection
  const crossRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/care-profile`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossRes.status, 404);

  // 27. Farm isolation
  const wrongFarmRes = await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/care-profile?farmId=${farm2Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(wrongFarmRes.status, 404);

  // 29. No Task records created during care profile retrieval
  const tasksBeforeGet = await Task.countDocuments({});
  await fetch(`${baseUrl}/api/livestock/${legacyCow._id}/care-profile`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const tasksAfterGet = await Task.countDocuments({});
  assert.equal(tasksAfterGet, tasksBeforeGet);

  // 28. EN/TA labels check
  const lblSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/services/cattleCareProfileLabels.ts'),
    'utf8'
  );
  assert.ok(/ta:\s*'[^']+'/.test(lblSrc));
});
