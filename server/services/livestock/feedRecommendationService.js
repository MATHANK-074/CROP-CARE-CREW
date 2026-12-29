const fs = require('fs');
const path = require('path');
const {
  loadFeedCatalogue,
  validateFeedCatalogue,
  buildAvailableFeedMap,
} = require('./feedCatalogueService');

const ENGINE_VERSION = '1.0.0';
const DEFAULT_RULES_PATH = path.resolve(
  __dirname,
  '../../data/livestock/cattle_feed_rules_v1.json'
);

const ALLOWED_MODES = new Set(['available_feed', 'balanced_guidance', 'budget_comparison']);
const ALLOWED_SESSIONS = new Set(['morning', 'afternoon', 'evening']);
const MASS_UNITS = new Set(['kg', 'g']);
const VOLUME_UNITS = new Set(['L', 'l', 'ml']);

function loadFeedRules(rulesPath = DEFAULT_RULES_PATH) {
  if (!fs.existsSync(rulesPath)) {
    const err = new Error(`Feed rules file not found at ${rulesPath}`);
    err.code = 'FEED_RULES_MISSING';
    throw err;
  }
  return JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
}

/**
 * Resolves applicable rules for F2 feedProfiles ordered by priority.
 */
function resolveApplicableFeedRules(classification = {}, rulesConfig = loadFeedRules()) {
  const profiles = Array.isArray(classification.feedProfiles)
    ? classification.feedProfiles
    : ['INSUFFICIENT_DATA'];
  const allRules = Array.isArray(rulesConfig.rules) ? rulesConfig.rules : [];

  const matched = allRules
    .filter((r) => profiles.includes(r.feedProfile))
    .sort((a, b) => (a.priority || 100) - (b.priority || 100));

  return matched;
}

/**
 * Merges multiple physiological feed profiles without duplicating objectives,
 * candidate categories, or safety exclusions.
 */
function mergeFeedProfiles(matchedRules = [], classification = {}) {
  const feedingObjectives = [];
  const candidateCategories = new Set();
  const excludedCategories = new Set();
  const eligibleFeedIds = new Set();
  const explanations = [];

  for (const rule of matchedRules) {
    if (rule.feedingObjective && !feedingObjectives.includes(rule.feedingObjective)) {
      feedingObjectives.push(rule.feedingObjective);
    }
    for (const cat of rule.candidateCategories || []) {
      candidateCategories.add(cat);
    }
    for (const ex of rule.excludedCategories || []) {
      excludedCategories.add(ex);
    }
    for (const fid of rule.eligibleFeedIds || []) {
      eligibleFeedIds.add(fid);
    }
    if (rule.explanation) {
      explanations.push({
        ruleId: rule.ruleId,
        feedProfile: rule.feedProfile,
        en: rule.explanation.en,
        ta: rule.explanation.ta,
        sourceIds: rule.sourceIds || [],
      });
    }
  }

  // Safety precedence: exclusions always override candidate categories
  for (const ex of excludedCategories) {
    candidateCategories.delete(ex);
  }

  // Growing calf milk-dependent safety refinement
  if (
    classification.lifeStage === 'growing_calf' &&
    classification.weaningStatus === 'milk_dependent'
  ) {
    excludedCategories.add('silage');
    candidateCategories.delete('silage');
  }

  return {
    feedingObjectives,
    candidateCategories: Array.from(candidateCategories),
    excludedCategories: Array.from(excludedCategories),
    eligibleFeedIds: Array.from(eligibleFeedIds),
    explanations,
  };
}

/**
 * Applies precedence 1 & 2: veterinary dietary restrictions and physiological safety.
 */
function applyDietaryRestrictions(classification = {}, candidateFeeds = [], merged = {}) {
  if (classification.healthConsideration === 'veterinary_restriction') {
    return {
      blockedForVeterinaryReview: true,
      filteredFeeds: [],
      warnings: ['VETERINARY_RESTRICTION_REVIEW_REQUIRED'],
    };
  }

  const warnings = [];
  if (classification.healthConsideration === 'feed_plan_review_required') {
    warnings.push('HEALTH_CONCERN_REVIEW_REQUIRED');
  }
  if (classification.healthConsideration === 'unknown') {
    warnings.push('HEALTH_STATUS_NOT_RECORDED');
  }

  const allowedCats = new Set(merged.candidateCategories || []);
  const excludedCats = new Set(merged.excludedCategories || []);
  const restrictedIds = new Set(merged.eligibleFeedIds || []);

  const filteredFeeds = candidateFeeds.filter((feed) => {
    if (excludedCats.has(feed.category)) return false;
    if (!allowedCats.has(feed.category)) return false;
    if (restrictedIds.size > 0 && !restrictedIds.has(feed.id) && !feed.isCustom) {
      return false;
    }
    return true;
  });

  return {
    blockedForVeterinaryReview: false,
    filteredFeeds,
    warnings,
  };
}

/**
 * Filters eligible ingredients by mode and deduplicates by feedId.
 */
function filterEligibleIngredients(
  eligibleFeeds = [],
  availabilityById = new Map(),
  mode = 'available_feed'
) {
  const seen = new Set();
  const result = [];

  for (const feed of eligibleFeeds) {
    if (seen.has(feed.id)) continue;
    seen.add(feed.id);

    const availInfo = availabilityById.get(feed.id);
    const availability = availInfo ? availInfo.availability : 'unknown';

    if (mode === 'available_feed' && availability !== 'available') {
      continue;
    }

    result.push({
      feed,
      availability,
      availInfo: availInfo || null,
    });
  }

  return result;
}

/**
 * Identifies candidate feed categories not covered by available/suggested feeds.
 */
function identifyMissingFeedCategories(requiredCategories = [], suggestedFeeds = []) {
  const covered = new Set(
    suggestedFeeds
      .filter((f) => f.availability === 'available')
      .map((f) => f.category)
  );
  return requiredCategories.filter((cat) => !covered.has(cat));
}

function areUnitsCompatible(unitA, unitB) {
  const a = String(unitA || '').trim();
  const b = String(unitB || '').trim();
  if (!a || !b) return false;
  if (a.toLowerCase() === b.toLowerCase()) return true;
  if (MASS_UNITS.has(a) && MASS_UNITS.has(b)) return true;
  if (VOLUME_UNITS.has(a) && VOLUME_UNITS.has(b)) return true;
  return false;
}

function convertToBaseFactor(qty, fromUnit, targetUnit) {
  const f = String(fromUnit || '').trim();
  const t = String(targetUnit || '').trim();
  if (f.toLowerCase() === t.toLowerCase()) return qty;
  if (f === 'g' && t === 'kg') return qty / 1000;
  if (f === 'kg' && t === 'g') return qty * 1000;
  if (f === 'ml' && (t === 'L' || t === 'l')) return qty / 1000;
  if ((f === 'L' || f === 'l') && t === 'ml') return qty * 1000;
  return null;
}

/**
 * Validates farmer-entered preview quantities and sessions without mutating DB.
 */
function validateFarmerQuantities(farmerEntries = [], feedById = new Map()) {
  const errors = [];
  const validEntries = [];
  const seenSessionFeed = new Set();

  for (const entry of farmerEntries) {
    if (!entry || !entry.feedId) {
      errors.push({ code: 'INVALID_FEED_ID', message: 'Feed ID is required.' });
      continue;
    }
    const feedId = String(entry.feedId).trim();
    const feed = feedById.get(feedId);
    if (!feed) {
      errors.push({ code: 'UNKNOWN_FEED_ID', feedId, message: `Unknown feed ID: ${feedId}` });
      continue;
    }

    const session = String(entry.session || 'morning').trim().toLowerCase();
    if (!ALLOWED_SESSIONS.has(session)) {
      errors.push({ code: 'INVALID_SESSION', feedId, session, message: `Invalid session: ${session}` });
      continue;
    }

    const sessionKey = `${session}:${feedId}`;
    if (seenSessionFeed.has(sessionKey)) {
      errors.push({
        code: 'DUPLICATE_SESSION_INGREDIENT',
        feedId,
        session,
        message: `Duplicate ingredient ${feedId} in ${session} session.`,
      });
      continue;
    }
    seenSessionFeed.add(sessionKey);

    const qty = Number(entry.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      errors.push({
        code: 'INVALID_QUANTITY',
        feedId,
        message: 'Quantity must be a positive number.',
      });
      continue;
    }

    const unit = String(entry.unit || feed.recordingUnit || 'kg').trim();
    if (!areUnitsCompatible(unit, feed.recordingUnit)) {
      errors.push({
        code: 'INCOMPATIBLE_UNIT',
        feedId,
        unit,
        expectedUnit: feed.recordingUnit,
        message: `Unit ${unit} is incompatible with ${feed.recordingUnit} for ${feedId}.`,
      });
      continue;
    }

    validEntries.push({
      feedId,
      session,
      quantity: Math.round(qty * 1000) / 1000,
      unit,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    validEntries,
  };
}

/**
 * Compares prices per compatible unit without assuming own-grown feed is zero economic cost
 * or ranking feeds as nutritionally interchangeable solely by price.
 */
function compareFeedCosts(suggestedFeeds = [], validEntries = []) {
  let totalCost = 0;
  let hasAnyPricedEntry = false;
  let hasMissingPrice = false;

  const entryByFeedId = new Map();
  for (const e of validEntries) {
    const existing = entryByFeedId.get(e.feedId) || [];
    existing.push(e);
    entryByFeedId.set(e.feedId, existing);
  }

  const enriched = suggestedFeeds.map((item) => {
    const entries = entryByFeedId.get(item.feedId) || [];
    const price = item.priceINRPerUnit;
    let itemDailyCost = null;

    if (entries.length > 0) {
      if (typeof price === 'number' && Number.isFinite(price)) {
        let sumQty = 0;
        for (const e of entries) {
          const converted = convertToBaseFactor(e.quantity, e.unit, item.recordingUnit);
          if (converted !== null) sumQty += converted;
        }
        itemDailyCost = Math.round(sumQty * price * 100) / 100;
        totalCost += itemDailyCost;
        hasAnyPricedEntry = true;
      } else {
        hasMissingPrice = true;
      }
    }

    return {
      ...item,
      estimatedItemCostINR: itemDailyCost,
      priceStatus:
        typeof price === 'number' && Number.isFinite(price)
          ? 'farmer_price_recorded'
          : item.isOwnGrown
          ? 'own_grown_cost_not_entered'
          : 'price_not_recorded',
      farmerEntries: entries,
    };
  });

  return {
    feeds: enriched,
    estimatedDailyCost:
      validEntries.length > 0 && hasAnyPricedEntry
        ? Math.round(totalCost * 100) / 100
        : null,
    hasMissingPrice,
  };
}

/**
 * Generates deterministic, non-prescriptive F3 feed recommendations.
 */
function generateFeedRecommendation({
  animal = {},
  classification = {},
  mode = 'available_feed',
  availableFeeds = [],
  inventoryItems = [],
  farmerQuantities = [],
  hasApprovedFeedPlan = false,
  catalogueData = null,
  rulesData = null,
} = {}) {
  const effectiveMode = ALLOWED_MODES.has(mode) ? mode : 'available_feed';
  const catalogue = catalogueData
    ? validateFeedCatalogue(catalogueData)
    : loadFeedCatalogue();
  const rulesConfig = rulesData || loadFeedRules();

  const animalId = String(animal._id || animal.cowId || classification.animalId || 'unknown');
  const farmId = animal.farmId ? String(animal.farmId) : null;
  const feedProfiles = Array.isArray(classification.feedProfiles)
    ? classification.feedProfiles
    : ['INSUFFICIENT_DATA'];
  const missingAnimalInputs = Array.isArray(classification.missingInputs)
    ? classification.missingInputs
    : [];

  // Handle conflicting or insufficient F2 classification immediately
  if (classification.classificationStatus === 'conflicting_data') {
    return {
      animalId,
      farmId,
      engineVersion: ENGINE_VERSION,
      mode: effectiveMode,
      feedProfiles,
      recommendationStatus: 'conflicting_data',
      feedingObjectives: [],
      suggestedFeeds: [],
      missingFeedCategories: [],
      missingAnimalInputs,
      estimatedDailyCost: null,
      warnings: [...(classification.reasonCodes || []), 'CONFLICTING_CLASSIFICATION_DATA'],
      explanations: [],
      preservesApprovedFeedPlan: true,
      hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
      requiresFarmerConfirmation: true,
      scientificallyValidatedRation: false,
      categoryLevelGuidanceOnly: true,
    };
  }

  if (
    classification.classificationStatus === 'insufficient_data' ||
    feedProfiles.includes('INSUFFICIENT_DATA')
  ) {
    const fallbackRules = resolveApplicableFeedRules({ feedProfiles: ['INSUFFICIENT_DATA'] }, rulesConfig);
    return {
      animalId,
      farmId,
      engineVersion: ENGINE_VERSION,
      mode: effectiveMode,
      feedProfiles,
      recommendationStatus: 'insufficient_data',
      feedingObjectives: ['REQUEST_MISSING_INFORMATION'],
      suggestedFeeds: [],
      missingFeedCategories: [],
      missingAnimalInputs,
      estimatedDailyCost: null,
      warnings: [...(classification.reasonCodes || []), 'MISSING_CATTLE_CLASSIFICATION'],
      explanations: fallbackRules.map((r) => ({
        ruleId: r.ruleId,
        feedProfile: r.feedProfile,
        en: r.explanation.en,
        ta: r.explanation.ta,
        sourceIds: r.sourceIds || [],
      })),
      preservesApprovedFeedPlan: true,
      hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
      requiresFarmerConfirmation: true,
      scientificallyValidatedRation: false,
      categoryLevelGuidanceOnly: true,
    };
  }

  const matchedRules = resolveApplicableFeedRules(classification, rulesConfig);
  const merged = mergeFeedProfiles(matchedRules, classification);
  const { allFeeds, availabilityById } = buildAvailableFeedMap(
    catalogue.feeds,
    inventoryItems,
    availableFeeds
  );
  const feedById = new Map(allFeeds.map((f) => [f.id, f]));

  const restrictionCheck = applyDietaryRestrictions(classification, allFeeds, merged);
  if (restrictionCheck.blockedForVeterinaryReview) {
    return {
      animalId,
      farmId,
      engineVersion: ENGINE_VERSION,
      mode: effectiveMode,
      feedProfiles,
      recommendationStatus: 'review_required',
      feedingObjectives: merged.feedingObjectives,
      suggestedFeeds: [],
      missingFeedCategories: merged.candidateCategories,
      missingAnimalInputs,
      estimatedDailyCost: null,
      warnings: restrictionCheck.warnings,
      explanations: merged.explanations,
      preservesApprovedFeedPlan: true,
      hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
      requiresFarmerConfirmation: true,
      scientificallyValidatedRation: false,
      categoryLevelGuidanceOnly: true,
    };
  }

  const quantityValidation = validateFarmerQuantities(farmerQuantities, feedById);
  const filteredItems = filterEligibleIngredients(
    restrictionCheck.filteredFeeds,
    availabilityById,
    effectiveMode
  );

  const suggestedBase = filteredItems.map(({ feed, availability, availInfo }) => ({
    feedId: feed.id,
    name: feed.name,
    category: feed.category,
    recordingUnit: feed.recordingUnit,
    availability,
    availableQuantity: availInfo?.availableQuantity ?? null,
    priceINRPerUnit: availInfo?.purchasePricePerUnit ?? feed.priceINRPerUnit ?? null,
    isOwnGrown: Boolean(availInfo?.isOwnGrown),
    isCustom: Boolean(feed.isCustom),
    quantity: null,
    quantitySource: null,
    reasonCode: `${feed.category.toUpperCase()}_CANDIDATE`,
    sourceIds: feed.sourceIds || [],
  }));

  const costResult = compareFeedCosts(suggestedBase, quantityValidation.validEntries);
  const suggestedFeeds = costResult.feeds.map((item) => {
    const firstEntry = item.farmerEntries && item.farmerEntries[0];
    return {
      ...item,
      quantity: firstEntry ? firstEntry.quantity : null,
      quantityUnit: firstEntry ? firstEntry.unit : item.recordingUnit,
      quantitySource: firstEntry ? 'farmer_entered' : null,
    };
  });

  // For missing feed categories, check against all available eligible feeds regardless of mode
  const availableEligible = filterEligibleIngredients(
    restrictionCheck.filteredFeeds,
    availabilityById,
    'available_feed'
  ).map((x) => ({ category: x.feed.category, availability: x.availability }));
  const missingFeedCategories = identifyMissingFeedCategories(
    merged.candidateCategories,
    availableEligible
  );

  const warnings = [...restrictionCheck.warnings];
  if (effectiveMode === 'available_feed' && missingFeedCategories.length > 0) {
    warnings.push('MISSING_RECOMMENDED_CATEGORIES');
  }
  if (!quantityValidation.valid) {
    warnings.push('INVALID_FARMER_QUANTITY_INPUTS');
  }
  if (effectiveMode === 'budget_comparison' && costResult.hasMissingPrice) {
    warnings.push('SOME_FEED_PRICES_NOT_RECORDED');
  }

  let recommendationStatus = 'ready_for_review';
  if (suggestedFeeds.length === 0) {
    recommendationStatus = 'no_eligible_feed';
  } else if (
    classification.requiresFeedPlanReview ||
    warnings.includes('HEALTH_CONCERN_REVIEW_REQUIRED')
  ) {
    recommendationStatus = 'review_required';
  } else if (missingFeedCategories.length > 0 || missingAnimalInputs.length > 0) {
    recommendationStatus = 'partial';
  }

  return {
    animalId,
    farmId,
    engineVersion: ENGINE_VERSION,
    mode: effectiveMode,
    feedProfiles,
    recommendationStatus,
    feedingObjectives: merged.feedingObjectives,
    suggestedFeeds,
    missingFeedCategories,
    missingAnimalInputs,
    estimatedDailyCost: costResult.estimatedDailyCost,
    quantityValidationErrors: quantityValidation.errors,
    warnings: Array.from(new Set(warnings)),
    explanations: merged.explanations,
    preservesApprovedFeedPlan: true,
    hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
    requiresFarmerConfirmation: true,
    scientificallyValidatedRation: false,
    categoryLevelGuidanceOnly: true,
  };
}

module.exports = {
  ENGINE_VERSION,
  loadFeedCatalogue,
  validateFeedCatalogue,
  loadFeedRules,
  resolveApplicableFeedRules,
  filterEligibleIngredients,
  applyDietaryRestrictions,
  mergeFeedProfiles,
  identifyMissingFeedCategories,
  compareFeedCosts,
  validateFarmerQuantities,
  generateFeedRecommendation,
};
