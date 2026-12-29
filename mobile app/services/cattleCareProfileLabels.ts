import type { LanguageCode } from './cattleClassificationLabels';

export interface CareActivityItem {
  templateId: string;
  title: { en: string; ta: string };
  description?: { en: string; ta: string };
  activityCategory: string;
  routineType?: string;
  eligibilityStatus: string;
  reasonCode: string;
  missingInputs?: string[];
}

export interface CattleCareProfile {
  animalId: string;
  farmId: string | null;
  careProfileVersion: string;
  classificationVersion: string;
  knowledgeBaseVersion: string;
  feedProfiles: string[];
  careProfileStatus: 'ready' | 'partial' | 'review_required' | 'insufficient_data' | 'conflicting_data';
  automaticCareEligible: CareActivityItem[];
  farmerConfigurationRequired: CareActivityItem[];
  additionalInformationRequired: CareActivityItem[];
  reviewOnlyActivities: CareActivityItem[];
  veterinaryConfirmationRequired: CareActivityItem[];
  excludedActivities: CareActivityItem[];
  applicableCategories: string[];
  missingInputs: string[];
  warnings: string[];
  requiresFeedPlan: boolean;
  hasActiveFeedPlan: boolean;
}

const CARE_PROFILE_STATUS_LABELS: Record<string, { en: string; ta: string }> = {
  ready: { en: 'Care Profile Ready', ta: 'பராமரிப்புச் சுயவிவரம் தயார்' },
  partial: { en: 'Partial (More Details Needed)', ta: 'பகுதி சுயவிவரம் (கூடுதல் விவரம் தேவை)' },
  review_required: { en: 'Veterinary Review Required', ta: 'மருத்துவ மதிப்பாய்வு தேவை' },
  insufficient_data: { en: 'Needs Cattle Details', ta: 'கால்நடை விவரங்கள் தேவை' },
  conflicting_data: { en: 'Conflicting Cattle Details', ta: 'முரண்பாடான விவரங்கள்' },
};

const CARE_CATEGORY_LABELS: Record<string, { en: string; ta: string }> = {
  feeding_and_nutrition: { en: 'Feeding & Nutrition', ta: 'தீவனம் & ஊட்டச்சத்து' },
  water_and_hydration: { en: 'Water & Hydration', ta: 'குடிநீர் & நீர்ச்சத்து' },
  milk_production: { en: 'Milk Production', ta: 'பால் உற்பத்தி' },
  health_and_hygiene: { en: 'Health & Hygiene', ta: 'உடல்நலம் & தூய்மை' },
  growth_and_reproduction: { en: 'Growth & Reproduction', ta: 'வளர்ச்சி & இனப்பெருக்கம்' },
  veterinary_care: { en: 'Veterinary Care', ta: 'கால்நடை மருத்துவம்' },
};

const CARE_WARNING_LABELS: Record<string, { en: string; ta: string }> = {
  VETERINARY_DIETARY_RESTRICTION: {
    en: 'Veterinary dietary restriction recorded — clinical confirmation required.',
    ta: 'கால்நடை மருத்துவர் உணவுக் கட்டுப்பாடு பதிவு செய்யப்பட்டுள்ளது.',
  },
  HEALTH_REVIEW_REQUIRED: {
    en: 'Health concern noted — review care guidance carefully.',
    ta: 'உடல்நலக் குறிப்பு உள்ளது — பராமரிப்பு வழிகாட்டுதலைச் சரிபார்க்கவும்.',
  },
  CONFLICTING_CLASSIFICATION_DATA: {
    en: 'Conflicting physiological details must be corrected.',
    ta: 'முரண்பாடான கால்நடை விவரங்களைச் சரிசெய்யவும்.',
  },
  INSUFFICIENT_CATTLE_DATA: {
    en: 'Complete cattle details to unlock tailored care checks.',
    ta: 'முழுமையான பராமரிப்புப் பணிகளைப் பெற கால்நடை விவரங்களை நிரப்பவும்.',
  },
  HEALTH_STATUS_UNKNOWN: {
    en: 'Health status not recorded (not assumed healthy).',
    ta: 'உடல்நல நிலை பதிவு செய்யப்படவில்லை.',
  },
};

export function getCareProfileStatusLabel(status: string | undefined, lang: LanguageCode): string {
  return CARE_PROFILE_STATUS_LABELS[status || 'partial']?.[lang] || CARE_PROFILE_STATUS_LABELS.partial[lang];
}

export function getCareCategoryLabel(cat: string, lang: LanguageCode): string {
  return CARE_CATEGORY_LABELS[cat]?.[lang] || cat;
}

export function getCareWarningLabel(code: string, lang: LanguageCode): string {
  return CARE_WARNING_LABELS[code]?.[lang] || code;
}
