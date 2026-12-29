import type { LanguageCode } from './cattleClassificationLabels';

export type RecommendationMode = 'available_feed' | 'balanced_guidance' | 'budget_comparison';
export type FeedingSession = 'morning' | 'afternoon' | 'evening';

const MODE_LABELS: Record<RecommendationMode, { en: string; ta: string }> = {
  available_feed: { en: 'Available Feed', ta: 'கிடைக்கும் தீவனம்' },
  balanced_guidance: { en: 'Balanced Guidance', ta: 'சமச்சீர் வழிகாட்டுதல்' },
  budget_comparison: { en: 'Budget Comparison', ta: 'செலவு ஒப்பீடு' },
};

const REC_STATUS_LABELS: Record<string, { en: string; ta: string }> = {
  ready_for_review: { en: 'Ready for Review', ta: 'மதிப்பாய்வுக்குத் தயார்' },
  partial: { en: 'Partial Guidance', ta: 'பகுதி வழிகாட்டுதல்' },
  insufficient_data: { en: 'Insufficient Animal Data', ta: 'போதுமான கால்நடை விவரம் இல்லை' },
  review_required: { en: 'Review Required', ta: 'மதிப்பாய்வு தேவை' },
  conflicting_data: { en: 'Conflicting Data', ta: 'முரண்பாடான விவரங்கள்' },
  no_eligible_feed: { en: 'No Eligible Feed Selected', ta: 'பொருத்தமான தீவனம் தேர்ந்தெடுக்கப்படவில்லை' },
};

const CATEGORY_LABELS: Record<string, { en: string; ta: string }> = {
  green_fodder: { en: 'Green Fodder', ta: 'பசுந்தீவனம்' },
  dry_fodder: { en: 'Dry Fodder', ta: 'உலர் தீவனம்' },
  protein_feed: { en: 'Protein Feed', ta: 'புரதத் தீவனம்' },
  energy_feed: { en: 'Energy Feed', ta: 'ஆற்றல் தீவனம்' },
  silage: { en: 'Silage', ta: 'ஊறுகாய்த் தீவனம்' },
  supplement: { en: 'Mineral & Supplements', ta: 'தாது உப்பு மற்றும் துணைத் தீவனம்' },
  commercial_feed: { en: 'Commercial Cattle Feed', ta: 'கலப்புத் தீவனம்' },
  calf_feed: { en: 'Calf Feed', ta: 'கன்றுத் தீவனம்' },
};

const OBJECTIVE_LABELS: Record<string, { en: string; ta: string }> = {
  AGE_APPROPRIATE_NEWBORN_NUTRITION: { en: 'Newborn Calf Nutrition', ta: 'புதிய கன்று ஊட்டச்சத்து' },
  GROWTH_AND_WEANING_NUTRITION: { en: 'Growth & Weaning Nutrition', ta: 'வளர்ச்சி மற்றும் பால் குடி மறப்பு' },
  GROWTH_AND_DEVELOPMENT: { en: 'Heifer Growth & Development', ta: 'இளம்பசு வளர்ச்சி' },
  MAINTENANCE_AND_MILK_PRODUCTION: { en: 'Maintenance & Milk Production', ta: 'பராமரிப்பு மற்றும் பால் உற்பத்தி' },
  PREGNANCY_NUTRITION: { en: 'Pregnancy Nutrition', ta: 'சினைப் பருவ ஊட்டச்சத்து' },
  MAINTENANCE_AND_BODY_CONDITION: { en: 'Dry Period Maintenance', ta: 'பால் வற்றிய நிலை பராமரிப்பு' },
  GENERAL_ADULT_MAINTENANCE: { en: 'Adult Maintenance', ta: 'வயது வந்த பசு பராமரிப்பு' },
  ADULT_MALE_MAINTENANCE: { en: 'Adult Male Maintenance', ta: 'காளை பராமரிப்பு' },
  BREEDING_CONDITION: { en: 'Breeding Bull Condition', ta: 'இனப்பெருக்கக் காளை பராமரிப்பு' },
  WORKLOAD_AND_MAINTENANCE: { en: 'Workload & Maintenance', ta: 'வேலைத் திறன் மற்றும் பராமரிப்பு' },
  REQUEST_MISSING_INFORMATION: { en: 'Complete Animal Details', ta: 'கால்நடை விவரங்களை நிரப்பவும்' },
};

const WARNING_LABELS: Record<string, { en: string; ta: string }> = {
  VETERINARY_RESTRICTION_REVIEW_REQUIRED: {
    en: 'Veterinary dietary restriction recorded. Consult a veterinarian before changing feed.',
    ta: 'கால்நடை மருத்துவர் உணவுக் கட்டுப்பாடு பதிவு செய்யப்பட்டுள்ளது. மருத்துவரை அணுகவும்.',
  },
  HEALTH_CONCERN_REVIEW_REQUIRED: {
    en: 'Health concern noted. Review feeding suggestions carefully.',
    ta: 'உடல்நலக் குறிப்பு உள்ளது. தீவனப் பரிந்துரையை கவனமாக மதிப்பாய்வு செய்யவும்.',
  },
  HEALTH_STATUS_NOT_RECORDED: {
    en: 'Health status is not recorded; missing health data is not assumed healthy.',
    ta: 'உடல்நல நிலை பதிவு செய்யப்படவில்லை; ஆரோக்கியமாக உள்ளதாகக் கருதப்படவில்லை.',
  },
  MISSING_RECOMMENDED_CATEGORIES: {
    en: 'Some recommended feed categories are not currently selected as available.',
    ta: 'சில பரிந்துரைக்கப்பட்ட தீவனப் பிரிவுகள் தற்போது கிடைப்பதாகத் தேர்ந்தெடுக்கப்படவில்லை.',
  },
  INVALID_FARMER_QUANTITY_INPUTS: {
    en: 'Check quantity, unit compatibility, or duplicate session entries.',
    ta: 'அளவு, அலகு பொருத்தம் அல்லது ஒரே நேரத்தில் இரட்டிப்புப் பதிவுகளைச் சரிபார்க்கவும்.',
  },
  SOME_FEED_PRICES_NOT_RECORDED: {
    en: 'Some selected feeds do not have a recorded purchase price.',
    ta: 'தேர்ந்தெடுக்கப்பட்ட சில தீவனங்களுக்கு விலை பதிவு செய்யப்படவில்லை.',
  },
  MISSING_CATTLE_CLASSIFICATION: {
    en: 'Missing cattle classification details.',
    ta: 'கால்நடை வகைப்பாடு விவரங்கள் முழுமையாக இல்லை.',
  },
  CONFLICTING_CLASSIFICATION_DATA: {
    en: 'Conflicting physiological details must be corrected first.',
    ta: 'முரண்பாடான விவரங்களை முதலில் சரிசெய்யவும்.',
  },
};

const SESSION_LABELS: Record<FeedingSession, { en: string; ta: string }> = {
  morning: { en: 'Morning', ta: 'காலை' },
  afternoon: { en: 'Afternoon', ta: 'மதியம்' },
  evening: { en: 'Evening', ta: 'மாலை' },
};

export function getModeLabel(mode: RecommendationMode, lang: LanguageCode): string {
  return MODE_LABELS[mode]?.[lang] || mode;
}

export function getRecStatusLabel(status: string, lang: LanguageCode): string {
  return REC_STATUS_LABELS[status]?.[lang] || status;
}

export function getCategoryLabel(category: string, lang: LanguageCode): string {
  return CATEGORY_LABELS[category]?.[lang] || category;
}

export function getObjectiveLabel(obj: string, lang: LanguageCode): string {
  return OBJECTIVE_LABELS[obj]?.[lang] || obj;
}

export function getWarningLabel(code: string, lang: LanguageCode): string {
  return WARNING_LABELS[code]?.[lang] || code;
}

export function getSessionLabel(session: FeedingSession, lang: LanguageCode): string {
  return SESSION_LABELS[session]?.[lang] || session;
}
