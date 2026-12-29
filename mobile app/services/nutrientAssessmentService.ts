import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';

const HISTORY_CACHE_PREFIX = '@krishiguard/nutrient_history:';
const PENDING_QUEUE_PREFIX = '@krishiguard/nutrient_pending:';

export type NutrientAssessmentStatus =
  | 'POSSIBLE_DEFICIENCY'
  | 'MULTIPLE_POSSIBLE_CONDITIONS'
  | 'INSUFFICIENT_EVIDENCE'
  | 'CONFLICTING_SYMPTOMS'
  | 'POSSIBLE_NON_NUTRIENT_STRESS'
  | 'UNSUPPORTED_CROP';

export interface NutrientQuestionOption {
  id: string;
  label: { en: string; ta: string };
}

export interface NutrientQuestion {
  id: 'onsetAge' | 'patterns' | 'support' | 'confounders';
  kind: 'single' | 'multi';
  prompt: { en: string; ta: string };
  options: NutrientQuestionOption[];
}

export interface NutrientCandidate {
  ruleId: string;
  nutrientId: string;
  nameEn: string;
  nameTa: string;
  reviewNote: string;
  matchedSupport: string[];
  evidence: Array<{ sourceId: string; section: string }>;
}

export interface NutrientAssessmentRecord {
  assessmentId: string;
  farmId?: string | null;
  farmName?: string;
  cultivationCycleId?: string | null;
  cropId: string;
  cropNameSnapshot: string;
  growthStage?: string;
  onsetAge: string;
  patterns: string[];
  support: string[];
  confounders: string[];
  notes?: string;
  photoReference?: string | null;
  soilEvidence?: {
    valid: boolean;
    reason?: string;
    note?: string;
    sampleDate?: string | null;
    unitSystem?: string;
    nutrients?: { nitrogen: number | null; phosphorus: number | null; potassium: number | null; ph: number | null };
    labInterpretation?: string | null;
  } | null;
  assessmentStatus: NutrientAssessmentStatus;
  rawDecisionStatus: 'possible_nutrient_stress' | 'inconclusive' | 'unsupported_crop';
  possibleConditions: NutrientCandidate[];
  supportingEvidence: string[];
  conflictingEvidence: string[];
  missingInformation: string[];
  differentials: Array<{ pattern: string; consider: string[] }>;
  suggestDiseaseCheck: boolean;
  guidanceSnapshot?: { en: string; ta: string } | null;
  knowledgeVersion: string;
  sourceReferences: Array<{ title?: string; url?: string; publisher?: string }>;
  createdAt: string;
  isOfflinePending?: boolean;
}

export const SUPPORTED_NUTRIENT_CROPS = [
  { id: 'tomato', en: 'Tomato', ta: 'தக்காளி' },
  { id: 'potato', en: 'Potato', ta: 'உருளைக்கிழங்கு' },
  { id: 'onion', en: 'Onion', ta: 'வெங்காயம்' },
  { id: 'garlic', en: 'Garlic', ta: 'பூண்டு' },
  { id: 'carrot', en: 'Carrot', ta: 'கேரட்' },
  { id: 'turmeric', en: 'Turmeric', ta: 'மஞ்சள்' },
] as const;

export const FALLBACK_NUTRIENT_QUESTIONS: NutrientQuestion[] = [
  {
    id: 'onsetAge',
    kind: 'single',
    prompt: { en: 'Which leaves showed symptoms FIRST?', ta: 'எந்த இலைகளில் முதலில் பாதிப்பு தெரிந்தது?' },
    options: [
      { id: 'older', label: { en: 'Older/lower leaves first', ta: 'முதிர்ந்த அல்லது கீழ் இலைகளில் முதலில்' } },
      { id: 'mature', label: { en: 'Fully expanded leaves first', ta: 'முழுவதும் விரிந்த இலைகளில் முதலில்' } },
      { id: 'young', label: { en: 'New/top leaves first', ta: 'புதிய அல்லது மேலுள்ள இலைகளில் முதலில்' } },
      { id: 'all', label: { en: 'All ages at once', ta: 'எல்லா வயது இலைகளிலும் ஒரே நேரத்தில்' } },
      { id: 'unknown', label: { en: 'Not sure', ta: 'தெரியவில்லை' } },
    ],
  },
  {
    id: 'patterns',
    kind: 'multi',
    prompt: { en: 'What does the affected area look like?', ta: 'பாதித்த பகுதி எப்படி உள்ளது?' },
    options: [
      { id: 'uniform_pale', label: { en: 'Whole leaf pale or yellow, veins also pale', ta: 'நரம்புகள் உட்பட இலை முழுவதும் வெளிர் அல்லது மஞ்சள் நிறம்' } },
      { id: 'purple', label: { en: 'Purple tint, especially underside or stalk', ta: 'இலையின் அடிப்பக்கம் அல்லது காம்பில் ஊதா நிறம்' } },
      { id: 'margin_scorch', label: { en: 'Dry brown or burnt leaf margins/tips', ta: 'இலை ஓரம் அல்லது நுனி உலர்ந்து பழுப்பு நிறம்' } },
      { id: 'interveinal_yellow', label: { en: 'Yellow between veins, veins still green', ta: 'நரம்புகள் பச்சையாகவும் இடைப்பகுதி மஞ்சளாகவும் உள்ளது' } },
      { id: 'new_tip_damage', label: { en: 'New leaves or growing tip damaged or dying', ta: 'புதிய இலை அல்லது வளரும் நுனி பாதிப்பு அல்லது கருகுதல்' } },
      { id: 'tip_dieback_no_yellow', label: { en: 'Leaf tip dries without earlier yellowing', ta: 'முன்னதாக மஞ்சள் நிறமாகாமல் இலை நுனி உலர்கிறது' } },
      { id: 'tip_yellow', label: { en: 'Yellowing from leaf tips', ta: 'இலை நுனியில் தொடங்கும் மஞ்சள் நிறம்' } },
      { id: 'white_tips', label: { en: 'White leaf tips', ta: 'இலை நுனி வெள்ளை நிறம்' } },
      { id: 'none', label: { en: 'None of these patterns', ta: 'இந்த அறிகுறிகள் இல்லை' } },
      { id: 'unknown', label: { en: 'Not sure', ta: 'தெரியவில்லை' } },
    ],
  },
  {
    id: 'support',
    kind: 'multi',
    prompt: { en: 'What other changes have you noticed?', ta: 'வேறு என்ன மாற்றங்களைக் கவனித்தீர்கள்?' },
    options: [
      { id: 'slow_growth', label: { en: 'Growth slower than comparable plants', ta: 'மற்ற செடிகளை விட வளர்ச்சி குறைவு' } },
      { id: 'thin_shoots', label: { en: 'Thin shoots or small leaves', ta: 'மெல்லிய தண்டு அல்லது சிறிய இலைகள்' } },
      { id: 'curl_crinkle', label: { en: 'Leaves curl, wrinkle or droop', ta: 'இலைகள் சுருண்டு, மடங்கி அல்லது தொங்குகின்றன' } },
      { id: 'new_leaf_distortion', label: { en: 'New leaves distorted or small', ta: 'புதிய இலைகள் வடிவம் மாறியுள்ளன அல்லது சிறிதாக உள்ளன' } },
      { id: 'growing_point_dieback', label: { en: 'Growing tip dying', ta: 'செடியின் வளரும் நுனி கருகுகிறது' } },
      { id: 'small_storage_organ', label: { en: 'Bulb, root, tuber or rhizome small for stage', ta: 'வளர்ச்சி நிலைக்கு ஏற்ப கிழங்கு அல்லது வேர் அளவு குறைவு' } },
      { id: 'dark_dull_green', label: { en: 'Dull or unusually dark green before injury', ta: 'பாதிப்புக்கு முன் மங்கலான அல்லது அடர் பச்சை நிறம்' } },
      { id: 'progress_upward', label: { en: 'Symptoms spread upwards from older leaves', ta: 'பழைய இலைகளிலிருந்து மேலே அறிகுறிகள் பரவுகின்றன' } },
      { id: 'veins_green', label: { en: 'Veins stay conspicuously green on affected leaves', ta: 'பாதித்த இலைகளின் நரம்புகள் தெளிவாக பச்சை நிறத்தில் உள்ளன' } },
      { id: 'bleaching', label: { en: 'Pale areas nearly white', ta: 'வெளிர் பகுதிகள் ஏறத்தாழ வெள்ளை நிறமாகின்றன' } },
      { id: 'papery_wilt', label: { en: 'Tips wilt then become wrinkled and papery', ta: 'நுனி வாடி பின்னர் காகிதம் போல சுருங்குகிறது' } },
      { id: 'no_earlier_yellowing', label: { en: 'No yellowing before dry-tip damage', ta: 'இலை நுனி உலரும் முன் மஞ்சள் நிறம் இல்லை' } },
      { id: 'none', label: { en: 'None observed', ta: 'எதுவும் காணவில்லை' } },
      { id: 'unknown', label: { en: 'Not sure', ta: 'தெரியவில்லை' } },
    ],
  },
  {
    id: 'confounders',
    kind: 'multi',
    prompt: { en: 'Could any of these explain the damage?', ta: 'பாதிப்புக்கு இவற்றில் ஏதேனும் காரணமாக இருக்குமா?' },
    options: [
      { id: 'water_stress', label: { en: 'Recent drought, standing water or irregular watering', ta: 'அண்மையில் வறட்சி, நீர் தேக்கம் அல்லது சீரற்ற நீர்ப்பாசனம்' } },
      { id: 'pests_or_lesions', label: { en: 'Insects, feeding damage or distinct spreading spots', ta: 'பூச்சி, கடித்த தடம் அல்லது பரவும் புள்ளிகள்' } },
      { id: 'chemical_or_salt', label: { en: 'Recent spray injury or suspected salt damage', ta: 'சமீபத்திய தெளிப்பு பாதிப்பு அல்லது உப்புத்தன்மை' } },
      { id: 'root_damage', label: { en: 'Root injury, rot or sudden wilting', ta: 'வேர் பாதிப்பு, அழுகல் அல்லது திடீர் வாடல்' } },
      { id: 'cold_heat', label: { en: 'Recent unusual cold or heat', ta: 'சமீபத்திய அதிக குளிர் அல்லது வெப்பம்' } },
      { id: 'natural_maturity', label: { en: 'Normal ageing or harvest-stage leaf drying', ta: 'இயல்பான முதிர்ச்சி அல்லது அறுவடை இலை உலர்தல்' } },
      { id: 'none_observed', label: { en: 'None noticed', ta: 'எதுவும் கவனிக்கவில்லை' } },
      { id: 'unknown', label: { en: 'Not sure', ta: 'தெரியவில்லை' } },
    ],
  },
];

async function getCachedHistory(userId: string): Promise<NutrientAssessmentRecord[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${HISTORY_CACHE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setCachedHistory(userId: string, items: NutrientAssessmentRecord[]): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${HISTORY_CACHE_PREFIX}${userId}`, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore
  }
}

export async function fetchNutrientQuestions(token: string | undefined, crop: string): Promise<{
  supported: boolean;
  questions: NutrientQuestion[];
}> {
  if (token) {
    const res = await apiRequest<{ success: boolean; supported: boolean; questions: NutrientQuestion[] }>(
      `/api/tools/nutrients/questions?crop=${encodeURIComponent(crop)}`,
      { method: 'GET', token }
    );
    if (res.ok && res.data) {
      return {
        supported: Boolean(res.data.supported),
        questions: res.data.questions?.length ? res.data.questions : FALLBACK_NUTRIENT_QUESTIONS,
      };
    }
  }
  const low = crop.trim().toLowerCase();
  const supported = SUPPORTED_NUTRIENT_CROPS.some((c) => low.includes(c.id) || c.ta === crop.trim());
  return { supported, questions: FALLBACK_NUTRIENT_QUESTIONS };
}

export async function submitNutrientAssessment(params: {
  token?: string;
  userId: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; assessment?: NutrientAssessmentRecord; queuedOffline?: boolean; message?: string }> {
  const { token, userId, payload } = params;
  if (token) {
    const res = await apiRequest<{ success: boolean; assessment?: NutrientAssessmentRecord; message?: string }>(
      '/api/tools/nutrients/assess',
      { method: 'POST', token, body: payload }
    );
    if (res.ok && res.data?.assessment) {
      const cached = await getCachedHistory(userId);
      await setCachedHistory(userId, [res.data.assessment, ...cached.filter((x) => x.assessmentId !== res.data!.assessment!.assessmentId)]);
      return { ok: true, assessment: res.data.assessment };
    }
    if (res.status >= 400 && res.status < 500) {
      return { ok: false, message: res.message || 'Invalid assessment input.' };
    }
  }

  // Save offline observation draft for submission when online
  const rawQueue = await AsyncStorage.getItem(`${PENDING_QUEUE_PREFIX}${userId}`).catch(() => null);
  const queue = rawQueue ? JSON.parse(rawQueue) : [];
  queue.push(payload);
  await AsyncStorage.setItem(`${PENDING_QUEUE_PREFIX}${userId}`, JSON.stringify(queue)).catch(() => {});
  return {
    ok: false,
    queuedOffline: true,
    message: 'Observations saved locally. Connect to the internet to run nutrient assessment.',
  };
}

export async function fetchNutrientAssessmentById(params: {
  token?: string;
  userId: string;
  assessmentId: string;
}): Promise<NutrientAssessmentRecord | null> {
  const { token, userId, assessmentId } = params;
  if (token) {
    const res = await apiRequest<{ success: boolean; assessment: NutrientAssessmentRecord }>(
      `/api/tools/nutrients/history/${encodeURIComponent(assessmentId)}`,
      { method: 'GET', token }
    );
    if (res.ok && res.data?.assessment) {
      return res.data.assessment;
    }
  }
  const cached = await getCachedHistory(userId);
  return cached.find((x) => x.assessmentId === assessmentId) || null;
}
