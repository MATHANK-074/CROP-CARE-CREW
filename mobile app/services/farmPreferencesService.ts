import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

export type LandMeasurementUnit = 'acre' | 'cent' | 'hectare' | 'sqft' | 'sqm';
export type FarmingMethodCode = 'conventional' | 'organic' | 'natural' | 'integrated' | 'other';
export type IrrigationMethodCode = 'drip' | 'sprinkler' | 'flood' | 'furrow' | 'rainfed' | 'other';

export interface UserFarmPreferences {
  defaultFarmId: string | null;
  lastActiveFarmId: string | null;
  rememberLastActiveFarm: boolean;
  landMeasurement: LandMeasurementUnit;
  version: number;
  updatedAt: string | null;
}

export interface FarmSpecificPreferences {
  farmId: string;
  preferredCropId: string | null;
  defaultFieldId: string | null;
  farmingMethod: FarmingMethodCode | null;
  irrigationMethod: IrrigationMethodCode | null;
  version: number;
  updatedAt: string | null;
}

export interface FarmPreferencesBundle {
  userPreferences: UserFarmPreferences;
  farmPreferences: FarmSpecificPreferences | null;
  effectiveLandMeasurement: LandMeasurementUnit;
}

export interface InitialFarmResolution {
  initialFarmId: string | null;
  reason:
    | 'last_active_farm'
    | 'default_farm'
    | 'single_accessible_farm'
    | 'farm_selection_required'
    | 'no_farms';
  rememberLastActiveFarm: boolean;
  defaultFarmId: string | null;
  lastActiveFarmId: string | null;
}

export interface UpdateFarmPreferencesPayload {
  farmId?: string | null;
  defaultFarmId?: string | null;
  rememberLastActiveFarm?: boolean;
  landMeasurement?: LandMeasurementUnit;
  preferredCropId?: string | null;
  defaultFieldId?: string | null;
  farmingMethod?: FarmingMethodCode | null;
  irrigationMethod?: IrrigationMethodCode | null;
  userVersion?: number;
  farmVersion?: number;
  idempotencyKey?: string;
}

const USER_CACHE_PREFIX = 'kg_fp_user_cache_v1:';
const FARM_CACHE_PREFIX = 'kg_fp_farm_cache_v1:';
const PENDING_OPS_PREFIX = 'kg_fp_pending_ops_v1:';
const NEEDS_ATTENTION_PREFIX = 'kg_fp_needs_attention_v1:';

const ACRES_TO_CENTS = 100;
const ACRES_TO_HECTARES = 0.40468564224;
const ACRES_TO_SQFT = 43560;
const ACRES_TO_SQM = 4046.8564224;

export function convertCanonicalAcresToUnit(
  acres: number,
  targetUnit: LandMeasurementUnit = 'acre'
): number {
  const num = Number(acres);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (targetUnit === 'cent') return Math.round(num * ACRES_TO_CENTS * 100) / 100;
  if (targetUnit === 'hectare') return Math.round(num * ACRES_TO_HECTARES * 10000) / 10000;
  if (targetUnit === 'sqft') return Math.round(num * ACRES_TO_SQFT * 100) / 100;
  if (targetUnit === 'sqm') return Math.round(num * ACRES_TO_SQM * 100) / 100;
  return Math.round(num * 100) / 100;
}

export function formatCanonicalAcres(
  acres: number | null | undefined,
  unit: LandMeasurementUnit = 'acre',
  isTamil = false
): string {
  const val = convertCanonicalAcresToUnit(Number(acres || 0), unit);
  const labels: Record<LandMeasurementUnit, { en: string; ta: string }> = {
    acre: { en: 'ac', ta: 'ஏக்கர்' },
    cent: { en: 'cents', ta: 'சென்ட்' },
    hectare: { en: 'ha', ta: 'ஹெக்டேர்' },
    sqft: { en: 'sq ft', ta: 'ச.அடி' },
    sqm: { en: 'sq m', ta: 'ச.மீ' },
  };
  return `${val} ${isTamil ? labels[unit].ta : labels[unit].en}`;
}

export interface PendingFarmPrefOp {
  opId: string;
  idempotencyKey: string;
  payload: UpdateFarmPreferencesPayload;
  createdAt: string;
}

export async function getPendingFarmPrefOps(userId: string): Promise<PendingFarmPrefOp[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_OPS_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as PendingFarmPrefOp[]) : [];
  } catch {
    return [];
  }
}

async function setPendingFarmPrefOps(userId: string, ops: PendingFarmPrefOp[]): Promise<void> {
  await AsyncStorage.setItem(`${PENDING_OPS_PREFIX}${userId}`, JSON.stringify(ops));
}

export async function getCachedFarmPreferences(
  userId: string,
  farmId: string | null
): Promise<FarmPreferencesBundle | null> {
  if (!userId) return null;
  try {
    const uRaw = await AsyncStorage.getItem(`${USER_CACHE_PREFIX}${userId}`);
    if (!uRaw) return null;
    const userPreferences = JSON.parse(uRaw) as UserFarmPreferences;
    let farmPreferences: FarmSpecificPreferences | null = null;
    if (farmId) {
      const fRaw = await AsyncStorage.getItem(`${FARM_CACHE_PREFIX}${userId}:${farmId}`);
      if (fRaw) farmPreferences = JSON.parse(fRaw) as FarmSpecificPreferences;
    }
    return {
      userPreferences,
      farmPreferences,
      effectiveLandMeasurement: userPreferences.landMeasurement || 'acre',
    };
  } catch {
    return null;
  }
}

async function cachePreferencesBundle(
  userId: string,
  bundle: FarmPreferencesBundle
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(
      `${USER_CACHE_PREFIX}${userId}`,
      JSON.stringify(bundle.userPreferences)
    );
    if (bundle.farmPreferences?.farmId) {
      await AsyncStorage.setItem(
        `${FARM_CACHE_PREFIX}${userId}:${bundle.farmPreferences.farmId}`,
        JSON.stringify(bundle.farmPreferences)
      );
    }
  } catch {
    // Non-fatal cache write
  }
}

export async function flushPendingFarmPreferences(
  session: AuthSession
): Promise<{ synced: number; conflictCount: number }> {
  if (!session?.user?.id || !session.token) return { synced: 0, conflictCount: 0 };
  const online = await checkIsOnline();
  if (!online) return { synced: 0, conflictCount: 0 };

  const userId = session.user.id;
  const queue = await getPendingFarmPrefOps(userId);
  if (queue.length === 0) return { synced: 0, conflictCount: 0 };

  let synced = 0;
  let conflictCount = 0;
  const remaining: PendingFarmPrefOp[] = [];
  const naKey = `${NEEDS_ATTENTION_PREFIX}${userId}`;
  let needsAttention: Array<PendingFarmPrefOp & { code?: string; error: string }> = [];
  try {
    const naRaw = await AsyncStorage.getItem(naKey);
    if (naRaw) needsAttention = JSON.parse(naRaw);
  } catch {
    needsAttention = [];
  }

  for (const op of queue) {
    const res = await apiRequest<FarmPreferencesBundle & { code?: string; message?: string }>(
      '/api/profile/farm-preferences',
      {
        method: 'PATCH',
        token: session.token,
        body: { ...op.payload, idempotencyKey: op.idempotencyKey },
      }
    );
    if (res.ok && res.data) {
      synced += 1;
      await cachePreferencesBundle(userId, res.data);
    } else if (res.status === 409) {
      conflictCount += 1;
      needsAttention.push({
        ...op,
        code: (res.data as any)?.code || 'PREFERENCES_VERSION_CONFLICT',
        error: res.message || 'Preference version conflict.',
      });
    } else if (res.status >= 400 && res.status < 500) {
      needsAttention.push({
        ...op,
        code: (res.data as any)?.code,
        error: res.message || 'Preference validation failed.',
      });
    } else {
      remaining.push(op);
    }
  }

  await setPendingFarmPrefOps(userId, remaining);
  await AsyncStorage.setItem(naKey, JSON.stringify(needsAttention));
  return { synced, conflictCount };
}

export async function fetchFarmPreferences(
  session: AuthSession,
  farmId: string | null
): Promise<{
  ok: boolean;
  data?: FarmPreferencesBundle;
  fromCache?: boolean;
  pendingCount: number;
  errorCode?: string;
  message?: string;
}> {
  const userId = session.user.id;
  const pending = await getPendingFarmPrefOps(userId);
  const online = await checkIsOnline();

  if (!online) {
    const cached = await getCachedFarmPreferences(userId, farmId);
    if (cached) {
      return { ok: true, data: cached, fromCache: true, pendingCount: pending.length };
    }
    return {
      ok: false,
      pendingCount: pending.length,
      errorCode: 'OFFLINE',
      message: 'Offline and no cached preferences found.',
    };
  }

  const qs = farmId ? `?farmId=${encodeURIComponent(farmId)}` : '';
  const res = await apiRequest<FarmPreferencesBundle & { code?: string; message?: string }>(
    `/api/profile/farm-preferences${qs}`,
    { method: 'GET', token: session.token }
  );

  if (res.ok && res.data) {
    await cachePreferencesBundle(userId, res.data);
    return { ok: true, data: res.data, fromCache: false, pendingCount: pending.length };
  }

  const cached = await getCachedFarmPreferences(userId, farmId);
  if (cached) {
    return { ok: true, data: cached, fromCache: true, pendingCount: pending.length };
  }
  return {
    ok: false,
    pendingCount: pending.length,
    errorCode: (res.data as any)?.code || 'SERVER_ERROR',
    message: res.message || 'Could not load farm preferences.',
  };
}

export async function updateFarmPreferences(
  session: AuthSession,
  payload: UpdateFarmPreferencesPayload
): Promise<{
  ok: boolean;
  offlineQueued: boolean;
  data?: FarmPreferencesBundle;
  latest?: FarmPreferencesBundle;
  errorCode?: string;
  message?: string;
}> {
  const userId = session.user.id;
  const idempotencyKey =
    payload.idempotencyKey || `fp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body = { ...payload, idempotencyKey };

  const online = await checkIsOnline();
  if (!online) {
    const queue = await getPendingFarmPrefOps(userId);
    queue.push({
      opId: idempotencyKey,
      idempotencyKey,
      payload: body,
      createdAt: new Date().toISOString(),
    });
    await setPendingFarmPrefOps(userId, queue);
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<
    FarmPreferencesBundle & { code?: string; message?: string; latest?: FarmPreferencesBundle }
  >('/api/profile/farm-preferences', {
    method: 'PATCH',
    token: session.token,
    body,
  });

  if (res.ok && res.data) {
    await cachePreferencesBundle(userId, res.data);
    return { ok: true, offlineQueued: false, data: res.data };
  }

  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    const queue = await getPendingFarmPrefOps(userId);
    queue.push({
      opId: idempotencyKey,
      idempotencyKey,
      payload: body,
      createdAt: new Date().toISOString(),
    });
    await setPendingFarmPrefOps(userId, queue);
    return { ok: true, offlineQueued: true };
  }

  return {
    ok: false,
    offlineQueued: false,
    latest: (res.data as any)?.latest,
    errorCode: (res.data as any)?.code || 'SERVER_ERROR',
    message: res.message || 'Could not save preferences.',
  };
}

export async function resetFarmPreferencesApi(
  session: AuthSession,
  params: { farmId?: string | null; scope?: 'farm' | 'user' | 'all'; includeMeasurement?: boolean }
): Promise<{ ok: boolean; data?: FarmPreferencesBundle; errorCode?: string; message?: string }> {
  const res = await apiRequest<FarmPreferencesBundle & { code?: string; message?: string }>(
    '/api/profile/farm-preferences/reset',
    {
      method: 'POST',
      token: session.token,
      body: params,
    }
  );
  if (res.ok && res.data) {
    await cachePreferencesBundle(session.user.id, res.data);
    return { ok: true, data: res.data };
  }
  return {
    ok: false,
    errorCode: (res.data as any)?.code || 'SERVER_ERROR',
    message: res.message || 'Could not reset preferences.',
  };
}

export async function updateLastActiveFarm(
  session: AuthSession,
  farmId: string
): Promise<boolean> {
  if (!session?.token || !farmId) return false;
  const online = await checkIsOnline();
  if (!online) return false;
  const res = await apiRequest('/api/profile/farm-preferences/last-active-farm', {
    method: 'PATCH',
    token: session.token,
    body: { farmId },
  });
  return res.ok;
}

export async function resolveInitialFarm(
  session: AuthSession
): Promise<InitialFarmResolution | null> {
  if (!session?.token) return null;
  const online = await checkIsOnline();
  if (!online) return null;
  const res = await apiRequest<InitialFarmResolution>(
    '/api/profile/farm-preferences/initial-farm',
    { method: 'GET', token: session.token }
  );
  return res.ok && res.data ? res.data : null;
}
