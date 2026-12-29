const express = require('express');
const crypto = require('crypto');
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const RecoveryPlan = require('../models/RecoveryPlan');
const RecoveryTreatmentRecord = require('../models/RecoveryTreatmentRecord');
const RecoveryObservation = require('../models/RecoveryObservation');
const Task = require('../models/Task');
const { normalizeCanonicalCrop } = require('../services/toolsDiseaseService');
const {
  cancelFutureRecoveryTasks,
  createLinkedTreatmentExpense,
  createRecoveryNotification,
  generateRecoveryGuidance,
  resolveNextStatusFromObservation,
  syncRecoveryFollowUpTask,
} = require('../services/cropRecoveryService');

const router = express.Router();

// POST /api/tools/recovery/plans
router.post('/plans', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      farmId,
      cultivationCycleId,
      cropId,
      cropName,
      sourceType = 'manual',
      diagnosisId = null,
      conditionId = 'unknown_condition',
      conditionName,
      conditionVerificationStatus = 'farmer_reported',
      problemCategory = 'disease',
      observedSeverity = 'moderate',
      firstObservedAt,
      affectedArea = null,
      symptoms = [],
      notes = '',
      initialPhotoReferences = [],
      managementApproach = 'observation_only',
      nextFollowUpDate = null,
      language = 'en',
      idempotencyKey,
      allowDuplicate = false,
    } = req.body || {};

    if (!farmId || !cultivationCycleId || !conditionName) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_INPUT',
        message: 'farmId, cultivationCycleId, and conditionName are required.',
      });
    }

    if (idempotencyKey) {
      const existingByKey = await RecoveryPlan.findOne({ userId, idempotencyKey }).lean();
      if (existingByKey) {
        return res.status(200).json({ success: true, deduplicated: true, plan: existingByKey });
      }
    }

    const farm = await FarmPlot.findOne({ farmId: String(farmId).trim(), userId }).lean();
    if (!farm) {
      return res.status(403).json({
        success: false,
        errorCode: 'FARM_ACCESS_DENIED',
        message: 'Authorized farm not found for this user.',
      });
    }

    const cycle = await CultivationCycle.findOne({
      cycleId: String(cultivationCycleId).trim(),
      farmId: farm.farmId,
      userId,
    }).lean();
    if (!cycle) {
      return res.status(404).json({
        success: false,
        errorCode: 'INVALID_CULTIVATION',
        message: 'Cultivation cycle not found for this farm.',
      });
    }

    const canonicalCrop = normalizeCanonicalCrop(cropId || cycle.cropName || cropName);

    // Duplicate active plan warning for same cultivation + condition
    if (!allowDuplicate) {
      const existingActive = await RecoveryPlan.findOne({
        userId,
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        conditionId: String(conditionId || 'unknown_condition').trim(),
        status: { $nin: ['recovered', 'archived'] },
      }).lean();
      if (existingActive) {
        return res.status(409).json({
          success: false,
          errorCode: 'DUPLICATE_ACTIVE_PLAN',
          message: 'An active recovery plan already exists for this cultivation and condition.',
          existingPlan: existingActive,
        });
      }
    }

    const recoveryPlanId = crypto.randomUUID();
    const today = new Date().toISOString().slice(0, 10);
    const guidance = generateRecoveryGuidance({
      cropId: canonicalCrop,
      conditionName,
      conditionId,
      cropStage: cycle.stage || '',
      managementApproach,
      conditionVerificationStatus,
      language: language === 'ta' ? 'ta' : 'en',
    });

    const plan = await RecoveryPlan.create({
      recoveryPlanId,
      userId,
      farmId: farm.farmId,
      farmName: farm.name || '',
      cultivationCycleId: cycle.cycleId,
      cropId: canonicalCrop,
      cropNameSnapshot: cropName || cycle.cropName,
      sourceType,
      diagnosisId,
      conditionId: String(conditionId || 'unknown_condition').trim(),
      conditionName: String(conditionName).trim(),
      conditionVerificationStatus,
      problemCategory,
      observedSeverity,
      firstObservedAt: firstObservedAt || today,
      affectedArea: affectedArea || { value: null, unit: '' },
      symptoms: Array.isArray(symptoms) ? symptoms : [],
      notes: String(notes || '').trim(),
      initialPhotoReferences: Array.isArray(initialPhotoReferences) ? initialPhotoReferences : [],
      managementApproach,
      status: 'not_started',
      statusHistory: [{ fromStatus: null, toStatus: 'not_started', reason: 'PLAN_CREATED', changedAt: new Date() }],
      nextFollowUpDate: nextFollowUpDate || null,
      advisorySnapshot: guidance.advisorySnapshot,
      advisorySourceReferences: (guidance.sources || []).map((s) => s.url).filter(Boolean),
      guidance: {
        immediateCare: guidance.immediateCare,
        treatmentGuidance: guidance.treatmentGuidance,
        monitoring: guidance.monitoring,
        followUp: guidance.followUp,
        limitationNote: guidance.limitationNote,
      },
      idempotencyKey: idempotencyKey || undefined,
    });

    if (nextFollowUpDate) {
      await syncRecoveryFollowUpTask({
        userId,
        farmId: farm.farmId,
        cultivationCycleId: cycle.cycleId,
        cropName: plan.cropNameSnapshot,
        recoveryPlanId,
        conditionName: plan.conditionName,
        scheduledDate: nextFollowUpDate,
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to create recovery plan.' });
  }
});

// GET /api/tools/recovery/plans
router.get('/plans', auth, async (req, res) => {
  try {
    const query = { userId: req.user.id };
    if (req.query.farmId) query.farmId = String(req.query.farmId).trim();
    if (req.query.status && req.query.status !== 'all') query.status = String(req.query.status).trim();
    if (!req.query.includeArchived) {
      query.status = query.status || { $ne: 'archived' };
    }
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ cropNameSnapshot: rx }, { conditionName: rx }, { farmName: rx }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const [items, total] = await Promise.all([
      RecoveryPlan.find(query).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      RecoveryPlan.countDocuments(query),
    ]);

    return res.status(200).json({ success: true, items, total, page, limit });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to list recovery plans.' });
  }
});

// GET /api/tools/recovery/plans/:planId
router.get('/plans/:planId', auth, async (req, res) => {
  try {
    const planId = String(req.params.planId || '').trim();
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: planId, userId: req.user.id }).lean();
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Recovery plan not found.' });
    }
    const [treatments, observations, tasks] = await Promise.all([
      RecoveryTreatmentRecord.find({ recoveryPlanId: planId, userId: req.user.id }).sort({ createdAt: -1 }).lean(),
      RecoveryObservation.find({ recoveryPlanId: planId, userId: req.user.id }).sort({ createdAt: -1 }).lean(),
      Task.find({
        user: req.user.id,
        generationKey: { $regex: `^recovery-followup:${planId}:` },
      }).sort({ dueDate: 1 }).lean(),
    ]);
    return res.status(200).json({ success: true, plan, treatments, observations, tasks });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to load recovery plan.' });
  }
});

// PATCH /api/tools/recovery/plans/:planId
router.patch('/plans/:planId', auth, async (req, res) => {
  try {
    const planId = String(req.params.planId || '').trim();
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: planId, userId: req.user.id });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    if (typeof req.body?.version === 'number' && req.body.version !== plan.version) {
      return res.status(409).json({
        success: false,
        errorCode: 'VERSION_CONFLICT',
        message: 'Recovery plan was modified elsewhere; please refresh.',
      });
    }

    const { nextFollowUpDate, managementApproach, notes, observedSeverity } = req.body || {};
    if (nextFollowUpDate !== undefined) plan.nextFollowUpDate = nextFollowUpDate || null;
    if (managementApproach) plan.managementApproach = managementApproach;
    if (notes !== undefined) plan.notes = String(notes || '').trim();
    if (observedSeverity) plan.observedSeverity = observedSeverity;
    plan.version += 1;
    await plan.save();

    if (nextFollowUpDate) {
      await syncRecoveryFollowUpTask({
        userId: req.user.id,
        farmId: plan.farmId,
        cultivationCycleId: plan.cultivationCycleId,
        cropName: plan.cropNameSnapshot,
        recoveryPlanId: plan.recoveryPlanId,
        conditionName: plan.conditionName,
        scheduledDate: nextFollowUpDate,
      }).catch(() => {});
    }

    return res.status(200).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to update recovery plan.' });
  }
});

// POST /api/tools/recovery/plans/:planId/treatments
router.post('/plans/:planId/treatments', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const planId = String(req.params.planId || '').trim();
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: planId, userId });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    const {
      treatmentDate,
      treatmentType,
      productName,
      quantity = null,
      unit = '',
      applicationMethod = '',
      treatedArea = null,
      notes = '',
      expenseAmountInr = null,
      recordExpense = false,
      photoReference = null,
      idempotencyKey,
    } = req.body || {};

    if (!treatmentType || !productName) {
      return res.status(400).json({ success: false, message: 'treatmentType and productName are required.' });
    }

    if (idempotencyKey) {
      const existing = await RecoveryTreatmentRecord.findOne({ userId, idempotencyKey }).lean();
      if (existing) return res.status(200).json({ success: true, deduplicated: true, treatment: existing });
    }

    const treatmentRecordId = crypto.randomUUID();
    const dateStr = treatmentDate || new Date().toISOString().slice(0, 10);
    let linkedFinanceEntryId = null;

    if (recordExpense && typeof expenseAmountInr === 'number' && expenseAmountInr > 0) {
      const entry = await createLinkedTreatmentExpense({
        userId,
        farmId: plan.farmId,
        cultivationCycleId: plan.cultivationCycleId,
        recoveryPlanId: plan.recoveryPlanId,
        treatmentRecordId,
        treatmentType,
        productName,
        quantity,
        unit,
        expenseAmountInr,
        treatmentDate: dateStr,
      });
      if (entry) linkedFinanceEntryId = entry.entryId;
    }

    const treatment = await RecoveryTreatmentRecord.create({
      treatmentRecordId,
      recoveryPlanId: plan.recoveryPlanId,
      userId,
      farmId: plan.farmId,
      cultivationCycleId: plan.cultivationCycleId,
      treatmentDate: dateStr,
      treatmentType,
      productName: String(productName).trim(),
      quantity: typeof quantity === 'number' ? quantity : null,
      unit: String(unit || '').trim(),
      applicationMethod: String(applicationMethod || '').trim(),
      treatedArea: treatedArea || { value: null, unit: '' },
      notes: String(notes || '').trim(),
      expenseAmountInr: typeof expenseAmountInr === 'number' ? expenseAmountInr : null,
      expenseAmountPaise: typeof expenseAmountInr === 'number' ? Math.round(expenseAmountInr * 100) : null,
      linkedFinanceEntryId,
      photoReference,
      idempotencyKey: idempotencyKey || undefined,
    });

    if (plan.status === 'not_started') {
      plan.statusHistory.push({
        fromStatus: plan.status,
        toStatus: 'under_treatment',
        reason: 'TREATMENT_RECORDED',
        changedAt: new Date(),
      });
      plan.status = 'under_treatment';
      plan.version += 1;
      await plan.save();
    }

    return res.status(201).json({ success: true, treatment: treatment.toObject(), plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to record treatment.' });
  }
});

// GET /api/tools/recovery/plans/:planId/treatments
router.get('/plans/:planId/treatments', auth, async (req, res) => {
  const items = await RecoveryTreatmentRecord.find({
    recoveryPlanId: String(req.params.planId || '').trim(),
    userId: req.user.id,
  }).sort({ createdAt: -1 }).lean();
  return res.status(200).json({ success: true, items });
});

// POST /api/tools/recovery/plans/:planId/observations
router.post('/plans/:planId/observations', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const planId = String(req.params.planId || '').trim();
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: planId, userId });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    const {
      observationDate,
      currentSymptoms = [],
      newSymptoms = [],
      observedSeverity = 'moderate',
      conditionChange = 'not_sure',
      newAffectedCount = null,
      photoReferences = [],
      notes = '',
      expertAssistanceNeeded = false,
      idempotencyKey,
    } = req.body || {};

    if (idempotencyKey) {
      const existing = await RecoveryObservation.findOne({ userId, idempotencyKey }).lean();
      if (existing) return res.status(200).json({ success: true, deduplicated: true, observation: existing });
    }

    const dateStr = observationDate || new Date().toISOString().slice(0, 10);
    const observation = await RecoveryObservation.create({
      recoveryPlanId: plan.recoveryPlanId,
      userId,
      farmId: plan.farmId,
      cultivationCycleId: plan.cultivationCycleId,
      observationDate: dateStr,
      currentSymptoms: Array.isArray(currentSymptoms) ? currentSymptoms : [],
      newSymptoms: Array.isArray(newSymptoms) ? newSymptoms : [],
      observedSeverity,
      conditionChange,
      newAffectedCount: typeof newAffectedCount === 'number' ? newAffectedCount : null,
      photoReferences: Array.isArray(photoReferences) ? photoReferences : [],
      notes: String(notes || '').trim(),
      expertAssistanceNeeded: Boolean(expertAssistanceNeeded),
      idempotencyKey: idempotencyKey || undefined,
    });

    const nextStatus = resolveNextStatusFromObservation(plan.status, conditionChange);
    if (nextStatus !== plan.status) {
      plan.statusHistory.push({
        fromStatus: plan.status,
        toStatus: nextStatus,
        reason: `OBSERVATION_${String(conditionChange).toUpperCase()}`,
        changedAt: new Date(),
      });
      plan.status = nextStatus;
      if (nextStatus === 'recovered') plan.completedAt = new Date();
    }
    plan.observedSeverity = observedSeverity;
    plan.version += 1;
    await plan.save();

    if (conditionChange === 'worsening') {
      await createRecoveryNotification({
        userId,
        farmId: plan.farmId,
        recoveryPlanId: plan.recoveryPlanId,
        eventType: 'worsening_condition',
        title: `${plan.cropNameSnapshot}: Condition Worsening`,
        message: `Observed worsening for ${plan.conditionName}. Consider further assessment or consulting an agricultural expert.`,
        dateKey: dateStr,
        priority: 'high',
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, observation: observation.toObject(), plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to record observation.' });
  }
});

// GET /api/tools/recovery/plans/:planId/observations
router.get('/plans/:planId/observations', auth, async (req, res) => {
  const items = await RecoveryObservation.find({
    recoveryPlanId: String(req.params.planId || '').trim(),
    userId: req.user.id,
  }).sort({ createdAt: -1 }).lean();
  return res.status(200).json({ success: true, items });
});

// POST /api/tools/recovery/plans/:planId/status
router.post('/plans/:planId/status', auth, async (req, res) => {
  try {
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: req.params.planId, userId: req.user.id });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    const { status, reason = 'MANUAL_STATUS_UPDATE' } = req.body || {};
    if (!status) return res.status(400).json({ success: false, message: 'status is required.' });

    if (status !== plan.status) {
      plan.statusHistory.push({ fromStatus: plan.status, toStatus: status, reason, changedAt: new Date() });
      plan.status = status;
      if (status === 'recovered') {
        plan.completedAt = new Date();
        await cancelFutureRecoveryTasks({ userId: req.user.id, recoveryPlanId: plan.recoveryPlanId }).catch(() => {});
      }
      plan.version += 1;
      await plan.save();
    }
    return res.status(200).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to update status.' });
  }
});

// POST /api/tools/recovery/plans/:planId/complete
router.post('/plans/:planId/complete', auth, async (req, res) => {
  try {
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: req.params.planId, userId: req.user.id });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    if (plan.status !== 'recovered') {
      plan.statusHistory.push({ fromStatus: plan.status, toStatus: 'recovered', reason: 'FARMER_CONFIRMED_RECOVERY', changedAt: new Date() });
      plan.status = 'recovered';
      plan.completedAt = new Date();
      plan.version += 1;
      await plan.save();
    }
    await cancelFutureRecoveryTasks({ userId: req.user.id, recoveryPlanId: plan.recoveryPlanId }).catch(() => {});
    return res.status(200).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to complete recovery plan.' });
  }
});

// POST /api/tools/recovery/plans/:planId/archive
router.post('/plans/:planId/archive', auth, async (req, res) => {
  try {
    const plan = await RecoveryPlan.findOne({ recoveryPlanId: req.params.planId, userId: req.user.id });
    if (!plan) return res.status(404).json({ success: false, message: 'Recovery plan not found.' });

    if (plan.status !== 'archived') {
      plan.statusHistory.push({ fromStatus: plan.status, toStatus: 'archived', reason: 'FARMER_ARCHIVED', changedAt: new Date() });
      plan.status = 'archived';
      plan.archivedAt = new Date();
      plan.version += 1;
      await plan.save();
    }
    await cancelFutureRecoveryTasks({ userId: req.user.id, recoveryPlanId: plan.recoveryPlanId }).catch(() => {});
    return res.status(200).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to archive recovery plan.' });
  }
});

module.exports = router;
