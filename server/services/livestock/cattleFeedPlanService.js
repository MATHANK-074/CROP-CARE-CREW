const CattleFeedPlan = require('../../models/CattleFeedPlan');
const {
  classifyCattle,
  detectFeedProfileChanges,
} = require('./cattleClassificationService');
const { loadFeedCatalogue } = require('./feedCatalogueService');
const {
  loadFeedRules,
  resolveApplicableFeedRules,
  mergeFeedProfiles,
  applyDietaryRestrictions,
} = require('./feedRecommendationService');

const KOLKATA_TIMEZONE = 'Asia/Kolkata';
const ALLOWED_UNITS = new Set(['kg', 'g', 'L', 'ml']);
const ALLOWED_SESSIONS = new Set(['morning', 'afternoon', 'evening', 'custom']);
const MASS_UNITS = new Set(['kg', 'g']);
const VOLUME_UNITS = new Set(['L', 'ml']);

function getKolkataTodayIso(referenceNow = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(referenceNow);
}

function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
}

function getCalendarMonthDays(isoDate) {
  if (!isValidIsoDate(isoDate)) return 30;
  const [y, m] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function convertCompatibleUnit(qty, fromUnit, toUnit) {
  const f = String(fromUnit || '').trim();
  const t = String(toUnit || '').trim();
  if (!f || !t) return null;
  if (f === t) return qty;
  if (f === 'g' && t === 'kg') return qty / 1000;
  if (f === 'kg' && t === 'g') return qty * 1000;
  if (f === 'ml' && t === 'L') return qty / 1000;
  if (f === 'L' && t === 'ml') return qty * 1000;
  return null;
}

function areUnitsCompatible(unitA, unitB) {
  if (unitA === unitB) return true;
  if (MASS_UNITS.has(unitA) && MASS_UNITS.has(unitB)) return true;
  if (VOLUME_UNITS.has(unitA) && VOLUME_UNITS.has(unitB)) return true;
  return false;
}

/**
 * Calculates daily, session, selected-days, and calendar-month estimated costs.
 * Never converts mass to volume. Distinguishes explicit 0 price from missing null price.
 */
function calculatePlanCost(
  entries = [],
  effectiveStartDate = getKolkataTodayIso(),
  effectiveEndDate = null,
  selectedDays = null
) {
  const sessionTotals = { morning: 0, afternoon: 0, evening: 0, custom: 0 };
  const sessionHasPriced = { morning: false, afternoon: false, evening: false, custom: false };
  const ingredientTotals = new Map();

  let dailySum = 0;
  let hasAnyPriced = false;
  let missingPriceCount = 0;

  for (const entry of entries) {
    const qty = Number(entry.quantity);
    const unit = entry.unit;
    const session = ALLOWED_SESSIONS.has(entry.session) ? entry.session : 'morning';

    // Aggregate daily quantity per ingredient (normalized to base kg or L when compatible)
    const baseUnit = MASS_UNITS.has(unit) ? 'kg' : 'L';
    const baseQty = convertCompatibleUnit(qty, unit, baseUnit);
    const aggKey = `${entry.feedId}:${baseUnit}`;
    const existingAgg = ingredientTotals.get(aggKey) || {
      feedId: entry.feedId,
      feedName: entry.feedName,
      category: entry.category,
      totalDailyQuantity: 0,
      unit: baseUnit,
      estimatedDailyCostINR: null,
    };
    if (baseQty !== null) {
      existingAgg.totalDailyQuantity =
        Math.round((existingAgg.totalDailyQuantity + baseQty) * 1000) / 1000;
    }

    const hasExplicitPrice =
      entry.pricePerUnit !== null &&
      entry.pricePerUnit !== undefined &&
      entry.pricePerUnit !== '' &&
      Number.isFinite(Number(entry.pricePerUnit)) &&
      Number(entry.pricePerUnit) >= 0;

    if (hasExplicitPrice) {
      const price = Number(entry.pricePerUnit);
      const pUnit = entry.priceUnit || unit;
      const normalizedForPrice = convertCompatibleUnit(qty, unit, pUnit);
      if (normalizedForPrice !== null) {
        const entryCost = Math.round(normalizedForPrice * price * 100) / 100;
        dailySum += entryCost;
        hasAnyPriced = true;
        sessionTotals[session] = Math.round((sessionTotals[session] + entryCost) * 100) / 100;
        sessionHasPriced[session] = true;
        existingAgg.estimatedDailyCostINR =
          Math.round(((existingAgg.estimatedDailyCostINR || 0) + entryCost) * 100) / 100;
      } else {
        missingPriceCount += 1;
      }
    } else {
      missingPriceCount += 1;
    }

    ingredientTotals.set(aggKey, existingAgg);
  }

  const dailyEstimatedCostINR = hasAnyPriced ? Math.round(dailySum * 100) / 100 : null;
  const monthDays = getCalendarMonthDays(effectiveStartDate);
  let activeDaysInMonth = monthDays;

  if (effectiveStartDate && effectiveEndDate && isValidIsoDate(effectiveStartDate) && isValidIsoDate(effectiveEndDate)) {
    const startMs = Date.parse(`${effectiveStartDate}T00:00:00Z`);
    const endMs = Date.parse(`${effectiveEndDate}T00:00:00Z`);
    const spanDays = Math.floor((endMs - startMs) / 86400000) + 1;
    if (spanDays >= 1 && spanDays < monthDays) {
      activeDaysInMonth = spanDays;
    }
  }

  const monthlyEstimatedCostINR =
    dailyEstimatedCostINR !== null
      ? Math.round(dailyEstimatedCostINR * activeDaysInMonth * 100) / 100
      : null;

  const selectedDaysEstimatedCostINR =
    dailyEstimatedCostINR !== null &&
    typeof selectedDays === 'number' &&
    Number.isFinite(selectedDays) &&
    selectedDays > 0
      ? Math.round(dailyEstimatedCostINR * selectedDays * 100) / 100
      : null;

  return {
    dailyEstimatedCostINR,
    monthlyEstimatedCostINR,
    selectedDaysEstimatedCostINR,
    calendarMonthDays: monthDays,
    applicableMonthDays: activeDaysInMonth,
    partialCost: missingPriceCount > 0,
    missingPriceCount,
    sessionCosts: {
      morning: sessionHasPriced.morning ? sessionTotals.morning : null,
      afternoon: sessionHasPriced.afternoon ? sessionTotals.afternoon : null,
      evening: sessionHasPriced.evening ? sessionTotals.evening : null,
      custom: sessionHasPriced.custom ? sessionTotals.custom : null,
    },
    ingredientTotals: Array.from(ingredientTotals.values()),
  };
}

/**
 * Validates feed plan dates, entries, units, duplicate session entries, and cattle safety.
 */
function validateFeedPlan(payload = {}, classification = {}, options = {}) {
  const errors = [];
  const warnings = [];
  const catalogue = loadFeedCatalogue();
  const feedById = new Map(catalogue.feeds.map((f) => [f.id, f]));

  const startDate = String(payload.effectiveStartDate || getKolkataTodayIso()).trim();
  if (!isValidIsoDate(startDate)) {
    errors.push({ code: 'INVALID_EFFECTIVE_DATE', message: 'Effective start date must be a valid YYYY-MM-DD date.' });
  }

  let endDate = null;
  if (payload.effectiveEndDate !== undefined && payload.effectiveEndDate !== null && payload.effectiveEndDate !== '') {
    const rawEnd = String(payload.effectiveEndDate).trim();
    if (!isValidIsoDate(rawEnd)) {
      errors.push({ code: 'INVALID_EFFECTIVE_DATE', message: 'Effective end date must be a valid YYYY-MM-DD date.' });
    } else if (isValidIsoDate(startDate) && rawEnd < startDate) {
      errors.push({ code: 'INVALID_EFFECTIVE_DATE', message: 'Effective end date cannot be before start date.' });
    } else {
      endDate = rawEnd;
    }
  }

  if (classification.classificationStatus === 'conflicting_data') {
    errors.push({ code: 'CONFLICTING_CATTLE_CLASSIFICATION', message: 'Resolve conflicting cattle details before activating a feed plan.' });
  }

  const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
  if (options.requireEntries && rawEntries.length === 0) {
    errors.push({ code: 'EMPTY_PLAN_ENTRIES', message: 'At least one feed entry is required.' });
  }

  const rulesConfig = loadFeedRules();
  const matchedRules = resolveApplicableFeedRules(classification, rulesConfig);
  const merged = mergeFeedProfiles(matchedRules, classification);

  if (classification.healthConsideration === 'veterinary_restriction') {
    warnings.push('VETERINARY_RESTRICTION_REVIEW_REQUIRED');
  }

  const seenSessionKeys = new Set();
  const normalizedEntries = [];
  const incompatibleFeedIds = [];

  for (let i = 0; i < rawEntries.length; i += 1) {
    const item = rawEntries[i] || {};
    const feedId = String(item.feedId || '').trim();
    if (!feedId) {
      errors.push({ code: 'MISSING_FEED_ID', message: 'Each feed entry must specify a feedId.' });
      continue;
    }

    const catFeed = feedById.get(feedId);
    const category = catFeed ? catFeed.category : String(item.category || 'commercial_feed').trim();
    const expectedUnit = catFeed ? catFeed.recordingUnit : String(item.unit || 'kg').trim();

    const session = String(item.session || 'morning').trim().toLowerCase();
    if (!ALLOWED_SESSIONS.has(session)) {
      errors.push({ code: 'INVALID_SESSION', feedId, message: `Invalid session: ${session}` });
      continue;
    }

    const customLabel =
      session === 'custom' && item.customSessionLabel
        ? String(item.customSessionLabel).trim()
        : null;
    const dupKey = `${feedId}:${session}:${customLabel || ''}`;
    if (seenSessionKeys.has(dupKey)) {
      errors.push({
        code: 'DUPLICATE_SESSION_ENTRY',
        feedId,
        session,
        message: `Duplicate entry for ${feedId} in ${session} session.`,
      });
      continue;
    }
    seenSessionKeys.add(dupKey);

    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      errors.push({ code: 'INVALID_QUANTITY', feedId, message: 'Quantity must be greater than 0.' });
      continue;
    }

    const unit = String(item.unit || expectedUnit).trim();
    if (!ALLOWED_UNITS.has(unit) || !areUnitsCompatible(unit, expectedUnit)) {
      errors.push({
        code: 'INCOMPATIBLE_UNIT',
        feedId,
        unit,
        expectedUnit,
        message: `Unit ${unit} is incompatible with ${expectedUnit} for ${feedId}.`,
      });
      continue;
    }

    // Check price unit compatibility if price is entered
    let pricePerUnit = null;
    let priceUnit = null;
    if (
      item.pricePerUnit !== null &&
      item.pricePerUnit !== undefined &&
      item.pricePerUnit !== ''
    ) {
      const p = Number(item.pricePerUnit);
      if (!Number.isFinite(p) || p < 0) {
        errors.push({ code: 'INVALID_PRICE', feedId, message: 'Price per unit cannot be negative.' });
        continue;
      }
      pricePerUnit = Math.round(p * 100) / 100;
      priceUnit = String(item.priceUnit || unit).trim();
      if (!areUnitsCompatible(priceUnit, unit)) {
        errors.push({
          code: 'INCOMPATIBLE_PRICE_UNIT',
          feedId,
          message: `Price unit ${priceUnit} is incompatible with quantity unit ${unit}.`,
        });
        continue;
      }
    }

    // Check physiological safety compatibility
    if (catFeed && classification.lifeStage && classification.lifeStage !== 'unknown') {
      const restrictionCheck = applyDietaryRestrictions(classification, [catFeed], merged);
      if (!restrictionCheck.blockedForVeterinaryReview && restrictionCheck.filteredFeeds.length === 0) {
        incompatibleFeedIds.push(feedId);
        if (options.strictEligibility) {
          errors.push({
            code: 'INCOMPATIBLE_FEED_FOR_CATTLE_STAGE',
            feedId,
            message: `${catFeed.name.en} is not suitable for this cattle life stage.`,
          });
          continue;
        } else {
          warnings.push(`INCOMPATIBLE_FEED:${feedId}`);
        }
      }
    }

    normalizedEntries.push({
      entryId: item.entryId ? String(item.entryId).trim() : `entry_${Date.now()}_${i}`,
      feedId,
      feedName: {
        en: catFeed ? catFeed.name.en : String(item?.feedName?.en || item.customName || feedId),
        ta: catFeed ? catFeed.name.ta : String(item?.feedName?.ta || item?.feedName?.en || feedId),
      },
      category,
      quantity: Math.round(qty * 1000) / 1000,
      unit,
      session,
      customSessionLabel: customLabel,
      pricePerUnit,
      priceUnit,
      priceSource:
        pricePerUnit !== null
          ? item.priceSource || 'farmer_entered'
          : item.isOwnGrown
          ? 'own_grown_not_priced'
          : 'unknown',
      quantitySource:
        item.quantitySource === 'farmer_reported_veterinary_advice'
          ? 'farmer_reported_veterinary_advice'
          : 'farmer_entered',
      isOwnGrown: Boolean(item.isOwnGrown),
      notes: item.notes ? String(item.notes).trim() : null,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings: Array.from(new Set(warnings)),
    effectiveStartDate: startDate,
    effectiveEndDate: endDate,
    entries: normalizedEntries,
    incompatibleFeedIds,
  };
}

function buildClassificationSnapshot(classification = {}) {
  return {
    lifeStage: classification.lifeStage || null,
    sex: classification.sex || null,
    lactationStatus: classification.lactationStatus || null,
    pregnancyStatus: classification.pregnancyStatus || null,
    feedProfiles: Array.isArray(classification.feedProfiles) ? classification.feedProfiles : [],
    classificationVersion: classification.classificationVersion || '1.0.0',
    bodyWeightKg: classification.bodyWeightKg ?? null,
    milkYieldLPerDay: classification.milkYieldLPerDay ?? null,
    healthConsideration: classification.healthConsideration || null,
  };
}

async function createFeedPlan({ ownerId, farmId, animal, payload = {} }) {
  if (payload.idempotencyKey) {
    const existing = await CattleFeedPlan.findOne({
      ownerId,
      idempotencyKey: String(payload.idempotencyKey).trim(),
    });
    if (existing) {
      return { plan: existing, idempotentHit: true };
    }
  }

  const classification = classifyCattle(animal);
  const validation = validateFeedPlan(payload, classification, {
    requireEntries: Boolean(payload.activate),
    strictEligibility: Boolean(payload.activate),
  });
  if (!validation.valid) {
    const err = new Error(validation.errors[0]?.message || 'Invalid feed plan.');
    err.statusCode = 400;
    err.code = validation.errors[0]?.code || 'INVALID_FEED_PLAN';
    err.errors = validation.errors;
    throw err;
  }

  const costSummary = calculatePlanCost(
    validation.entries,
    validation.effectiveStartDate,
    validation.effectiveEndDate
  );

  const rand = Math.random().toString(36).slice(2, 8);
  const planId = `plan_${Date.now()}_${rand}`;
  const planGroupId = `grp_${Date.now()}_${rand}`;

  const plan = new CattleFeedPlan({
    planId,
    planGroupId,
    ownerId,
    farmId: String(farmId),
    animalId: animal._id,
    planName: String(payload.planName || `${animal.name || animal.tagId} Feed Plan`).trim(),
    planVersion: 1,
    previousVersionPlanId: null,
    idempotencyKey: payload.idempotencyKey ? String(payload.idempotencyKey).trim() : undefined,
    planSource:
      payload.planSource === 'manual_farmer_practice' ? 'manual_farmer_practice' : 'f3_guided',
    classificationSnapshot: buildClassificationSnapshot(classification),
    entries: validation.entries,
    effectiveStartDate: validation.effectiveStartDate,
    effectiveEndDate: validation.effectiveEndDate,
    status: 'draft',
    warnings: validation.warnings,
    scientificallyValidatedRation: false,
    requiresReview: classification.requiresFeedPlanReview,
    reviewReasonCodes: classification.requiresFeedPlanReview ? classification.reasonCodes : [],
    costSummarySnapshot: {
      dailyEstimatedCostINR: costSummary.dailyEstimatedCostINR,
      monthlyEstimatedCostINR: costSummary.monthlyEstimatedCostINR,
      partialCost: costSummary.partialCost,
      missingPriceCount: costSummary.missingPriceCount,
      sessionCosts: costSummary.sessionCosts,
    },
  });

  await plan.save();

  if (payload.activate) {
    const activated = await activateFeedPlan({
      ownerId,
      animal,
      planId: plan.planId,
      expectedVersion: 1,
    });
    return { plan: activated, idempotentHit: false };
  }

  return { plan, idempotentHit: false };
}

async function activateFeedPlan({ ownerId, animal, planId, expectedVersion, referenceNow = new Date() }) {
  const plan = await CattleFeedPlan.findOne({ ownerId, animalId: animal._id, planId });
  if (!plan) {
    const err = new Error('Feed plan not found.');
    err.statusCode = 404;
    err.code = 'PLAN_NOT_FOUND';
    throw err;
  }

  if (plan.status === 'archived' || plan.status === 'superseded') {
    const err = new Error('Archived or superseded plans cannot be activated.');
    err.statusCode = 400;
    err.code = 'READ_ONLY_PLAN';
    throw err;
  }

  if (expectedVersion !== undefined && Number(expectedVersion) !== plan.planVersion) {
    const err = new Error('Plan version conflict. Reload the latest plan.');
    err.statusCode = 409;
    err.code = 'VERSION_CONFLICT';
    throw err;
  }

  if (plan.status === 'active') {
    return plan;
  }

  const classification = classifyCattle(animal);
  const validation = validateFeedPlan(
    {
      effectiveStartDate: plan.effectiveStartDate,
      effectiveEndDate: plan.effectiveEndDate,
      entries: plan.entries,
    },
    classification,
    { requireEntries: true, strictEligibility: true }
  );
  if (!validation.valid) {
    const err = new Error(validation.errors[0]?.message || 'Plan is incompatible with current cattle profile.');
    err.statusCode = 400;
    err.code = validation.errors[0]?.code || 'INCOMPATIBLE_PLAN';
    err.errors = validation.errors;
    throw err;
  }

  const todayIso = getKolkataTodayIso(referenceNow);
  if (plan.effectiveStartDate > todayIso) {
    plan.status = 'scheduled';
    plan.farmerConfirmedAt = new Date();
    await plan.save();
    return plan;
  }

  // Supersede any existing active plan for this animal before activating
  await CattleFeedPlan.updateMany(
    { ownerId, animalId: animal._id, status: 'active', planId: { $ne: plan.planId } },
    { $set: { status: 'superseded' } }
  );

  try {
    plan.status = 'active';
    plan.farmerConfirmedAt = new Date();
    await plan.save();
    return plan;
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('Another plan was activated concurrently for this animal.');
      err.statusCode = 409;
      err.code = 'ACTIVE_PLAN_CONFLICT';
      throw err;
    }
    throw error;
  }
}

async function createPlanRevision({ ownerId, animal, planId, updates = {}, expectedVersion }) {
  const existing = await CattleFeedPlan.findOne({ ownerId, animalId: animal._id, planId });
  if (!existing) {
    const err = new Error('Feed plan not found.');
    err.statusCode = 404;
    err.code = 'PLAN_NOT_FOUND';
    throw err;
  }

  if (existing.status === 'archived' || existing.status === 'superseded') {
    const err = new Error('Archived or superseded plans are read-only.');
    err.statusCode = 400;
    err.code = 'READ_ONLY_PLAN';
    throw err;
  }

  if (expectedVersion !== undefined && Number(expectedVersion) !== existing.planVersion) {
    const err = new Error('Plan version conflict.');
    err.statusCode = 409;
    err.code = 'VERSION_CONFLICT';
    throw err;
  }

  const classification = classifyCattle(animal);
  const mergedPayload = {
    planName: updates.planName ?? existing.planName,
    effectiveStartDate: updates.effectiveStartDate ?? existing.effectiveStartDate,
    effectiveEndDate:
      updates.effectiveEndDate !== undefined ? updates.effectiveEndDate : existing.effectiveEndDate,
    entries: updates.entries ?? existing.entries,
  };

  const validation = validateFeedPlan(mergedPayload, classification, {
    requireEntries: Boolean(updates.activate),
    strictEligibility: Boolean(updates.activate),
  });
  if (!validation.valid) {
    const err = new Error(validation.errors[0]?.message || 'Invalid feed plan update.');
    err.statusCode = 400;
    err.code = validation.errors[0]?.code || 'INVALID_FEED_PLAN';
    err.errors = validation.errors;
    throw err;
  }

  const costSummary = calculatePlanCost(
    validation.entries,
    validation.effectiveStartDate,
    validation.effectiveEndDate
  );

  // If editing a draft/scheduled plan in place
  if (existing.status === 'draft' || existing.status === 'scheduled') {
    existing.planName = String(mergedPayload.planName).trim();
    existing.effectiveStartDate = validation.effectiveStartDate;
    existing.effectiveEndDate = validation.effectiveEndDate;
    existing.entries = validation.entries;
    existing.classificationSnapshot = buildClassificationSnapshot(classification);
    existing.warnings = validation.warnings;
    existing.costSummarySnapshot = {
      dailyEstimatedCostINR: costSummary.dailyEstimatedCostINR,
      monthlyEstimatedCostINR: costSummary.monthlyEstimatedCostINR,
      partialCost: costSummary.partialCost,
      missingPriceCount: costSummary.missingPriceCount,
      sessionCosts: costSummary.sessionCosts,
    };
    await existing.save();

    if (updates.activate) {
      return activateFeedPlan({
        ownerId,
        animal,
        planId: existing.planId,
        expectedVersion: existing.planVersion,
      });
    }
    return existing;
  }

  // Editing an active or paused plan creates a new version, preserving the previous version
  const rand = Math.random().toString(36).slice(2, 8);
  const newPlanId = `plan_${Date.now()}_${rand}`;

  const revision = new CattleFeedPlan({
    planId: newPlanId,
    planGroupId: existing.planGroupId,
    ownerId,
    farmId: existing.farmId,
    animalId: animal._id,
    planName: String(mergedPayload.planName).trim(),
    planVersion: existing.planVersion + 1,
    previousVersionPlanId: existing.planId,
    planSource: existing.planSource,
    classificationSnapshot: buildClassificationSnapshot(classification),
    entries: validation.entries,
    effectiveStartDate: validation.effectiveStartDate,
    effectiveEndDate: validation.effectiveEndDate,
    status: 'draft',
    warnings: validation.warnings,
    scientificallyValidatedRation: false,
    requiresReview: false,
    reviewReasonCodes: [],
    costSummarySnapshot: {
      dailyEstimatedCostINR: costSummary.dailyEstimatedCostINR,
      monthlyEstimatedCostINR: costSummary.monthlyEstimatedCostINR,
      partialCost: costSummary.partialCost,
      missingPriceCount: costSummary.missingPriceCount,
      sessionCosts: costSummary.sessionCosts,
    },
  });

  await revision.save();

  if (updates.activate) {
    return activateFeedPlan({
      ownerId,
      animal,
      planId: revision.planId,
      expectedVersion: revision.planVersion,
    });
  }

  return revision;
}

async function pauseFeedPlan({ ownerId, animalId, planId }) {
  const plan = await CattleFeedPlan.findOne({ ownerId, animalId, planId });
  if (!plan) {
    const err = new Error('Feed plan not found.');
    err.statusCode = 404;
    err.code = 'PLAN_NOT_FOUND';
    throw err;
  }
  if (plan.status !== 'active' && plan.status !== 'scheduled') {
    const err = new Error('Only active or scheduled plans can be paused.');
    err.statusCode = 400;
    err.code = 'INVALID_STATUS_TRANSITION';
    throw err;
  }
  plan.status = 'paused';
  await plan.save();
  return plan;
}

async function resumeFeedPlan({ ownerId, animal, planId, referenceNow = new Date() }) {
  const plan = await CattleFeedPlan.findOne({ ownerId, animalId: animal._id, planId });
  if (!plan) {
    const err = new Error('Feed plan not found.');
    err.statusCode = 404;
    err.code = 'PLAN_NOT_FOUND';
    throw err;
  }
  if (plan.status !== 'paused') {
    const err = new Error('Only paused plans can be resumed.');
    err.statusCode = 400;
    err.code = 'INVALID_STATUS_TRANSITION';
    throw err;
  }

  const classification = classifyCattle(animal);
  const validation = validateFeedPlan(
    {
      effectiveStartDate: plan.effectiveStartDate,
      effectiveEndDate: plan.effectiveEndDate,
      entries: plan.entries,
    },
    classification,
    { requireEntries: true, strictEligibility: true }
  );
  if (!validation.valid) {
    const err = new Error(validation.errors[0]?.message || 'Plan is incompatible with current cattle status.');
    err.statusCode = 400;
    err.code = 'INCOMPATIBLE_RESUME';
    err.errors = validation.errors;
    throw err;
  }

  return activateFeedPlan({
    ownerId,
    animal,
    planId: plan.planId,
    expectedVersion: plan.planVersion,
    referenceNow,
  });
}

async function copyFeedPlan({ ownerId, sourcePlan, targetAnimal }) {
  const targetClassification = classifyCattle(targetAnimal);
  const validation = validateFeedPlan(
    {
      effectiveStartDate: getKolkataTodayIso(),
      entries: sourcePlan.entries,
    },
    targetClassification,
    { requireEntries: false, strictEligibility: false }
  );

  const sourceProfiles = sourcePlan.classificationSnapshot?.feedProfiles || [];
  const targetProfiles = targetClassification.feedProfiles || [];
  const profileDiff =
    JSON.stringify([...sourceProfiles].sort()) !== JSON.stringify([...targetProfiles].sort());

  const reviewCodes = ['COPIED_PLAN_QUANTITIES_REVIEW_REQUIRED'];
  if (profileDiff) reviewCodes.push('TARGET_PROFILE_DIFFERS_FROM_SOURCE');
  if (validation.incompatibleFeedIds.length > 0) reviewCodes.push('INCOMPATIBLE_COPIED_INGREDIENTS');
  if (targetClassification.healthConsideration === 'veterinary_restriction') {
    reviewCodes.push('VETERINARY_RESTRICTION_REVIEW_REQUIRED');
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const copiedPlan = new CattleFeedPlan({
    planId: `plan_${Date.now()}_${rand}`,
    planGroupId: `grp_${Date.now()}_${rand}`,
    ownerId,
    farmId: String(targetAnimal.farmId || sourcePlan.farmId),
    animalId: targetAnimal._id,
    planName: `${targetAnimal.name || targetAnimal.tagId} (Copy)`,
    planVersion: 1,
    previousVersionPlanId: null,
    planSource: 'copied_from_plan',
    copiedFromPlanId: sourcePlan.planId,
    copiedFromAnimalId: String(sourcePlan.animalId),
    incompatibleCopiedFeedIds: validation.incompatibleFeedIds,
    classificationSnapshot: buildClassificationSnapshot(targetClassification),
    entries: validation.entries,
    effectiveStartDate: getKolkataTodayIso(),
    effectiveEndDate: null,
    status: 'draft',
    warnings: validation.warnings,
    scientificallyValidatedRation: false,
    requiresReview: true,
    reviewReasonCodes: Array.from(new Set(reviewCodes)),
    costSummarySnapshot: calculatePlanCost(validation.entries, getKolkataTodayIso(), null),
  });

  await copiedPlan.save();
  return copiedPlan;
}

async function getEffectiveFeedPlan({ ownerId, animalId, referenceNow = new Date() }) {
  const todayIso = getKolkataTodayIso(referenceNow);
  const active = await CattleFeedPlan.findOne({ ownerId, animalId, status: 'active' }).lean();
  if (active) {
    if (!active.effectiveEndDate || active.effectiveEndDate >= todayIso) {
      return active;
    }
  }
  const scheduledDue = await CattleFeedPlan.findOne({
    ownerId,
    animalId,
    status: 'scheduled',
    effectiveStartDate: { $lte: todayIso },
  })
    .sort({ planVersion: -1 })
    .lean();

  if (scheduledDue && (!scheduledDue.effectiveEndDate || scheduledDue.effectiveEndDate >= todayIso)) {
    return scheduledDue;
  }
  return null;
}

async function getFeedPlanHistory({ ownerId, animalId }) {
  return CattleFeedPlan.find({ ownerId, animalId }).sort({ planVersion: -1, createdAt: -1 }).lean();
}

async function markPlanForReview({ ownerId, animal, prevClassification, nextClassification }) {
  const change = detectFeedProfileChanges(prevClassification, nextClassification);
  if (!change.requiresFeedPlanReview && !change.classificationChanged) {
    return [];
  }

  const plans = await CattleFeedPlan.find({
    ownerId,
    animalId: animal._id,
    status: { $in: ['active', 'scheduled'] },
  });

  const updated = [];
  for (const plan of plans) {
    const validation = validateFeedPlan(
      {
        effectiveStartDate: plan.effectiveStartDate,
        effectiveEndDate: plan.effectiveEndDate,
        entries: plan.entries,
      },
      nextClassification,
      { requireEntries: false, strictEligibility: false }
    );
    const reasons = new Set([
      ...(plan.reviewReasonCodes || []),
      ...change.changeReasons,
      ...(nextClassification.reasonCodes || []),
    ]);
    if (validation.incompatibleFeedIds.length > 0) {
      reasons.add('ACTIVE_PLAN_CONTAINS_INCOMPATIBLE_FEEDS');
    }
    plan.requiresReview = true;
    plan.reviewReasonCodes = Array.from(reasons);
    plan.warnings = Array.from(new Set([...(plan.warnings || []), ...validation.warnings]));
    await plan.save();
    updated.push(plan);
  }
  return updated;
}

/**
 * Computes read-only combined farm feed requirements across effective active plans.
 * Excludes draft, paused, archived, superseded, and future scheduled plans.
 */
async function getFarmFeedRequirements({ ownerId, farmId, animals = [], referenceNow = new Date() }) {
  const todayIso = getKolkataTodayIso(referenceNow);
  const activePlans = await CattleFeedPlan.find({
    ownerId,
    farmId: String(farmId),
    status: 'active',
  }).lean();

  const effectivePlans = activePlans.filter(
    (p) =>
      p.effectiveStartDate <= todayIso &&
      (!p.effectiveEndDate || p.effectiveEndDate >= todayIso)
  );

  const activeByAnimalId = new Map(effectivePlans.map((p) => [String(p.animalId), p]));
  const cattleWithActivePlans = effectivePlans.length;
  const cattleWithoutPlans = Math.max(0, animals.length - cattleWithActivePlans);
  const plansRequiringReview = effectivePlans.filter((p) => p.requiresReview).length;

  const combinedIngredientsMap = new Map();
  let combinedDailyCost = 0;
  let combinedMonthlyCost = 0;
  let hasAnyPriced = false;
  let missingPricePlansCount = 0;

  for (const plan of effectivePlans) {
    const cost = calculatePlanCost(
      plan.entries || [],
      plan.effectiveStartDate,
      plan.effectiveEndDate,
      null
    );
    if (cost.dailyEstimatedCostINR !== null) {
      combinedDailyCost += cost.dailyEstimatedCostINR;
      combinedMonthlyCost += cost.monthlyEstimatedCostINR || 0;
      hasAnyPriced = true;
    }
    if (cost.partialCost) {
      missingPricePlansCount += 1;
    }

    for (const ing of cost.ingredientTotals) {
      const key = `${ing.feedId}:${ing.unit}`;
      const existing = combinedIngredientsMap.get(key) || {
        feedId: ing.feedId,
        feedName: ing.feedName,
        category: ing.category,
        totalDailyQuantity: 0,
        unit: ing.unit,
      };
      existing.totalDailyQuantity =
        Math.round((existing.totalDailyQuantity + ing.totalDailyQuantity) * 1000) / 1000;
      combinedIngredientsMap.set(key, existing);
    }
  }

  return {
    farmId: String(farmId),
    asOfDate: todayIso,
    totalCattle: animals.length,
    cattleWithActivePlans,
    cattleWithoutPlans,
    plansRequiringReview,
    combinedIngredients: Array.from(combinedIngredientsMap.values()),
    combinedDailyEstimatedCostINR: hasAnyPriced ? Math.round(combinedDailyCost * 100) / 100 : null,
    combinedMonthlyEstimatedCostINR: hasAnyPriced ? Math.round(combinedMonthlyCost * 100) / 100 : null,
    partialCost: missingPricePlansCount > 0,
    missingPricePlansCount,
    activePlanByAnimalId: Object.fromEntries(activeByAnimalId),
    isPlannedRequirementOnly: true,
    actualConsumptionIncluded: false,
  };
}

module.exports = {
  getKolkataTodayIso,
  isValidIsoDate,
  getCalendarMonthDays,
  convertCompatibleUnit,
  calculatePlanCost,
  validateFeedPlan,
  createFeedPlan,
  activateFeedPlan,
  createPlanRevision,
  pauseFeedPlan,
  resumeFeedPlan,
  copyFeedPlan,
  getEffectiveFeedPlan,
  getFeedPlanHistory,
  markPlanForReview,
  getFarmFeedRequirements,
};
