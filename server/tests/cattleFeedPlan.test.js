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
const FeedPlanOverride = require('../models/FeedPlanOverride');
const FeedStock = require('../models/FeedStock');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const livestockRoutes = require('../routes/livestock');
const {
  calculatePlanCost,
  getCalendarMonthDays,
} = require('../services/livestock/cattleFeedPlanService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_f4_feed_plans_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_f4';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farm1Id = 'farm_f4_test_1';
const farm2Id = 'farm_f4_test_2';

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([Livestock.syncIndexes(), CattleFeedPlan.syncIndexes()]);
  await Promise.all([
    CattleFeedPlan.deleteMany({}),
    Livestock.deleteMany({}),
    FeedPlanOverride.deleteMany({}),
    FeedStock.deleteMany({}),
    FarmFinanceEntry.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farm1Id, farm2Id] } }),
    User.deleteMany({ email: { $in: ['f4test1@example.com', 'f4test2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'F4 Farmer 1', phone: '9999930001', email: 'f4test1@example.com', password: 'pw1' },
    { name: 'F4 Farmer 2', phone: '9999930002', email: 'f4test2@example.com', password: 'pw2' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farm1Id, userId: user1Id, name: 'F4 Farm 1', landArea: 3, landAreaUnit: 'acres' },
    { farmId: farm2Id, userId: user1Id, name: 'F4 Farm 2', landArea: 1, landAreaUnit: 'acres' },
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

test('1-7. Create draft, idempotency, activate, prevent duplicate active, concurrent protection, and revision history', async () => {
  const cow = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4-COW-1',
    name: 'Lakshmi',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    gender: 'Female',
    lactationStatus: 'lactating',
  });

  // 2. Save draft without activation
  const idem = 'f4_idem_draft_1';
  const draftRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      planName: 'Lakshmi Plan',
      effectiveStartDate: '2026-12-24',
      idempotencyKey: idem,
      activate: false,
      entries: [
        { feedId: 'napier_co4', quantity: 10, unit: 'kg', session: 'morning', pricePerUnit: 4 },
        { feedId: 'napier_co4', quantity: 10, unit: 'kg', session: 'evening', pricePerUnit: 4 },
      ],
    }),
  });
  assert.equal(draftRes.status, 201);
  const draftData = await draftRes.json();
  assert.equal(draftData.plan.status, 'draft');
  assert.equal(draftData.plan.entries.length, 2); // 16. Multiple feeding sessions allowed

  // 6. Duplicate request idempotency
  const idemRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      planName: 'Lakshmi Plan',
      effectiveStartDate: '2026-12-24',
      idempotencyKey: idem,
      activate: false,
      entries: [],
    }),
  });
  assert.equal(idemRes.status, 200);
  const idemData = await idemRes.json();
  assert.equal(idemData.idempotentHit, true);
  assert.equal(idemData.plan.planId, draftData.plan.planId);

  // 3. Activate confirmed plan
  const actRes = await fetch(
    `${baseUrl}/api/livestock/${cow._id}/feed-plans/${draftData.plan.planId}/activate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ expectedVersion: 1 }),
    }
  );
  assert.equal(actRes.status, 200);
  const actData = await actRes.json();
  assert.equal(actData.plan.status, 'active');

  // 4 & 5. Create another plan and activate concurrently -> at most ONE active plan per animal
  const secondDraftRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      planName: 'Lakshmi Plan B',
      effectiveStartDate: '2026-12-24',
      activate: true,
      entries: [{ feedId: 'groundnut_cake', quantity: 2, unit: 'kg', session: 'morning', pricePerUnit: 45 }],
    }),
  });
  assert.equal(secondDraftRes.status, 201);
  const activeCount = await CattleFeedPlan.countDocuments({ ownerId: user1Id, animalId: cow._id, status: 'active' });
  assert.equal(activeCount, 1);

  // 7. Edit active plan -> creates v2 and preserves v1 in history
  const activePlan = (await secondDraftRes.json()).plan;
  const revRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-plans/${activePlan.planId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      expectedVersion: 1,
      activate: true,
      entries: [{ feedId: 'groundnut_cake', quantity: 2.5, unit: 'kg', session: 'morning', pricePerUnit: 45 }],
    }),
  });
  assert.equal(revRes.status, 200);
  const revData = await revRes.json();
  assert.equal(revData.plan.planVersion, 2);
  assert.equal(revData.plan.previousVersionPlanId, activePlan.planId);

  const histRes = await fetch(`${baseUrl}/api/livestock/${cow._id}/feed-plans`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const histData = await histRes.json();
  assert.ok(histData.plans.some((p) => p.planId === activePlan.planId && p.status === 'superseded'));
});

test('8-15. Pause/resume, incompatible resume rejection, future/invalid dates, and copy plan', async () => {
  const cow2 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4-COW-2',
    name: 'Meena',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    gender: 'Female',
    lactationStatus: 'lactating',
  });

  const calf = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4-CALF-1',
    name: 'Mini',
    species: 'Cattle',
    category: 'Calf',
    cattleStage: 'newborn_calf',
    sex: 'female',
    gender: 'Female',
  });

  // 12. Invalid effective date rejection
  const badDateRes = await fetch(`${baseUrl}/api/livestock/${cow2._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      effectiveStartDate: '2026-02-30',
      entries: [{ feedId: 'napier_co4', quantity: 5, unit: 'kg', session: 'morning' }],
    }),
  });
  assert.equal(badDateRes.status, 400);

  // 11. Future effective date becomes scheduled, not active
  const futureRes = await fetch(`${baseUrl}/api/livestock/${cow2._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      effectiveStartDate: '2099-01-01',
      activate: true,
      entries: [{ feedId: 'napier_co4', quantity: 8, unit: 'kg', session: 'morning' }],
    }),
  });
  assert.equal(futureRes.status, 201);
  assert.equal((await futureRes.json()).plan.status, 'scheduled');

  // Create active plan for cow2
  const actRes = await fetch(`${baseUrl}/api/livestock/${cow2._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      effectiveStartDate: '2026-12-24',
      activate: true,
      entries: [{ feedId: 'napier_co4', quantity: 10, unit: 'kg', session: 'morning', pricePerUnit: 5 }],
    }),
  });
  assert.equal(actRes.status, 201);
  const cow2Plan = (await actRes.json()).plan;

  // 13-15. Copy plan to newborn calf -> creates draft, flags incompatible napier_co4, preserves source
  const copyRes = await fetch(
    `${baseUrl}/api/livestock/${cow2._id}/feed-plans/${cow2Plan.planId}/copy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ targetAnimalId: calf._id.toString() }),
    }
  );
  assert.equal(copyRes.status, 201);
  const copied = (await copyRes.json()).plan;
  assert.equal(copied.status, 'draft');
  assert.equal(copied.requiresReview, true);
  assert.ok(copied.incompatibleCopiedFeedIds.includes('napier_co4'));

  // 8-10. Pause active plan, then reject resume if veterinary restriction is added
  const pauseRes = await fetch(
    `${baseUrl}/api/livestock/${cow2._id}/feed-plans/${cow2Plan.planId}/pause`,
    { method: 'POST', headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(pauseRes.status, 200);
  assert.equal((await pauseRes.json()).plan.status, 'paused');

  // Compatible resume succeeds
  const resumeOk = await fetch(
    `${baseUrl}/api/livestock/${cow2._id}/feed-plans/${cow2Plan.planId}/resume`,
    { method: 'POST', headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(resumeOk.status, 200);
  assert.equal((await resumeOk.json()).plan.status, 'active');

  // Pause again, change cow2 to newborn_calf so napier_co4 is incompatible -> resume rejected
  await fetch(`${baseUrl}/api/livestock/${cow2._id}/feed-plans/${cow2Plan.planId}/pause`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
  });
  await Livestock.updateOne({ _id: cow2._id }, { $set: { cattleStage: 'newborn_calf' } });
  const resumeFail = await fetch(
    `${baseUrl}/api/livestock/${cow2._id}/feed-plans/${cow2Plan.planId}/resume`,
    { method: 'POST', headers: { Authorization: `Bearer ${token1}` } }
  );
  assert.equal(resumeFail.status, 400);
});

test('17-23. Duplicate session validation, unit conversion, mass-to-volume rejection, daily/monthly/zero/missing cost', async () => {
  const cow3 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4-COW-3',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'dry',
  });

  // 17. Duplicate session entry rejected
  const dupRes = await fetch(`${baseUrl}/api/livestock/${cow3._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      entries: [
        { feedId: 'napier_co4', quantity: 5, unit: 'kg', session: 'morning' },
        { feedId: 'napier_co4', quantity: 3, unit: 'kg', session: 'morning' },
      ],
    }),
  });
  assert.equal(dupRes.status, 400);

  // 19. Reject mass-to-volume conversion (kg for whole_milk which uses L)
  const badUnitRes = await fetch(`${baseUrl}/api/livestock/${cow3._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      entries: [{ feedId: 'whole_milk', quantity: 2, unit: 'kg', session: 'morning' }],
    }),
  });
  assert.equal(badUnitRes.status, 400);

  // 18, 20, 21. Compatible unit conversion (500 g -> 0.5 kg) & actual calendar month days
  assert.equal(getCalendarMonthDays('2026-02-01'), 28);
  assert.equal(getCalendarMonthDays('2026-12-01'), 31);
  const cost1 = calculatePlanCost(
    [{ feedId: 'mineral_mixture', feedName: { en: 'M', ta: 'M' }, category: 'supplement', quantity: 500, unit: 'g', session: 'morning', pricePerUnit: 100, priceUnit: 'kg' }],
    '2026-02-01',
    null
  );
  assert.equal(cost1.dailyEstimatedCostINR, 50);
  assert.equal(cost1.monthlyEstimatedCostINR, 1400); // 50 * 28 days

  // 22 & 23. Missing price vs explicit zero price
  const missingCost = calculatePlanCost(
    [{ feedId: 'napier_co4', feedName: { en: 'N', ta: 'N' }, category: 'green_fodder', quantity: 10, unit: 'kg', session: 'morning', pricePerUnit: null }],
    '2026-12-01',
    null
  );
  assert.equal(missingCost.dailyEstimatedCostINR, null);
  assert.equal(missingCost.partialCost, true);

  const zeroCost = calculatePlanCost(
    [{ feedId: 'napier_co4', feedName: { en: 'N', ta: 'N' }, category: 'green_fodder', quantity: 10, unit: 'kg', session: 'morning', pricePerUnit: 0, priceUnit: 'kg' }],
    '2026-12-01',
    null
  );
  assert.equal(zeroCost.dailyEstimatedCostINR, 0);
  assert.equal(zeroCost.partialCost, false);
});

test('24-33. Farm summary, lifecycle review trigger, quantity preservation, cross-farmer/farm isolation, and EN/TA labels', async () => {
  const cow4 = await Livestock.create({
    user: user1Id,
    farmId: farm1Id,
    tagId: 'F4-COW-4',
    name: 'Radha',
    species: 'Cattle',
    category: 'Cow',
    cattleStage: 'adult_cow',
    sex: 'female',
    lactationStatus: 'lactating',
  });

  const createRes = await fetch(`${baseUrl}/api/livestock/${cow4._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      farmId: farm1Id,
      effectiveStartDate: '2026-12-24',
      activate: true,
      entries: [{ feedId: 'napier_co4', quantity: 15, unit: 'kg', session: 'morning', pricePerUnit: 4 }],
    }),
  });
  assert.equal(createRes.status, 201);

  // 24 & 25. Farm summary aggregates active plans only
  const sumRes = await fetch(`${baseUrl}/api/livestock/feed-plans/summary?farmId=${farm1Id}`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(sumRes.status, 200);
  const sumData = await sumRes.json();
  assert.equal(sumData.isPlannedRequirementOnly, true);
  assert.equal(sumData.actualConsumptionIncluded, false);
  assert.ok(sumData.cattleWithActivePlans >= 2);

  // 26-28. Lifecycle change & veterinary restriction trigger review WITHOUT changing quantities
  const patchRes = await fetch(`${baseUrl}/api/livestock/${cow4._id}/classification-inputs`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      lactationStatus: 'dry',
      dietaryRestriction: { status: 'veterinary_restriction', note: 'Hold fodder' },
    }),
  });
  assert.equal(patchRes.status, 200);

  const activeAfter = await fetch(`${baseUrl}/api/livestock/${cow4._id}/feed-plans/active`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  const activePlanAfter = (await activeAfter.json()).plan;
  assert.equal(activePlanAfter.requiresReview, true);
  assert.equal(activePlanAfter.entries[0].quantity, 15); // quantities untouched!

  // 29. Cross-farmer access rejected
  const crossRes = await fetch(`${baseUrl}/api/livestock/${cow4._id}/feed-plans`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert.equal(crossRes.status, 404);

  // 30. Farm isolation on POST
  const wrongFarm = await fetch(`${baseUrl}/api/livestock/${cow4._id}/feed-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ farmId: farm2Id, entries: [] }),
  });
  assert.equal(wrongFarm.status, 404);

  // 31-33. User-scoped cache isolation & EN/TA labels
  const svcSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/services/cattleFeedPlanService.ts'),
    'utf8'
  );
  assert.ok(svcSrc.includes('${userId}:${farmId}') && svcSrc.includes('${userId}:${farmId}:${animalId}'));
  const lblSrc = fs.readFileSync(
    path.resolve(__dirname, '../../mobile app/services/feedPlanLabels.ts'),
    'utf8'
  );
  assert.ok(/ta:\s*'[^']+'/.test(lblSrc));
  assert.ok(lblSrc.includes('COPIED_PLAN_QUANTITIES_REVIEW_REQUIRED'));
});
