export type LanguageCode = 'en' | 'ta';

export interface CattleClassificationResult {
  animalId: string;
  classificationVersion: string;
  lifeStage: 'newborn_calf' | 'growing_calf' | 'heifer' | 'adult' | 'unknown';
  sex: 'male' | 'female' | 'unknown';
  lactationStatus: 'lactating' | 'dry_period' | 'non_lactating' | 'not_applicable' | 'unknown';
  pregnancyStatus: 'pregnant' | 'not_pregnant' | 'not_applicable' | 'unknown';
  weaningStatus: 'milk_dependent' | 'weaning' | 'weaned' | 'not_applicable' | 'unknown';
  malePurpose: 'growing' | 'maintenance' | 'breeding' | 'agricultural_work' | 'not_applicable' | 'unknown';
  healthConsideration: 'no_recorded_restrictions' | 'feed_plan_review_required' | 'veterinary_restriction' | 'unknown';
  bodyWeightKg: number | null;
  milkYieldLPerDay: number | null;
  age: {
    valid: boolean;
    errorCode: string | null;
    source: 'dob' | 'approx' | 'unknown';
    ageDays: number | null;
    ageMonths: number | null;
    ageYears: number | null;
  };
  feedProfiles: string[];
  missingInputs: string[];
  classificationStatus: 'classified' | 'partial' | 'insufficient_data' | 'conflicting_data';
  requiresFeedPlanReview: boolean;
  reasonCodes: string[];
}

const LIFE_STAGE_LABELS: Record<string, { en: string; ta: string }> = {
  newborn_calf: { en: 'Newborn Calf', ta: 'புதிய கன்று' },
  growing_calf: { en: 'Growing Calf', ta: 'வளரும் கன்று' },
  heifer: { en: 'Heifer', ta: 'இளம்பசு (கன்னிப்பசு)' },
  adult: { en: 'Adult Cattle', ta: 'வயது வந்த கால்நடை' },
  unknown: { en: 'Unknown Life Stage', ta: 'வளர்ச்சி நிலை தெரியவில்லை' },
};

const FEED_PROFILE_LABELS: Record<string, { en: string; ta: string }> = {
  NEWBORN_CALF: { en: 'Newborn Calf', ta: 'புதிய கன்றுத் தீவனப் பிரிவு' },
  GROWING_CALF: { en: 'Growing Calf', ta: 'வளரும் கன்றுத் தீவனப் பிரிவு' },
  HEIFER_GROWTH: { en: 'Heifer Growth', ta: 'இளம்பசு வளர்ச்சிப் பிரிவு' },
  LACTATING_COW: { en: 'Lactating Cow', ta: 'பால் கறக்கும் பசு' },
  PREGNANT_COW: { en: 'Pregnant Cow', ta: 'சினைப் பசு' },
  DRY_COW: { en: 'Dry Cow', ta: 'வறண்ட பசு (பால் வற்றிய நிலை)' },
  ADULT_MAINTENANCE: { en: 'Adult Maintenance', ta: 'வயது வந்த பசு பராமரிப்பு' },
  MALE_MAINTENANCE: { en: 'Male Maintenance', ta: 'காளை பராமரிப்பு' },
  BREEDING_BULL: { en: 'Breeding Bull', ta: 'இனப்பெருக்கக் காளை' },
  WORKING_BULLOCK: { en: 'Working Bullock', ta: 'உழவு / வேலைக் காளை' },
  INSUFFICIENT_DATA: { en: 'Insufficient Data', ta: 'போதுமான விவரங்கள் இல்லை' },
};

const STATUS_LABELS: Record<string, { en: string; ta: string }> = {
  classified: { en: 'Classified', ta: 'வகைப்படுத்தப்பட்டது' },
  partial: { en: 'Partial (Missing Details)', ta: 'பகுதி வகைப்பாடு (விவரங்கள் தேவை)' },
  insufficient_data: { en: 'Needs Clarification', ta: 'கூடுதல் விவரம் தேவை' },
  conflicting_data: { en: 'Conflicting Details', ta: 'முரண்பாடான விவரங்கள்' },
};

const MISSING_INPUT_LABELS: Record<string, { en: string; ta: string }> = {
  life_stage: { en: 'Life stage', ta: 'வளர்ச்சி நிலை' },
  sex: { en: 'Sex', ta: 'பாலினம்' },
  age_or_dob: { en: 'Age or date of birth', ta: 'வயது அல்லது பிறந்த தேதி' },
  body_weight: { en: 'Body weight (kg)', ta: 'உடல் எடை (கிலோ)' },
  weaning_status: { en: 'Weaning status', ta: 'பால் குடி மறப்பு நிலை' },
  lactation_status: { en: 'Lactation status', ta: 'பால் கறப்பு நிலை' },
  milk_yield: { en: 'Daily milk yield', ta: 'தினசரி பால் அளவு' },
  pregnancy_status: { en: 'Pregnancy status', ta: 'சினை நிலை' },
  male_purpose: { en: 'Male cattle purpose', ta: 'காளை பயன்பாடு' },
  health_status: { en: 'Health & dietary status', ta: 'உடல்நலம் மற்றும் உணவு நிலை' },
  cattle_classification_details: { en: 'Basic cattle details', ta: 'அடிப்படை கால்நடை விவரங்கள்' },
};

const REASON_CODE_LABELS: Record<string, { en: string; ta: string }> = {
  FUTURE_BIRTH_DATE: { en: 'Birth date cannot be in the future', ta: 'பிறந்த தேதி எதிர்காலத்தில் இருக்க முடியாது' },
  INVALID_BIRTH_DATE: { en: 'Invalid birth date', ta: 'தவறான பிறந்த தேதி' },
  CONFLICT_MALE_PREGNANCY: { en: 'Male cattle cannot be marked pregnant', ta: 'ஆண் கால்நடைக்கு சினை நிலை பொருந்தாது' },
  CONFLICT_MALE_LACTATION: { en: 'Male cattle cannot be marked lactating', ta: 'ஆண் கால்நடைக்கு பால் கறப்பு பொருந்தாது' },
  CONFLICT_CALF_PREGNANCY: { en: 'Calf cannot be marked pregnant', ta: 'கன்றுக்கு சினை நிலை பொருந்தாது' },
  CONFLICT_CALF_LACTATION: { en: 'Calf cannot be marked lactating', ta: 'கன்றுக்கு பால் கறப்பு பொருந்தாது' },
  CONFLICT_NEWBORN_ADULT_PURPOSE: { en: 'Newborn calf cannot have adult bull purpose', ta: 'புதிய கன்றுக்கு பெரிய காளை பயன்பாடு பொருந்தாது' },
  STAGE_NEWBORN_CALF: { en: 'Newborn calf stage', ta: 'புதிய கன்று நிலை' },
  STAGE_GROWING_CALF: { en: 'Growing calf stage', ta: 'வளரும் கன்று நிலை' },
  STAGE_HEIFER: { en: 'Heifer growth stage', ta: 'இளம்பசு வளர்ச்சி நிலை' },
  STAGE_ADULT: { en: 'Adult cattle stage', ta: 'வயது வந்த கால்நடை நிலை' },
  ACTIVE_LACTATION: { en: 'Active lactation', ta: 'பால் கறக்கும் நிலை' },
  DRY_PERIOD: { en: 'Dry period', ta: 'பால் வற்றிய நிலை' },
  CONFIRMED_PREGNANCY: { en: 'Confirmed pregnancy', ta: 'உறுதி செய்யப்பட்ட சினை' },
  WEANING_CONFIRMED: { en: 'Weaning confirmed', ta: 'பால் குடி மறப்பு உறுதி செய்யப்பட்டது' },
  BREEDING_BULL_PURPOSE: { en: 'Confirmed breeding bull', ta: 'இனப்பெருக்கக் காளை' },
  WORKING_BULLOCK_PURPOSE: { en: 'Confirmed working bullock', ta: 'வேலைக் காளை' },
  HEALTH_REVIEW_REQUIRED: { en: 'Health / feed plan review required', ta: 'உடல்நலம் / தீவனத் திட்ட மதிப்பாய்வு தேவை' },
  VETERINARY_DIETARY_RESTRICTION: { en: 'Veterinary dietary restriction recorded', ta: 'கால்நடை மருத்துவர் உணவுக் கட்டுப்பாடு உள்ளது' },
  LACTATION_CLARIFICATION_REQUIRED: { en: 'Clarify lactation status instead of assuming dry period', ta: 'பால் கறப்பு நிலையை உறுதிப்படுத்தவும்' },
};

export function getLifeStageLabel(stage: string | undefined, lang: LanguageCode): string {
  return LIFE_STAGE_LABELS[stage || 'unknown']?.[lang] || LIFE_STAGE_LABELS.unknown[lang];
}

export function getFeedProfileLabel(profile: string, lang: LanguageCode): string {
  return FEED_PROFILE_LABELS[profile]?.[lang] || profile;
}

export function getClassificationStatusLabel(status: string | undefined, lang: LanguageCode): string {
  return STATUS_LABELS[status || 'insufficient_data']?.[lang] || STATUS_LABELS.insufficient_data[lang];
}

export function getMissingInputLabel(inputKey: string, lang: LanguageCode): string {
  return MISSING_INPUT_LABELS[inputKey]?.[lang] || inputKey;
}

export function getReasonCodeLabel(code: string, lang: LanguageCode): string {
  return REASON_CODE_LABELS[code]?.[lang] || code;
}

export function getFeedPlanReviewLabel(requiresReview: boolean, lang: LanguageCode): string {
  if (requiresReview) {
    return lang === 'ta' ? 'தீவனத் திட்ட மதிப்பாய்வு தேவை' : 'Feed Plan Review Required';
  }
  return lang === 'ta' ? 'மதிப்பாய்வு தேவையில்லை' : 'No Review Pending';
}
