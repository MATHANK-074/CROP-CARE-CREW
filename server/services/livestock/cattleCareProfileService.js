const {
  classifyCattle,
  CLASSIFICATION_STATUSES,
  HEALTH_CONSIDERATIONS,
} = require('./cattleClassificationService');
const {
  loadCattleCareKnowledge,
} = require('./cattleCareKnowledgeService');

const CARE_PROFILE_VERSION = '2.0.0';

const CARE_ELIGIBILITY_STATES = Object.freeze({
  AUTOMATIC_CARE_ELIGIBLE: 'automatic_care_eligible',
  FARMER_CONFIGURATION_REQUIRED: 'farmer_configuration_required',
  ADDITIONAL_INFORMATION_REQUIRED: 'additional_information_required',
  REVIEW_ONLY: 'review_only',
  VETERINARY_CONFIRMATION_REQUIRED: 'veterinary_confirmation_required',
  NOT_APPLICABLE: 'not_applicable',
});

function resolveCareRestrictions(classification = {}) {
  const hasVeterinaryRestriction =
    classification.healthConsideration === HEALTH_CONSIDERATIONS.VETERINARY_RESTRICTION;
  const hasHealthReview =
    classification.healthConsideration === HEALTH_CONSIDERATIONS.FEED_PLAN_REVIEW_REQUIRED;
  const hasConflict =
    classification.classificationStatus === CLASSIFICATION_STATUSES.CONFLICTING_DATA;
  const isInsufficient =
    classification.classificationStatus === CLASSIFICATION_STATUSES.INSUFFICIENT_DATA;

  const warnings = [];
  if (hasVeterinaryRestriction) warnings.push('VETERINARY_DIETARY_RESTRICTION');
  if (hasHealthReview) warnings.push('HEALTH_REVIEW_REQUIRED');
  if (hasConflict) warnings.push('CONFLICTING_CLASSIFICATION_DATA');
  if (isInsufficient) warnings.push('INSUFFICIENT_CATTLE_DATA');
  if (classification.healthConsideration === HEALTH_CONSIDERATIONS.UNKNOWN) {
    warnings.push('HEALTH_STATUS_UNKNOWN');
  }

  return {
    hasVeterinaryRestriction,
    hasHealthReview,
    hasConflict,
    isInsufficient,
    warnings,
  };
}

function identifyMissingCareInputs(classification = {}) {
  const missing = Array.isArray(classification.missingInputs)
    ? classification.missingInputs
    : [];

  const basicCareMissingInputs = missing.filter((m) =>
    ['life_stage', 'sex', 'age_or_dob'].includes(m)
  );
  const nutritionMissingInputs = missing.filter((m) =>
    ['body_weight', 'lactation_status', 'milk_yield', 'weaning_status', 'male_purpose'].includes(m)
  );
  const reproductiveOrVetMissingInputs = missing.filter((m) =>
    ['pregnancy_status', 'health_status'].includes(m)
  );

  return {
    all: missing,
    basicCareMissingInputs,
    nutritionMissingInputs,
    reproductiveOrVetMissingInputs,
  };
}

function mapRequiredInputToMissingKey(reqInput) {
  const map = {
    lifeStage: 'life_stage',
    sex: 'sex',
    age_or_dob: 'age_or_dob',
    bodyWeightKg: 'body_weight',
    lactationStatus: 'lactation_status',
    milkYieldLPerDay: 'milk_yield',
    pregnancyStatus: 'pregnancy_status',
    weaningStatus: 'weaning_status',
    malePurpose: 'male_purpose',
    healthStatus: 'health_status',
  };
  return map[reqInput] || reqInput;
}

function isTemplateExcludedByAnimal(template, classification = {}) {
  const ex = template.exclusionConditions || {};
  if (Array.isArray(ex.sex) && classification.sex && ex.sex.includes(classification.sex)) {
    return 'EXCLUDED_BY_SEX';
  }
  if (
    Array.isArray(ex.lactationStatus) &&
    classification.lactationStatus &&
    ex.lactationStatus.includes(classification.lactationStatus)
  ) {
    return 'EXCLUDED_BY_LACTATION_STATUS';
  }
  if (
    Array.isArray(ex.lifeStages) &&
    classification.lifeStage &&
    ex.lifeStages.includes(classification.lifeStage)
  ) {
    return 'EXCLUDED_BY_LIFE_STAGE';
  }
  return null;
}

function evaluateCareEligibility(template, classification = {}, restrictions = {}, context = {}) {
  const baseItem = {
    templateId: template.templateId,
    title: template.title,
    description: template.description,
    activityCategory: template.activityCategory,
    routineType: template.routineType,
    optionalSession: template.optionalSession || null,
    safetyRestrictions: template.safetyRestrictions || [],
  };

  // Precedence 2: Physiological safety exclusions
  const exclusionReason = isTemplateExcludedByAnimal(template, classification);
  if (exclusionReason) {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.NOT_APPLICABLE,
      reasonCode: exclusionReason,
    };
  }

  // Conflicting physiological data -> review only
  if (restrictions.hasConflict) {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.REVIEW_ONLY,
      reasonCode: 'CONFLICTING_PHYSIOLOGICAL_DATA',
    };
  }

  // Precedence 1: Veterinary-confirmed restrictions / clinical templates
  if (template.routineType === 'veterinary_confirmed_reminder') {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.VETERINARY_CONFIRMATION_REQUIRED,
      reasonCode: 'REQUIRES_VETERINARY_OR_FARMER_RECORD',
    };
  }

  if (
    restrictions.hasVeterinaryRestriction &&
    (template.activityCategory === 'feeding_and_nutrition' ||
      template.activityCategory === 'milk_production')
  ) {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.VETERINARY_CONFIRMATION_REQUIRED,
      reasonCode: 'VETERINARY_RESTRICTION_ACTIVE',
    };
  }

  // Check if template genuinely depends on a missing input on this animal
  const missingSet = new Set(classification.missingInputs || []);
  const templateMissingDeps = (template.requiredAnimalInputs || [])
    .map(mapRequiredInputToMissingKey)
    .filter((k) => missingSet.has(k));

  if (templateMissingDeps.length > 0) {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.ADDITIONAL_INFORMATION_REQUIRED,
      reasonCode: 'MISSING_REQUIRED_ANIMAL_INPUTS',
      missingInputs: templateMissingDeps,
    };
  }

  // Precedence 5: Farmer-configured routines remain configuration-dependent
  if (template.routineType === 'farmer_configured_recurring') {
    const configuredRoutines = context.configuredRoutines || {};
    const isConfigured = Boolean(configuredRoutines[template.templateId]);
    if (!isConfigured) {
      return {
        ...baseItem,
        eligibilityStatus: CARE_ELIGIBILITY_STATES.FARMER_CONFIGURATION_REQUIRED,
        reasonCode: 'FARMER_ROUTINE_CONFIGURATION_REQUIRED',
      };
    }
  }

  // Unverified clinical/timing or manual templates can NEVER be automatic_care_eligible
  if (
    template.validationStatus !== 'low_risk_daily_observation' ||
    template.automationEligible !== true
  ) {
    return {
      ...baseItem,
      eligibilityStatus: CARE_ELIGIBILITY_STATES.REVIEW_ONLY,
      reasonCode:
        template.validationStatus === 'unverified_review_only'
          ? 'UNVERIFIED_TIMING_OR_CLINICAL_RULE'
          : 'MANUAL_OR_REVIEW_ONLY',
    };
  }

  return {
    ...baseItem,
    eligibilityStatus: CARE_ELIGIBILITY_STATES.AUTOMATIC_CARE_ELIGIBLE,
    reasonCode: 'LOW_RISK_DAILY_OBSERVATION_ELIGIBLE',
  };
}

function resolveApplicableCareTemplates(classification = {}, knowledgeData = null) {
  const kb = knowledgeData || loadCattleCareKnowledge();
  const profiles = Array.isArray(classification.feedProfiles)
    ? classification.feedProfiles
    : ['INSUFFICIENT_DATA'];

  const seen = new Set();
  const matched = [];
  const excludedBySafety = [];

  for (const tpl of kb.templates) {
    if (seen.has(tpl.templateId)) continue;
    const matchesProfile = tpl.applicableProfiles.some((p) => profiles.includes(p));
    if (matchesProfile) {
      seen.add(tpl.templateId);
      matched.push(tpl);
    } else if (
      tpl.activityCategory === 'milk_production' ||
      tpl.templateId === 'care_pregnancy_observation' ||
      tpl.templateId === 'care_calving_preparation_review'
    ) {
      // Track explicitly excluded physiological templates when applicable
      const exReason = isTemplateExcludedByAnimal(tpl, classification);
      if (exReason) {
        seen.add(tpl.templateId);
        excludedBySafety.push({ tpl, exReason });
      }
    }
  }

  return { kb, matched, excludedBySafety };
}

function mergeCareProfiles(evaluatedItems = [], excludedBySafety = []) {
  const automaticCareEligible = [];
  const farmerConfigurationRequired = [];
  const additionalInformationRequired = [];
  const reviewOnlyActivities = [];
  const veterinaryConfirmationRequired = [];
  const excludedActivities = excludedBySafety.map(({ tpl, exReason }) => ({
    templateId: tpl.templateId,
    title: tpl.title,
    activityCategory: tpl.activityCategory,
    eligibilityStatus: CARE_ELIGIBILITY_STATES.NOT_APPLICABLE,
    reasonCode: exReason,
  }));

  for (const item of evaluatedItems) {
    switch (item.eligibilityStatus) {
      case CARE_ELIGIBILITY_STATES.AUTOMATIC_CARE_ELIGIBLE:
        automaticCareEligible.push(item);
        break;
      case CARE_ELIGIBILITY_STATES.FARMER_CONFIGURATION_REQUIRED:
        farmerConfigurationRequired.push(item);
        break;
      case CARE_ELIGIBILITY_STATES.ADDITIONAL_INFORMATION_REQUIRED:
        additionalInformationRequired.push(item);
        break;
      case CARE_ELIGIBILITY_STATES.VETERINARY_CONFIRMATION_REQUIRED:
        veterinaryConfirmationRequired.push(item);
        break;
      case CARE_ELIGIBILITY_STATES.NOT_APPLICABLE:
        excludedActivities.push(item);
        break;
      case CARE_ELIGIBILITY_STATES.REVIEW_ONLY:
      default:
        reviewOnlyActivities.push(item);
        break;
    }
  }

  const applicableCategories = Array.from(
    new Set(
      [
        ...automaticCareEligible,
        ...farmerConfigurationRequired,
        ...additionalInformationRequired,
        ...reviewOnlyActivities,
        ...veterinaryConfirmationRequired,
      ].map((x) => x.activityCategory)
    )
  );

  return {
    automaticCareEligible,
    farmerConfigurationRequired,
    additionalInformationRequired,
    reviewOnlyActivities,
    veterinaryConfirmationRequired,
    excludedActivities,
    applicableCategories,
  };
}

function buildCattleCareProfile(rawAnimal = {}, context = {}, referenceNow = new Date()) {
  const classification =
    context.classification || classifyCattle(rawAnimal, context, referenceNow);
  const { kb, matched, excludedBySafety } = resolveApplicableCareTemplates(
    classification,
    context.knowledgeData || null
  );
  const restrictions = resolveCareRestrictions(classification);
  const missingInputsByDomain = identifyMissingCareInputs(classification);

  const evaluated = matched.map((tpl) =>
    evaluateCareEligibility(tpl, classification, restrictions, context)
  );
  const buckets = mergeCareProfiles(evaluated, excludedBySafety);

  let careProfileStatus = 'ready';
  if (restrictions.hasConflict) {
    careProfileStatus = 'conflicting_data';
  } else if (restrictions.isInsufficient) {
    careProfileStatus = 'insufficient_data';
  } else if (restrictions.hasVeterinaryRestriction) {
    careProfileStatus = 'review_required';
  } else if (
    buckets.additionalInformationRequired.length > 0 ||
    buckets.farmerConfigurationRequired.length > 0 ||
    classification.classificationStatus === 'partial'
  ) {
    careProfileStatus = 'partial';
  }

  return {
    animalId: String(rawAnimal._id || rawAnimal.cowId || classification.animalId || 'unknown'),
    farmId: rawAnimal.farmId ? String(rawAnimal.farmId) : null,
    careProfileVersion: CARE_PROFILE_VERSION,
    classificationVersion: classification.classificationVersion,
    knowledgeBaseVersion: kb.version,
    feedProfiles: classification.feedProfiles,
    lifeStage: classification.lifeStage,
    sex: classification.sex,
    lactationStatus: classification.lactationStatus,
    pregnancyStatus: classification.pregnancyStatus,
    careProfileStatus,
    ...buckets,
    missingInputs: missingInputsByDomain.all,
    missingInputsByDomain,
    warnings: Array.from(new Set(restrictions.warnings)),
    requiresFeedPlan: false,
    hasActiveFeedPlan: Boolean(context.hasActiveFeedPlan),
  };
}

function detectCareProfileChanges(prevProfile, nextProfile) {
  const prev = prevProfile || {};
  const next = nextProfile || {};
  const prevIds = (prev.automaticCareEligible || []).map((x) => x.templateId).sort();
  const nextIds = (next.automaticCareEligible || []).map((x) => x.templateId).sort();
  const profilesChanged =
    JSON.stringify([...(prev.feedProfiles || [])].sort()) !==
    JSON.stringify([...(next.feedProfiles || [])].sort());
  const eligibleChanged = JSON.stringify(prevIds) !== JSON.stringify(nextIds);
  const statusChanged = prev.careProfileStatus !== next.careProfileStatus;

  return {
    careProfileChanged: profilesChanged || eligibleChanged || statusChanged,
    profilesChanged,
    eligibleChanged,
    statusChanged,
  };
}

module.exports = {
  CARE_PROFILE_VERSION,
  CARE_ELIGIBILITY_STATES,
  resolveCareRestrictions,
  identifyMissingCareInputs,
  evaluateCareEligibility,
  resolveApplicableCareTemplates,
  mergeCareProfiles,
  buildCattleCareProfile,
  detectCareProfileChanges,
};
