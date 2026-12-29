const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const {
  loadFeedCatalogue,
  validateFeedCatalogue,
} = require('../services/livestock/feedCatalogueService');
const {
  generateFeedRecommendation,
} = require('../services/livestock/feedRecommendationService');
const { classifyCattle } = require('../services/livestock/cattleClassificationService');

const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const User = require('../models/User');
const FeedStock = require('../models/FeedStock');
const FeedPlanOverride = require('../models/FeedPlanOverride');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const livestockRoutes = require('../routes/livestock');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f3_feed_rec_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f3';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f3_test_1';
const farm2Id = 'farm_f3_test_2';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Livestock.syncIndexes();
  await Promise.all([
    Livestock.deleteMany({}),
    FeedStock.deleteMany({}),
    FeedPlanOverride.deleteMany({}),
    FarmFinanceEntry.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['f3test1@example.com', 'f3test2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F3 Farmer 1', phone: '9999920001', email: 'f3test1@example.com', password: 'pw1' },
    { name: 'F3 Farmer 2', phone: '9999920002', email: 'f3test2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'F3 Farm 1', landArea: 2, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user1Id, name: 'F3 Farm 2', landArea: 1, landAreaUnit: 'acres' },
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

test('1-4. F1 catalogue loading, missing dataset, duplicate feed IDs, and null nutrient preservation', () => {
  const cat = loadFeedCatalogue();
  assert.equal(cat.valid, true);
  assert.equal(cat.feeds.length, 30);

  const napier = cat.feeds.find((f) => f.id === 'napier_co4');
  assert.equal(napier.nutrients.dryMatterPctAsFed, 21.3);
  assert.equal(napier.nutrients.crudeProteinPctDM, null); // preserved null, not 0

  assert.throws(
    () => loadFeedCatalogue(path.resolve(__dirname, './non_existent_catalogue.json')),
    (err) => err.code === 'FEED_CATALOGUE_MISSING'
  );

  assert.throws(
    () =>
      validateFeedCatalogue({
        feeds: [
          { id: 'dup_1', category: 'green_fodder', name: { en: 'A', ta: 'A' } },
          { id: 'dup_1', category: 'green_fodder', name: { en: 'B', ta: 'B' } },
        ],
      }),
    (err) => err.code === 'DUPLICATE_FEED_ID'
  );
});

test('5-14. Life stage, sex, combined profiles, and bull/bullock recommendations', () => {
  const allAvail = loadFeedCatalogue().feeds.map((f) => ({ feedId: f.id, availability: 'available' }));

  const nbRec = generateFeedRecommendation({
    animal: { _id: 'nb1' },
    classification: classifyCattle({ _id: 'nb1', cattleStage: 'newborn_calf', sex: 'female', birthDate: '2026-12-23' }),
    mode: 'balanced_guidance',
    availableFeeds: allAvail,
  });
  assert.ok(nbRec.suggestedFeeds.length > 0);
  assert.ok(nbRec.suggestedFeeds.every((f) => f.category === 'calf_feed'));

  const growRec = generateFeedRecommendation({
    animal: { _id: 'gr1' },
    classification: classifyCattle({ _id: 'gr1', cattleStage: 'growing_calf', sex: 'female', weaningStatus: 'weaned' }),
    mode: 'balanced_guidance',
    availableFeeds: allAvail,
  });
  assert.ok(growRec.suggestedFeeds.some((f) => f.category === 'green_fodder'));

  const heiferRec = generateFeedRecommendation({
    animal: { _id: 'hf1' },
    classification: classifyCattle({ _id: 'hf1', cattleStage: 'adult_cow', sex: 'female', lactationStatus: 'heifer' }),
    mode: 'balanced_guidance',
    availableFeeds: allAvail,
  });
  assert.deepEqual(heiferRec.feedProfiles, ['HEIFER_GROWTH']);
  assert.ok(heiferRec.suggestedFeeds.every((f) => f.category !== 'calf_feed'));

  const lacRec = generateFeedRecommendation({
    animal: { _id: 'lc1' },
    classification: classifyCattle({ _id: 'lc1', cattleStage: 'adult_cow', sex: 'female', lactationStatus: 'lactating' }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(lacRec.feedProfiles, ['LACTATING_COW']);
  assert.equal(lacRec.scientificallyValidatedRation, false);

  const dryRec = generateFeedRecommendation({
    animal: { _id: 'dr1' },
    classification: classifyCattle({ _id: 'dr1', cattleStage: 'adult_cow', sex: 'female', lactationStatus: 'dry' }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(dryRec.feedProfiles, ['DRY_COW']);

  // 10. Pregnant + Lactating combined (no duplicate feedIds)
  const lacPregRec = generateFeedRecommendation({
    animal: { _id: 'lp1' },
    classification: classifyCattle({
      _id: 'lp1',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
      breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
    }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(lacPregRec.feedProfiles, ['LACTATING_COW', 'PREGNANT_COW']);
  const lpIds = lacPregRec.suggestedFeeds.map((f) => f.feedId);
  assert.equal(lpIds.length, new Set(lpIds).size);

  // 11. Pregnant + Dry combined
  const dryPregRec = generateFeedRecommendation({
    animal: { _id: 'dp1' },
    classification: classifyCattle({
      _id: 'dp1',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'dry',
      breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
    }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(dryPregRec.feedProfiles, ['DRY_COW', 'PREGNANT_COW']);

  // 12-14. Adult male maintenance, breeding bull, working bullock
  const maleM = generateFeedRecommendation({
    animal: { _id: 'mm1' },
    classification: classifyCattle({ _id: 'mm1', cattleStage: 'adult_cow', sex: 'male', malePurpose: 'maintenance' }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(maleM.feedProfiles, ['MALE_MAINTENANCE']);

  const bullB = generateFeedRecommendation({
    animal: { _id: 'bb1' },
    classification: classifyCattle({ _id: 'bb1', cattleStage: 'adult_cow', sex: 'male', malePurpose: 'breeding' }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(bullB.feedProfiles, ['BREEDING_BULL']);

  const bullW = generateFeedRecommendation({
    animal: { _id: 'bw1' },
    classification: classifyCattle({ _id: 'bw1', cattleStage: 'adult_cow', sex: 'male', malePurpose: 'agricultural_work' }),
    mode: 'balanced_guidance',
  });
  assert.deepEqual(bullW.feedProfiles, ['WORKING_BULLOCK']);
});

test('15-24. Unknown/conflicting classification, veterinary restriction, available filtering, budget & quantity validation', () => {
  const unkRec = generateFeedRecommendation({
    animal: { _id: 'u1' },
    classification: classifyCattle({ _id: 'u1', cattleStage: 'adult_cow', sex: 'unknown' }),
  });
  assert.equal(unkRec.recommendationStatus, 'insufficient_data');
  assert.equal(unkRec.suggestedFeeds.length, 0);

  const conflictRec = generateFeedRecommendation({
    animal: { _id: 'c1' },
    classification: classifyCattle({
      _id: 'c1',
      cattleStage: 'adult_cow',
      sex: 'male',
      breedingSummary: { pregnancyStatus: 'confirmed_pregnant' },
    }),
  });
  assert.equal(conflictRec.recommendationStatus, 'conflicting_data');
  assert.equal(conflictRec.suggestedFeeds.length, 0);

  const vetRec = generateFeedRecommendation({
    animal: { _id: 'v1' },
    classification: classifyCattle({
      _id: 'v1',
      cattleStage: 'adult_cow',
      sex: 'female',
      lactationStatus: 'lactating',
      dietaryRestriction: { status: 'veterinary_restriction', note: 'Low grain diet' },
    }),
    mode: 'balanced_guidance',
  });
  assert.equal(vetRec.recommendationStatus, 'review_required');
  assert.equal(vetRec.suggestedFeeds.length, 0);
  assert.ok(vetRec.warnings.includes('VETERINARY_RESTRICTION_REVIEW_REQUIRED'));

  // 18-24. Mode A available feed, missing categories, Mode C budget, quantity validation, no auto quantities
  const availOnly = generateFeedRecommendation({
    animal: { _id: 'a1' },
    classification: classifyCattle({ _id: 'a1', cattleStage: 'adult_cow', sex: 'female', lactationStatus: 'lactating' }),
    mode: 'available_feed',
    availableFeeds: [
      { feedId: 'napier_co4', availability: 'available', purchasePricePerUnit: 4, isOwnGrown: true },
      { feedId: 'groundnut_cake', availability: 'available' },
    ],
    farmerQuantities: [
      { feedId: 'napier_co4', session: 'morning', quantity: 10, unit: 'kg' },
      { feedId: 'napier_co4', session: 'morning', quantity: 5, unit: 'kg' }, // duplicate session rejected
      { feedId: 'groundnut_cake', session: 'evening', quantity: 2, unit: 'L' }, // incompatible unit rejected
    ],
  });
  assert.equal(availOnly.suggestedFeeds.length, 2);
  assert.ok(availOnly.missingFeedCategories.includes('dry_fodder'));
  assert.ok(availOnly.missingFeedCategories.includes('supplement'));
  assert.equal(availOnly.estimatedDailyCost, 40); // 10 kg * ₹4
  assert.equal(availOnly.quantityValidationErrors.length, 2);
  assert.equal(availOnly.suggestedFeeds.find((f) => f.feedId === 'groundnut_cake').quantity, null);
  assert.equal(availOnly.suggestedFeeds.find((f) => f.feedId === 'groundnut_cake').quantitySource, null);
  assert.equal(availOnly.suggestedFeeds.find((f) => f.feedId === 'napier_co4').quantitySource, 'farmer_entered');
});

test('25-30. API integration: no stock deduction/expenses, FeedPlanOverride preserved, cross-farmer & farm isolation, EN/TA labels', async () => {
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F3-COW-01',
    name: 'Kaveri',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    gender: 'Female',
    lactationStatus: 'lactating',
  });

  const stock = await FeedStock.create({
    user: user1Id,
    feedType: 'Green Fodder',
    feedName: 'Napier CO 4',
    quantity: 200,
    unit: 'kg',
    costPerUnit: 3.5,
  });

  await FeedPlanOverride.create({
    user: user1Id,
    livestock: cow._id,
    feedType: 'Napier CO 4',
    originalAIQty: 12,
    modifiedQty: 15,
    modifiedBy: 'Farmer',
  });

  // Catalogue endpoint
  const catRes = await fetch(`${baseUrl}/api/livestock/feed-catalogue`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(catRes.status, 200);
  const catData = await catRes.json();
  assert.equal(catData.feeds.find((f) => f.id === 'napier_co4').availability, 'available');

  // Preview endpoint
  const prevRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-recommendation/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      mode: 'budget_comparison',
      farmerQuantities: [{ feedId: 'napier_co4', session: 'morning', quantity: 10, unit: 'kg' }],
    }),
  });
  assert.equal(prevRes.status, 200);
  const prevData = await prevRes.json();
  assert.equal(prevData.recommendation.hasApprovedFeedPlan, true);
  assert.equal(prevData.recommendation.preservesApprovedFeedPlan, true);
  assert.equal(prevData.recommendation.estimatedDailyCost, 35);

  // 25-27. Verify no stock deduction, no financial entry, FeedPlanOverride untouched
  const stockAfter = await FeedStock.findById(stock._id).lean();
  assert.equal(stockAfter.quantity, 200);
  const financeCount = await FarmFinanceEntry.countDocuments({ userId: user1Id });
  assert.equal(financeCount, 0);
  const overrideAfter = await FeedPlanOverride.findOne({ livestock: cow._id }).lean();
  assert.equal(overrideAfter.modifiedQty, 15);

  // 28. Cross-farmer rejection
  const crossRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-recommendation`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossRes.status, 404);

  // 29. Farm isolation
  const wrongFarmRes = await fetch(
    `${baseUrl}/api/livestock/${cow._id}/feed-recommendation?farmId=${farm2Id}`,
    { headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(wrongFarmRes.status, 404);

  // 30. English and Tamil labels present in mobile label service
  const labelSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/services/feedRecommendationLabels.ts'),
    'utf8'
  );
  assert.ok(labelSrc.includes('available_feed') && labelSrc.includes('balanced_guidance') && labelSrc.includes('budget_comparison'));
  assert.ok(/ta:\s*'[^']+'/.test(labelSrc));
});
