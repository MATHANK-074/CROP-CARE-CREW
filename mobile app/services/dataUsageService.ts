import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import {
  classifyModuleFromPath,
  estimateSerializedBytes,
  getDataUsageOverview,
  recordNetworkTransfer,
  type DailyDataUsagePoint,
  type DataUsageModuleKey,
  type DataUsageOverview,
  type DataUsagePeriod,
  type ModuleDataUsageRow,
  type NetworkClassType,
} from './dataUsageTracker';
import type { AuthSession } from '../types';

export {
  classifyModuleFromPath,
  estimateSerializedBytes,
  getDataUsageOverview,
  recordNetworkTransfer,
};
export type {
  DailyDataUsagePoint,
  DataUsageModuleKey,
  DataUsageOverview,
  DataUsagePeriod,
  ModuleDataUsageRow,
  NetworkClassType,
};

export type ImageUploadQuality = 'low' | 'standard' | 'high';

export interface DataUsagePreferencesDraft {
  dataSaverMode: boolean;
  autoDownloadMedia: boolean;
  preloadContent: boolean;
  imageUploadQuality: ImageUploadQuality;
}

export interface DataUsagePreferencesBundle {
  preferences: DataUsagePreferencesDraft;
  version: number;
  updatedAt: string | null;
}

export interface UpdateDataUsagePreferencesResult {
  bundle: DataUsagePreferencesBundle;
  pendingSync: boolean;
  conflict?: boolean;
  errorMessage?: string;
}

export interface EffectiveDataUsagePolicy {
  dataSaverMode: boolean;
  effectiveAutoDownloadMedia: boolean;
  effectivePreloadContent: boolean;
  imageUploadQuality: ImageUploadQuality;
  canRunEssentialRequests: true;
}

export const DEFAULT_DATA_USAGE_DRAFT: DataUsagePreferencesDraft = {
  dataSaverMode: true,
  autoDownloadMedia: false,
  preloadContent: false,
  imageUploadQuality: 'standard',
};

export function areDataUsageDraftsEqual(
  a: DataUsagePreferencesDraft,
  b: DataUsagePreferencesDraft
): boolean {
  return (
    a.dataSaverMode === b.dataSaverMode &&
    a.autoDownloadMedia === b.autoDownloadMedia &&
    a.preloadContent === b.preloadContent &&
    a.imageUploadQuality === b.imageUploadQuality
  );
}

export function getEffectiveDataUsagePolicy(
  draft: DataUsagePreferencesDraft
): EffectiveDataUsagePolicy {
  return {
    dataSaverMode: draft.dataSaverMode,
    effectiveAutoDownloadMedia: draft.dataSaverMode ? false : draft.autoDownloadMedia,
    effectivePreloadContent: draft.dataSaverMode ? false : draft.preloadContent,
    imageUploadQuality: draft.imageUploadQuality,
    canRunEssentialRequests: true,
  };
}

export const IMAGE_QUALITY_PRESETS: Record<
  ImageUploadQuality,
  { maxLongEdge: number; compress: number }
> = {
  low: { maxLongEdge: 960, compress: 0.55 },
  standard: { maxLongEdge: 1600, compress: 0.75 },
  high: { maxLongEdge: 2400, compress: 0.9 },
};

interface PendingDataUsageOp {
  idempotencyKey: string;
  draft: DataUsagePreferencesDraft;
  expectedVersion: number;
  createdAt: string;
}

interface BackendDataUsageResponse {
  preferences: DataUsagePreferencesDraft;
  version: number;
  updatedAt: string | null;
}

const PREFS_CACHE_PREFIX = 'kg_du_prefs_cache_v1:';
const PREFS_PENDING_PREFIX = 'kg_du_pending_v1:';

function createIdempotencyKey() {
  return `du_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeQuality(val: unknown): ImageUploadQuality {
  if (val === 'low' || val === 'high') return val;
  return 'standard';
}

function fromBackendResponse(res: BackendDataUsageResponse): DataUsagePreferencesBundle {
  const p = res?.preferences;
  return {
    preferences: {
      dataSaverMode: typeof p?.dataSaverMode === 'boolean' ? p.dataSaverMode : true,
      autoDownloadMedia:
        typeof p?.autoDownloadMedia === 'boolean' ? p.autoDownloadMedia : false,
      preloadContent: typeof p?.preloadContent === 'boolean' ? p.preloadContent : false,
      imageUploadQuality: normalizeQuality(p?.imageUploadQuality),
    },
    version: typeof res?.version === 'number' ? res.version : 1,
    updatedAt: res?.updatedAt || null,
  };
}

export async function getCachedDataUsagePreferences(
  userId: string
): Promise<DataUsagePreferencesBundle | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DataUsagePreferencesBundle;
    if (!parsed?.preferences) return null;
    return {
      preferences: {
        dataSaverMode: Boolean(parsed.preferences.dataSaverMode),
        autoDownloadMedia: Boolean(parsed.preferences.autoDownloadMedia),
        preloadContent: Boolean(parsed.preferences.preloadContent),
        imageUploadQuality: normalizeQuality(parsed.preferences.imageUploadQuality),
      },
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return null;
  }
}

async function setCachedDataUsagePreferences(
  userId: string,
  bundle: DataUsagePreferencesBundle
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${PREFS_CACHE_PREFIX}${userId}`, JSON.stringify(bundle));
  } catch {
    // Non-blocking
  }
}

async function getPendingOp(userId: string): Promise<PendingDataUsageOp | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_PENDING_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as PendingDataUsageOp) : null;
  } catch {
    return null;
  }
}

export async function saveOfflineDataUsagePreferences(
  userId: string,
  op: PendingDataUsageOp | null
): Promise<void> {
  if (!userId) return;
  try {
    if (!op) {
      await AsyncStorage.removeItem(`${PREFS_PENDING_PREFIX}${userId}`);
    } else {
      await AsyncStorage.setItem(`${PREFS_PENDING_PREFIX}${userId}`, JSON.stringify(op));
    }
  } catch {
    // Non-blocking
  }
}

export async function fetchDataUsagePreferences(
  session: AuthSession
): Promise<DataUsagePreferencesBundle> {
  const userId = session.user?.id || '';
  const cached = userId ? await getCachedDataUsagePreferences(userId) : null;

  const online = await checkIsOnline();
  if (!online) {
    return (
      cached || {
        preferences: { ...DEFAULT_DATA_USAGE_DRAFT },
        version: 1,
        updatedAt: null,
      }
    );
  }

  const res = await apiRequest<BackendDataUsageResponse>(
    '/api/profile/data-usage-preferences',
    {
      method: 'GET',
      token: session.token,
    }
  );

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      const pending = await getPendingOp(userId);
      if (pending) {
        return { ...bundle, preferences: pending.draft };
      }
      await setCachedDataUsagePreferences(userId, bundle);
    }
    return bundle;
  }

  if (cached) return cached;
  throw new Error(res.message || 'Unable to load data usage preferences');
}

export async function updateDataUsagePreferences(
  session: AuthSession,
  draft: DataUsagePreferencesDraft,
  expectedVersion: number
): Promise<UpdateDataUsagePreferencesResult> {
  const userId = session.user?.id || '';
  const idempotencyKey = createIdempotencyKey();
  const optimisticBundle: DataUsagePreferencesBundle = {
    preferences: { ...draft },
    version: expectedVersion,
    updatedAt: new Date().toISOString(),
  };

  if (userId) {
    await setCachedDataUsagePreferences(userId, optimisticBundle);
  }

  const online = await checkIsOnline();
  if (!online) {
    if (userId) {
      await saveOfflineDataUsagePreferences(userId, {
        idempotencyKey,
        draft: { ...draft },
        expectedVersion,
        createdAt: new Date().toISOString(),
      });
    }
    return { bundle: optimisticBundle, pendingSync: true };
  }

  const res = await apiRequest<BackendDataUsageResponse>(
    '/api/profile/data-usage-preferences',
    {
      method: 'PATCH',
      token: session.token,
      body: {
        ...draft,
        version: expectedVersion,
        idempotencyKey,
      },
    }
  );

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedDataUsagePreferences(userId, bundle);
      await saveOfflineDataUsagePreferences(userId, null);
    }
    return { bundle, pendingSync: false };
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendDataUsageResponse } | undefined)
      ?.latest;
    const latestBundle = latestRaw
      ? fromBackendResponse(latestRaw)
      : await fetchDataUsagePreferences(session);
    if (userId) {
      await setCachedDataUsagePreferences(userId, latestBundle);
      await saveOfflineDataUsagePreferences(userId, null);
    }
    return {
      bundle: latestBundle,
      pendingSync: false,
      conflict: true,
      errorMessage: res.message || 'Data usage preferences changed on another device',
    };
  }

  if (!res.status || res.status >= 500) {
    if (userId) {
      await saveOfflineDataUsagePreferences(userId, {
        idempotencyKey,
        draft: { ...draft },
        expectedVersion,
        createdAt: new Date().toISOString(),
      });
    }
    return {
      bundle: optimisticBundle,
      pendingSync: true,
      errorMessage: res.message,
    };
  }

  throw new Error(res.message || 'Unable to save data usage preferences');
}

export async function resetDataUsagePreferences(
  session: AuthSession
): Promise<DataUsagePreferencesBundle> {
  const userId = session.user?.id || '';
  const online = await checkIsOnline();
  if (!online) {
    throw new Error('Internet connection required to reset data usage preferences on server');
  }

  const res = await apiRequest<BackendDataUsageResponse>(
    '/api/profile/data-usage-preferences/reset',
    {
      method: 'POST',
      token: session.token,
      body: {},
    }
  );

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedDataUsagePreferences(userId, bundle);
      await saveOfflineDataUsagePreferences(userId, null);
    }
    return bundle;
  }

  throw new Error(res.message || 'Unable to reset data usage preferences');
}

export async function synchronizePendingDataUsagePreferences(
  session: AuthSession | null
): Promise<DataUsagePreferencesBundle | null> {
  if (!session?.token || !session.user?.id) return null;
  const userId = session.user.id;
  const pending = await getPendingOp(userId);
  if (!pending) return null;

  const online = await checkIsOnline();
  if (!online) return null;

  const res = await apiRequest<BackendDataUsageResponse>(
    '/api/profile/data-usage-preferences',
    {
      method: 'PATCH',
      token: session.token,
      body: {
        ...pending.draft,
        version: pending.expectedVersion,
        idempotencyKey: pending.idempotencyKey,
      },
    }
  );

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    await setCachedDataUsagePreferences(userId, bundle);
    await saveOfflineDataUsagePreferences(userId, null);
    return bundle;
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendDataUsageResponse } | undefined)
      ?.latest;
    if (latestRaw) {
      const latestBundle = fromBackendResponse(latestRaw);
      await setCachedDataUsagePreferences(userId, latestBundle);
      await saveOfflineDataUsagePreferences(userId, null);
      return latestBundle;
    }
  }

  return null;
}

export function loadReadOnlyDataUsageOverview(period: DataUsagePeriod): DataUsageOverview {
  return {
    period,
    instrumentationAvailable: false,
    trackingStartedAt: null,
    totalEstimatedBytes: null,
    downloadedBytes: null,
    uploadedBytes: null,
    mobileDataBytes: null,
    wifiDataBytes: null,
    unknownNetworkBytes: null,
    dailyPoints: [],
    moduleRows: [
      { key: 'my_farm', bytes: null, percentage: null },
      { key: 'crop_management', bytes: null, percentage: null },
      { key: 'weather', bytes: null, percentage: null },
      { key: 'market', bytes: null, percentage: null },
      { key: 'livestock', bytes: null, percentage: null },
      { key: 'feed_inventory', bytes: null, percentage: null },
      { key: 'milk_production', bytes: null, percentage: null },
      { key: 'dairy_finance', bytes: null, percentage: null },
      { key: 'other', bytes: null, percentage: null },
    ],
  };
}
