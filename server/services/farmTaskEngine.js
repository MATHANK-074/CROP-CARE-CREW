const crypto = require('crypto');
const Task = require('../models/Task');
const CultivationCycle = require('../models/CultivationCycle');
const SoilTestRecord = require('../models/SoilTestRecord');
const IrrigationLog = require('../models/IrrigationLog');
const {
  FarmDiaryEntry,
  FertilizerApplication,
  FarmInventoryItem,
  StockMovement,
} = require('../models/FarmOperations');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const MedicalRecord = require('../models/MedicalRecord');
const FeedQualityInspection = require('../models/FeedQualityInspection');
const MilkLog = require('../models/MilkLog');
const FeedUsageRecord = require('../models/FeedUsageRecord');
const { reconcileCattleCareTasksForFarm } = require('./livestock/cattleCareTaskService');

function localDateKey(d = new Date()) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function startOfDay(d = new Date()) {
  const dt = new Date(d);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function endOfDay(d = new Date()) {
  const dt = new Date(d);
  dt.setHours(23, 59, 59, 999);
  return dt;
}

function mapLegacyCategoryToUi(category) {
  switch (category) {
    case 'irrigation':
      return 'irrigation';
    case 'fertilization':
    case 'soil_management':
      return 'nutrition';
    case 'pest_control':
    case 'disease_treatment':
      return 'crop_protection';
    case 'harvesting':
      return 'harvest';
    case 'planting':
    case 'pruning':
    case 'weather_response':
      return 'field_work';
    default:
      return 'personal';
  }
}

function mapUiCategoryToLegacy(uiCat) {
  switch (uiCat) {
    case 'irrigation':
      return 'irrigation';
    case 'nutrition':
      return 'fertilization';
    case 'crop_protection':
      return 'pest_control';
    case 'harvest':
      return 'harvesting';
    case 'field_work':
      return 'pruning';
    default:
      return 'general';
  }
}

async function upsertGeneratedTask(filter, doc) {
  try {
    await Task.updateOne(
      filter,
      { $setOnInsert: doc },
      { upsert: true }
    );
  } catch (err) {
    // Ignore duplicate key races on concurrent generation
    if (!err || err.code !== 11000) {
      console.warn('Task upsert warning:', err.message);
    }
  }
}

async function ensureFarmTasksForFarm({ farm, userId }) {
  const todayStart = startOfDay(new Date());
  const todayKey = localDateKey(todayStart);

  const [activeCycles, soilTests, irrigationLogs, diaryIssues] = await Promise.all([
    CultivationCycle.find({
      farmId: farm.farmId,
      userId,
      status: { $in: ['active', 'harvesting'] },
    }).lean(),
    SoilTestRecord.find({ farmId: farm.farmId, userId })
      .sort({ sampleDate: -1 })
      .limit(1)
      .lean(),
    IrrigationLog.find({ farmId: farm.farmId, userId })
      .sort({ date: -1 })
      .limit(10)
      .lean(),
    FarmDiaryEntry.find({
      farmId: farm.farmId,
      userId,
      category: 'issue',
    })
      .sort({ date: -1 })
      .limit(5)
      .lean(),
  ]);

  const latestSoil = soilTests[0] || null;

  for (const cycle of activeCycles) {
    const plantingMs = cycle.plantingDate ? new Date(cycle.plantingDate).getTime() : Date.now();
    const das = Math.max(0, Math.floor((Date.now() - plantingMs) / 86_400_000));
    const cropIrr = irrigationLogs.filter((l) => l.cycleId === cycle.cycleId);
    const lastIrr = cropIrr[0] || null;
    const daysSinceIrr = lastIrr
      ? Math.floor((Date.now() - new Date(lastIrr.date).getTime()) / 86_400_000)
      : null;

    // 1. Moisture / Irrigation Assessment (never assumes irrigation occurred)
    if (daysSinceIrr === null || daysSinceIrr >= 3) {
      const genKey = `irr_assess:${farm.farmId}:${cycle.cycleId}:${todayKey}`;
      const reason =
        daysSinceIrr === null
          ? `No recent irrigation history recorded for ${cycle.cropName} (${das} DAS). Check soil moisture before deciding whether to irrigate.`
          : `Last recorded irrigation was ${daysSinceIrr} day(s) ago for ${cycle.cropName} (${das} DAS). Assess soil moisture before irrigating.`;
      await upsertGeneratedTask(
        { user: userId, farmId: farm.farmId, generationKey: genKey },
        {
          taskId: crypto.randomUUID(),
          user: userId,
          farmId: farm.farmId,
          cycleId: cycle.cycleId,
          cropName: cycle.cropName,
          title: `Check soil moisture — ${cycle.cropName}`,
          description: reason,
          category: 'irrigation',
          uiCategory: 'irrigation',
          priority: daysSinceIrr !== null && daysSinceIrr >= 5 ? 'high' : 'medium',
          dueDate: todayStart,
          status: 'pending',
          source: 'system_generated',
          taskSource: 'adaptive_assessment',
          ruleRef: 'tn-irrigation-assessment-v1',
          ruleVersion: 'v1.0',
          generationReason: reason,
          generationKey: genKey,
          generationType: 'individual_task',
          generationFactors: {
            cropStage: cycle.stage || `${das} DAS`,
            irrigationHistoryState: lastIrr ? 'RECORDED' : 'UNKNOWN',
          },
        }
      );
    }

    // 2. Weekly Crop Protection / Health Inspection
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekKey = localDateKey(weekStart);
    const inspKey = `crop_inspect:${farm.farmId}:${cycle.cycleId}:${weekKey}`;
    const recentIssue = diaryIssues.find((d) => d.cycleId === cycle.cycleId);
    const inspReason = recentIssue
      ? `Follow-up inspection for ${cycle.cropName} (${das} DAS) after recorded issue: ${recentIssue.title}.`
      : `Routine crop health & pest inspection for ${cycle.cropName} (${cycle.stage || `${das} DAS`}).`;
    await upsertGeneratedTask(
      { user: userId, farmId: farm.farmId, generationKey: inspKey },
      {
        taskId: crypto.randomUUID(),
        user: userId,
        farmId: farm.farmId,
        cycleId: cycle.cycleId,
        cropName: cycle.cropName,
        title: `Inspect crop health — ${cycle.cropName}`,
        description: inspReason,
        category: 'pest_control',
        uiCategory: 'crop_protection',
        priority: recentIssue ? 'high' : 'medium',
        dueDate: todayStart,
        status: 'pending',
        source: 'system_generated',
        taskSource: 'auto_lifecycle',
        ruleRef: 'tn-crop-inspection-v1',
        ruleVersion: 'v1.0',
        generationReason: inspReason,
        generationKey: inspKey,
        generationType: 'individual_task',
        generationFactors: {
          cropStage: cycle.stage || `${das} DAS`,
        },
      }
    );

    // 3. Soil & Nutrition Assessment (when no soil test is recorded)
    if (!latestSoil) {
      const monthKey = todayKey.slice(0, 7);
      const soilKey = `soil_assess:${farm.farmId}:${cycle.cycleId}:${monthKey}`;
      const soilReason = `No soil nutrient test is recorded for ${farm.name}. Consider conducting a soil assessment before applying fertilizer to ${cycle.cropName}.`;
      await upsertGeneratedTask(
        { user: userId, farmId: farm.farmId, generationKey: soilKey },
        {
          taskId: crypto.randomUUID(),
          user: userId,
          farmId: farm.farmId,
          cycleId: cycle.cycleId,
          cropName: cycle.cropName,
          title: `Soil & nutrient assessment — ${cycle.cropName}`,
          description: soilReason,
          category: 'soil_management',
          uiCategory: 'nutrition',
          priority: 'medium',
          dueDate: todayStart,
          status: 'pending',
          source: 'system_generated',
          taskSource: 'adaptive_assessment',
          ruleRef: 'tn-soil-assessment-v1',
          ruleVersion: 'v1.0',
          generationReason: soilReason,
          generationKey: soilKey,
          generationType: 'individual_task',
          generationFactors: { cropStage: cycle.stage || `${das} DAS` },
        }
      );
    }

    // 4. Harvest Readiness Check
    const expMs = cycle.expectedHarvestDate ? new Date(cycle.expectedHarvestDate).getTime() : null;
    if (cycle.status === 'harvesting' || (expMs && expMs - Date.now() <= 7 * 86_400_000)) {
      const harvKey = `harvest_ready:${farm.farmId}:${cycle.cycleId}:${weekKey}`;
      const harvReason =
        cycle.status === 'harvesting'
          ? `${cycle.cropName} is currently in harvesting status. Record harvest quantities as picking continues.`
          : `${cycle.cropName} is approaching its expected harvest window. Inspect maturity before harvesting.`;
      await upsertGeneratedTask(
        { user: userId, farmId: farm.farmId, generationKey: harvKey },
        {
          taskId: crypto.randomUUID(),
          user: userId,
          farmId: farm.farmId,
          cycleId: cycle.cycleId,
          cropName: cycle.cropName,
          title: `Review harvest readiness — ${cycle.cropName}`,
          description: harvReason,
          category: 'harvesting',
          uiCategory: 'harvest',
          priority: 'high',
          dueDate: todayStart,
          status: 'pending',
          source: 'system_generated',
          taskSource: 'auto_lifecycle',
          ruleRef: 'tn-harvest-window-v1',
          ruleVersion: 'v1.0',
          generationReason: harvReason,
          generationKey: harvKey,
          generationType: 'individual_task',
          generationFactors: { cropStage: cycle.stage || 'maturity' },
        }
      );
    }
  }

  try {
    await reconcileCattleCareTasksForFarm({ userId, farm });
  } catch (err) {
    console.error('Error reconciling cattle care tasks:', err?.message || err);
  }
}

async function getFarmTasksWithSummary({ farm, userId }) {
  await ensureFarmTasksForFarm({ farm, userId });

  const [tasks, cycles] = await Promise.all([
    Task.find({
      user: userId,
      farmId: farm.farmId,
      generationType: { $ne: 'daily_generation_tracker' },
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
    CultivationCycle.find({ farmId: farm.farmId, userId })
      .select('cycleId status')
      .lean(),
  ]);

  const cycleStatusMap = new Map(cycles.map((c) => [c.cycleId, c.status]));
  const todayStart = startOfDay(new Date()).getTime();
  const todayEnd = endOfDay(new Date()).getTime();

  const enriched = tasks.map((t) => {
    const origDate = t.originalDueDate || t.dueDate;
    const origMs = new Date(origDate).getTime();
    const followMs = t.followUpDate ? new Date(t.followUpDate).getTime() : null;
    const cycleStatus = t.cycleId ? cycleStatusMap.get(t.cycleId) : null;
    const isWindowClosed = Boolean(
      cycleStatus && ['completed', 'failed', 'cancelled'].includes(cycleStatus)
    );
    const isUnresolved =
      t.status === 'pending' ||
      t.status === 'in_progress' ||
      t.status === 'postponed' ||
      t.status === 'unconfirmed';
    const isPreviousPending = !isWindowClosed && isUnresolved && origMs < todayStart;
    const isDueToday =
      (origMs >= todayStart && origMs <= todayEnd) ||
      (followMs !== null && followMs >= todayStart && followMs <= todayEnd);
    const isOverdue = isPreviousPending;

    return {
      ...t,
      taskId: t.taskId || String(t._id),
      originalDueDate: origDate,
      uiCategory: t.uiCategory || mapLegacyCategoryToUi(t.category),
      taskSource:
        t.taskSource ||
        (t.source === 'user_created' ? 'farmer_created' : 'auto_lifecycle'),
      isOverdue,
      isPreviousPending,
      isWindowClosed,
      isDueToday,
    };
  });

  // Today's progress EXCLUDES historical unconfirmed tasks from today's denominator
  const todayEligible = enriched.filter(
    (t) =>
      !t.isPreviousPending &&
      !t.isWindowClosed &&
      (t.isDueToday ||
        (t.status === 'done' &&
          t.completedDate &&
          new Date(t.completedDate).getTime() >= todayStart)) &&
      t.status !== 'cancelled' &&
      t.status !== 'skipped'
  );
  const completedToday = todayEligible.filter((t) => t.status === 'done').length;
  const pendingToday = todayEligible.filter((t) => t.status !== 'done').length;
  const previousPendingCount = enriched.filter((t) => t.isPreviousPending).length;
  const overdueCount = previousPendingCount;
  const totalToday = todayEligible.length;
  const completionPercent =
    totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : null;

  return {
    tasks: enriched,
    summary: {
      totalToday,
      completedToday,
      pendingToday,
      overdueCount,
      previousPendingCount,
      completionPercent,
    },
  };
}

async function confirmTaskActivity({ task, farm, userId, body }) {
  const idemKey =
    typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim()
      : '';
  if (
    idemKey &&
    task.completionIdempotencyKey &&
    task.completionIdempotencyKey === idemKey &&
    task.status === 'done'
  ) {
    return {
      task: task.toObject ? task.toObject() : task,
      linkedRecordType: task.linkedRecordType || '',
      linkedRecordId: task.linkedRecordId || '',
      deduplicated: true,
    };
  }

  const activityDate = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(activityDate.getTime())) {
    throw new Error('Invalid activity date');
  }
  if (activityDate.getTime() > Date.now() + 86_400_000) {
    throw new Error('Completion date cannot be in the future');
  }

  const uiCat = task.uiCategory || mapLegacyCategoryToUi(task.category);
  const outcome = String(body.outcome || '').trim();
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
  const photos = Array.isArray(body.photos) ? body.photos.slice(0, 5) : [];

  let linkedRecordType = '';
  let linkedRecordId = '';

  const isCattleTask =
    task.taskDomain === 'cattle_care' ||
    task.taskDomain === 'cattle_feeding' ||
    String(task.taskSource || '').startsWith('cattle_') ||
    Boolean(task.animalId);

  const MANDATORY_CATTLE_ACTIVITY_TEMPLATES = new Set([
    'care_morning_milk_recording',
    'care_evening_milk_recording',
    'care_feeding_record',
    'care_adult_feeding_routine',
  ]);
  const isMandatoryCattleActivity =
    MANDATORY_CATTLE_ACTIVITY_TEMPLATES.has(String(task.careTemplateId || '')) ||
    task.careCategory === 'veterinary_care';

  const isRoutineCheckRequest =
    !isMandatoryCattleActivity &&
    (body.routineCheck === true || outcome === 'routine_completed');

  if (isRoutineCheckRequest) {
    // Routine inspection/condition check acknowledgement:
    // No detailed MedicalRecord, no FeedQualityInspection, no stock deduction, no financial entry.
    linkedRecordType = 'routine_acknowledgement';
    linkedRecordId = task.taskId;
  } else if (isCattleTask) {
    // Activity-based livestock tasks CANNOT be completed directly without a verified activity record
    const reqRecordType = String(body.linkedRecordType || body.activityRecordType || '').trim();
    const reqRecordId = String(body.linkedRecordId || body.activityRecordId || '').trim();
    if (!reqRecordType || !reqRecordId) {
      const err = new Error(
        'Livestock care tasks require a saved activity record (health observation, feed inspection, feed usage, or milk record) before completion.'
      );
      err.code = 'ACTIVITY_RECORD_REQUIRED';
      err.statusCode = 400;
      throw err;
    }

    const mongoose = require('mongoose');
    let verified = false;
    if (reqRecordType === 'MedicalRecord' && mongoose.Types.ObjectId.isValid(reqRecordId)) {
      const rec = await MedicalRecord.findOne({ _id: reqRecordId, user: userId }).lean();
      if (
        rec &&
        (!rec.farmId || rec.farmId === farm.farmId) &&
        (!task.animalId || String(rec.livestock) === String(task.animalId))
      ) {
        verified = true;
      }
    } else if (reqRecordType === 'FeedQualityInspection') {
      const rec = await FeedQualityInspection.findOne({
        user: userId,
        farmId: farm.farmId,
        $or: [
          { inspectionId: reqRecordId },
          ...(mongoose.Types.ObjectId.isValid(reqRecordId) ? [{ _id: reqRecordId }] : []),
        ],
      }).lean();
      if (rec && (!task.animalId || !rec.animalId || String(rec.animalId) === String(task.animalId))) {
        verified = true;
      }
    } else if (reqRecordType === 'MilkLog' && mongoose.Types.ObjectId.isValid(reqRecordId)) {
      const rec = await MilkLog.findOne({ _id: reqRecordId, user: userId }).lean();
      if (
        rec &&
        (!rec.farmId || rec.farmId === farm.farmId) &&
        (!task.animalId || String(rec.livestock) === String(task.animalId))
      ) {
        verified = true;
      }
    } else if (reqRecordType === 'FeedUsageRecord') {
      const rec = await FeedUsageRecord.findOne({
        user: userId,
        farmId: farm.farmId,
        $or: [
          { usageId: reqRecordId },
          ...(mongoose.Types.ObjectId.isValid(reqRecordId) ? [{ _id: reqRecordId }] : []),
        ],
      }).lean();
      if (rec) {
        verified = true;
      }
    }

    if (!verified) {
      const err = new Error('Linked livestock activity record not found or does not match this farm/animal.');
      err.code = 'INVALID_LINKED_ACTIVITY';
      err.statusCode = 400;
      throw err;
    }

    linkedRecordType = reqRecordType;
    linkedRecordId = reqRecordId;
  } else if (uiCat === 'irrigation') {
    if (outcome === 'irrigated') {
      const log = await IrrigationLog.create({
        farmId: farm.farmId,
        userId,
        cycleId: task.cycleId || null,
        cropName: task.cropName || '',
        date: activityDate,
        method: body.method || 'drip',
        durationMinutes: Number(body.durationMinutes) || 30,
        waterVolumeLiters:
          body.waterVolumeLiters !== undefined && body.waterVolumeLiters !== null
            ? Number(body.waterVolumeLiters)
            : 0,
        measurementType: body.waterVolumeLiters ? 'measured' : 'unrecorded',
        notes: notes || task.title,
      });
      linkedRecordType = 'irrigation';
      linkedRecordId = log.logId;
    } else {
      // moisture_check or not_required -> diary observation ONLY (no IrrigationLog created)
      const entry = await FarmDiaryEntry.create({
        farmId: farm.farmId,
        userId,
        cycleId: task.cycleId || null,
        cropName: task.cropName || '',
        date: activityDate,
        category: 'observation',
        title: outcome === 'moisture_check' ? `Soil moisture checked (${task.cropName || farm.name})` : task.title,
        observation: notes || `Task assessment outcome: ${outcome || 'moisture_check'}`,
        photos,
      });
      linkedRecordType = 'diary';
      linkedRecordId = entry.diaryId;
    }
  } else if (uiCat === 'nutrition') {
    if (outcome === 'fertilizer_applied' && body.productName) {
      const costInr = body.costInr ? Number(body.costInr) : null;
      let linkedFinanceEntryId = null;
      if (costInr && costInr > 0) {
        const fin = await FarmFinanceEntry.create({
          farmId: farm.farmId,
          userId,
          cycleId: task.cycleId || null,
          cropName: task.cropName || '',
          type: 'expense',
          category: 'fertilizer',
          amountInr: costInr,
          date: activityDate,
          notes: `Fertilizer: ${body.productName}`,
        });
        linkedFinanceEntryId = fin.entryId;
      }

      const app = await FertilizerApplication.create({
        farmId: farm.farmId,
        userId,
        cycleId: task.cycleId || null,
        cropName: task.cropName || '',
        date: activityDate,
        productName: String(body.productName).trim(),
        nutrientType: body.nutrientType || 'other',
        quantity: Number(body.quantity) || 0,
        unit: body.unit || 'kg',
        appliedArea: body.appliedArea ? Number(body.appliedArea) : null,
        costInr,
        linkedFinanceEntryId,
        notes,
      });
      linkedRecordType = 'fertilizer';
      linkedRecordId = app.appId;
    } else {
      // soil_assessment -> diary observation ONLY (never modifies SoilTestRecord NPK)
      const entry = await FarmDiaryEntry.create({
        farmId: farm.farmId,
        userId,
        cycleId: task.cycleId || null,
        cropName: task.cropName || '',
        date: activityDate,
        category: 'observation',
        title: `Soil assessment — ${task.cropName || farm.name}`,
        observation: notes || 'Soil condition assessed.',
        photos,
      });
      linkedRecordType = 'diary';
      linkedRecordId = entry.diaryId;
    }
  } else if (uiCat === 'crop_protection') {
    const isIssue = outcome === 'symptoms_observed';
    const entry = await FarmDiaryEntry.create({
      farmId: farm.farmId,
      userId,
      cycleId: task.cycleId || null,
      cropName: task.cropName || '',
      date: activityDate,
      category: isIssue ? 'issue' : 'observation',
      title: isIssue
        ? `Symptoms observed — ${task.cropName || farm.name}`
        : `Crop inspection — ${task.cropName || farm.name}`,
      observation:
        notes ||
        (isIssue ? 'Pest or disease symptoms observed during inspection.' : 'No pest or disease symptoms observed.'),
      photos,
    });
    linkedRecordType = 'diary';
    linkedRecordId = entry.diaryId;
  } else if (uiCat === 'field_work') {
    const entry = await FarmDiaryEntry.create({
      farmId: farm.farmId,
      userId,
      cycleId: task.cycleId || null,
      cropName: task.cropName || '',
      date: activityDate,
      category: 'activity',
      title: body.activitySubType ? `${body.activitySubType} — ${task.cropName || farm.name}` : task.title,
      observation: notes || `Completed ${body.activitySubType || 'field work'}.`,
      photos,
    });
    linkedRecordType = 'diary';
    linkedRecordId = entry.diaryId;
  } else if (outcome !== 'not_completed') {
    // Simple checklist / personal reminder task: require explicit completion confirmation
    if (outcome !== 'completed') {
      const err = new Error('Explicit completion confirmation or activity record is required.');
      err.code = 'ACTIVITY_RECORD_REQUIRED';
      err.statusCode = 400;
      throw err;
    }
    const entry = await FarmDiaryEntry.create({
      farmId: farm.farmId,
      userId,
      cycleId: task.cycleId || null,
      cropName: task.cropName || '',
      date: activityDate,
      category: 'activity',
      title: task.title,
      observation: notes || `Completed task: ${task.title}`,
      photos,
    });
    linkedRecordType = 'diary';
    linkedRecordId = entry.diaryId;
  }

  const nextStatus = outcome === 'not_completed' ? 'unconfirmed' : 'done';
  const updatedTask = await Task.findOneAndUpdate(
    { _id: task._id, user: userId },
    {
      $set: {
        status: nextStatus,
        completedDate: outcome === 'not_completed' ? null : activityDate,
        completedBy: outcome === 'not_completed' ? null : userId,
        completionOutcome: outcome || 'completed',
        completionNotes: notes,
        completionPhotos: photos,
        linkedRecordType,
        linkedRecordId,
        activityRecordType: linkedRecordType,
        activityRecordId: linkedRecordId,
        ...(idemKey ? { completionIdempotencyKey: idemKey } : {}),
      },
      $push: {
        taskHistory: {
          eventType: outcome === 'not_completed' ? 'marked_not_completed' : 'completed',
          fromStatus: task.status,
          toStatus: nextStatus,
          originalDueDate: task.originalDueDate || task.dueDate,
          followUpDate: task.followUpDate || null,
          actualActivityDate: outcome === 'not_completed' ? null : activityDate,
          remarks: notes,
          linkedRecordId,
          recordedAt: new Date(),
        },
      },
    },
    { new: true }
  ).lean();

  return { task: updatedTask, linkedRecordType, linkedRecordId };
}

async function postponeFarmTaskRecord({ task, userId, body }) {
  const mode = String(body.mode || (body.revisedDueDate ? 'custom_date' : 'not_sure_yet'));
  const reasonCode = typeof body.reasonCode === 'string' ? body.reasonCode.trim().slice(0, 60) : '';
  const remarks = typeof body.remarks === 'string'
    ? body.remarks.trim().slice(0, 500)
    : typeof body.reason === 'string'
    ? body.reason.trim().slice(0, 500)
    : '';

  let nextFollowUp = null;
  if (mode === 'later_today') {
    nextFollowUp = new Date(Date.now() + 4 * 3600_000);
  } else if (mode === 'tomorrow') {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    t.setHours(8, 0, 0, 0);
    nextFollowUp = t;
  } else if (mode === 'custom_date' && body.revisedDueDate) {
    nextFollowUp = new Date(body.revisedDueDate);
  }

  if (!task.originalDueDate) {
    task.originalDueDate = task.dueDate;
  }
  const prevStatus = task.status;
  if (mode === 'not_sure_yet' || !nextFollowUp) {
    task.status = 'unconfirmed';
    task.followUpDate = null;
  } else {
    task.followUpDate = nextFollowUp;
    // Keep originalDueDate untouched; for personal reminders also update dueDate
    if (task.taskSource === 'farmer_created' || task.taskSource === 'recurring_reminder') {
      task.dueDate = nextFollowUp;
    }
    task.status = 'postponed';
  }

  task.postponedCount = (task.postponedCount || 0) + 1;
  task.reasonCode = reasonCode;
  task.remarks = remarks;
  task.postponementHistory.push({
    fromDate: task.originalDueDate || task.dueDate,
    toDate: nextFollowUp,
    reasonCode,
    reason: remarks,
    recordedAt: new Date(),
  });
  task.taskHistory.push({
    eventType: mode === 'not_sure_yet' ? 'marked_not_sure' : 'postponed',
    fromStatus: prevStatus,
    toStatus: task.status,
    originalDueDate: task.originalDueDate || task.dueDate,
    followUpDate: nextFollowUp,
    reasonCode,
    remarks,
    recordedAt: new Date(),
  });

  await task.save();
  return task;
}

async function markTaskNotCompletedRecord({ task, userId, body }) {
  const reasonCode = typeof body.reasonCode === 'string' ? body.reasonCode.trim().slice(0, 60) : '';
  const remarks = typeof body.remarks === 'string' ? body.remarks.trim().slice(0, 500) : '';
  const prevStatus = task.status;

  if (!task.originalDueDate) {
    task.originalDueDate = task.dueDate;
  }
  task.status = 'unconfirmed';
  task.reasonCode = reasonCode;
  task.remarks = remarks;
  task.completionOutcome = 'not_completed';
  task.completionNotes = remarks;
  task.taskHistory.push({
    eventType: 'not_completed',
    fromStatus: prevStatus,
    toStatus: 'unconfirmed',
    originalDueDate: task.originalDueDate || task.dueDate,
    followUpDate: task.followUpDate || null,
    reasonCode,
    remarks,
    recordedAt: new Date(),
  });

  await task.save();
  return task;
}

async function buildSmartBriefing({ farm, userId, language = 'en' }) {
  const [{ tasks, summary }, activeCycles, soilTests] = await Promise.all([
    getFarmTasksWithSummary({ farm, userId }),
    CultivationCycle.find({
      farmId: farm.farmId,
      userId,
      status: { $in: ['active', 'harvesting'] },
    }).lean(),
    SoilTestRecord.find({ farmId: farm.farmId, userId })
      .sort({ sampleDate: -1 })
      .limit(1)
      .lean(),
  ]);

  const isTa = language === 'ta';
  const latestSoil = soilTests[0] || null;
  const highlights = [];
  const recommendations = [];

  highlights.push(
    isTa
      ? `இன்று ${summary.pendingToday} நிலுவைப் பணிகள் உள்ளன (${summary.completedToday} முடிந்தன).`
      : `${summary.pendingToday} pending task(s) for today (${summary.completedToday} completed).`
  );

  if (summary.overdueCount > 0) {
    highlights.push(
      isTa
        ? `${summary.overdueCount} பணிகள் காலதாமதமாக உள்ளன.`
        : `${summary.overdueCount} overdue task(s) need attention.`
    );
  }

  if (activeCycles.length > 0) {
    const names = activeCycles.map((c) => `${c.cropName} (${c.stage || c.status})`).join(', ');
    highlights.push(
      isTa ? `செயலில் உள்ள பயிர்கள்: ${names}` : `Active crops: ${names}`
    );
  } else {
    highlights.push(
      isTa
        ? 'தற்போது செயலில் உள்ள பயிர் சாகுபடிகள் இல்லை.'
        : 'No active crop cultivations recorded on this farm.'
    );
  }

  if (latestSoil) {
    highlights.push(
      isTa
        ? `சமீபத்திய மண் பரிசோதனை: pH ${latestSoil.ph ?? '—'} (${new Date(latestSoil.sampleDate).toLocaleDateString()}).`
        : `Latest soil test (${new Date(latestSoil.sampleDate).toLocaleDateString()}): pH ${latestSoil.ph ?? 'N/A'}.`
    );
  }

  const irrTask = tasks.find((t) => t.status === 'pending' && t.uiCategory === 'irrigation');
  if (irrTask) {
    recommendations.push(
      isTa
        ? `${irrTask.cropName || farm.name} வயலில் நீர்ப்பாசனம் செய்வதற்கு முன் மண் ஈரப்பதத்தைச் சரிபார்க்கவும்.`
        : `Review soil moisture in ${irrTask.cropName || farm.name} before deciding whether to irrigate.`
    );
  }
  const protTask = tasks.find((t) => t.status === 'pending' && t.uiCategory === 'crop_protection');
  if (protTask) {
    recommendations.push(
      isTa
        ? `${protTask.cropName || farm.name} பயிரில் பூச்சி அல்லது நோய் அறிகுறிகள் உள்ளதா எனப் பார்வையிடவும்.`
        : `Inspect ${protTask.cropName || farm.name} leaves for early pest or disease signs.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      isTa
        ? 'வரவிருக்கும் பணிகளுக்கு பண்ணை நாட்காட்டியைப் பார்க்கவும்.'
        : 'Review upcoming planned activities in your Smart Farm Calendar.'
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    farmId: farm.farmId,
    farmName: farm.name,
    summary,
    highlights,
    recommendations,
  };
}

module.exports = {
  mapLegacyCategoryToUi,
  mapUiCategoryToLegacy,
  ensureFarmTasksForFarm,
  getFarmTasksWithSummary,
  confirmTaskActivity,
  postponeFarmTaskRecord,
  markTaskNotCompletedRecord,
  buildSmartBriefing,
};
