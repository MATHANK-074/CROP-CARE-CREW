const Task = require('../../models/Task');
const Livestock = require('../../models/Livestock');
const CattleFeedPlan = require('../../models/CattleFeedPlan');
const { buildCattleCareProfile } = require('./cattleCareProfileService');
const { classifyCattle } = require('./cattleClassificationService');
const { loadCattleCareKnowledge } = require('./cattleCareKnowledgeService');

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

function getLocalDateIso(dateInput = new Date(), timeZone = DEFAULT_TIMEZONE) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  }
}

function getSafeDueDateForLocalDay(scheduledLocalDate) {
  return new Date(`${scheduledLocalDate}T06:00:00.000Z`);
}

function isCattleActive(animal = {}) {
  if (!animal) return false;
  if (animal.isArchived === true) return false;
  const st = String(animal.status || '').trim().toLowerCase();
  if (st === 'sold' || st === 'deceased' || st === 'archived') return false;
  const sp = String(animal.species || '').toLowerCase();
  const cat = String(animal.category || '').toLowerCase();
  if (cat.includes('buffalo')) return false;
  return sp === 'cattle' || ['cow', 'calf', 'bull'].includes(cat);
}

function buildCattleTaskGenerationKey({ animalId, templateId, scheduledLocalDate, session }) {
  return `cattle_care:${String(animalId)}:${templateId}:${scheduledLocalDate}:${session || 'any'}`;
}

function mapCareCategoryToTaskCategory(careCategory) {
  if (careCategory === 'water_and_hydration') return 'irrigation';
  if (careCategory === 'feeding_and_nutrition') return 'fertilization';
  return 'general';
}

function mapCareCategoryToUiDomain(careCategory) {
  if (careCategory === 'feeding_and_nutrition') {
    return { taskDomain: 'cattle_feeding', uiCategory: 'nutrition' };
  }
  return { taskDomain: 'cattle_care', uiCategory: 'personal' };
}

function normalizeConfiguredRoutines(rawMap) {
  if (!rawMap) return {};
  if (rawMap instanceof Map) return Object.fromEntries(rawMap.entries());
  if (typeof rawMap === 'object') return { ...rawMap };
  return {};
}

function getTriggeredReviewTemplateIds(animal = {}, classification = {}, options = {}) {
  const triggered = new Set(Array.isArray(options.triggeredEvents) ? options.triggeredEvents : []);

  if (classification.pregnancyStatus === 'pregnant') {
    triggered.add('care_pregnancy_observation');
    if (animal?.breedingSummary?.lastInseminationDate || animal?.breedingSummary?.lastCalvingDate) {
      triggered.add('care_calving_preparation_review');
    }
  }
  if (classification.weaningStatus === 'weaning') {
    triggered.add('care_weaning_readiness_assessment');
  }
  if (classification.malePurpose === 'agricultural_work') {
    triggered.add('care_working_bullock_workload_review');
  }
  if (classification.healthConsideration === 'feed_plan_review_required') {
    triggered.add('care_hydration_assessment');
  }
  return triggered;
}

function buildSafetyWarning(tpl, careProfile) {
  if (careProfile.warnings.includes('VETERINARY_DIETARY_RESTRICTION')) {
    return {
      en: 'Veterinary dietary restriction recorded. Confirm with veterinarian before altering feed.',
      ta: 'கால்நடை மருத்துவர் உணவுக் கட்டுப்பாடு உள்ளது. மாற்றும் முன் மருத்துவரிடம் உறுதிப்படுத்தவும்.',
    };
  }
  if (tpl.routineType === 'veterinary_confirmed_reminder') {
    return {
      en: 'Farmer-reported veterinary instruction. Follow veterinarian guidance.',
      ta: 'விவசாயி பதிவு செய்த கால்நடை மருத்துவர் அறிவுறுத்தல். மருத்துவர் வழிகாட்டுதலைப் பின்பற்றவும்.',
    };
  }
  if (tpl.routineType === 'event_triggered_review') {
    return {
      en: 'Observation review only — consult a veterinarian if abnormal signs appear.',
      ta: 'கண்காணிப்பு மதிப்பாய்வு மட்டுமே — அறிகுறிகள் இருந்தால் மருத்துவரை அணுகவும்.',
    };
  }
  return {
    en: 'General daily care check only — not a medical or feed quantity prescription.',
    ta: 'பொதுத் தினசரிப் பராமரிப்புச் சரிபார்ப்பு மட்டுமே — மருத்துவ அல்லது தீவன அளவு பரிந்துரை அல்ல.',
  };
}

function buildAnimalDesiredTasks({
  userId,
  farmId,
  animal,
  scheduledLocalDate,
  hasActiveFeedPlan,
  knowledgeData,
  options = {},
  referenceNow = new Date(),
}) {
  if (!isCattleActive(animal)) {
    return {
      active: false,
      desiredDocs: [],
      eligibleTemplateIds: null,
      careProfileStatus: 'inactive',
    };
  }

  const configuredRoutines = {
    ...normalizeConfiguredRoutines(animal.careRoutineConfig),
    ...(options.configuredRoutines || {}),
  };

  const classification = classifyCattle(animal, {}, referenceNow);
  const careProfile = buildCattleCareProfile(
    animal,
    { classification, configuredRoutines, hasActiveFeedPlan, knowledgeData },
    referenceNow
  );

  const tasksToEnsure = [];
  for (const tpl of careProfile.automaticCareEligible) {
    tasksToEnsure.push({
      tpl,
      taskSource:
        tpl.routineType === 'farmer_configured_recurring'
          ? 'cattle_farmer_configured'
          : 'cattle_auto_care',
    });
  }

  const triggeredIds = getTriggeredReviewTemplateIds(animal, classification, options);
  for (const tpl of careProfile.reviewOnlyActivities) {
    if (tpl.routineType === 'event_triggered_review' && triggeredIds.has(tpl.templateId)) {
      tasksToEnsure.push({ tpl, taskSource: 'cattle_event_review' });
    }
  }

  const vetReminders = Array.isArray(animal.veterinaryReminders) ? animal.veterinaryReminders : [];
  for (const tpl of careProfile.veterinaryConfirmationRequired) {
    const matchedReminder = vetReminders.find(
      (r) =>
        r.status !== 'cancelled' &&
        r.status !== 'superseded' &&
        r.templateId === tpl.templateId &&
        r.scheduledDate === scheduledLocalDate &&
        Boolean(String(r.confirmedBy || '').trim() || String(r.notes || '').trim())
    );
    if (matchedReminder) {
      tasksToEnsure.push({ tpl, taskSource: 'cattle_vet_confirmed' });
    }
  }

  const animalName = animal.name || animal.tagId || 'Cattle';
  const dueDate = getSafeDueDateForLocalDay(scheduledLocalDate);
  const eligibleTemplateIds = new Set();

  const desiredDocs = tasksToEnsure.map(({ tpl, taskSource }) => {
    eligibleTemplateIds.add(tpl.templateId);
    const session = tpl.optionalSession || null;
    const generationKey = buildCattleTaskGenerationKey({
      animalId: animal._id,
      templateId: tpl.templateId,
      scheduledLocalDate,
      session,
    });
    const { taskDomain, uiCategory } = mapCareCategoryToUiDomain(tpl.activityCategory);
    const warning = buildSafetyWarning(tpl, careProfile);

    return {
      farmId: String(farmId),
      user: userId,
      animalId: animal._id,
      animalName,
      cropName: animalName,
      careTemplateId: tpl.templateId,
      careCategory: tpl.activityCategory,
      session,
      scheduledLocalDate,
      title: `${animalName}: ${tpl.title.en}`,
      titleTa: `${animalName}: ${tpl.title.ta}`,
      description: tpl.description.en,
      descriptionTa: tpl.description.ta,
      safetyWarning: warning.en,
      safetyWarningTa: warning.ta,
      priority: tpl.routineType === 'veterinary_confirmed_reminder' ? 'high' : 'medium',
      category: mapCareCategoryToTaskCategory(tpl.activityCategory),
      uiCategory,
      taskDomain,
      dueDate,
      originalDueDate: dueDate,
      dueTime: session === 'morning' ? '07:00' : session === 'evening' ? '17:30' : '',
      status: 'pending',
      taskSource,
      source: 'system_generated',
      ruleRef: tpl.templateId,
      ruleVersion: careProfile.knowledgeBaseVersion || '1.0.0-prototype',
      generationReason: `F4 V2 ${taskSource} (${(careProfile.feedProfiles || []).join(', ')})`,
      generationKey,
      generationType: 'individual_task',
    };
  });

  return {
    active: true,
    desiredDocs,
    eligibleTemplateIds,
    careProfileStatus: careProfile.careProfileStatus,
  };
}

async function applyBatchReconciliation({ userId, farmId, scheduledLocalDate, animalPlans }) {
  const animalIds = animalPlans.map((p) => p.animal._id);
  if (animalIds.length === 0) {
    return { createdCount: 0, cancelledCount: 0, tasks: [] };
  }

  const existingTasks = await Task.find({
    user: userId,
    farmId: String(farmId),
    animalId: { $in: animalIds },
    taskDomain: { $in: ['cattle_care', 'cattle_feeding'] },
    scheduledLocalDate: { $gte: scheduledLocalDate },
  }).lean();

  const existingByGenKey = new Set(existingTasks.map((t) => t.generationKey).filter(Boolean));
  const cancelBulkOps = [];
  const toInsert = [];

  for (const plan of animalPlans) {
    const aid = String(plan.animal._id);
    const animalExisting = existingTasks.filter((t) => String(t.animalId) === aid);

    for (const t of animalExisting) {
      if (!['pending', 'in_progress', 'postponed'].includes(t.status)) continue;
      const shouldCancel = !plan.active
        ? true
        : !plan.eligibleTemplateIds.has(t.careTemplateId);

      if (shouldCancel) {
        const reasonCode = !plan.active ? 'CATTLE_ARCHIVED' : 'PROFILE_UPDATED_OBSOLETE';
        const remarks = !plan.active
          ? 'Cattle archived or inactive; pending care tasks cancelled while preserving completed history.'
          : 'Animal care profile updated; obsolete pending task cancelled.';
        cancelBulkOps.push({
          updateOne: {
            filter: { _id: t._id, status: { $in: ['pending', 'in_progress', 'postponed'] } },
            update: {
              $set: { status: 'cancelled', reasonCode, remarks },
              $push: {
                taskHistory: {
                  eventType: 'auto_cancelled',
                  fromStatus: t.status,
                  toStatus: 'cancelled',
                  reasonCode,
                  remarks,
                  recordedAt: new Date(),
                },
              },
            },
          },
        });
      }
    }

    for (const doc of plan.desiredDocs) {
      if (!existingByGenKey.has(doc.generationKey)) {
        existingByGenKey.add(doc.generationKey);
        toInsert.push(doc);
      }
    }
  }

  let cancelledCount = 0;
  if (cancelBulkOps.length > 0) {
    const cancelRes = await Task.bulkWrite(cancelBulkOps, { ordered: false });
    cancelledCount = cancelRes.modifiedCount || 0;
  }

  let createdCount = 0;
  if (toInsert.length > 0) {
    try {
      const inserted = await Task.insertMany(toInsert, { ordered: false });
      createdCount = inserted.length;
    } catch (err) {
      if (err.code === 11000 || Array.isArray(err.writeErrors)) {
        createdCount = err.insertedDocs ? err.insertedDocs.length : 0;
      } else {
        throw err;
      }
    }
  }

  const finalTasks = await Task.find({
    user: userId,
    farmId: String(farmId),
    animalId: { $in: animalIds },
    taskDomain: { $in: ['cattle_care', 'cattle_feeding'] },
    scheduledLocalDate,
  }).lean();

  return { createdCount, cancelledCount, tasks: finalTasks };
}

async function reconcileCattleCareTasksForAnimal({
  userId,
  farm,
  animal,
  options = {},
  referenceNow = new Date(),
}) {
  if (!farm || String(farm.userId) !== String(userId)) {
    const err = new Error('Farm not found for user.');
    err.statusCode = 404;
    err.code = 'FARM_NOT_FOUND';
    throw err;
  }
  if (!animal || String(animal.user) !== String(userId) || (animal.farmId && String(animal.farmId) !== String(farm.farmId))) {
    const err = new Error('Animal not found in farm.');
    err.statusCode = 404;
    err.code = 'ANIMAL_NOT_FOUND';
    throw err;
  }

  const timeZone = farm.timezone || DEFAULT_TIMEZONE;
  const scheduledLocalDate = options.scheduledLocalDate || getLocalDateIso(referenceNow, timeZone);
  const knowledgeData = loadCattleCareKnowledge();
  const hasActiveFeedPlan = Boolean(
    await CattleFeedPlan.exists({ ownerId: userId, animalId: animal._id, status: 'active' })
  );

  const plan = buildAnimalDesiredTasks({
    userId,
    farmId: farm.farmId,
    animal,
    scheduledLocalDate,
    hasActiveFeedPlan,
    knowledgeData,
    options,
    referenceNow,
  });

  const { createdCount, cancelledCount, tasks } = await applyBatchReconciliation({
    userId,
    farmId: farm.farmId,
    scheduledLocalDate,
    animalPlans: [{ animal, ...plan }],
  });

  return {
    createdCount,
    cancelledCount,
    tasks,
    scheduledLocalDate,
    careProfileStatus: plan.careProfileStatus,
  };
}

async function reconcileCattleCareTasksForFarm({
  userId,
  farm,
  options = {},
  referenceNow = new Date(),
}) {
  if (!farm || String(farm.userId) !== String(userId)) {
    const err = new Error('Farm not found for user.');
    err.statusCode = 404;
    err.code = 'FARM_NOT_FOUND';
    throw err;
  }

  const timeZone = farm.timezone || DEFAULT_TIMEZONE;
  const scheduledLocalDate = options.scheduledLocalDate || getLocalDateIso(referenceNow, timeZone);
  const knowledgeData = loadCattleCareKnowledge();

  const [animals, activePlans] = await Promise.all([
    Livestock.find({
      user: userId,
      farmId: farm.farmId,
      $or: [{ species: 'Cattle' }, { category: { $in: ['Cow', 'Calf', 'Bull'] } }],
    }).lean(),
    CattleFeedPlan.find({
      ownerId: userId,
      farmId: farm.farmId,
      status: 'active',
    })
      .select('animalId')
      .lean(),
  ]);

  const activePlanAnimalSet = new Set(activePlans.map((p) => String(p.animalId)));

  const animalPlans = animals.map((animal) => ({
    animal,
    ...buildAnimalDesiredTasks({
      userId,
      farmId: farm.farmId,
      animal,
      scheduledLocalDate,
      hasActiveFeedPlan: activePlanAnimalSet.has(String(animal._id)),
      knowledgeData,
      options,
      referenceNow,
    }),
  }));

  const { createdCount, cancelledCount, tasks } = await applyBatchReconciliation({
    userId,
    farmId: farm.farmId,
    scheduledLocalDate,
    animalPlans,
  });

  return {
    farmId: farm.farmId,
    animalsProcessed: animals.length,
    createdCount,
    cancelledCount,
    tasks,
  };
}

module.exports = {
  getLocalDateIso,
  isCattleActive,
  buildCattleTaskGenerationKey,
  reconcileCattleCareTasksForAnimal,
  reconcileCattleCareTasksForFarm,
};
