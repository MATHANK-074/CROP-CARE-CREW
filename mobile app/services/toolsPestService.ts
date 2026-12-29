import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config/api';
import { apiRequest } from './api/client';
import {
  getFriendlyDiseaseErrorMessage,
  type DiseaseErrorCode,
} from './toolsDiseaseService';
import type {
  PestIdentificationRecord,
  PestLibraryItem,
  PestSupportedCrop,
  PestSymptomQuestion,
} from '../types/tools';

const PEST_HISTORY_CACHE_PREFIX = '@krishiguard/tools_pest_history:';
const PEST_LIBRARY_CACHE_KEY_V1 = '@krishiguard/tools_pest_library_v1';
const PEST_LIBRARY_CACHE_KEY = '@krishiguard/tools_pest_library_v2';
const PEST_DRAFTS_CACHE_PREFIX = '@krishiguard/tools_pest_drafts:';

export interface PestDraftRecord {
  draftId: string;
  farmId?: string | null;
  cultivationId?: string | null;
  cropId: string;
  cropName: string;
  imageUri?: string | null;
  affectedPlantPart?: string;
  damageType?: string;
  symptomNotes?: string;
  createdAt: string;
}

export async function getCachedPestHistory(
  userId: string
): Promise<PestIdentificationRecord[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PEST_HISTORY_CACHE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setCachedPestHistory(
  userId: string,
  items: PestIdentificationRecord[]
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(
      `${PEST_HISTORY_CACHE_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, 50))
    );
  } catch {
    // Ignore storage errors
  }
}

export async function submitPestIdentification(params: {
  token: string;
  userId: string;
  farmId?: string | null;
  cultivationId?: string | null;
  cropId?: string | null;
  cropName?: string | null;
  imageUri: string;
  affectedPlantPart?: string;
  damageType?: string;
  symptomNotes?: string;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  status: number;
  errorCode?: DiseaseErrorCode;
  result?: PestIdentificationRecord;
  message?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);

  try {
    const form = new FormData();
    if (params.farmId) form.append('farmId', params.farmId);
    if (params.cultivationId) form.append('cultivationId', params.cultivationId);
    if (params.cropId) form.append('cropId', params.cropId);
    if (params.cropName) form.append('cropName', params.cropName);
    form.append('idempotencyKey', params.idempotencyKey);
    if (params.affectedPlantPart) form.append('affectedPlantPart', params.affectedPlantPart);
    if (params.damageType) form.append('damageType', params.damageType);
    if (params.symptomNotes) form.append('symptomNotes', params.symptomNotes);

    if (Platform.OS === 'web') {
      const imgRes = await fetch(params.imageUri);
      const blob = await imgRes.blob();
      const ext = blob.type?.includes('png')
        ? 'png'
        : blob.type?.includes('webp')
          ? 'webp'
          : 'jpg';
      form.append('image', blob, `pest-scan.${ext}`);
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
        name: `pest-scan.${ext}`,
        type: mimeType,
      } as unknown as Blob);
    }

    const response = await fetch(`${API_BASE_URL}/api/tools/pest/identify`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${params.token}`,
      },
      body: form,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.result) {
      return {
        ok: false,
        status: response.status,
        errorCode: data?.errorCode || 'AI_SERVICE_UNAVAILABLE',
        message: data?.message || 'Unable to identify pest.',
      };
    }

    const cached = await getCachedPestHistory(params.userId);
    const next = [
      data.result as PestIdentificationRecord,
      ...cached.filter((x) => x.pestRecordId !== data.result.pestRecordId),
    ];
    await setCachedPestHistory(params.userId, next);

    return {
      ok: true,
      status: response.status,
      result: data.result as PestIdentificationRecord,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: isAbort ? 504 : 0,
      errorCode: isAbort ? 'AI_SERVICE_TIMEOUT' : 'NETWORK_ERROR',
      message: isAbort
        ? 'Pest identification timed out.'
        : 'Unable to reach the pest identification service.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPestHistory(params: {
  token: string;
  userId: string;
  farmId?: string;
}): Promise<{
  ok: boolean;
  items: PestIdentificationRecord[];
  fromCache: boolean;
}> {
  const qs = params.farmId ? `?farmId=${encodeURIComponent(params.farmId)}` : '';
  const res = await apiRequest<{
    success: boolean;
    items: PestIdentificationRecord[];
  }>(`/api/tools/pest/history${qs}`, {
    method: 'GET',
    token: params.token,
  });

  if (res.ok && res.data?.items) {
    await setCachedPestHistory(params.userId, res.data.items);
    return { ok: true, items: res.data.items, fromCache: false };
  }

  const cached = await getCachedPestHistory(params.userId);
  return { ok: false, items: cached, fromCache: true };
}

export async function deletePestHistoryRecord(params: {
  token: string;
  userId: string;
  pestRecordId: string;
}): Promise<boolean> {
  const res = await apiRequest<{ success: boolean }>(
    `/api/tools/pest/history/${encodeURIComponent(params.pestRecordId)}`,
    {
      method: 'DELETE',
      token: params.token,
    }
  );
  if (res.ok) {
    const cached = await getCachedPestHistory(params.userId);
    await setCachedPestHistory(
      params.userId,
      cached.filter((x) => x.pestRecordId !== params.pestRecordId)
    );
    return true;
  }
  return false;
}

export function getFriendlyPestErrorMessage(
  errorCode: string | undefined,
  isTamil: boolean,
  fallback?: string
): string {
  return getFriendlyDiseaseErrorMessage(errorCode, isTamil, fallback);
}

export async function fetchPestRecordById(params: {
  token: string;
  userId: string;
  pestRecordId: string;
}): Promise<PestIdentificationRecord | null> {
  const res = await apiRequest<{ success: boolean; result: PestIdentificationRecord }>(
    `/api/tools/pest/history/${encodeURIComponent(params.pestRecordId)}`,
    { method: 'GET', token: params.token }
  );
  if (res.ok && res.data?.result) return res.data.result;
  const cached = await getCachedPestHistory(params.userId);
  return cached.find((x) => x.pestRecordId === params.pestRecordId) || null;
}

export async function fetchPestCrops(token: string): Promise<PestSupportedCrop[]> {
  const res = await apiRequest<{ success: boolean; crops: PestSupportedCrop[] }>(
    '/api/tools/pest/crops',
    { method: 'GET', token }
  );
  return res.ok && Array.isArray(res.data?.crops) ? res.data.crops : [];
}

export async function fetchPestLibrary(params: {
  token: string;
  cropId?: string;
  query?: string;
  regionalStatus?: string;
  includeBeneficial?: boolean;
  onlyBeneficial?: boolean;
}): Promise<{ items: PestLibraryItem[]; fromCache: boolean }> {
  const qs = new URLSearchParams();
  if (params.cropId && params.cropId !== 'all') qs.set('cropId', params.cropId);
  if (params.query?.trim()) qs.set('q', params.query.trim());
  if (params.regionalStatus && params.regionalStatus !== 'all') {
    qs.set('regionalStatus', params.regionalStatus);
  }
  if (params.includeBeneficial) qs.set('includeBeneficial', 'true');
  if (params.onlyBeneficial) qs.set('onlyBeneficial', 'true');
  qs.set('limit', '100');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';

  const res = await apiRequest<{ success: boolean; items: PestLibraryItem[] }>(
    `/api/tools/pest/library${suffix}`,
    { method: 'GET', token: params.token }
  );

  if (res.ok && Array.isArray(res.data?.items)) {
    if (!params.cropId && !params.query && !params.regionalStatus && !params.onlyBeneficial && params.includeBeneficial) {
      await AsyncStorage.setItem(PEST_LIBRARY_CACHE_KEY, JSON.stringify(res.data.items)).catch(
        () => {}
      );
      await AsyncStorage.removeItem(PEST_LIBRARY_CACHE_KEY_V1).catch(() => {});
    }
    return { items: res.data.items, fromCache: false };
  }

  try {
    const raw = await AsyncStorage.getItem(PEST_LIBRARY_CACHE_KEY);
    const all: PestLibraryItem[] = raw ? JSON.parse(raw) : [];
    const q = (params.query || '').trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (params.onlyBeneficial && item.entryType !== 'beneficial') return false;
      if (!params.includeBeneficial && !params.onlyBeneficial && item.entryType === 'beneficial') {
        return false;
      }
      if (params.cropId && params.cropId !== 'all' && item.cropId !== params.cropId) return false;
      if (
        params.regionalStatus &&
        params.regionalStatus !== 'all' &&
        item.regionalStatus !== params.regionalStatus
      ) {
        return false;
      }
      if (!q) return true;
      return `${item.name.en} ${item.name.ta} ${item.scientificName} ${item.cropId}`
        .toLowerCase()
        .includes(q);
    });
    return { items: filtered, fromCache: true };
  } catch {
    return { items: [], fromCache: true };
  }
}

export async function fetchPestSymptomQuestions(params: {
  token: string;
  cropId: string;
}): Promise<{ ok: boolean; questions: PestSymptomQuestion[]; message?: string }> {
  const res = await apiRequest<{
    success: boolean;
    questions: PestSymptomQuestion[];
    message?: string;
  }>(`/api/tools/pest/symptoms/questions?cropId=${encodeURIComponent(params.cropId)}`, {
    method: 'GET',
    token: params.token,
  });
  if (res.ok && Array.isArray(res.data?.questions)) {
    return { ok: true, questions: res.data.questions };
  }
  return { ok: false, questions: [], message: res.message || res.data?.message };
}

export async function submitPestSymptomAssessment(params: {
  token: string;
  userId: string;
  farmId?: string | null;
  cultivationId?: string | null;
  cropId: string;
  affectedPlantPart: string;
  damageType: string;
  insectVisibility: string;
  distinguishingSymptoms: string[];
  symptomNotes?: string;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  result?: PestIdentificationRecord;
  message?: string;
}> {
  const res = await apiRequest<{
    success: boolean;
    result?: PestIdentificationRecord;
    message?: string;
  }>('/api/tools/pest/symptoms/assess', {
    method: 'POST',
    token: params.token,
    body: {
      farmId: params.farmId || undefined,
      cultivationId: params.cultivationId || undefined,
      cropId: params.cropId,
      affectedPlantPart: params.affectedPlantPart,
      damageType: params.damageType,
      insectVisibility: params.insectVisibility,
      distinguishingSymptoms: params.distinguishingSymptoms,
      symptomNotes: params.symptomNotes || '',
      idempotencyKey: params.idempotencyKey,
    },
  });

  if (res.ok && res.data?.result) {
    const cached = await getCachedPestHistory(params.userId);
    await setCachedPestHistory(params.userId, [
      res.data.result,
      ...cached.filter((x) => x.pestRecordId !== res.data?.result?.pestRecordId),
    ]);
    return { ok: true, result: res.data.result };
  }

  return {
    ok: false,
    message: res.message || res.data?.message || 'Unable to run symptom-based pest assessment.',
  };
}

export async function getPestDrafts(userId: string): Promise<PestDraftRecord[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PEST_DRAFTS_CACHE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function savePestDraft(
  userId: string,
  draft: Omit<PestDraftRecord, 'draftId' | 'createdAt'>
): Promise<PestDraftRecord> {
  const nextItem: PestDraftRecord = {
    ...draft,
    draftId: `pest-draft-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  const existing = await getPestDrafts(userId);
  await AsyncStorage.setItem(
    `${PEST_DRAFTS_CACHE_PREFIX}${userId}`,
    JSON.stringify([nextItem, ...existing].slice(0, 20))
  ).catch(() => {});
  return nextItem;
}

export async function deletePestDraft(userId: string, draftId: string): Promise<void> {
  const existing = await getPestDrafts(userId);
  await AsyncStorage.setItem(
    `${PEST_DRAFTS_CACHE_PREFIX}${userId}`,
    JSON.stringify(existing.filter((d) => d.draftId !== draftId))
  ).catch(() => {});
}
