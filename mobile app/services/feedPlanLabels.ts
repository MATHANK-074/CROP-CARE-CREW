import type { LanguageCode } from './cattleClassificationLabels';

export type FeedPlanStatus = 'draft' | 'scheduled' | 'active' | 'paused' | 'superseded' | 'archived';
export type PlanSession = 'morning' | 'afternoon' | 'evening' | 'custom';

const PLAN_STATUS_LABELS: Record<FeedPlanStatus, { en: string; ta: string }> = {
  draft: { en: 'Draft', ta: 'வரைவு' },
  scheduled: { en: 'Scheduled', ta: 'திட்டமிடப்பட்டது' },
  active: { en: 'Active', ta: 'செயலில் உள்ளது' },
  paused: { en: 'Paused', ta: 'இடைநிறுத்தப்பட்டது' },
  superseded: { en: 'Previous Version', ta: 'முந்தைய பதிப்பு' },
  archived: { en: 'Archived', ta: 'காப்பகப்படுத்தப்பட்டது' },
};

const PLAN_SESSION_LABELS: Record<PlanSession, { en: string; ta: string }> = {
  morning: { en: 'Morning', ta: 'காலை' },
  afternoon: { en: 'Afternoon', ta: 'மதியம்' },
  evening: { en: 'Evening', ta: 'மாலை' },
  custom: { en: 'Custom', ta: 'தனிப்பயன் நேரம்' },
};

const REVIEW_REASON_LABELS: Record<string, { en: string; ta: string }> = {
  COPIED_PLAN_QUANTITIES_REVIEW_REQUIRED: {
    en: 'Copied quantities require review for this animal before activation.',
    ta: 'நகலெடுக்கப்பட்ட அளவுகளை இந்த கால்நடைக்கு உறுதிப்படுத்திய பின் செயல்படுத்தவும்.',
  },
  TARGET_PROFILE_DIFFERS_FROM_SOURCE: {
    en: 'Target animal profile differs from source animal.',
    ta: 'இலக்கு கால்நடையின் நிலை மூல கால்நடையிலிருந்து வேறுபடுகிறது.',
  },
  INCOMPATIBLE_COPIED_INGREDIENTS: {
    en: 'Some copied ingredients are not suitable for this animal.',
    ta: 'நகலெடுக்கப்பட்ட சில தீவனங்கள் இந்த கால்நடைக்கு பொருந்தாது.',
  },
  ACTIVE_PLAN_CONTAINS_INCOMPATIBLE_FEEDS: {
    en: 'Active plan contains ingredients that conflict with updated animal status.',
    ta: 'புதுப்பிக்கப்பட்ட கால்நடை நிலைக்கு முரணான தீவனங்கள் திட்டத்தில் உள்ளன.',
  },
  LACTATION_STATUS_CHANGED: {
    en: 'Lactation status changed — review feeding plan.',
    ta: 'பால் கறப்பு நிலை மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  PREGNANCY_STATUS_CHANGED: {
    en: 'Pregnancy status changed — review feeding plan.',
    ta: 'சினை நிலை மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  WEANING_STATUS_CHANGED: {
    en: 'Weaning status changed — review feeding plan.',
    ta: 'பால் குடி மறப்பு நிலை மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  LIFE_STAGE_UPDATED: {
    en: 'Life stage updated — review feeding plan.',
    ta: 'வளர்ச்சி நிலை மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  MILK_YIELD_CHANGED_REVIEW_REQUIRED: {
    en: 'Milk yield changed — review feeding plan.',
    ta: 'பால் அளவு மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  BODY_WEIGHT_UPDATED: {
    en: 'Body weight updated — review feeding plan.',
    ta: 'உடல் எடை மாறியுள்ளது — தீவனத் திட்டத்தை மதிப்பாய்வு செய்யவும்.',
  },
  HEALTH_STATUS_UPDATED: {
    en: 'Health or dietary restriction updated — review feeding plan.',
    ta: 'உடல்நலம் அல்லது உணவுக் கட்டுப்பாடு மாறியுள்ளது — மதிப்பாய்வு செய்யவும்.',
  },
};

export function getPlanStatusLabel(status: string | undefined, lang: LanguageCode): string {
  return PLAN_STATUS_LABELS[(status as FeedPlanStatus) || 'draft']?.[lang] || PLAN_STATUS_LABELS.draft[lang];
}

export function getPlanSessionLabel(session: PlanSession, lang: LanguageCode): string {
  return PLAN_SESSION_LABELS[session]?.[lang] || session;
}

export function getReviewReasonLabel(code: string, lang: LanguageCode): string {
  return REVIEW_REASON_LABELS[code]?.[lang] || code;
}
