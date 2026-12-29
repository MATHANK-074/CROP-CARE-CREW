import type { NutrientAssessmentRecord, NutrientAssessmentStatus } from './nutrientAssessmentService';

export interface BilingualLabel {
  en: string;
  ta: string;
}

export const CROP_LABELS: Record<string, BilingualLabel> = {
  tomato: { en: 'Tomato', ta: 'தக்காளி' },
  potato: { en: 'Potato', ta: 'உருளைக்கிழங்கு' },
  onion: { en: 'Onion', ta: 'வெங்காயம்' },
  garlic: { en: 'Garlic', ta: 'பூண்டு' },
  carrot: { en: 'Carrot', ta: 'கேரட்' },
  turmeric: { en: 'Turmeric', ta: 'மஞ்சள்' },
};

export const NUTRIENT_LABELS: Record<string, BilingualLabel> = {
  N: { en: 'Nitrogen', ta: 'நைட்ரஜன்' },
  P: { en: 'Phosphorus', ta: 'பாஸ்பரஸ்' },
  K: { en: 'Potassium', ta: 'பொட்டாசியம்' },
  Mg: { en: 'Magnesium', ta: 'மெக்னீசியம்' },
  Fe: { en: 'Iron', ta: 'இரும்பு' },
  Ca: { en: 'Calcium', ta: 'கால்சியம்' },
};

export const ONSET_AGE_LABELS: Record<string, BilingualLabel> = {
  older: { en: 'Older / lower leaves first', ta: 'முதிர்ந்த அல்லது கீழ் இலைகளில் முதலில்' },
  mature: { en: 'Fully expanded leaves first', ta: 'முழுவதும் விரிந்த இலைகளில் முதலில்' },
  young: { en: 'Young / upper leaves first', ta: 'இளம் / மேலுள்ள இலைகளில் முதலில்' },
  all: { en: 'All leaf ages at once', ta: 'எல்லா வயது இலைகளிலும் ஒரே நேரத்தில்' },
  unknown: { en: 'Not sure', ta: 'தெரியவில்லை' },
};

export const PATTERN_LABELS: Record<string, BilingualLabel> = {
  uniform_pale: { en: 'Uniform pale or yellow colour', ta: 'இலை முழுவதும் வெளிர் நிறம்' },
  purple: { en: 'Purple or reddish tint', ta: 'ஊதா அல்லது சிவப்பு நிறம்' },
  margin_scorch: { en: 'Brown or scorched leaf edges', ta: 'இலை ஓரம் உலர்ந்து பழுப்பு நிறம்' },
  interveinal_yellow: { en: 'Yellowing between green veins', ta: 'நரம்புகளுக்கு இடையே மஞ்சள் நிறம்' },
  new_tip_damage: { en: 'Damaged new leaves or growing tips', ta: 'புதிய இலை அல்லது வளரும் நுனி பாதிப்பு' },
  tip_dieback_no_yellow: { en: 'Leaf tip drying without prior yellowing', ta: 'முன்னதாக மஞ்சளாகாமல் நுனி உலர்தல்' },
  tip_yellow: { en: 'Yellowing starting from leaf tips', ta: 'இலை நுனியில் தொடங்கும் மஞ்சள் நிறம்' },
  white_tips: { en: 'White leaf tips', ta: 'இலை நுனி வெள்ளை நிறம்' },
  none: { en: 'None of these patterns', ta: 'இந்த அறிகுறிகள் இல்லை' },
  unknown: { en: 'Not sure', ta: 'தெரியவில்லை' },
};

export const SUPPORT_LABELS: Record<string, BilingualLabel> = {
  slow_growth: { en: 'Poor or slow growth', ta: 'மெதுவான அல்லது குறைந்த வளர்ச்சி' },
  thin_shoots: { en: 'Thin shoots or small leaves', ta: 'மெல்லிய தண்டு அல்லது சிறிய இலைகள்' },
  curl_crinkle: { en: 'Leaf curling or drooping', ta: 'இலை சுருண்டு காணப்படுதல்' },
  new_leaf_distortion: { en: 'Distorted new leaves', ta: 'புதிய இலைகள் வடிவம் மாறியுள்ளது' },
  growing_point_dieback: { en: 'Growing tip dying back', ta: 'வளரும் நுனி கருகுதல்' },
  small_storage_organ: { en: 'Small bulb, tuber or rhizome', ta: 'சிறிய கிழங்கு அல்லது வேர் வளர்ச்சி' },
  dark_dull_green: { en: 'Dull or unusually dark green leaves', ta: 'மங்கலான அல்லது அடர் பச்சை நிறம்' },
  progress_upward: { en: 'Spreading upward from older leaves', ta: 'கீழ் இலைகளிலிருந்து மேல்நோக்கிப் பரவுதல்' },
  veins_green: { en: 'Green veins on yellowing leaves', ta: 'பச்சை நரம்புகளுடன் மஞ்சள் இலைகள்' },
  bleaching: { en: 'Loss of leaf colour (whitish)', ta: 'இலை நிறம் வெளுத்துப் போதல்' },
  papery_wilt: { en: 'Tips wilt and turn papery', ta: 'நுனி வாடி காகிதம் போல சுருங்குதல்' },
  no_earlier_yellowing: { en: 'No yellowing before tip drying', ta: 'நுனி உலரும் முன் மஞ்சள் நிறம் இல்லை' },
  none: { en: 'None observed', ta: 'எதுவும் காணவில்லை' },
  unknown: { en: 'Not sure', ta: 'தெரியவில்லை' },
};

export const CONFOUNDER_LABELS: Record<string, BilingualLabel> = {
  water_stress: { en: 'Water stress (drought or waterlogging)', ta: 'நீர் அழுத்தம் (வறட்சி அல்லது நீர் தேக்கம்)' },
  pests_or_lesions: { en: 'Pest feeding or spreading disease spots', ta: 'பூச்சித் தாக்குதல் அல்லது பரவும் நோய் புள்ளிகள்' },
  chemical_or_salt: { en: 'Spray injury or salt damage', ta: 'தெளிப்பு பாதிப்பு அல்லது உப்புத்தன்மை' },
  root_damage: { en: 'Root damage or sudden wilting', ta: 'வேர் பாதிப்பு அல்லது திடீர் வாடல்' },
  cold_heat: { en: 'Unusual cold or heat stress', ta: 'அதிக குளிர் அல்லது வெப்ப அழுத்தம்' },
  natural_maturity: { en: 'Normal ageing or harvest-stage drying', ta: 'இயல்பான முதிர்ச்சி அல்லது அறுவடை உலர்தல்' },
  none_observed: { en: 'No external field issues noticed', ta: 'வெளிப்புற களப் பாதிப்பு இல்லை' },
  unknown: { en: 'Not sure', ta: 'தெரியவில்லை' },
};

export function pickLabel(
  map: Record<string, BilingualLabel>,
  id: string | undefined | null,
  isTamil: boolean,
  fallback?: string
): string {
  if (!id) return isTamil ? 'குறிப்பிடவில்லை' : 'Not specified';
  const key = id.trim();
  const entry = map[key] || map[key.toLowerCase()];
  if (entry) return isTamil ? entry.ta : entry.en;
  return fallback || key;
}

export function getLocalizedCropName(cropIdOrName: string | undefined | null, isTamil: boolean): string {
  if (!cropIdOrName) return '';
  const low = cropIdOrName.trim().toLowerCase();
  for (const [cid, lbl] of Object.entries(CROP_LABELS)) {
    if (low === cid || low.includes(cid) || cropIdOrName.trim() === lbl.ta) {
      return isTamil ? lbl.ta : lbl.en;
    }
  }
  return cropIdOrName;
}

export function getLocalizedStatusHeading(
  status: NutrientAssessmentStatus,
  primaryNutrientId: string | undefined,
  isTamil: boolean
): string {
  if (status === 'POSSIBLE_DEFICIENCY' && primaryNutrientId) {
    const nut = NUTRIENT_LABELS[primaryNutrientId];
    const name = nut ? (isTamil ? nut.ta : nut.en) : primaryNutrientId;
    return isTamil ? `சாத்தியமான ${name} குறைபாடு` : `Possible ${name} Deficiency`;
  }
  if (status === 'MULTIPLE_POSSIBLE_CONDITIONS') {
    return isTamil ? 'பல சாத்தியமான ஊட்டச்சத்து நிலைகள்' : 'Multiple Possible Nutrient Conditions';
  }
  if (status === 'POSSIBLE_NON_NUTRIENT_STRESS') {
    return isTamil
      ? 'பிற காரணங்களால் பயிர் பாதிக்கப்பட்டிருக்கலாம்.'
      : 'Other factors may be affecting your crop.';
  }
  if (status === 'CONFLICTING_SYMPTOMS') {
    return isTamil
      ? 'அறிகுறிகள் முரண்படுகின்றன — மேலும் ஆய்வு தேவை'
      : 'Reported symptoms conflict — more checks needed';
  }
  if (status === 'UNSUPPORTED_CROP') {
    return isTamil ? 'இந்தப் பயிருக்கு இன்னும் ஆதரவு இல்லை' : 'Crop not supported yet';
  }
  return isTamil
    ? 'காரணம் தெளிவாகவில்லை — மேலும் பரிசோதனை தேவை'
    : 'Cause not clear — more checks needed';
}

export function getLocalizedNonNutrientExplanation(
  confounders: string[],
  isTamil: boolean
): string {
  if (confounders.includes('root_damage')) {
    return isTamil
      ? 'வேர் பாதிப்பால் பயிருக்குத் தேவையான சத்துகள் கிடைப்பதில் சிக்கல் ஏற்படலாம். சத்துக் குறைபாடு இன்னும் உறுதி செய்யப்படவில்லை.'
      : 'Root damage may affect nutrient uptake. A nutrient deficiency has not been confirmed.';
  }
  if (confounders.includes('pests_or_lesions')) {
    return isTamil
      ? 'பூச்சித் தாக்குதல் அல்லது இலை நோய் அறிகுறிகள் காணப்படுகின்றன. சத்துக் குறைபாடு உறுதி செய்யப்படவில்லை.'
      : 'Pest damage or spreading disease spots were reported. A nutrient deficiency has not been confirmed.';
  }
  if (confounders.includes('water_stress')) {
    return isTamil
      ? 'வறட்சி அல்லது நீர் தேக்கம் போன்ற நீர்ப்பாசன அழுத்தம் சத்து உறிஞ்சுதலைப் பாதிக்கலாம். சத்துக் குறைபாடு உறுதி செய்யப்படவில்லை.'
      : 'Water stress (drought or waterlogging) can affect nutrient uptake. A nutrient deficiency has not been confirmed.';
  }
  return isTamil
    ? 'களச் சூழல் அல்லது பிற காரணிகள் பயிரைப் பாதிக்கலாம். சத்துக் குறைபாடு இன்னும் உறுதி செய்யப்படவில்லை.'
    : 'Environmental or field factors may be affecting your crop. A nutrient deficiency has not been confirmed.';
}

export function getLocalizedMissingEvidence(record: NutrientAssessmentRecord, isTamil: boolean): string[] {
  const items: string[] = [];
  if (!record.onsetAge || record.onsetAge === 'unknown') {
    items.push(isTamil ? 'முதலில் பாதிக்கப்பட்ட இலை வயது குறிப்பிடப்படவில்லை.' : 'Affected leaf age was not specified.');
  }
  if (!record.patterns?.length || record.patterns.includes('unknown') || record.patterns.includes('none')) {
    items.push(isTamil ? 'தெளிவான இலை நிற மாற்றம் உறுதிப்படுத்தப்படவில்லை.' : 'Clear leaf discoloration pattern was not confirmed.');
  }
  if (!record.support?.length || record.support.includes('unknown') || record.support.includes('none')) {
    items.push(isTamil ? 'கூடுதல் வளர்ச்சி மாற்றங்கள் குறிப்பிடப்படவில்லை.' : 'Supporting growth observations were not confirmed.');
  }
  if (!record.confounders?.length || record.confounders.includes('unknown')) {
    items.push(isTamil ? 'கள அழுத்தக் காரணிகள் சரிபார்க்கப்படவில்லை.' : 'Field stress factors were not checked.');
  }
  if (items.length === 0 && record.missingInformation?.length > 0) {
    items.push(
      isTamil
        ? 'கிடைக்கக்கூடிய தகவல்கள் ஒரு குறிப்பிட்ட சத்துக் குறைபாட்டை உறுதிப்படுத்தப் போதவில்லை.'
        : 'Available observations did not match a single verified screening rule.'
    );
  }
  return items;
}
