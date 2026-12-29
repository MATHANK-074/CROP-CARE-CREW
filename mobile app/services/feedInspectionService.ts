import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import { enqueueFarmOperation } from './sync/farmOutboxService';
import type { AuthSession } from '../types';

export type FeedFreshness = 'fresh' | 'fair' | 'stale';
export type FeedMoisture = 'dry' | 'slightly_damp' | 'wet';
export type FeedStorageCondition = 'clean_dry' | 'needs_ventilation' | 'exposed_damp';
export type FeedInspectionResult = 'safe_to_feed' | 'use_with_caution' | 'do_not_feed';

export interface FeedQualityInspectionPayload {
  farmId: string;
  animalId?: string | null;
  animalName?: string;
  feedId?: string;
  feedName?: string;
  inspectionDate: string;
  inspectedAt?: string;
  freshness: FeedFreshness;
  visibleMold: boolean;
  unusualSmell: boolean;
  moistureObservation: FeedMoisture;
  storageCondition: FeedStorageCondition;
  inspectionResult: FeedInspectionResult;
  notes?: string;
  linkedTaskId?: string | null;
  idempotencyKey: string;
}

export interface FeedQualityInspectionRecord extends FeedQualityInspectionPayload {
  _id?: string;
  inspectionId: string;
  createdAt?: string;
  syncStatus?: 'synced' | 'pending_sync';
}

const LOCAL_INSPECTION_KEY_PREFIX = '@krishiguard/feed_inspections:';

function localKey(userId: string, farmId: string) {
  return `${LOCAL_INSPECTION_KEY_PREFIX}${userId}:${farmId}`;
}

export async function listLocalFeedInspections(
  userId: string,
  farmId: string
): Promise<FeedQualityInspectionRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(localKey(userId, farmId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function submitFeedQualityInspection(params: {
  session: AuthSession;
  payload: FeedQualityInspectionPayload;
}): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  record?: FeedQualityInspectionRecord;
  completedTaskId?: string | null;
  error?: string;
}> {
  const { session, payload } = params;
  const isOnline = await checkIsOnline();

  if (!isOnline) {
    const localRec: FeedQualityInspectionRecord = {
      ...payload,
      inspectionId: `local_${payload.idempotencyKey}`,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending_sync',
    };
    const existing = await listLocalFeedInspections(session.user.id, payload.farmId);
    const deduped = existing.filter((r) => r.idempotencyKey !== payload.idempotencyKey);
    await AsyncStorage.setItem(
      localKey(session.user.id, payload.farmId),
      JSON.stringify([localRec, ...deduped].slice(0, 50))
    );

    await enqueueFarmOperation({
      userId: session.user.id,
      farmId: payload.farmId,
      opType: 'module_request',
      idempotencyKey: payload.idempotencyKey,
      payload: {
        path: '/api/livestock/feed/inspections',
        method: 'POST',
        body: payload,
      },
    });

    return {
      ok: true,
      offlineQueued: true,
      record: localRec,
      completedTaskId: payload.linkedTaskId ?? null,
    };
  }

  const res = await apiRequest<{
    record: FeedQualityInspectionRecord;
    idempotentHit?: boolean;
    completedTaskId?: string | null;
  }>('/api/livestock/feed/inspections', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.record) {
    return { ok: false, error: res.message || 'Failed to save feed quality inspection.' };
  }

  return {
    ok: true,
    offlineQueued: false,
    record: { ...res.data.record, syncStatus: 'synced' },
    completedTaskId: res.data.completedTaskId ?? null,
  };
}
