import { apiRequest } from '../api/client';
import { CROP_CATALOGUE } from '../../data/cropCatalogue';
import { getKolkataDateKey } from '../../utils/marketFreshness';
import {
  commitIncrementalMarketChanges,
  commitStagedMarketSnapshot,
  getMarketSyncState,
  markMarketSyncAttempt,
  queryLocalMarketPrices,
  rollbackStagedMarketSnapshot,
  upsertStagedMarketPrices,
  upsertTargetedMarketPrices,
} from './marketDb';
import type { SqliteLikeDb } from './marketDb.d';
import type {
  MarketImportProgress,
  MarketPriceRecord,
  MarketSyncLifecycleStatus,
  MarketSyncStatusSnapshot,
  OfflinePersonalizedCropPricesResult,
  PersonalizedCropPriceGroup,
} from '../../types/market';
import type { FarmRecord } from '../../types/location';
import type { CultivationCycle } from '../farmModulesService';

interface RecordsApiResponse {
  success: boolean;
  records: MarketPriceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  snapshotRunId: string | null;
  totalPublishedRecords?: number;
  serverSyncWatermark?: string | null;
  latestSourceArrivalDate: string | null;
}

function normKey(v?: string | null): string {
  return String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function resolveCatalogCropId(cropName: string): string | null {
  const key = normKey(cropName);
  const found = CROP_CATALOGUE.find(
    (c) =>
      c.cropId === key ||
      c.englishName.toLowerCase() === key ||
      c.aliases.some((a) => a.toLowerCase() === key)
  );
  return found ? found.cropId : null;
}

/**
 * Explicitly callable initial snapshot import (no automatic background/reconnect triggers in Phase 9.7).
 * Stages pages into SQLite with isStaged=1 and commits atomically only when all pages match one snapshotRunId.
 */
export async function importInitialMarketSnapshot(options: {
  state?: string;
  limit?: number;
  maxPages?: number;
  onProgress?: (p: MarketImportProgress) => void;
  apiRequestImpl?: typeof apiRequest;
  customDb?: SqliteLikeDb;
} = {}): Promise<{
  success: boolean;
  importedCount: number;
  snapshotRunId: string | null;
  totalPublishedRecords?: number;
  serverSyncWatermark?: string | null;
  error?: string;
}> {
  const {
    state = 'Tamil Nadu',
    limit = 500,
    maxPages = 200,
    onProgress,
    apiRequestImpl = apiRequest,
    customDb,
  } = options;

  let expectedSnapshotId: string | null = null;
  let latestSourceArrivalDate: string | null = null;
  let serverSyncWatermark: string | null = null;
  let importedCount = 0;

  try {
    for (let page = 1; page <= maxPages; page += 1) {
      if (syncCancelled) {
        if (expectedSnapshotId) {
          await rollbackStagedMarketSnapshot(expectedSnapshotId, 'Sync cancelled', customDb);
        }
        return {
          success: false,
          importedCount: 0,
          snapshotRunId: expectedSnapshotId,
          error: 'Cancelled',
        };
      }
      const qs = `state=${encodeURIComponent(state)}&page=${page}&limit=${limit}&latestDays=7`;
      const res = await requestWithRetry<RecordsApiResponse>(`/api/market/records?${qs}`, {
        apiRequestImpl,
      });

      if (!res.ok || !res.data || !res.data.success || !Array.isArray(res.data.records)) {
        if (expectedSnapshotId) {
          await rollbackStagedMarketSnapshot(
            expectedSnapshotId,
            res.message || 'API request failed mid-import',
            customDb
          );
        }
        return {
          success: false,
          importedCount: 0,
          snapshotRunId: expectedSnapshotId,
          error: res.message || 'Failed to download market snapshot page',
        };
      }

      const pageSnapshotId = res.data.snapshotRunId;
      if (!pageSnapshotId) {
        if (expectedSnapshotId) {
          await rollbackStagedMarketSnapshot(expectedSnapshotId, 'Missing snapshotRunId', customDb);
        }
        return {
          success: false,
          importedCount: 0,
          snapshotRunId: null,
          error: 'No published snapshot available on server',
        };
      }

      if (!expectedSnapshotId) {
        expectedSnapshotId = pageSnapshotId;
        latestSourceArrivalDate = res.data.latestSourceArrivalDate || null;
        serverSyncWatermark = res.data.serverSyncWatermark || null;
      } else if (expectedSnapshotId !== pageSnapshotId) {
        await rollbackStagedMarketSnapshot(
          expectedSnapshotId,
          'Snapshot changed mid-download',
          customDb
        );
        return {
          success: false,
          importedCount: 0,
          snapshotRunId: expectedSnapshotId,
          error: 'Snapshot changed during pagination; rolled back safely',
        };
      }

      if (res.data.records.length > 0) {
        await upsertStagedMarketPrices(res.data.records, expectedSnapshotId, customDb);
        importedCount += res.data.records.length;
      }

      if (onProgress) {
        onProgress({
          page,
          totalPages: res.data.totalPages || null,
          importedCount,
          snapshotRunId: expectedSnapshotId,
        });
      }

      const effectiveLimit = res.data.limit || limit;
      if (page >= (res.data.totalPages || 1) || res.data.records.length < effectiveLimit) {
        await commitStagedMarketSnapshot(
          {
            snapshotRunId: expectedSnapshotId,
            latestSourceArrivalDate,
            totalRecords: importedCount,
          },
          customDb
        );
        return {
          success: true,
          importedCount,
          snapshotRunId: expectedSnapshotId,
          serverSyncWatermark,
        };
      }
    }

    if (expectedSnapshotId) {
      await rollbackStagedMarketSnapshot(expectedSnapshotId, 'Exceeded maxPages bound', customDb);
    }
    return {
      success: false,
      importedCount: 0,
      snapshotRunId: expectedSnapshotId,
      error: 'Exceeded maxPages bound before completing snapshot',
    };
  } catch (err) {
    if (expectedSnapshotId) {
      await rollbackStagedMarketSnapshot(
        expectedSnapshotId,
        err instanceof Error ? err.message : 'Import error',
        customDb
      );
    }
    return {
      success: false,
      importedCount: 0,
      snapshotRunId: expectedSnapshotId,
      error: err instanceof Error ? err.message : 'Unexpected import error',
    };
  }
}

export interface IncrementalSyncApiResponse {
  success: boolean;
  resetRequired: boolean;
  resetReason?: string;
  records: MarketPriceRecord[];
  invalidatedKeys: string[];
  hasMore: boolean;
  nextCursor: string | null;
  snapshotRunId: string | null;
  totalPublishedRecords?: number;
  serverSyncWatermark?: string | null;
  latestSourceArrivalDate: string | null;
  watermark: string | null;
  serverSyncTime: string | null;
}

const DEFAULT_COOLDOWN_MS = 30 * 60 * 1000;
const MIN_MANUAL_INTERVAL_MS = 30 * 1000;
const STALE_SOURCE_HOURS = 36;

let inFlightSyncPromise: Promise<MarketSyncRunResult> | null = null;
let syncCancelled = false;
let currentLifecycleStatus: MarketSyncLifecycleStatus = 'idle';

export interface MarketSyncRunResult {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  mode?: 'initial' | 'incremental' | 'reset';
  recordsDownloaded: number;
  recordsChanged: number;
  snapshotRunId: string | null;
  noNewerData?: boolean;
  message?: string;
  error?: string;
}

export function cancelMarketSync(): void {
  syncCancelled = true;
  currentLifecycleStatus = 'idle';
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestWithRetry<T>(
  path: string,
  options: {
    apiRequestImpl: typeof apiRequest;
    maxRetries?: number;
    baseBackoffMs?: number;
    sleepImpl?: (ms: number) => Promise<void>;
  }
) {
  const {
    apiRequestImpl,
    maxRetries = 2,
    baseBackoffMs = 800,
    sleepImpl = defaultSleep,
  } = options;

  let lastRes: Awaited<ReturnType<typeof apiRequestImpl<T>>> | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (syncCancelled) {
      return { ok: false, status: 0, message: 'Sync cancelled' } as Awaited<ReturnType<typeof apiRequestImpl<T>>>;
    }
    const res = await apiRequestImpl<T>(path);
    lastRes = res;
    if (res.ok) return res;
    if (res.status === 401 || res.status === 403 || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
      return res;
    }
    if (attempt < maxRetries) {
      const jitter = Math.floor(Math.random() * 250);
      const waitMs = Math.min(baseBackoffMs * Math.pow(2, attempt) + jitter, 10_000);
      await sleepImpl(waitMs);
    }
  }
  return lastRes!;
}

/**
 * Single-flight intelligent market sync (initial snapshot or incremental cursor delta).
 * Never overwrites valid cache on failure; never advances cursor before commit.
 */
export async function syncMarketData(options: {
  force?: boolean;
  cooldownMs?: number;
  minManualIntervalMs?: number;
  isOnline?: boolean;
  limit?: number;
  maxPages?: number;
  apiRequestImpl?: typeof apiRequest;
  sleepImpl?: (ms: number) => Promise<void>;
  onProgress?: (p: MarketImportProgress) => void;
  customDb?: SqliteLikeDb;
} = {}): Promise<MarketSyncRunResult> {
  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  syncCancelled = false;
  const runPromise = (async (): Promise<MarketSyncRunResult> => {
    const {
      force = false,
      cooldownMs = DEFAULT_COOLDOWN_MS,
      minManualIntervalMs = MIN_MANUAL_INTERVAL_MS,
      isOnline = true,
      limit = 500,
      maxPages = 200,
      apiRequestImpl = apiRequest,
      sleepImpl = defaultSleep,
      onProgress,
      customDb,
    } = options;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const state = await getMarketSyncState(undefined, customDb);

    if (!isOnline) {
      currentLifecycleStatus = state.activeSnapshotRunId ? 'offline_with_cache' : 'offline_without_cache';
      return {
        success: false,
        skipped: true,
        reason: 'offline',
        recordsDownloaded: 0,
        recordsChanged: 0,
        snapshotRunId: state.activeSnapshotRunId,
      };
    }

    const maybeTruncated = state.totalRecords === 100;
    let hasStaleUnverifiedUnits = false;
    if (!force && !maybeTruncated && state.totalRecords > 0) {
      const sampleOnion = await queryLocalMarketPrices({ commodity: 'Onion', limit: 1 }, customDb);
      if (sampleOnion.records.length > 0 && !sampleOnion.records[0].unitVerified) {
        hasStaleUnverifiedUnits = true;
      }
    }
    let serverHasNewerDate = false;
    if (!force && !maybeTruncated && !hasStaleUnverifiedUnits && state.nextEligibleRefreshAt) {
      const nextMs = Date.parse(state.nextEligibleRefreshAt);
      if (Number.isFinite(nextMs) && nowMs < nextMs) {
        const todayKey = getKolkataDateKey();
        if (state.latestSourceArrivalDate && state.latestSourceArrivalDate < todayKey) {
          const statusRes = await apiRequestImpl<{ latestSourceMarketDate?: string | null }>(
            '/api/market/status'
          );
          if (
            statusRes.ok &&
            statusRes.data?.latestSourceMarketDate &&
            statusRes.data.latestSourceMarketDate > state.latestSourceArrivalDate
          ) {
            serverHasNewerDate = true;
          }
        }
        if (!serverHasNewerDate) {
          currentLifecycleStatus = 'up_to_date';
          return {
            success: true,
            skipped: true,
            reason: 'cooldown_active',
            recordsDownloaded: 0,
            recordsChanged: 0,
            snapshotRunId: state.activeSnapshotRunId,
          };
        }
      }
    }

    if (force && state.lastAttemptedAt) {
      const lastAttemptMs = Date.parse(state.lastAttemptedAt);
      if (Number.isFinite(lastAttemptMs) && nowMs - lastAttemptMs < minManualIntervalMs) {
        return {
          success: true,
          skipped: true,
          reason: 'manual_rate_limited',
          recordsDownloaded: 0,
          recordsChanged: 0,
          snapshotRunId: state.activeSnapshotRunId,
        };
      }
    }

    currentLifecycleStatus = 'checking';
    const healthRes = await apiRequestImpl<{ status?: string }>('/api/health');
    if (!healthRes.ok) {
      await markMarketSyncAttempt(
        { lastAttemptedAt: nowIso, lastError: healthRes.message || 'Backend unreachable', status: 'failed' },
        customDb
      );
      currentLifecycleStatus = 'failed';
      return {
        success: false,
        recordsDownloaded: 0,
        recordsChanged: 0,
        snapshotRunId: state.activeSnapshotRunId,
        error: healthRes.message || 'Backend unavailable',
      };
    }

    currentLifecycleStatus = 'syncing';
    const nextEligibleRefreshAt = new Date(Date.now() + cooldownMs).toISOString();

    let serverNoNewerData = false;
    let serverRefreshMessage: string | undefined;
    if (force) {
      const refreshRes = await apiRequestImpl<{
        success?: boolean;
        hasNewerData?: boolean;
        message?: string;
        status?: { latestPublishedSnapshotId?: string | null };
      }>('/api/market/refresh', {
        method: 'POST',
        body: { force: true },
      });
      if (!refreshRes.ok || refreshRes.data?.success === false) {
        const errMsg =
          refreshRes.data?.message ||
          refreshRes.message ||
          'Unable to reach market price provider. Showing latest published data.';
        await markMarketSyncAttempt(
          { lastAttemptedAt: nowIso, lastError: errMsg, status: 'failed' },
          customDb
        );
        currentLifecycleStatus = 'failed';
        return {
          success: false,
          recordsDownloaded: 0,
          recordsChanged: 0,
          snapshotRunId: state.activeSnapshotRunId,
          error: errMsg,
        };
      }
      if (refreshRes.data) {
        serverNoNewerData = refreshRes.data.hasNewerData === false;
        serverRefreshMessage = refreshRes.data.message;
      }
    }

    // Case 1: No local snapshot yet -> staged initial snapshot import
    if (!state.activeSnapshotRunId) {
      const initialRes = await importInitialMarketSnapshot({
        limit,
        maxPages,
        onProgress,
        apiRequestImpl,
        customDb,
      });

      if (!initialRes.success || !initialRes.snapshotRunId) {
        currentLifecycleStatus = 'failed';
        return {
          success: false,
          mode: 'initial',
          recordsDownloaded: 0,
          recordsChanged: 0,
          snapshotRunId: null,
          error: initialRes.error,
        };
      }

      // Establish initial watermark/cursor using server clock (avoids mobile clock skew)
      const watermarkSeed = initialRes.serverSyncWatermark || nowIso;
      const cursorInitRes = await requestWithRetry<IncrementalSyncApiResponse>(
        `/api/market/sync?limit=1&sinceUpdatedAt=${encodeURIComponent(watermarkSeed)}`,
        { apiRequestImpl, sleepImpl }
      );
      if (cursorInitRes.ok && cursorInitRes.data) {
        await commitIncrementalMarketChanges(
          {
            snapshotRunId: initialRes.snapshotRunId,
            invalidatedKeys: [],
            syncCursor: cursorInitRes.data.nextCursor,
            watermark: cursorInitRes.data.watermark,
            latestSourceArrivalDate: cursorInitRes.data.latestSourceArrivalDate,
            nextEligibleRefreshAt,
            recordsDownloaded: initialRes.importedCount,
            recordsChanged: initialRes.importedCount,
          },
          customDb
        );
      }

      currentLifecycleStatus = 'up_to_date';
      return {
        success: true,
        mode: 'initial',
        recordsDownloaded: initialRes.importedCount,
        recordsChanged: initialRes.importedCount,
        snapshotRunId: initialRes.snapshotRunId,
      };
    }

    // Case 2: Incremental cursor sync
    let cursor = state.syncCursor || null;
    const stagingRunId = `inc-${Date.now()}`;
    let recordsDownloaded = 0;
    const allInvalidated: string[] = [];
    let finalSnapshotRunId = state.activeSnapshotRunId;
    let finalWatermark = state.watermark || null;
    let latestSourceArrivalDate = state.latestSourceArrivalDate || null;

    try {
      for (let page = 1; page <= maxPages; page += 1) {
        if (syncCancelled) {
          await rollbackStagedMarketSnapshot(stagingRunId, 'Sync cancelled', customDb);
          currentLifecycleStatus = 'idle';
          return {
            success: false,
            mode: 'incremental',
            recordsDownloaded: 0,
            recordsChanged: 0,
            snapshotRunId: state.activeSnapshotRunId,
            error: 'Cancelled',
          };
        }

        const qs = cursor
          ? `cursor=${encodeURIComponent(cursor)}&limit=${limit}`
          : state.watermark
          ? `sinceUpdatedAt=${encodeURIComponent(state.watermark)}&limit=${limit}`
          : `limit=${limit}`;

        const res = await requestWithRetry<IncrementalSyncApiResponse>(`/api/market/sync?${qs}`, {
          apiRequestImpl,
          sleepImpl,
        });

        if (!res.ok || !res.data || !res.data.success) {
          await rollbackStagedMarketSnapshot(
            stagingRunId,
            res.message || 'Incremental sync failed',
            customDb
          );
          currentLifecycleStatus = res.status === 401 || res.status === 403 ? 'failed' : 'failed';
          return {
            success: false,
            mode: 'incremental',
            recordsDownloaded: 0,
            recordsChanged: 0,
            snapshotRunId: state.activeSnapshotRunId,
            error: res.message || `HTTP ${res.status}`,
          };
        }

        const needsTruncationHeal =
          page === 1 &&
          state.totalRecords === 100 &&
          typeof res.data.totalPublishedRecords === 'number' &&
          res.data.totalPublishedRecords > 100;

        if (res.data.resetRequired || needsTruncationHeal) {
          await rollbackStagedMarketSnapshot(
            stagingRunId,
            res.data.resetRequired ? 'Server requested reset' : 'Healing truncated local market cache',
            customDb
          );
          currentLifecycleStatus = 'reset_required';
          const resetRes = await importInitialMarketSnapshot({
            limit,
            maxPages,
            onProgress,
            apiRequestImpl,
            customDb,
          });
          if (!resetRes.success || !resetRes.snapshotRunId) {
            currentLifecycleStatus = 'failed';
            return {
              success: false,
              mode: 'reset',
              recordsDownloaded: 0,
              recordsChanged: 0,
              snapshotRunId: state.activeSnapshotRunId,
              error: resetRes.error,
            };
          }
          currentLifecycleStatus = 'up_to_date';
          return {
            success: true,
            mode: 'reset',
            recordsDownloaded: resetRes.importedCount,
            recordsChanged: resetRes.importedCount,
            snapshotRunId: resetRes.snapshotRunId,
          };
        }

        if (res.data.records.length > 0) {
          await upsertStagedMarketPrices(res.data.records, stagingRunId, customDb);
          recordsDownloaded += res.data.records.length;
        }
        if (Array.isArray(res.data.invalidatedKeys) && res.data.invalidatedKeys.length > 0) {
          allInvalidated.push(...res.data.invalidatedKeys);
        }

        cursor = res.data.nextCursor || cursor;
        finalWatermark = res.data.watermark || finalWatermark;
        finalSnapshotRunId = res.data.snapshotRunId || finalSnapshotRunId;
        latestSourceArrivalDate = res.data.latestSourceArrivalDate || latestSourceArrivalDate;

        if (!res.data.hasMore) {
          const totalChanged = recordsDownloaded + allInvalidated.length;
          await commitIncrementalMarketChanges(
            {
              snapshotRunId: finalSnapshotRunId || stagingRunId,
              stagingRunId,
              invalidatedKeys: allInvalidated,
              syncCursor: cursor,
              watermark: finalWatermark,
              latestSourceArrivalDate,
              nextEligibleRefreshAt,
              recordsDownloaded,
              recordsChanged: totalChanged,
            },
            customDb
          );
          currentLifecycleStatus = 'up_to_date';
          return {
            success: true,
            mode: 'incremental',
            recordsDownloaded,
            recordsChanged: totalChanged,
            snapshotRunId: finalSnapshotRunId,
            ...(serverNoNewerData && totalChanged === 0
              ? { noNewerData: true, message: serverRefreshMessage }
              : serverRefreshMessage
                ? { message: serverRefreshMessage }
                : {}),
          };
        }
      }

      await rollbackStagedMarketSnapshot(stagingRunId, 'Exceeded maxPages during incremental sync', customDb);
      currentLifecycleStatus = 'failed';
      return {
        success: false,
        mode: 'incremental',
        recordsDownloaded: 0,
        recordsChanged: 0,
        snapshotRunId: state.activeSnapshotRunId,
        error: 'Exceeded maxPages during incremental sync',
      };
    } catch (err) {
      await rollbackStagedMarketSnapshot(
        stagingRunId,
        err instanceof Error ? err.message : 'Incremental sync error',
        customDb
      );
      currentLifecycleStatus = 'failed';
      return {
        success: false,
        mode: 'incremental',
        recordsDownloaded: 0,
        recordsChanged: 0,
        snapshotRunId: state.activeSnapshotRunId,
        error: err instanceof Error ? err.message : 'Unexpected sync error',
      };
    }
  })();

  inFlightSyncPromise = runPromise;
  try {
    return await runPromise;
  } finally {
    if (inFlightSyncPromise === runPromise) {
      inFlightSyncPromise = null;
    }
    if (currentLifecycleStatus === 'syncing' || currentLifecycleStatus === 'checking') {
      currentLifecycleStatus = 'idle';
    }
  }
}

export async function getMarketSyncStatusSnapshot(params: {
  isOnline?: boolean;
  customDb?: SqliteLikeDb;
} = {}): Promise<MarketSyncStatusSnapshot> {
  const { isOnline = true, customDb } = params;
  const state = await getMarketSyncState(undefined, customDb);
  const hasCache = Boolean(state.activeSnapshotRunId) && state.totalRecords > 0;

  let status: MarketSyncLifecycleStatus = currentLifecycleStatus;
  if (!isOnline) {
    status = hasCache ? 'offline_with_cache' : 'offline_without_cache';
  } else if (status === 'idle') {
    if (state.lastSyncStatus === 'failed') {
      status = 'failed';
    } else if (hasCache && state.latestSourceArrivalDate) {
      const ageHours =
        (Date.now() - Date.parse(`${state.latestSourceArrivalDate}T00:00:00.000Z`)) / 3600000;
      status = Number.isFinite(ageHours) && ageHours <= STALE_SOURCE_HOURS ? 'up_to_date' : 'stale';
    } else {
      status = 'idle';
    }
  }

  return {
    status,
    lastAttemptedSync: state.lastAttemptedAt || null,
    lastSuccessfulSync: state.lastSyncedAt || null,
    latestSourceMarketDate: state.latestSourceArrivalDate || null,
    publishedSnapshotId: state.activeSnapshotRunId || null,
    recordsDownloaded: state.recordsDownloaded || 0,
    recordsChanged: state.recordsChanged || 0,
    hasCache,
    lastError: state.lastError || null,
    nextEligibleRefreshTime: state.nextEligibleRefreshAt || null,
  };
}

/**
 * Offline personalized crop prices using the user's selected farm district
 * and active/harvesting cultivation records (never onboarding preferences).
 */
export async function getOfflinePersonalizedCropPrices(params: {
  userId: string;
  activeFarm: FarmRecord | null;
  activeCycles: CultivationCycle[];
  customDb?: SqliteLikeDb;
}): Promise<OfflinePersonalizedCropPricesResult> {
  const { userId, activeFarm, activeCycles, customDb } = params;
  const syncState = await getMarketSyncState(undefined, customDb);

  if (!userId || !activeFarm) {
    return {
      farmId: '',
      farmName: '',
      district: null,
      freshnessStatus: syncState.activeSnapshotRunId ? 'stale' : 'empty_cache',
      lastSyncedAt: syncState.lastSyncedAt,
      latestSourceArrivalDate: syncState.latestSourceArrivalDate,
      crops: [],
    };
  }

  const farmDistrict =
    activeFarm.administrativeLocation?.districtName || activeFarm.district || null;

  // Strict user & active-cultivation scope filtering
  const eligibleCycles = activeCycles.filter((c) => {
    const cycleUserId = (c as CultivationCycle & { userId?: string }).userId;
    return (
      c.farmId === activeFarm.farmId &&
      (!cycleUserId || cycleUserId === userId) &&
      (c.status === 'active' || c.status === 'harvesting')
    );
  });

  const crops: PersonalizedCropPriceGroup[] = [];

  for (const cycle of eligibleCycles) {
    const cropId = resolveCatalogCropId(cycle.cropName);
    const q = await queryLocalMarketPrices(
      {
        district: farmDistrict || undefined,
        ...(cropId ? { cropId } : { commodity: cycle.cropName }),
        limit: 10,
      },
      customDb
    );

    if (q.records.length === 0) {
      const hasCache = Boolean(syncState.activeSnapshotRunId) && syncState.totalRecords > 0;
      const reasonCode = !hasCache
        ? 'empty_cache'
        : !farmDistrict
        ? 'no_farm_district'
        : !cropId
        ? 'unmatched_crop'
        : 'no_district_observations';

      crops.push({
        cycleId: cycle.cycleId,
        cropName: cycle.cropName,
        cropId,
        status: 'unavailable',
        reasonCode,
        reason: !hasCache
          ? 'No cached market data yet'
          : !farmDistrict
          ? `No farm district recorded for ${activeFarm.name}`
          : !cropId
          ? `Commodity '${cycle.cropName}' is not mapped to AGMARKNET`
          : `No price in ${farmDistrict}`,
        observations: [],
      });
    } else {
      crops.push({
        cycleId: cycle.cycleId,
        cropName: cycle.cropName,
        cropId,
        status: 'available',
        observations: q.records,
      });
    }
  }

  return {
    farmId: activeFarm.farmId,
    farmName: activeFarm.name,
    district: farmDistrict,
    freshnessStatus: syncState.activeSnapshotRunId
      ? crops.some((c) => c.observations.length > 0)
        ? 'latest_available'
        : 'stale'
      : 'empty_cache',
    lastSyncedAt: syncState.lastSyncedAt,
    latestSourceArrivalDate: syncState.latestSourceArrivalDate,
    crops,
  };
}

export interface TargetedCropPricesFastResult {
  ok: boolean;
  crops: PersonalizedCropPriceGroup[];
  latestSourceArrivalDate: string | null;
  apiMs: number;
  cacheWriteMs: number;
  error?: string;
}

/**
 * Fast-path targeted fetch for the Market Intelligence screen.
 * Fetches only the selected farm's active crop prices (1 lightweight request)
 * and caches them locally without waiting for a full statewide snapshot.
 */
export async function fetchAndCacheTargetedCropPrices(params: {
  farmId: string;
  token: string;
  apiRequestImpl?: typeof apiRequest;
  customDb?: SqliteLikeDb;
}): Promise<TargetedCropPricesFastResult> {
  const { farmId, token, apiRequestImpl = apiRequest, customDb } = params;
  if (!farmId || !token) {
    return {
      ok: false,
      crops: [],
      latestSourceArrivalDate: null,
      apiMs: 0,
      cacheWriteMs: 0,
      error: 'Missing farmId or token',
    };
  }

  const apiStart = Date.now();
  const res = await apiRequestImpl<{
    success?: boolean;
    crops?: PersonalizedCropPriceGroup[];
    latestSourceArrivalDate?: string | null;
    message?: string;
  }>(`/api/market/my-crops?farmId=${encodeURIComponent(farmId)}`, {
    method: 'GET',
    token,
    timeoutMs: 8000,
  });
  const apiMs = Date.now() - apiStart;

  if (!res.ok || !res.data?.success || !Array.isArray(res.data.crops)) {
    return {
      ok: false,
      crops: [],
      latestSourceArrivalDate: null,
      apiMs,
      cacheWriteMs: 0,
      error: res.message || res.data?.message || 'Failed to fetch targeted crop prices',
    };
  }

  const allObservations: MarketPriceRecord[] = [];
  for (const g of res.data.crops) {
    if (Array.isArray(g.observations)) {
      allObservations.push(...g.observations);
    }
  }

  const cacheStart = Date.now();
  if (allObservations.length > 0) {
    await upsertTargetedMarketPrices(allObservations, customDb);
  }
  const cacheWriteMs = Date.now() - cacheStart;

  return {
    ok: true,
    crops: res.data.crops,
    latestSourceArrivalDate: res.data.latestSourceArrivalDate || null,
    apiMs,
    cacheWriteMs,
  };
}
