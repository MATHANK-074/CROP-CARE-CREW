import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

export type GeneralCondition = 'no_concerns' | 'showing_symptoms' | 'not_sure';
export type AppetiteStatus = 'normal' | 'reduced' | 'not_eating' | 'unknown';
export type ActivityLevel = 'active' | 'less_active' | 'weak' | 'unknown';
export type VetConsultedStatus = 'yes' | 'no' | 'not_recorded';
export type HealthHistoryFilter = 'all' | 'no_concerns' | 'concerns' | 'follow_up';

export type HealthSymptomId =
  | 'fever_suspected'
  | 'diarrhoea'
  | 'cough'
  | 'reduced_feeding'
  | 'difficulty_walking'
  | 'swelling'
  | 'breathing_difficulty'
  | 'nasal_discharge'
  | 'eye_discharge'
  | 'injury'
  | 'udder_swelling'
  | 'udder_redness_pain'
  | 'other';

export interface HealthRecordItem {
  _id: string;
  user: string;
  farmId?: string | null;
  livestock: string;
  type: string;
  name: string;
  date: string;
  observationDate?: string | null;
  generalCondition?: GeneralCondition | null;
  appetite?: AppetiteStatus | null;
  activityLevel?: ActivityLevel | null;
  observedSymptoms?: HealthSymptomId[];
  otherSymptomNotes?: string;
  temperatureValue?: number | null;
  temperatureUnit?: 'C' | null;
  weightValue?: number | null;
  weightUnit?: 'kg' | null;
  photos?: string[];
  vetConsulted?: VetConsultedStatus | null;
  vetDetails?: {
    nameOrContact?: string;
    advice?: string;
  };
  followUpDate?: string | null;
  hasUrgentConcern?: boolean;
  linkedTaskId?: string | null;
  notes?: string;
  createdAt?: string;
  syncStatus?: 'synced' | 'pending_sync';
}

export interface CreateHealthRecordPayload {
  farmId?: string | null;
  observationDate: string;
  generalCondition: GeneralCondition;
  appetite: AppetiteStatus;
  activityLevel: ActivityLevel;
  observedSymptoms: HealthSymptomId[];
  otherSymptomNotes?: string;
  temperatureValue?: number | null;
  weightValue?: number | null;
  notes?: string;
  photos?: string[];
  vetConsulted: VetConsultedStatus;
  vetDetails?: {
    nameOrContact?: string;
    advice?: string;
  };
  followUpDate?: string | null;
  linkedTaskId?: string | null;
  idempotencyKey: string;
}

export interface HealthRecordDraft {
  animalId: string | null;
  generalCondition: GeneralCondition | null;
  appetite: AppetiteStatus;
  activityLevel: ActivityLevel;
  observedSymptoms: HealthSymptomId[];
  otherSymptomNotes: string;
  observationDate: string;
  temperatureText: string;
  weightText: string;
  notes: string;
  localPhotoUris: string[];
  vetConsulted: VetConsultedStatus;
  vetNameOrContact: string;
  vetAdvice: string;
  followUpDate: string;
}

const DRAFT_PREFIX = '@krishiguard/health_draft:';
const PENDING_PREFIX = '@krishiguard/health_pending:';

export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDateString(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const d = new Date(`${val}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === val;
}

export function createInitialHealthDraft(animalId: string | null = null): HealthRecordDraft {
  return {
    animalId,
    generalCondition: null,
    appetite: 'unknown',
    activityLevel: 'unknown',
    observedSymptoms: [],
    otherSymptomNotes: '',
    observationDate: getTodayLocalIso(),
    temperatureText: '',
    weightText: '',
    notes: '',
    localPhotoUris: [],
    vetConsulted: 'not_recorded',
    vetNameOrContact: '',
    vetAdvice: '',
    followUpDate: '',
  };
}

export async function saveHealthDraft(userId: string, farmId: string, draft: HealthRecordDraft): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${DRAFT_PREFIX}${userId}:${farmId}`, JSON.stringify(draft));
  } catch {
    // Non-blocking
  }
}

export async function loadHealthDraft(userId: string, farmId: string): Promise<HealthRecordDraft | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as HealthRecordDraft) : null;
  } catch {
    return null;
  }
}

export async function clearHealthDraft(userId: string, farmId: string): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.removeItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
  } catch {
    // Non-blocking
  }
}

interface PendingHealthQueueItem {
  animalId: string;
  farmId: string;
  payload: CreateHealthRecordPayload;
  localPhotoUris: string[];
  createdAt: string;
}

async function listPendingHealthQueue(userId: string, farmId: string): Promise<PendingHealthQueueItem[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingHealthQueueItem[]) : [];
  } catch {
    return [];
  }
}

async function savePendingHealthQueue(
  userId: string,
  farmId: string,
  items: PendingHealthQueueItem[]
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${PENDING_PREFIX}${userId}:${farmId}`, JSON.stringify(items));
  } catch {
    // Non-blocking
  }
}

export async function uploadHealthPhoto(
  session: AuthSession,
  animalId: string,
  localUri: string
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  if (/^\/uploads\//i.test(localUri) || /^https?:\/\//i.test(localUri)) {
    return { ok: true, imageUrl: localUri };
  }
  try {
    const formData = new FormData();
    const filename = localUri.split('/').pop() || `health-${Date.now()}.jpg`;
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

    formData.append('photo', {
      uri: localUri,
      name: filename,
      type,
    } as unknown as Blob);

    const res = await fetch(`${API_BASE_URL}/api/livestock/${encodeURIComponent(animalId)}/health-records/photo`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.imageUrl) {
      return { ok: false, error: data?.message || 'Photo upload failed' };
    }
    return { ok: true, imageUrl: String(data.imageUrl) };
  } catch {
    return { ok: false, error: 'Network error uploading photo' };
  }
}

export async function flushPendingHealthRecords(session: AuthSession, farmId: string): Promise<number> {
  if (!session?.user?.id || !farmId) return 0;
  const online = await checkIsOnline();
  if (!online) return 0;

  const queue = await listPendingHealthQueue(session.user.id, farmId);
  if (queue.length === 0) return 0;

  const remaining: PendingHealthQueueItem[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    const uploadedPhotos: string[] = [...(item.payload.photos || [])];
    let photoFailed = false;
    for (const uri of item.localPhotoUris || []) {
      const up = await uploadHealthPhoto(session, item.animalId, uri);
      if (up.ok && up.imageUrl) {
        uploadedPhotos.push(up.imageUrl);
      } else {
        photoFailed = true;
        break;
      }
    }
    if (photoFailed) {
      remaining.push(item);
      continue;
    }

    const res = await apiRequest<{ record: HealthRecordItem }>(
      `/api/livestock/${encodeURIComponent(item.animalId)}/health-records`,
      {
        method: 'POST',
        token: session.token,
        body: {
          ...item.payload,
          photos: uploadedPhotos,
        },
      }
    );
    if (res.ok) {
      syncedCount += 1;
    } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
      // Drop permanently invalid item so queue doesn't wedge
    } else {
      remaining.push(item);
    }
  }

  await savePendingHealthQueue(session.user.id, farmId, remaining);
  return syncedCount;
}

export async function createHealthRecord(params: {
  session: AuthSession;
  animalId: string;
  farmId: string;
  payload: CreateHealthRecordPayload;
  localPhotoUris?: string[];
}): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  record?: HealthRecordItem;
  completedTaskId?: string | null;
  error?: string;
}> {
  const { session, animalId, farmId, payload, localPhotoUris = [] } = params;
  const online = await checkIsOnline();

  if (!online) {
    const existingQueue = await listPendingHealthQueue(session.user.id, farmId);
    const alreadyQueued = existingQueue.find((q) => q.payload.idempotencyKey === payload.idempotencyKey);
    if (!alreadyQueued) {
      await savePendingHealthQueue(session.user.id, farmId, [
        ...existingQueue,
        {
          animalId,
          farmId,
          payload,
          localPhotoUris,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    const localRecord: HealthRecordItem = {
      _id: `local_${payload.idempotencyKey}`,
      user: session.user.id,
      farmId,
      livestock: animalId,
      type: 'HealthObservation',
      name: 'Health Observation',
      date: `${payload.observationDate}T06:00:00.000Z`,
      observationDate: payload.observationDate,
      generalCondition: payload.generalCondition,
      appetite: payload.appetite,
      activityLevel: payload.activityLevel,
      observedSymptoms: payload.observedSymptoms,
      otherSymptomNotes: payload.otherSymptomNotes,
      temperatureValue: payload.temperatureValue ?? null,
      temperatureUnit: payload.temperatureValue != null ? 'C' : null,
      weightValue: payload.weightValue ?? null,
      weightUnit: payload.weightValue != null ? 'kg' : null,
      photos: localPhotoUris,
      vetConsulted: payload.vetConsulted,
      vetDetails: payload.vetDetails,
      followUpDate: payload.followUpDate ?? null,
      hasUrgentConcern: payload.observedSymptoms.includes('breathing_difficulty'),
      linkedTaskId: payload.linkedTaskId ?? null,
      notes: payload.notes,
      syncStatus: 'pending_sync',
    };
    return { ok: true, offlineQueued: true, record: localRecord, completedTaskId: null };
  }

  // Upload any newly attached local photos first
  const uploadedPhotos: string[] = [];
  for (const uri of localPhotoUris) {
    const up = await uploadHealthPhoto(session, animalId, uri);
    if (!up.ok || !up.imageUrl) {
      return { ok: false, error: up.error || 'Could not upload attached photo.' };
    }
    uploadedPhotos.push(up.imageUrl);
  }

  const res = await apiRequest<{
    record: HealthRecordItem;
    idempotentHit?: boolean;
    completedTaskId?: string | null;
  }>(`/api/livestock/${encodeURIComponent(animalId)}/health-records`, {
    method: 'POST',
    token: session.token,
    body: {
      ...payload,
      farmId,
      photos: uploadedPhotos,
    },
  });

  if (!res.ok || !res.data?.record) {
    return { ok: false, error: res.message || 'Failed to save health record.' };
  }

  return {
    ok: true,
    offlineQueued: false,
    record: { ...res.data.record, syncStatus: 'synced' },
    completedTaskId: res.data.completedTaskId ?? null,
  };
}

export async function fetchAnimalHealthRecords(
  session: AuthSession,
  animalId: string,
  farmId: string,
  filter: HealthHistoryFilter = 'all'
): Promise<{ ok: boolean; records: HealthRecordItem[]; error?: string }> {
  await flushPendingHealthRecords(session, farmId);

  const pending = (await listPendingHealthQueue(session.user.id, farmId))
    .filter((q) => q.animalId === animalId)
    .map<HealthRecordItem>((q) => ({
      _id: `local_${q.payload.idempotencyKey}`,
      user: session.user.id,
      farmId,
      livestock: animalId,
      type: 'HealthObservation',
      name: 'Health Observation',
      date: `${q.payload.observationDate}T06:00:00.000Z`,
      observationDate: q.payload.observationDate,
      generalCondition: q.payload.generalCondition,
      appetite: q.payload.appetite,
      activityLevel: q.payload.activityLevel,
      observedSymptoms: q.payload.observedSymptoms,
      otherSymptomNotes: q.payload.otherSymptomNotes,
      temperatureValue: q.payload.temperatureValue ?? null,
      temperatureUnit: q.payload.temperatureValue != null ? 'C' : null,
      weightValue: q.payload.weightValue ?? null,
      weightUnit: q.payload.weightValue != null ? 'kg' : null,
      photos: q.localPhotoUris,
      vetConsulted: q.payload.vetConsulted,
      vetDetails: q.payload.vetDetails,
      followUpDate: q.payload.followUpDate ?? null,
      hasUrgentConcern: q.payload.observedSymptoms.includes('breathing_difficulty'),
      notes: q.payload.notes,
      syncStatus: 'pending_sync',
    }));

  const res = await apiRequest<{ records?: HealthRecordItem[] }>(
    `/api/livestock/${encodeURIComponent(animalId)}/health-records?farmId=${encodeURIComponent(farmId)}&filter=${encodeURIComponent(filter)}`,
    {
      method: 'GET',
      token: session.token,
    }
  );

  const serverRecords = res.ok && Array.isArray(res.data?.records)
    ? res.data.records.map((r) => ({ ...r, syncStatus: 'synced' as const }))
    : [];

  return {
    ok: res.ok,
    records: [...pending, ...serverRecords],
    error: res.message,
  };
}

export async function updateHealthRecord(
  session: AuthSession,
  animalId: string,
  recordId: string,
  updates: {
    notes?: string;
    vetConsulted?: VetConsultedStatus;
    vetDetails?: { nameOrContact?: string; advice?: string };
    followUpDate?: string | null;
  }
) {
  return apiRequest<{ record: HealthRecordItem }>(
    `/api/livestock/${encodeURIComponent(animalId)}/health-records/${encodeURIComponent(recordId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: updates,
    }
  );
}
