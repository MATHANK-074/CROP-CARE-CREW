import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config/api';
import { apiRequest } from './api/client';
import type { DiseaseDiagnosisRecord } from '../types/tools';

const DISEASE_HISTORY_CACHE_PREFIX = '@krishiguard/tools_disease_history:';

export interface MesaboSupportedCropMeta {
  cropId: string;
  nameEn: string;
  nameTa: string;
  hasHealthyClass: boolean;
  supportedDiseaseCount: number;
  supportedDiseases: string[];
  localInferenceAvailable: boolean;
  activeProvider: 'mesabo';
}

export const MESABO_DEFAULT_CROPS: MesaboSupportedCropMeta[] = [
  { cropId: 'apple', nameEn: 'Apple', nameTa: 'ஆப்பிள்', hasHealthyClass: true, supportedDiseaseCount: 3, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'blueberry', nameEn: 'Blueberry', nameTa: 'புளூபெர்ரி', hasHealthyClass: true, supportedDiseaseCount: 0, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'cherry', nameEn: 'Cherry (including sour)', nameTa: 'செர்ரி', hasHealthyClass: true, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'corn', nameEn: 'Corn (Maize)', nameTa: 'மக்காச்சோளம்', hasHealthyClass: true, supportedDiseaseCount: 3, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'grape', nameEn: 'Grape', nameTa: 'திராட்சை', hasHealthyClass: true, supportedDiseaseCount: 3, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'orange', nameEn: 'Orange', nameTa: 'ஆரஞ்சு', hasHealthyClass: false, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'peach', nameEn: 'Peach', nameTa: 'பீச்', hasHealthyClass: true, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'pepper_bell', nameEn: 'Bell Pepper', nameTa: 'குடைமிளகாய்', hasHealthyClass: true, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'potato', nameEn: 'Potato', nameTa: 'உருளைக்கிழங்கு', hasHealthyClass: true, supportedDiseaseCount: 2, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'raspberry', nameEn: 'Raspberry', nameTa: 'ராஸ்பெர்ரி', hasHealthyClass: true, supportedDiseaseCount: 0, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'soybean', nameEn: 'Soybean', nameTa: 'சோயாபீன்', hasHealthyClass: true, supportedDiseaseCount: 0, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'squash', nameEn: 'Squash', nameTa: 'பூசணி', hasHealthyClass: false, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'strawberry', nameEn: 'Strawberry', nameTa: 'ஸ்ட்ராபெரி', hasHealthyClass: true, supportedDiseaseCount: 1, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
  { cropId: 'tomato', nameEn: 'Tomato', nameTa: 'தக்காளி', hasHealthyClass: true, supportedDiseaseCount: 9, supportedDiseases: [], localInferenceAvailable: true, activeProvider: 'mesabo' },
];

const MESABO_CROP_SET = new Set<string>(MESABO_DEFAULT_CROPS.map((c) => c.cropId));

export function normalizeCropForDiseaseCheck(cropName: string): string {
  const raw = (cropName || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('apple') || raw === 'ஆப்பிள்') return 'apple';
  if (raw.includes('blueberry') || raw === 'புளூபெர்ரி') return 'blueberry';
  if (raw.includes('cherry') || raw === 'செர்ரி') return 'cherry';
  if (raw.includes('corn') || raw.includes('maize') || raw === 'மக்காச்சோளம்') return 'corn';
  if (raw.includes('grape') || raw === 'திராட்சை') return 'grape';
  if (raw.includes('orange') || raw === 'ஆரஞ்சு') return 'orange';
  if (raw.includes('peach') || raw === 'பீச்') return 'peach';
  if (raw.includes('bell pepper') || raw.includes('pepper,_bell') || raw.includes('capsicum') || raw === 'குடைமிளகாய்') return 'pepper_bell';
  if (raw.includes('potato') || raw === 'உருளைக்கிழங்கு') return 'potato';
  if (raw.includes('raspberry') || raw === 'ராஸ்பெர்ரி') return 'raspberry';
  if (raw.includes('soybean') || raw === 'சோயாபீன்') return 'soybean';
  if (raw.includes('squash') || raw === 'பூசணி') return 'squash';
  if (raw.includes('strawberry') || raw === 'ஸ்ட்ராபெரி') return 'strawberry';
  if (raw.includes('tomato') || raw === 'தக்காளி') return 'tomato';
  if (raw.includes('chilli') || raw.includes('chili') || raw === 'மிளகாய்') return 'chilli';
  if (raw.includes('brinjal') || raw.includes('eggplant') || raw.includes('aubergine') || raw === 'கத்தரிக்காய்') return 'brinjal';
  if (raw.includes('okra') || raw.includes('ladies finger') || raw.includes('bhindi') || raw === 'வெண்டைக்காய்') return 'okra';
  if (raw.includes('cassava') || raw.includes('tapioca') || raw === 'மரவள்ளிக்கிழங்கு') return 'cassava';
  return raw;
}

export function isCropInDiseaseV3Scope(
  cropName: string,
  supportedIds?: Set<string>
): boolean {
  const norm = normalizeCropForDiseaseCheck(cropName);
  return (supportedIds || MESABO_CROP_SET).has(norm);
}

export function isCropAiScanSupported(
  cropName: string,
  supportedIds?: Set<string>
): boolean {
  return isCropInDiseaseV3Scope(cropName, supportedIds);
}

export async function fetchSupportedDiseaseCrops(token?: string): Promise<{
  crops: MesaboSupportedCropMeta[];
  localServiceReachable: boolean;
  totalClasses: number;
}> {
  if (!token) {
    return {
      crops: MESABO_DEFAULT_CROPS,
      localServiceReachable: false,
      totalClasses: 38,
    };
  }
  const res = await apiRequest<{
    success: boolean;
    localServiceReachable?: boolean;
    total_classes?: number;
    crops?: Array<{
      crop_id: string;
      display_name: string;
      tamil_name: string;
      has_healthy_class?: boolean;
      supported_disease_count?: number;
      supported_diseases?: string[];
      local_inference_available?: boolean;
    }>;
  }>('/api/tools/disease/supported-crops', {
    method: 'GET',
    token,
  });
  if (res.ok && res.data?.crops && res.data.crops.length > 0) {
    return {
      localServiceReachable: res.data.localServiceReachable !== false,
      totalClasses: res.data.total_classes || 38,
      crops: res.data.crops.map((c) => ({
        cropId: c.crop_id,
        nameEn: c.display_name,
        nameTa: c.tamil_name,
        hasHealthyClass: Boolean(c.has_healthy_class),
        supportedDiseaseCount: Number(c.supported_disease_count || 0),
        supportedDiseases: Array.isArray(c.supported_diseases) ? c.supported_diseases : [],
        localInferenceAvailable: Boolean(c.local_inference_available),
        activeProvider: 'mesabo',
      })),
    };
  }
  return {
    crops: MESABO_DEFAULT_CROPS,
    localServiceReachable: false,
    totalClasses: 38,
  };
}

export async function getCachedDiseaseHistory(
  userId: string
): Promise<DiseaseDiagnosisRecord[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${DISEASE_HISTORY_CACHE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setCachedDiseaseHistory(
  userId: string,
  items: DiseaseDiagnosisRecord[]
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(
      `${DISEASE_HISTORY_CACHE_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, 50))
    );
  } catch {
    // Ignore cache write errors
  }
}

export type DiseaseErrorCode =
  | 'AI_SERVICE_UNAVAILABLE'
  | 'AI_SERVICE_TIMEOUT'
  | 'AI_QUOTA_EXHAUSTED'
  | 'USER_QUOTA_EXHAUSTED'
  | 'AI_RATE_LIMITED'
  | 'RATE_LIMIT_COOLDOWN'
  | 'AI_NOT_CONFIGURED'
  | 'AI_BUSY'
  | 'AI_INVALID_RESPONSE'
  | 'INVALID_IMAGE'
  | 'IMAGE_TOO_LARGE'
  | 'UNSUPPORTED_CROP'
  | 'INVALID_CULTIVATION'
  | 'FARM_ACCESS_DENIED'
  | 'AUTHENTICATION_REQUIRED'
  | 'MODEL_INFERENCE_FAILED'
  | 'PREDICTION_SAVE_FAILED'
  | 'NETWORK_ERROR';

export function getFriendlyDiseaseErrorMessage(
  errorCode: string | undefined,
  isTamil: boolean,
  fallback?: string
): string {
  switch (errorCode) {
    case 'AI_QUOTA_EXHAUSTED':
    case 'USER_QUOTA_EXHAUSTED':
      return isTamil
        ? 'தினசரி AI பயன்பாட்டு வரம்பு முடிந்துவிட்டது. சிறிது நேரம் கழித்து அல்லது நாளை மீண்டும் முயற்சிக்கவும்.'
        : 'API usage limit reached for today. Please try again later.';
    case 'AI_RATE_LIMITED':
    case 'RATE_LIMIT_COOLDOWN':
    case 'AI_BUSY':
      return isTamil
        ? 'AI சேவை தற்போது அதிக பயன்பாட்டில் உள்ளது. சில வினாடிகள் கழித்து மீண்டும் முயற்சிக்கவும்.'
        : 'AI service is temporarily busy. Please wait a few seconds and retry.';
    case 'AI_NOT_CONFIGURED':
    case 'AI_SERVICE_UNAVAILABLE':
      return isTamil
        ? 'உள்ளூர் Mesabo நோய் பரிசோதனை சேவை (போர்ட் 8000) தற்போது கிடைக்கவில்லை. சேவை இயங்குகிறதா என சரிபார்க்கவும்.'
        : 'Local Mesabo disease screening service is unreachable. Please verify the local backend is running and try again.';
    case 'AI_SERVICE_TIMEOUT':
      return isTamil
        ? 'பகுப்பாய்வு எதிர்பார்த்ததை விட அதிக நேரம் எடுக்கிறது. மீண்டும் முயற்சிக்கவும்.'
        : 'Analysis is taking longer than expected. Please retry.';
    case 'INVALID_IMAGE':
      return isTamil
        ? 'உங்கள் படத்தைச் செயல்படுத்த முடியவில்லை. தெளிவான JPG அல்லது PNG படத்தைப் பதிவேற்றவும்.'
        : 'Your image could not be processed. Please upload a clear JPG or PNG image.';
    case 'IMAGE_TOO_LARGE':
      return isTamil
        ? 'படம் 10 MB-க்கு குறைவாக இருக்க வேண்டும்.'
        : 'Image must be smaller than 10 MB.';
    case 'UNSUPPORTED_CROP':
      return isTamil
        ? 'இந்தப் பயிருக்கு தற்போது நோய் ஸ்கேன் வசதி இல்லை.'
        : 'Disease scanning is not available for this crop.';
    case 'INVALID_CULTIVATION':
      return isTamil
        ? 'தேர்ந்தெடுக்கப்பட்ட பயிர் உங்கள் பண்ணையில் இல்லை.'
        : 'The selected crop could not be found in your farm.';
    case 'FARM_ACCESS_DENIED':
      return isTamil
        ? 'இந்தப் பண்ணைக்கான அனுமதி இல்லை.'
        : 'You do not have access to the selected farm.';
    case 'AUTHENTICATION_REQUIRED':
      return isTamil
        ? 'தொடர மீண்டும் உள்நுழையவும்.'
        : 'Please sign in again to continue.';
    case 'PREDICTION_SAVE_FAILED':
      return isTamil
        ? 'பரிசோதனை முடிவைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
        : 'Prediction could not be saved. Please try again.';
    case 'NETWORK_ERROR':
      return isTamil
        ? 'சர்வருடன் இணைய முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'
        : 'Unable to connect to the server. Check your connection and retry.';
    default:
      return (
        fallback ||
        (isTamil
          ? 'பயிர் படத்தை ஆய்வு செய்ய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
          : 'Unable to analyze crop image. Please try again.')
      );
  }
}

export async function submitCropDiseasePrediction(params: {
  token: string;
  userId: string;
  farmId: string;
  cultivationId: string;
  imageUri: string;
  language: 'en' | 'ta';
  affectedPlantPart?: string;
  symptomDescription?: string;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  status: number;
  errorCode?: DiseaseErrorCode;
  requestId?: string;
  result?: DiseaseDiagnosisRecord;
  message?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65000);

  try {
    const form = new FormData();
    form.append('farmId', params.farmId);
    form.append('cultivationId', params.cultivationId);
    form.append('language', params.language);
    form.append('idempotencyKey', params.idempotencyKey);
    if (params.affectedPlantPart) {
      form.append('affectedPlantPart', params.affectedPlantPart);
    }
    if (params.symptomDescription) {
      form.append('symptomDescription', params.symptomDescription);
    }

    if (Platform.OS === 'web') {
      const imgRes = await fetch(params.imageUri);
      const blob = await imgRes.blob();
      const ext = blob.type?.includes('png')
        ? 'png'
        : blob.type?.includes('webp')
          ? 'webp'
          : 'jpg';
      form.append('image', blob, `crop-scan.${ext}`);
    } else {
      const uriLower = params.imageUri.toLowerCase();
      const mimeType = uriLower.endsWith('.png')
        ? 'image/png'
        : uriLower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      form.append('image', {
        uri: params.imageUri,
        name: `crop-scan.${ext}`,
        type: mimeType,
      } as unknown as Blob);
    }

    const response = await fetch(`${API_BASE_URL}/api/tools/disease/predict`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${params.token}`,
      },
      body: form,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (!response.ok && !data?.result) {
      const code: DiseaseErrorCode =
        data?.errorCode ||
        (response.status === 401
          ? 'AUTHENTICATION_REQUIRED'
          : response.status === 403
            ? 'FARM_ACCESS_DENIED'
            : response.status === 413
              ? 'IMAGE_TOO_LARGE'
              : response.status === 504
                ? 'AI_SERVICE_TIMEOUT'
                : response.status === 503
                  ? 'AI_SERVICE_UNAVAILABLE'
                  : 'MODEL_INFERENCE_FAILED');
      return {
        ok: false,
        status: response.status,
        errorCode: code,
        requestId: data?.requestId,
        message: data?.message || 'Failed to analyze crop image.',
      };
    }

    if (data?.result) {
      const cached = await getCachedDiseaseHistory(params.userId);
      const next = [
        data.result as DiseaseDiagnosisRecord,
        ...cached.filter((x) => x.diagnosisId !== data.result.diagnosisId),
      ];
      await setCachedDiseaseHistory(params.userId, next);
    }

    return {
      ok: Boolean(data?.success),
      status: response.status,
      requestId: data?.requestId,
      result: data?.result,
      message: data?.message,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: isAbort ? 504 : 0,
      errorCode: isAbort ? 'AI_SERVICE_TIMEOUT' : 'NETWORK_ERROR',
      message: isAbort
        ? 'Analysis is taking longer than expected. Please retry.'
        : 'Unable to reach the disease prediction service.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDiseasePredictionHistory(params: {
  token: string;
  userId: string;
  farmId?: string;
  crop?: string;
  status?: string;
}): Promise<{
  ok: boolean;
  items: DiseaseDiagnosisRecord[];
  fromCache: boolean;
  message?: string;
}> {
  const qs = new URLSearchParams();
  if (params.farmId) qs.set('farmId', params.farmId);
  if (params.crop) qs.set('crop', params.crop);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  const queryStr = qs.toString();

  const res = await apiRequest<{
    success: boolean;
    items: DiseaseDiagnosisRecord[];
  }>(`/api/tools/disease/history${queryStr ? `?${queryStr}` : ''}`, {
    method: 'GET',
    token: params.token,
  });

  if (res.ok && res.data?.items) {
    await setCachedDiseaseHistory(params.userId, res.data.items);
    return { ok: true, items: res.data.items, fromCache: false };
  }

  const cached = await getCachedDiseaseHistory(params.userId);
  return {
    ok: false,
    items: cached,
    fromCache: true,
    message: res.message,
  };
}

export async function fetchDiseasePredictionById(params: {
  token: string;
  userId: string;
  diagnosisId: string;
}): Promise<DiseaseDiagnosisRecord | null> {
  const res = await apiRequest<{
    success: boolean;
    result: DiseaseDiagnosisRecord;
  }>(`/api/tools/disease/history/${encodeURIComponent(params.diagnosisId)}`, {
    method: 'GET',
    token: params.token,
  });
  if (res.ok && res.data?.result) {
    return res.data.result;
  }
  const cached = await getCachedDiseaseHistory(params.userId);
  return cached.find((x) => x.diagnosisId === params.diagnosisId) || null;
}

export interface SymptomQuestionItem {
  questionId: string;
  symptomKey: string;
  questionEn: string;
  questionTa: string;
}

export async function fetchSymptomQuestions(params: {
  token: string;
  crop: string;
}): Promise<{
  eligible: boolean;
  questions: SymptomQuestionItem[];
}> {
  const res = await apiRequest<{
    success: boolean;
    eligible: boolean;
    questions: SymptomQuestionItem[];
  }>(`/api/tools/disease/symptom-questions?crop=${encodeURIComponent(params.crop)}`, {
    method: 'GET',
    token: params.token,
  });
  if (res.ok && res.data) {
    return {
      eligible: Boolean(res.data.eligible),
      questions: Array.isArray(res.data.questions) ? res.data.questions : [],
    };
  }
  return { eligible: false, questions: [] };
}

export async function submitSymptomAssessment(params: {
  token: string;
  userId: string;
  diagnosisId: string;
  answers: Record<string, 'yes' | 'no' | 'not_sure'>;
  language: 'en' | 'ta';
  submissionKey: string;
}): Promise<{ ok: boolean; result?: DiseaseDiagnosisRecord; message?: string }> {
  const res = await apiRequest<{
    success: boolean;
    result?: DiseaseDiagnosisRecord;
    message?: string;
  }>(`/api/tools/disease/history/${encodeURIComponent(params.diagnosisId)}/symptom-assessment`, {
    method: 'POST',
    token: params.token,
    body: {
      answers: params.answers,
      language: params.language,
      submissionKey: params.submissionKey,
    },
  });
  if (res.ok && res.data?.result) {
    const cached = await getCachedDiseaseHistory(params.userId);
    const next = [
      res.data.result,
      ...cached.filter((x) => x.diagnosisId !== res.data!.result!.diagnosisId),
    ];
    await setCachedDiseaseHistory(params.userId, next);
    return { ok: true, result: res.data.result };
  }
  return { ok: false, message: res.message || 'Unable to submit symptom assessment.' };
}
