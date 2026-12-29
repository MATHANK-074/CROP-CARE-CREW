import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { listUserOutboxEntries } from './sync/farmSyncDb';
import type { FarmRecord } from '../types/location';

export interface StorageBreakdownCategory {
  key:
    | 'farm_crop'
    | 'livestock'
    | 'feed_milk'
    | 'financial'
    | 'cached_media'
    | 'temp_cache'
    | 'other_local';
  measuredBytes: number | null;
  sharedDatabaseNote?: boolean;
}

export interface OfflineStorageOverview {
  totalMeasuredBytes: number | null;
  isPartialEstimate: boolean;
  databaseBytes: number | null;
  cachedMediaBytes: number | null;
  tempCacheBytes: number | null;
  otherLocalBytes: number | null;
  protectedRecordsCount: number | null;
  webOriginEstimateBytes: number | null;
  lastMeasuredAt: string;
  categories: StorageBreakdownCategory[];
}

export type OfflineMediaCategory =
  | 'removable_cache'
  | 'essential_offline'
  | 'pending_upload'
  | 'referenced_unsynced'
  | 'unknown';

export interface OfflineMediaItem {
  id: string;
  title: string;
  moduleKey: 'farms' | 'crops' | 'livestock' | 'other';
  category: OfflineMediaCategory;
  sizeBytes: number | null;
  syncStatus: 'synced' | 'pending' | 'local_only';
  protected: boolean;
  removable: boolean;
}

export interface CacheCleanupPreview {
  eligibleCount: number;
  estimatedRemovableBytes: number;
  skippedProtectedCount: number;
  eligibleKeys: string[];
}

export interface CacheCleanupResult {
  removedBytes: number;
  removedCount: number;
  skippedProtectedCount: number;
  partialFailure: boolean;
  blockedByActiveSync: boolean;
}

const DISPOSABLE_CACHE_KEY_PREFIXES = [
  'kg_uf_cache_v1:',
  'kg_fp_user_cache_v1:',
  'kg_fp_farm_cache_v1:',
  '@krishiguard/passport_cache_v1:',
  'kg_weather_cache_v1:',
  'kg_market_cache_v1:',
  'kg_notif_cache_v1:',
  'kg_df_cache_v1:',
  'kg_fi_cache_v1:',
  'kg_mp_cache_v1:',
];

const PROTECTED_KEY_PREFIXES = [
  '@krishiguard/farm_outbox_v1:',
  '@krishiguard/farm_records_v1:',
  '@krishiguard/plot_records_v1:',
  '@krishiguard/auth',
  'df_pending_ops_v1:',
  'df_needs_attention_v1:',
  'fi_pending_additions_v1:',
  'fi_pending_adjustments_v1:',
  'kg_mp_pending_records_v1:',
  'kg_mp_needs_attention_v1:',
  'kg_sync_prefs_',
  'kg_du_prefs_',
  'kg_du_pending_',
  'kg_uf_pending_',
  'kg_fp_pending_',
  'kg_sync_history_v1:',
  'kg_sync_lock_v1:',
];

const overviewCache = new Map<string, { at: number; data: OfflineStorageOverview }>();
const OVERVIEW_CACHE_TTL_MS = 30_000;
const activeCleanupLocks = new Set<string>();
const removedMediaIdsByUser = new Map<string, Set<string>>();

export function formatStorageBytes(bytes: number | null, notAvailableLabel: string): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return notAvailableLabel;
  }
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function isProtectedStorageKey(key: string): boolean {
  if (PROTECTED_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
    return true;
  }
  // Unknown keys are treated as protected unless explicitly allowlisted as disposable cache
  return !DISPOSABLE_CACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export async function getDatabaseStorageUsage(): Promise<number | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SQLite = require('expo-sqlite') as {
      openDatabaseSync?: (name: string) => {
        getFirstSync?: <T>(sql: string) => T | null;
      };
    };
    const db = SQLite?.openDatabaseSync?.('krishiguard_cache.db');
    const pc = db?.getFirstSync?.<{ page_count?: number }>('PRAGMA page_count;');
    const ps = db?.getFirstSync?.<{ page_size?: number }>('PRAGMA page_size;');
    if (typeof pc?.page_count === 'number' && typeof ps?.page_size === 'number') {
      return pc.page_count * ps.page_size;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getWebOriginStorageEstimate(): Promise<number | null> {
  if (Platform.OS !== 'web') return null;
  try {
    const nav = globalThis.navigator as {
      storage?: { estimate?: () => Promise<{ usage?: number }> };
    };
    const est = await nav?.storage?.estimate?.();
    return typeof est?.usage === 'number' ? est.usage : null;
  } catch {
    return null;
  }
}

export async function getAsyncStorageUsage(userId: string): Promise<{
  tempCacheBytes: number;
  farmCropBytes: number;
  feedMilkBytes: number;
  financialBytes: number;
  otherLocalBytes: number;
  measured: boolean;
}> {
  let tempCacheBytes = 0;
  let farmCropBytes = 0;
  let feedMilkBytes = 0;
  let financialBytes = 0;
  let otherLocalBytes = 0;
  let measured = false;

  if (!userId) {
    return {
      tempCacheBytes,
      farmCropBytes,
      feedMilkBytes,
      financialBytes,
      otherLocalBytes,
      measured,
    };
  }

  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter((k) => k.includes(userId));
    measured = true;
    if (userKeys.length > 0) {
      const pairs = await AsyncStorage.multiGet(userKeys);
      for (const [key, value] of pairs) {
        if (!value) continue;
        const size = utf8ByteLength(key) + utf8ByteLength(value);
        if (!isProtectedStorageKey(key)) {
          tempCacheBytes += size;
        } else if (
          key.startsWith('@krishiguard/farm_records') ||
          key.startsWith('@krishiguard/plot_records') ||
          key.startsWith('@krishiguard/farm_outbox')
        ) {
          farmCropBytes += size;
        } else if (key.startsWith('df_')) {
          financialBytes += size;
        } else if (key.startsWith('fi_') || key.startsWith('kg_mp_')) {
          feedMilkBytes += size;
        } else {
          otherLocalBytes += size;
        }
      }
    }
  } catch {
    measured = false;
  }

  return {
    tempCacheBytes,
    farmCropBytes,
    feedMilkBytes,
    financialBytes,
    otherLocalBytes,
    measured,
  };
}

export async function loadReadOnlyStorageOverview(params: {
  userId: string | null | undefined;
  farms: FarmRecord[];
  pendingCount: number | null;
  forceRefresh?: boolean;
}): Promise<OfflineStorageOverview> {
  const { userId, farms, pendingCount, forceRefresh = false } = params;
  const nowIso = new Date().toISOString();

  if (!userId) {
    return {
      totalMeasuredBytes: null,
      isPartialEstimate: true,
      databaseBytes: null,
      cachedMediaBytes: null,
      tempCacheBytes: null,
      otherLocalBytes: null,
      protectedRecordsCount: null,
      webOriginEstimateBytes: null,
      lastMeasuredAt: nowIso,
      categories: [
        { key: 'farm_crop', measuredBytes: null, sharedDatabaseNote: true },
        { key: 'livestock', measuredBytes: null, sharedDatabaseNote: true },
        { key: 'feed_milk', measuredBytes: null, sharedDatabaseNote: true },
        { key: 'financial', measuredBytes: null, sharedDatabaseNote: true },
        { key: 'cached_media', measuredBytes: null },
        { key: 'temp_cache', measuredBytes: null },
        { key: 'other_local', measuredBytes: null },
      ],
    };
  }

  if (!forceRefresh) {
    const cached = overviewCache.get(userId);
    if (cached && Date.now() - cached.at < OVERVIEW_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const [sqliteBytes, asyncStats, webEstimate] = await Promise.all([
    getDatabaseStorageUsage(),
    getAsyncStorageUsage(userId),
    getWebOriginStorageEstimate(),
  ]);

  const databaseBytes =
    sqliteBytes !== null
      ? sqliteBytes +
        asyncStats.farmCropBytes +
        asyncStats.feedMilkBytes +
        asyncStats.financialBytes
      : asyncStats.measured
        ? asyncStats.farmCropBytes + asyncStats.feedMilkBytes + asyncStats.financialBytes
        : null;

  const tempMeasured = asyncStats.measured ? asyncStats.tempCacheBytes : null;
  const otherMeasured = asyncStats.measured ? asyncStats.otherLocalBytes : null;
  const totalMeasuredBytes =
    databaseBytes !== null || tempMeasured !== null || otherMeasured !== null
      ? (databaseBytes || 0) + (tempMeasured || 0) + (otherMeasured || 0)
      : null;

  const protectedRecordsCount =
    farms.length + (typeof pendingCount === 'number' ? pendingCount : 0);

  const result: OfflineStorageOverview = {
    totalMeasuredBytes,
    isPartialEstimate: sqliteBytes === null,
    databaseBytes,
    cachedMediaBytes: null,
    tempCacheBytes: tempMeasured,
    otherLocalBytes: otherMeasured,
    protectedRecordsCount,
    webOriginEstimateBytes: webEstimate,
    lastMeasuredAt: nowIso,
    categories: [
      {
        key: 'farm_crop',
        measuredBytes: asyncStats.measured ? asyncStats.farmCropBytes : null,
        sharedDatabaseNote: sqliteBytes !== null || !asyncStats.measured,
      },
      {
        key: 'livestock',
        measuredBytes: null,
        sharedDatabaseNote: true,
      },
      {
        key: 'feed_milk',
        measuredBytes: asyncStats.measured ? asyncStats.feedMilkBytes : null,
        sharedDatabaseNote: sqliteBytes !== null || !asyncStats.measured,
      },
      {
        key: 'financial',
        measuredBytes: asyncStats.measured ? asyncStats.financialBytes : null,
        sharedDatabaseNote: sqliteBytes !== null || !asyncStats.measured,
      },
      {
        key: 'cached_media',
        measuredBytes: null,
      },
      {
        key: 'temp_cache',
        measuredBytes: tempMeasured,
      },
      {
        key: 'other_local',
        measuredBytes: otherMeasured,
      },
    ],
  };

  overviewCache.set(userId, { at: Date.now(), data: result });
  return result;
}

export async function previewCacheCleanup(userId: string): Promise<CacheCleanupPreview> {
  if (!userId) {
    return {
      eligibleCount: 0,
      estimatedRemovableBytes: 0,
      skippedProtectedCount: 0,
      eligibleKeys: [],
    };
  }

  const allKeys = await AsyncStorage.getAllKeys();
  const userKeys = allKeys.filter((k) => k.includes(userId));
  const pairs = userKeys.length > 0 ? await AsyncStorage.multiGet(userKeys) : [];

  const eligibleKeys: string[] = [];
  let estimatedRemovableBytes = 0;
  let skippedProtectedCount = 0;

  for (const [key, value] of pairs) {
    if (isProtectedStorageKey(key)) {
      skippedProtectedCount += 1;
      continue;
    }
    eligibleKeys.push(key);
    if (value) {
      estimatedRemovableBytes += utf8ByteLength(key) + utf8ByteLength(value);
    }
  }

  return {
    eligibleCount: eligibleKeys.length,
    estimatedRemovableBytes,
    skippedProtectedCount,
    eligibleKeys,
  };
}

export async function clearTemporaryCache(params: {
  userId: string;
  isSyncing: boolean;
}): Promise<CacheCleanupResult> {
  const { userId, isSyncing } = params;
  if (!userId) {
    return {
      removedBytes: 0,
      removedCount: 0,
      skippedProtectedCount: 0,
      partialFailure: false,
      blockedByActiveSync: false,
    };
  }

  if (isSyncing || activeCleanupLocks.has(userId)) {
    return {
      removedBytes: 0,
      removedCount: 0,
      skippedProtectedCount: 0,
      partialFailure: false,
      blockedByActiveSync: true,
    };
  }

  activeCleanupLocks.add(userId);
  try {
    const preview = await previewCacheCleanup(userId);
    let removedBytes = 0;
    let removedCount = 0;
    let partialFailure = false;
    let skippedProtectedCount = preview.skippedProtectedCount;

    for (const key of preview.eligibleKeys) {
      // Re-verify ownership & protection status right before deletion
      if (!key.includes(userId) || isProtectedStorageKey(key)) {
        skippedProtectedCount += 1;
        continue;
      }
      try {
        const val = await AsyncStorage.getItem(key);
        const bytes = val ? utf8ByteLength(key) + utf8ByteLength(val) : 0;
        await AsyncStorage.removeItem(key);
        removedBytes += bytes;
        removedCount += 1;
      } catch {
        partialFailure = true;
      }
    }

    overviewCache.delete(userId);

    return {
      removedBytes,
      removedCount,
      skippedProtectedCount,
      partialFailure,
      blockedByActiveSync: false,
    };
  } finally {
    activeCleanupLocks.delete(userId);
  }
}

export async function loadReadOnlyOfflineMedia(params: {
  userId: string | null | undefined;
  farms: FarmRecord[];
}): Promise<OfflineMediaItem[]> {
  const { userId, farms } = params;
  if (!userId) return [];

  const removedSet = removedMediaIdsByUser.get(userId);
  const items: OfflineMediaItem[] = [];
  const outbox = await listUserOutboxEntries(userId).catch(() => []);
  const pendingCoverFarms = new Set(
    outbox
      .filter((e) => String(e.opType).includes('COVER'))
      .map((e) => e.farmId)
  );

  for (const farm of farms) {
    const itemId = `farm-cover-${farm.farmId}`;
    if (removedSet?.has(itemId)) continue;

    const farmAny = farm as unknown as Record<string, unknown>;
    const hasCover = Boolean(
      farmAny.coverPhotoUrl || farmAny.coverImageUrl || farmAny.coverPhoto
    );
    if (hasCover || pendingCoverFarms.has(farm.farmId)) {
      const isPending = pendingCoverFarms.has(farm.farmId);
      items.push({
        id: itemId,
        title: farm.name || 'Farm Cover Photo',
        moduleKey: 'farms',
        category: isPending ? 'pending_upload' : 'essential_offline',
        sizeBytes: null,
        syncStatus: isPending ? 'pending' : 'synced',
        protected: true,
        removable: false,
      });
    }
  }

  return items;
}

export async function removeEligibleCachedMedia(params: {
  userId: string;
  item: OfflineMediaItem;
}): Promise<{ removed: boolean; reason?: 'protected' | 'error' }> {
  const { userId, item } = params;
  if (!userId || item.protected || !item.removable || item.category !== 'removable_cache') {
    return { removed: false, reason: 'protected' };
  }
  const set = removedMediaIdsByUser.get(userId) || new Set<string>();
  set.add(item.id);
  removedMediaIdsByUser.set(userId, set);
  overviewCache.delete(userId);
  return { removed: true };
}
