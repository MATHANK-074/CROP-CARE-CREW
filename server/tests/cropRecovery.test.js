require('dotenv').config();
const assert = require('assert');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const RecoveryPlan = require('../models/RecoveryPlan');
const RecoveryTreatmentRecord = require('../models/RecoveryTreatmentRecord');
const RecoveryObservation = require('../models/RecoveryObservation');
const Task = require('../models/Task');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const Notification = require('../models/Notification');

const BASE = 'http://127.0.0.1:5001/api/tools/recovery';

async function run() {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI, { family: 4 });
  const cycle = await CultivationCycle.findOne({ status: { $in: ['active', 'harvesting'] } }).lean();
  assert.ok(cycle, 'Requires at least one active cultivation cycle in DB');
  const farm = await FarmPlot.findOne({ farmId: cycle.farmId, userId: cycle.userId }).lean();
  assert.ok(farm, 'Requires matching farm for cultivation cycle');

  const userId = String(cycle.userId);
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '10m' });
  const otherToken = jwt.sign({ id: new mongoose.Types.ObjectId().toString() }, process.env.JWT_SECRET, { expiresIn: '5m' });
  const createdPlanIds = [];
  const today = new Date().toISOString().slice(0, 10);

  try {
    // 1. Create disease-scan recovery plan + follow-up task
    const idemp1 = `test-rec-idemp-${Date.now()}`;
    const r1 = await fetch(`${BASE}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        cropId: 'potato',
        cropName: cycle.cropName,
        sourceType: 'disease_scan',
        diagnosisId: 'diag-fixture-001',
        conditionId: 'potato_early_blight',
        conditionName: 'Suspected Potato Early Blight',
        conditionVerificationStatus: 'ai_screened_suspected',
        managementApproach: 'integrated',
        nextFollowUpDate: today,
        idempotencyKey: idemp1,
      }),
    });
    const d1 = await r1.json();
    assert.strictEqual(r1.status, 201, JSON.stringify(d1));
    const planId = d1.plan.recoveryPlanId;
    createdPlanIds.push(planId);
    assert.strictEqual(d1.plan.status, 'not_started');

    // 2. Idempotency deduplication
    const r1Dup = await fetch(`${BASE}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        conditionName: 'Suspected Potato Early Blight',
        idempotencyKey: idemp1,
      }),
    });
    const d1Dup = await r1Dup.json();
    assert.strictEqual(r1Dup.status, 200);
    assert.strictEqual(d1Dup.deduplicated, true);

    // 3. Duplicate active plan prevention (409)
    const rConflict = await fetch(`${BASE}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        conditionId: 'potato_early_blight',
        conditionName: 'Suspected Potato Early Blight',
      }),
    });
    assert.strictEqual(rConflict.status, 409);

    // 4. Ownership check (403)
    const rForbidden = await fetch(`${BASE}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otherToken}` },
      body: JSON.stringify({
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        conditionName: 'Unauthorized',
      }),
    });
    assert.ok(rForbidden.status === 401 || rForbidden.status === 403);

    // 5. Verify follow-up Task created & deduplicated
    const tasks = await Task.find({ user: userId, generationKey: `recovery-followup:${planId}:${today}` }).lean();
    assert.strictEqual(tasks.length, 1);

    // 6. Record treatment + linked expense + status -> under_treatment
    const trRes = await fetch(`${BASE}/plans/${planId}/treatments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        treatmentDate: today,
        treatmentType: 'organic',
        productName: 'Trichoderma viride',
        quantity: 50,
        unit: 'g',
        expenseAmountInr: 120,
        recordExpense: true,
        idempotencyKey: `trt-test-${Date.now()}`,
      }),
    });
    const trData = await trRes.json();
    assert.strictEqual(trRes.status, 201);
    assert.strictEqual(trData.plan.status, 'under_treatment');
    assert.ok(trData.treatment.linkedFinanceEntryId);

    // 7. Record worsening observation -> status worsening + deduplicated notification
    const obRes = await fetch(`${BASE}/plans/${planId}/observations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        observationDate: today,
        conditionChange: 'worsening',
        notes: 'More spots on lower leaves',
        idempotencyKey: `obs-test-${Date.now()}`,
      }),
    });
    const obData = await obRes.json();
    assert.strictEqual(obRes.status, 201);
    assert.strictEqual(obData.plan.status, 'worsening');
    const notifs = await Notification.find({ userId, sourceModule: 'crop_recovery', sourceEntityId: planId }).lean();
    assert.strictEqual(notifs.length, 1);

    // 8. Complete recovery plan -> recovered + future pending tasks cancelled
    const compRes = await fetch(`${BASE}/plans/${planId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    const compData = await compRes.json();
    assert.strictEqual(compRes.status, 200);
    assert.strictEqual(compData.plan.status, 'recovered');
    const tasksAfter = await Task.find({ user: userId, generationKey: `recovery-followup:${planId}:${today}` }).lean();
    assert.strictEqual(tasksAfter[0].status, 'cancelled');

    // 9. Manual creation without disease scan (observation_only)
    const manRes = await fetch(`${BASE}/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        sourceType: 'manual',
        conditionId: 'manual_nutrient_check',
        conditionName: 'Leaf Yellowing Check',
        problemCategory: 'nutrient_deficiency',
        managementApproach: 'observation_only',
      }),
    });
    const manData = await manRes.json();
    assert.strictEqual(manRes.status, 201);
    createdPlanIds.push(manData.plan.recoveryPlanId);

    console.log('PASS: All 9/9 live Crop Recovery end-to-end API & integration tests passed.');
  } finally {
    // Cleanup synthetic test records
    for (const pid of createdPlanIds) {
      await RecoveryPlan.deleteMany({ recoveryPlanId: pid });
      await RecoveryTreatmentRecord.deleteMany({ recoveryPlanId: pid });
      await RecoveryObservation.deleteMany({ recoveryPlanId: pid });
      await Task.deleteMany({ generationKey: { $regex: `^recovery-followup:${pid}:` } });
      await FarmFinanceEntry.deleteMany({ sourceModule: 'crop_recovery', sourceIngredientId: pid });
      await Notification.deleteMany({ sourceModule: 'crop_recovery', sourceEntityId: pid });
    }
    await mongoose.disconnect();
  }
}

run().catch((e) => {
  console.error('FAIL:', e);
  process.exit(1);
});
