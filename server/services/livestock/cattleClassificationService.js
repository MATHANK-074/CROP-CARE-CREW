/**
 * KrishiGuard F2 — Deterministic Cattle Classification Engine
 *
 * Pure, stateless classification service that maps existing cattle registration,
 * lactation, breeding, milk, weight, and health fields into independent
 * physiological dimensions and applicable feed profiles.
 *
 * Does NOT generate feed quantities, ration prescriptions, or ML predictions.
 */

const CLASSIFICATION_VERSION = '1.0.0';
const KOLKATA_TIMEZONE = 'Asia/Kolkata';

const LIFE_STAGES = Object.freeze({
  NEWBORN_CALF: 'newborn_calf',
  GROWING_CALF: 'growing_calf',
  HEIFER: 'heifer',
  ADULT: 'adult',
  UNKNOWN: 'unknown',
});

const SEX_VALUES = Object.freeze({
  MALE: 'male',
  FEMALE: 'female',
  UNKNOWN: 'unknown',
});

const LACTATION_STATUSES = Object.freeze({
  LACTATING: 'lactating',
  DRY_PERIOD: 'dry_period',
  NON_LACTATING: 'non_lactating',
  NOT_APPLICABLE: 'not_applicable',
  UNKNOWN: 'unknown',
});

const PREGNANCY_STATUSES = Object.freeze({
  PREGNANT: 'pregnant',
  NOT_PREGNANT: 'not_pregnant',
  NOT_APPLICABLE: 'not_applicable',
  UNKNOWN: 'unknown',
});

const WEANING_STATUSES = Object.freeze({
  MILK_DEPENDENT: 'milk_dependent',
  WEANING: 'weaning',
  WEANED: 'weaned',
  NOT_APPLICABLE: 'not_applicable',
  UNKNOWN: 'unknown',
});

const MALE_PURPOSES = Object.freeze({
  GROWING: 'growing',
  MAINTENANCE: 'maintenance',
  BREEDING: 'breeding',
  AGRICULTURAL_WORK: 'agricultural_work',
  NOT_APPLICABLE: 'not_applicable',
  UNKNOWN: 'unknown',
});

const HEALTH_CONSIDERATIONS = Object.freeze({
  NO_RECORDED_RESTRICTIONS: 'no_recorded_restrictions',
  FEED_PLAN_REVIEW_REQUIRED: 'feed_plan_review_required',
  VETERINARY_RESTRICTION: 'veterinary_restriction',
  UNKNOWN: 'unknown',
});

const FEED_PROFILES = Object.freeze({
  NEWBORN_CALF: 'NEWBORN_CALF',
  GROWING_CALF: 'GROWING_CALF',
  HEIFER_GROWTH: 'HEIFER_GROWTH',
  LACTATING_COW: 'LACTATING_COW',
  PREGNANT_COW: 'PREGNANT_COW',
  DRY_COW: 'DRY_COW',
  ADULT_MAINTENANCE: 'ADULT_MAINTENANCE',
  MALE_MAINTENANCE: 'MALE_MAINTENANCE',
  BREEDING_BULL: 'BREEDING_BULL',
  WORKING_BULLOCK: 'WORKING_BULLOCK',
  INSUFFICIENT_DATA: 'INSUFFICIENT_DATA',
});

const CLASSIFICATION_STATUSES = Object.freeze({
  CLASSIFIED: 'classified',
  PARTIAL: 'partial',
  INSUFFICIENT_DATA: 'insufficient_data',
  CONFLICTING_DATA: 'conflicting_data',
});

function getKolkataDateParts(dateInput) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return null;
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
  const [y, m, d] = formatted.split('-').map(Number);
  return { year: y, month: m, day: d, isoDate: formatted };
}

function parseBirthDateParts(birthDate) {
  if (!birthDate) return null;
  if (typeof birthDate === 'string') {
    const trimmed = birthDate.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const check = new Date(Date.UTC(year, month - 1, day));
      if (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() + 1 === month &&
        check.getUTCDate() === day
      ) {
        return { year, month, day, isoDate: trimmed };
      }
      return null;
    }
  }
  return getKolkataDateParts(birthDate);
}

/**
 * Calculates deterministic cattle age using Asia/Kolkata calendar dates.
 * Rejects future birth dates without mutating or guessing.
 */
function calculateCattleAge(raw = {}, referenceNow = new Date()) {
  const todayParts = getKolkataDateParts(referenceNow);
  if (raw.birthDate) {
    const dobParts = parseBirthDateParts(raw.birthDate);
    if (!dobParts) {
      return {
        valid: false,
        errorCode: 'INVALID_BIRTH_DATE',
        source: 'dob',
        ageDays: null,
        ageMonths: null,
        ageYears: null,
      };
    }

    const dobUtc = Date.UTC(dobParts.year, dobParts.month - 1, dobParts.day);
    const todayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);

    if (dobUtc > todayUtc) {
      return {
        valid: false,
        errorCode: 'FUTURE_BIRTH_DATE',
        source: 'dob',
        ageDays: null,
        ageMonths: null,
        ageYears: null,
      };
    }

    const ageDays = Math.floor((todayUtc - dobUtc) / 86400000);
    let months =
      (todayParts.year - dobParts.year) * 12 + (todayParts.month - dobParts.month);
    if (todayParts.day < dobParts.day) {
      months -= 1;
    }
    months = Math.max(0, months);
    const ageYears = Math.floor(months / 12);

    return {
      valid: true,
      errorCode: null,
      source: 'dob',
      birthDateIso: dobParts.isoDate,
      ageDays,
      ageMonths: months,
      ageYears,
    };
  }

  const hasApproxYears =
    raw.approxAgeYears !== null &&
    raw.approxAgeYears !== undefined &&
    raw.approxAgeYears !== '' &&
    Number.isFinite(Number(raw.approxAgeYears)) &&
    Number(raw.approxAgeYears) >= 0;
  const hasApproxMonths =
    raw.approxAgeMonths !== null &&
    raw.approxAgeMonths !== undefined &&
    raw.approxAgeMonths !== '' &&
    Number.isFinite(Number(raw.approxAgeMonths)) &&
    Number(raw.approxAgeMonths) >= 0;

  if (hasApproxYears || hasApproxMonths) {
    const years = hasApproxYears ? Math.floor(Number(raw.approxAgeYears)) : 0;
    const months = hasApproxMonths ? Math.floor(Number(raw.approxAgeMonths)) : 0;
    const totalMonths = years * 12 + months;
    return {
      valid: true,
      errorCode: null,
      source: 'approx',
      birthDateIso: null,
      ageDays: null,
      ageMonths: totalMonths,
      ageYears: Math.floor(totalMonths / 12),
    };
  }

  return {
    valid: true,
    errorCode: null,
    source: 'unknown',
    birthDateIso: null,
    ageDays: null,
    ageMonths: null,
    ageYears: null,
  };
}

function normalizeSex(raw = {}) {
  const rawSex = String(raw.sex || '').trim().toLowerCase();
  if (rawSex === 'male' || rawSex === 'female' || rawSex === 'unknown') {
    return rawSex;
  }
  const legacyGender = String(raw.gender || '').trim().toLowerCase();
  if (legacyGender === 'male') return SEX_VALUES.MALE;
  if (legacyGender === 'female') return SEX_VALUES.FEMALE;
  return SEX_VALUES.UNKNOWN;
}

function normalizeLifeStage(raw = {}, sex = SEX_VALUES.UNKNOWN) {
  const rawStage = String(raw.cattleStage || '').trim().toLowerCase();
  const legacyStage = String(raw.lifeStage || '').trim().toLowerCase();
  const legacyCategory = String(raw.category || '').trim().toLowerCase();
  const legacyStatus = String(raw.status || '').trim().toLowerCase();
  const rawLact = String(raw.lactationStatus || '').trim().toLowerCase();

  if (rawStage === 'newborn_calf') return LIFE_STAGES.NEWBORN_CALF;
  if (rawStage === 'growing_calf') return LIFE_STAGES.GROWING_CALF;

  if (
    sex === SEX_VALUES.FEMALE &&
    (rawLact === 'heifer' || legacyStatus === 'heifer' || legacyStage === 'growing heifer')
  ) {
    return LIFE_STAGES.HEIFER;
  }

  if (rawStage === 'adult_cow') return LIFE_STAGES.ADULT;
  if (legacyStage === 'calf') return LIFE_STAGES.GROWING_CALF;
  if (legacyStage === 'growing heifer') {
    return sex === SEX_VALUES.FEMALE ? LIFE_STAGES.HEIFER : LIFE_STAGES.GROWING_CALF;
  }
  if (legacyStage === 'growing bull') return LIFE_STAGES.GROWING_CALF;
  if (legacyStage === 'adult' || legacyStage === 'adult non-lactating') {
    return LIFE_STAGES.ADULT;
  }
  if (legacyCategory === 'calf') return LIFE_STAGES.GROWING_CALF;
  if (legacyCategory === 'cow' || legacyCategory === 'bull') return LIFE_STAGES.ADULT;

  return LIFE_STAGES.UNKNOWN;
}

function normalizeLactationStatus(raw = {}, lifeStage, sex, context = {}) {
  if (
    sex === SEX_VALUES.MALE ||
    lifeStage === LIFE_STAGES.NEWBORN_CALF ||
    lifeStage === LIFE_STAGES.GROWING_CALF ||
    lifeStage === LIFE_STAGES.HEIFER
  ) {
    return LACTATION_STATUSES.NOT_APPLICABLE;
  }

  if (sex === SEX_VALUES.UNKNOWN || lifeStage === LIFE_STAGES.UNKNOWN) {
    return LACTATION_STATUSES.UNKNOWN;
  }

  const rawLact = String(raw.lactationStatus || '').trim().toLowerCase();
  const legacyStatus = String(raw.status || '').trim().toLowerCase();
  const legacyLife = String(raw.lifeStage || '').trim().toLowerCase();

  if (rawLact === 'lactating') return LACTATION_STATUSES.LACTATING;
  if (rawLact === 'dry') return LACTATION_STATUSES.DRY_PERIOD;
  if (rawLact === 'non_lactating') return LACTATION_STATUSES.NON_LACTATING;

  if (legacyStatus === 'milking' || legacyStatus === 'lactating') {
    return LACTATION_STATUSES.LACTATING;
  }
  if (
    legacyStatus === 'dry' ||
    legacyStatus === 'dry cow' ||
    legacyLife === 'adult non-lactating'
  ) {
    return LACTATION_STATUSES.DRY_PERIOD;
  }

  // If explicit baseline or recent milk logs exist (>0), classify as lactating without guessing from missing logs
  const morning = Number(raw.baselineMorningMilkLiters);
  const evening = Number(raw.baselineEveningMilkLiters);
  const hasPositiveBaseline =
    (Number.isFinite(morning) && morning > 0) || (Number.isFinite(evening) && evening > 0);
  const latestMilk = Number(context.latestMilkLiters);
  const hasPositiveMilkLog = Number.isFinite(latestMilk) && latestMilk > 0;

  if (hasPositiveBaseline || hasPositiveMilkLog) {
    return LACTATION_STATUSES.LACTATING;
  }

  return LACTATION_STATUSES.UNKNOWN;
}

function normalizePregnancyStatus(raw = {}, lifeStage, sex, context = {}) {
  if (
    sex === SEX_VALUES.MALE ||
    lifeStage === LIFE_STAGES.NEWBORN_CALF ||
    lifeStage === LIFE_STAGES.GROWING_CALF
  ) {
    return PREGNANCY_STATUSES.NOT_APPLICABLE;
  }

  if (sex === SEX_VALUES.UNKNOWN || lifeStage === LIFE_STAGES.UNKNOWN) {
    return PREGNANCY_STATUSES.UNKNOWN;
  }

  const rawPreg = String(raw?.breedingSummary?.pregnancyStatus || '').trim().toLowerCase();
  const legacyStatus = String(raw.status || '').trim().toLowerCase();
  const contextPreg = String(context.latestBreedingOutcome || '').trim().toLowerCase();

  if (
    rawPreg === 'confirmed_pregnant' ||
    legacyStatus === 'pregnant' ||
    contextPreg === 'confirmed pregnant'
  ) {
    return PREGNANCY_STATUSES.PREGNANT;
  }
  if (rawPreg === 'not_pregnant' || contextPreg === 'failed' || contextPreg === 'delivered calf') {
    return PREGNANCY_STATUSES.NOT_PREGNANT;
  }

  return PREGNANCY_STATUSES.UNKNOWN;
}

function normalizeWeaningStatus(raw = {}, lifeStage) {
  if (lifeStage === LIFE_STAGES.ADULT || lifeStage === LIFE_STAGES.HEIFER) {
    return WEANING_STATUSES.NOT_APPLICABLE;
  }
  if (lifeStage === LIFE_STAGES.UNKNOWN) {
    return WEANING_STATUSES.UNKNOWN;
  }
  const rawWeaning = String(raw.weaningStatus || '').trim().toLowerCase();
  if (
    rawWeaning === 'milk_dependent' ||
    rawWeaning === 'weaning' ||
    rawWeaning === 'weaned'
  ) {
    return rawWeaning;
  }
  return WEANING_STATUSES.UNKNOWN;
}

function normalizeMalePurpose(raw = {}, lifeStage, sex) {
  if (sex !== SEX_VALUES.MALE) {
    return sex === SEX_VALUES.FEMALE ? MALE_PURPOSES.NOT_APPLICABLE : MALE_PURPOSES.UNKNOWN;
  }
  if (lifeStage === LIFE_STAGES.NEWBORN_CALF || lifeStage === LIFE_STAGES.GROWING_CALF) {
    return MALE_PURPOSES.GROWING;
  }
  const rawPurpose = String(raw.malePurpose || '').trim().toLowerCase();
  if (
    rawPurpose === 'maintenance' ||
    rawPurpose === 'breeding' ||
    rawPurpose === 'agricultural_work' ||
    rawPurpose === 'growing'
  ) {
    return rawPurpose;
  }
  return MALE_PURPOSES.UNKNOWN;
}

function normalizeHealthConsideration(raw = {}) {
  const restrictionStatus = String(raw?.dietaryRestriction?.status || '').trim().toLowerCase();
  if (restrictionStatus === 'veterinary_restriction') {
    return HEALTH_CONSIDERATIONS.VETERINARY_RESTRICTION;
  }
  if (restrictionStatus === 'review_required') {
    return HEALTH_CONSIDERATIONS.FEED_PLAN_REVIEW_REQUIRED;
  }

  const healthStatus = String(raw?.healthSummary?.farmerReportedStatus || '').trim().toLowerCase();
  const hasConcerns = Boolean(String(raw?.healthSummary?.knownConcerns || '').trim());
  const hasTreatment = Boolean(String(raw?.healthSummary?.ongoingTreatment || '').trim());
  const legacyStage = String(raw.lifeStage || '').trim().toLowerCase();

  if (
    hasConcerns ||
    hasTreatment ||
    legacyStage === 'special care' ||
    (healthStatus &&
      healthStatus !== 'not_recorded' &&
      healthStatus !== 'healthy' &&
      healthStatus !== 'no_concerns')
  ) {
    return HEALTH_CONSIDERATIONS.FEED_PLAN_REVIEW_REQUIRED;
  }

  if (
    restrictionStatus === 'none_recorded' ||
    healthStatus === 'healthy' ||
    healthStatus === 'no_concerns'
  ) {
    return HEALTH_CONSIDERATIONS.NO_RECORDED_RESTRICTIONS;
  }

  return HEALTH_CONSIDERATIONS.UNKNOWN;
}

/**
 * Normalizes a raw cattle document/payload into deterministic F2 dimensions.
 */
function normalizeCattleProfile(rawAnimal = {}, context = {}) {
  const sex = normalizeSex(rawAnimal);
  const lifeStage = normalizeLifeStage(rawAnimal, sex);
  const lactationStatus = normalizeLactationStatus(rawAnimal, lifeStage, sex, context);
  const pregnancyStatus = normalizePregnancyStatus(rawAnimal, lifeStage, sex, context);
  const weaningStatus = normalizeWeaningStatus(rawAnimal, lifeStage);
  const malePurpose = normalizeMalePurpose(rawAnimal, lifeStage, sex);
  const healthConsideration = normalizeHealthConsideration(rawAnimal);

  const weightCandidates = [rawAnimal.currentWeight, rawAnimal.weight, rawAnimal.birthWeight]
    .map((v) => (v === null || v === undefined || v === '' ? null : Number(v)))
    .filter((v) => v !== null && Number.isFinite(v) && v > 0);
  const bodyWeightKg = weightCandidates.length > 0 ? weightCandidates[0] : null;

  const morning =
    rawAnimal.baselineMorningMilkLiters !== null &&
    rawAnimal.baselineMorningMilkLiters !== undefined &&
    rawAnimal.baselineMorningMilkLiters !== ''
      ? Number(rawAnimal.baselineMorningMilkLiters)
      : null;
  const evening =
    rawAnimal.baselineEveningMilkLiters !== null &&
    rawAnimal.baselineEveningMilkLiters !== undefined &&
    rawAnimal.baselineEveningMilkLiters !== ''
      ? Number(rawAnimal.baselineEveningMilkLiters)
      : null;
  const baselineDailyMilk =
    (Number.isFinite(morning) ? morning : 0) + (Number.isFinite(evening) ? evening : 0);
  const milkYieldLPerDay =
    typeof context.latestMilkLiters === 'number' && Number.isFinite(context.latestMilkLiters)
      ? context.latestMilkLiters
      : morning !== null || evening !== null
      ? Math.round(baselineDailyMilk * 100) / 100
      : null;

  return {
    animalId: String(rawAnimal._id || rawAnimal.cowId || rawAnimal.tagId || 'unknown'),
    farmId: rawAnimal.farmId ? String(rawAnimal.farmId) : null,
    breedOption: rawAnimal.breedOption ? String(rawAnimal.breedOption) : 'not_sure',
    lifeStage,
    sex,
    lactationStatus,
    pregnancyStatus,
    weaningStatus,
    malePurpose,
    healthConsideration,
    bodyWeightKg,
    milkYieldLPerDay,
    hasApprovedFeedPlan: Boolean(context.hasApprovedFeedPlan),
    raw: rawAnimal,
  };
}

/**
 * Validates physiological consistency across raw inputs and normalized dimensions.
 */
function validateCattleConditions(normalized, ageInfo) {
  const conflicts = [];
  const raw = normalized.raw || {};
  const rawPreg = String(raw?.breedingSummary?.pregnancyStatus || '').trim().toLowerCase();
  const rawLact = String(raw.lactationStatus || '').trim().toLowerCase();
  const legacyStatus = String(raw.status || '').trim().toLowerCase();
  const rawPurpose = String(raw.malePurpose || '').trim().toLowerCase();

  if (ageInfo && ageInfo.valid === false && ageInfo.errorCode) {
    conflicts.push(ageInfo.errorCode);
  }

  if (normalized.sex === SEX_VALUES.MALE) {
    if (rawPreg === 'confirmed_pregnant' || legacyStatus === 'pregnant') {
      conflicts.push('CONFLICT_MALE_PREGNANCY');
    }
    if (rawLact === 'lactating' || legacyStatus === 'milking' || legacyStatus === 'lactating') {
      conflicts.push('CONFLICT_MALE_LACTATION');
    }
  }

  if (
    normalized.lifeStage === LIFE_STAGES.NEWBORN_CALF ||
    normalized.lifeStage === LIFE_STAGES.GROWING_CALF
  ) {
    if (rawPreg === 'confirmed_pregnant' || legacyStatus === 'pregnant') {
      conflicts.push('CONFLICT_CALF_PREGNANCY');
    }
    if (rawLact === 'lactating' || legacyStatus === 'milking' || legacyStatus === 'lactating') {
      conflicts.push('CONFLICT_CALF_LACTATION');
    }
  }

  if (
    normalized.lifeStage === LIFE_STAGES.NEWBORN_CALF &&
    (rawPurpose === 'breeding' || rawPurpose === 'agricultural_work')
  ) {
    conflicts.push('CONFLICT_NEWBORN_ADULT_PURPOSE');
  }

  return {
    isValid: conflicts.length === 0,
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

/**
 * Derives one or more applicable feed profiles without inventing missing state.
 */
function getApplicableFeedProfiles(normalized, validation = { hasConflict: false }) {
  if (validation.hasConflict) {
    return [FEED_PROFILES.INSUFFICIENT_DATA];
  }

  if (normalized.lifeStage === LIFE_STAGES.UNKNOWN) {
    return [FEED_PROFILES.INSUFFICIENT_DATA];
  }

  if (normalized.lifeStage === LIFE_STAGES.NEWBORN_CALF) {
    return [FEED_PROFILES.NEWBORN_CALF];
  }

  if (normalized.lifeStage === LIFE_STAGES.GROWING_CALF) {
    return [FEED_PROFILES.GROWING_CALF];
  }

  if (normalized.lifeStage === LIFE_STAGES.HEIFER) {
    const profiles = [FEED_PROFILES.HEIFER_GROWTH];
    if (normalized.pregnancyStatus === PREGNANCY_STATUSES.PREGNANT) {
      profiles.push(FEED_PROFILES.PREGNANT_COW);
    }
    return profiles;
  }

  // Adult cattle
  if (normalized.sex === SEX_VALUES.UNKNOWN) {
    return [FEED_PROFILES.INSUFFICIENT_DATA];
  }

  if (normalized.sex === SEX_VALUES.MALE) {
    if (normalized.malePurpose === MALE_PURPOSES.BREEDING) {
      return [FEED_PROFILES.BREEDING_BULL];
    }
    if (normalized.malePurpose === MALE_PURPOSES.AGRICULTURAL_WORK) {
      return [FEED_PROFILES.WORKING_BULLOCK];
    }
    return [FEED_PROFILES.MALE_MAINTENANCE];
  }

  // Adult female
  const profiles = [];
  if (normalized.lactationStatus === LACTATION_STATUSES.LACTATING) {
    profiles.push(FEED_PROFILES.LACTATING_COW);
  } else if (normalized.lactationStatus === LACTATION_STATUSES.DRY_PERIOD) {
    profiles.push(FEED_PROFILES.DRY_COW);
  }

  if (normalized.pregnancyStatus === PREGNANCY_STATUSES.PREGNANT) {
    profiles.push(FEED_PROFILES.PREGNANT_COW);
  }

  if (
    normalized.lactationStatus === LACTATION_STATUSES.NON_LACTATING &&
    normalized.pregnancyStatus !== PREGNANCY_STATUSES.PREGNANT
  ) {
    profiles.push(FEED_PROFILES.ADULT_MAINTENANCE);
  }

  if (profiles.length === 0) {
    return [FEED_PROFILES.INSUFFICIENT_DATA];
  }

  return profiles;
}

/**
 * Lists missing inputs needed for complete nutritional planning.
 */
function getMissingFeedInputs(normalized, ageInfo, profiles = []) {
  const missing = [];

  if (normalized.lifeStage === LIFE_STAGES.UNKNOWN) {
    missing.push('life_stage');
  }
  if (normalized.sex === SEX_VALUES.UNKNOWN) {
    missing.push('sex');
  }
  if (!ageInfo || ageInfo.source === 'unknown' || !ageInfo.valid) {
    missing.push('age_or_dob');
  }
  if (normalized.bodyWeightKg === null) {
    missing.push('body_weight');
  }

  if (
    (normalized.lifeStage === LIFE_STAGES.NEWBORN_CALF ||
      normalized.lifeStage === LIFE_STAGES.GROWING_CALF) &&
    normalized.weaningStatus === WEANING_STATUSES.UNKNOWN
  ) {
    missing.push('weaning_status');
  }

  if (normalized.lifeStage === LIFE_STAGES.ADULT && normalized.sex === SEX_VALUES.FEMALE) {
    if (normalized.lactationStatus === LACTATION_STATUSES.UNKNOWN) {
      missing.push('lactation_status');
    }
    if (
      normalized.lactationStatus === LACTATION_STATUSES.LACTATING &&
      normalized.milkYieldLPerDay === null
    ) {
      missing.push('milk_yield');
    }
    if (normalized.pregnancyStatus === PREGNANCY_STATUSES.UNKNOWN) {
      missing.push('pregnancy_status');
    }
  }

  if (
    normalized.lifeStage === LIFE_STAGES.ADULT &&
    normalized.sex === SEX_VALUES.MALE &&
    normalized.malePurpose === MALE_PURPOSES.UNKNOWN
  ) {
    missing.push('male_purpose');
  }

  if (normalized.healthConsideration === HEALTH_CONSIDERATIONS.UNKNOWN) {
    missing.push('health_status');
  }

  if (profiles.includes(FEED_PROFILES.INSUFFICIENT_DATA) && missing.length === 0) {
    missing.push('cattle_classification_details');
  }

  return missing;
}

/**
 * Classifies an individual cattle record into structured F2 dimensions and feed profiles.
 */
function classifyCattle(rawAnimal = {}, context = {}, referenceNow = new Date()) {
  const ageInfo = calculateCattleAge(rawAnimal, referenceNow);
  const normalized = normalizeCattleProfile(rawAnimal, context);
  const validation = validateCattleConditions(normalized, ageInfo);
  const feedProfiles = getApplicableFeedProfiles(normalized, validation);
  const missingInputs = getMissingFeedInputs(normalized, ageInfo, feedProfiles);

  const reasonCodes = [...validation.conflicts];

  if (normalized.lifeStage === LIFE_STAGES.NEWBORN_CALF) reasonCodes.push('STAGE_NEWBORN_CALF');
  if (normalized.lifeStage === LIFE_STAGES.GROWING_CALF) reasonCodes.push('STAGE_GROWING_CALF');
  if (normalized.lifeStage === LIFE_STAGES.HEIFER) reasonCodes.push('STAGE_HEIFER');
  if (normalized.lifeStage === LIFE_STAGES.ADULT) reasonCodes.push('STAGE_ADULT');
  if (normalized.lactationStatus === LACTATION_STATUSES.LACTATING) reasonCodes.push('ACTIVE_LACTATION');
  if (normalized.lactationStatus === LACTATION_STATUSES.DRY_PERIOD) reasonCodes.push('DRY_PERIOD');
  if (normalized.pregnancyStatus === PREGNANCY_STATUSES.PREGNANT) reasonCodes.push('CONFIRMED_PREGNANCY');
  if (normalized.weaningStatus === WEANING_STATUSES.WEANED) reasonCodes.push('WEANING_CONFIRMED');
  if (normalized.malePurpose === MALE_PURPOSES.BREEDING) reasonCodes.push('BREEDING_BULL_PURPOSE');
  if (normalized.malePurpose === MALE_PURPOSES.AGRICULTURAL_WORK) reasonCodes.push('WORKING_BULLOCK_PURPOSE');
  if (normalized.healthConsideration === HEALTH_CONSIDERATIONS.FEED_PLAN_REVIEW_REQUIRED) {
    reasonCodes.push('HEALTH_REVIEW_REQUIRED');
  }
  if (normalized.healthConsideration === HEALTH_CONSIDERATIONS.VETERINARY_RESTRICTION) {
    reasonCodes.push('VETERINARY_DIETARY_RESTRICTION');
  }

  let classificationStatus = CLASSIFICATION_STATUSES.CLASSIFIED;
  if (validation.hasConflict) {
    classificationStatus = CLASSIFICATION_STATUSES.CONFLICTING_DATA;
  } else if (feedProfiles.includes(FEED_PROFILES.INSUFFICIENT_DATA)) {
    classificationStatus = CLASSIFICATION_STATUSES.INSUFFICIENT_DATA;
  } else if (missingInputs.length > 0) {
    classificationStatus = CLASSIFICATION_STATUSES.PARTIAL;
  }

  if (
    classificationStatus === CLASSIFICATION_STATUSES.INSUFFICIENT_DATA &&
    normalized.lifeStage === LIFE_STAGES.ADULT &&
    normalized.sex === SEX_VALUES.FEMALE &&
    normalized.lactationStatus === LACTATION_STATUSES.UNKNOWN
  ) {
    reasonCodes.push('LACTATION_CLARIFICATION_REQUIRED');
  }

  const requiresFeedPlanReview =
    validation.hasConflict ||
    normalized.pregnancyStatus === PREGNANCY_STATUSES.PREGNANT ||
    normalized.healthConsideration === HEALTH_CONSIDERATIONS.FEED_PLAN_REVIEW_REQUIRED ||
    normalized.healthConsideration === HEALTH_CONSIDERATIONS.VETERINARY_RESTRICTION ||
    normalized.weaningStatus === WEANING_STATUSES.WEANING ||
    classificationStatus === CLASSIFICATION_STATUSES.INSUFFICIENT_DATA;

  return {
    animalId: normalized.animalId,
    classificationVersion: CLASSIFICATION_VERSION,
    lifeStage: normalized.lifeStage,
    sex: normalized.sex,
    lactationStatus: normalized.lactationStatus,
    pregnancyStatus: normalized.pregnancyStatus,
    weaningStatus: normalized.weaningStatus,
    malePurpose: normalized.malePurpose,
    healthConsideration: normalized.healthConsideration,
    bodyWeightKg: normalized.bodyWeightKg,
    milkYieldLPerDay: normalized.milkYieldLPerDay,
    age: ageInfo,
    feedProfiles,
    missingInputs,
    classificationStatus,
    requiresFeedPlanReview,
    reasonCodes: Array.from(new Set(reasonCodes)),
  };
}

/**
 * Distinguishes actual classification changes from changes that only trigger nutritional review.
 * Never overwrites an approved feeding plan.
 */
function detectFeedProfileChanges(previousClassification, nextClassification, options = {}) {
  const prev = previousClassification || {};
  const next = nextClassification || {};

  const prevProfiles = Array.isArray(prev.feedProfiles) ? [...prev.feedProfiles].sort() : [];
  const nextProfiles = Array.isArray(next.feedProfiles) ? [...next.feedProfiles].sort() : [];

  const profileChanged = JSON.stringify(prevProfiles) !== JSON.stringify(nextProfiles);
  const stageChanged = Boolean(prev.lifeStage && next.lifeStage && prev.lifeStage !== next.lifeStage);
  const lactationChanged = Boolean(
    prev.lactationStatus && next.lactationStatus && prev.lactationStatus !== next.lactationStatus
  );
  const pregnancyChanged = Boolean(
    prev.pregnancyStatus && next.pregnancyStatus && prev.pregnancyStatus !== next.pregnancyStatus
  );
  const weaningChanged = Boolean(
    prev.weaningStatus && next.weaningStatus && prev.weaningStatus !== next.weaningStatus
  );

  const milkYieldChanged =
    prev.milkYieldLPerDay !== undefined &&
    next.milkYieldLPerDay !== undefined &&
    prev.milkYieldLPerDay !== next.milkYieldLPerDay;
  const weightChanged =
    prev.bodyWeightKg !== undefined &&
    next.bodyWeightKg !== undefined &&
    prev.bodyWeightKg !== next.bodyWeightKg;
  const healthChanged =
    prev.healthConsideration !== undefined &&
    next.healthConsideration !== undefined &&
    prev.healthConsideration !== next.healthConsideration;

  const classificationChanged =
    profileChanged || stageChanged || lactationChanged || pregnancyChanged || weaningChanged;
  const requiresFeedPlanReview =
    classificationChanged ||
    milkYieldChanged ||
    weightChanged ||
    healthChanged ||
    Boolean(next.requiresFeedPlanReview);

  const changeReasons = [];
  if (stageChanged) changeReasons.push('LIFE_STAGE_UPDATED');
  if (lactationChanged) changeReasons.push('LACTATION_STATUS_CHANGED');
  if (pregnancyChanged) changeReasons.push('PREGNANCY_STATUS_CHANGED');
  if (weaningChanged) changeReasons.push('WEANING_STATUS_CHANGED');
  if (milkYieldChanged) changeReasons.push('MILK_YIELD_CHANGED_REVIEW_REQUIRED');
  if (weightChanged) changeReasons.push('BODY_WEIGHT_UPDATED');
  if (healthChanged) changeReasons.push('HEALTH_STATUS_UPDATED');

  return {
    classificationChanged,
    requiresFeedPlanReview,
    changeReasons,
    preservesApprovedFeedPlan: true,
    hasApprovedFeedPlan: Boolean(options.hasApprovedFeedPlan),
  };
}

module.exports = {
  CLASSIFICATION_VERSION,
  LIFE_STAGES,
  SEX_VALUES,
  LACTATION_STATUSES,
  PREGNANCY_STATUSES,
  WEANING_STATUSES,
  MALE_PURPOSES,
  HEALTH_CONSIDERATIONS,
  FEED_PROFILES,
  CLASSIFICATION_STATUSES,
  calculateCattleAge,
  normalizeCattleProfile,
  validateCattleConditions,
  getApplicableFeedProfiles,
  getMissingFeedInputs,
  classifyCattle,
  detectFeedProfileChanges,
};
