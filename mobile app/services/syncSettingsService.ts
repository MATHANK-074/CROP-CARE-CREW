import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import { listUserOutboxEntries, type FarmOutboxEntry } from './sync/farmSyncDb';
import type { OutboxSyncSummary } from './sync/farmOutboxService';
import type { AuthSession } from '../types';
import type { FarmRecord } from '../types/location';

export type PreferredSyncIntervalMinutes = 15 | 30 | 60;

export interface SyncPreferencesDraft {
  automaticSyncEnabled: boolean;
  syncOnReconnect: boolean;
  backgroundSyncEnabled: boolean;
  preferredSyncIntervalMinutes: PreferredSyncIntervalMinutes;
}

export interface SyncPreferencesBundle {
  preferences: SyncPreferencesDraft;
  version: number;
  updatedAt: string | null;
}

export interface UpdateSyncPreferencesResult {
  bundle: SyncPreferencesBundle;
  pendingSync: boolean;
  conflict?: boolean;
  errorMessage?: string;
}

export const DEFAULT_SYNC_PREFERENCES_DRAFT: SyncPreferencesDraft = {
  automaticSyncEnabled: true,
  syncOnReconnect: true,
  backgroundSyncEnabled: true,
  preferredSyncIntervalMinutes: 15,
};

export function areSyncPreferencesEqual(
  a: SyncPreferencesDraft,
  b: SyncPreferencesDraft
): boolean {
  return (
    a.automaticSyncEnabled === b.automaticSyncEnabled &&
    a.syncOnReconnect === b.syncOnReconnect &&
    a.backgroundSyncEnabled === b.backgroundSyncEnabled &&
    a.preferredSyncIntervalMinutes === b.preferredSyncIntervalMinutes
  );
}

export type SyncOverviewVisualStatus =
  | 'idle'
  | 'synced'
  | 'pending'
  | 'syncing'
  | 'offline'
  | 'failed'
  | 'needs_attention'
  | 'unavailable';

export type PendingItemStatus =
  | 'pending'
  | 'waiting_for_network'
  | 'processing'
  | 'retry_scheduled'
  | 'needs_attention';

export type SyncModuleKey =
  | 'farms'
  | 'plots'
  | 'dairy_finance'
  | 'feed_inventory'
  | 'milk_production'
  | 'preferences'
  | 'other';

export interface PendingSyncItem {
  id: string;
  moduleKey: SyncModuleKey;
  operationType: string;
  farmId: string | null;
  farmName: string | null;
  createdAt: string | null;
  nextRetryAt: string | null;
  status: PendingItemStatus;
  attempts: number | null;
  routeHint: string | null;
}

export type FailureCategory = 'network' | 'validation' | 'conflict';

export interface FailedSyncItem {
  id: string;
  moduleKey: SyncModuleKey;
  operationType: string;
  farmId: string | null;
  farmName: string | null;
  failureCategory: FailureCategory;
  failureReason: string;
  lastAttemptAt: string | null;
  attempts: number | null;
  retryEligible: boolean;
  routeHint: string | null;
}

export type SyncTriggerType = 'manual' | 'automatic' | 'reconnection' | 'background';

export interface SyncHistoryItem {
  id: string;
  operationId: string;
  moduleKey: SyncModuleKey;
  description: string;
  farmId: string | null;
  farmName: string | null;
  attemptTimestamp: string;
  timestamp: string;
  result: 'synced' | 'failed';
  failureCategory?: FailureCategory | null;
  triggerType: SyncTriggerType;
}

export interface ReadOnlySyncOverview {
  visualStatus: SyncOverviewVisualStatus;
  lastSuccessfulSyncAt: string | null;
  pendingCount: number | null;
  syncedLast24hCount: number | null;
  failedCount: number | null;
  needsAttentionCount: number;
  pendingItems: PendingSyncItem[];
  failedItems: FailedSyncItem[];
  historyAvailable: boolean;
  historyItems: SyncHistoryItem[];
}

const PREFS_CACHE_PREFIX = 'kg_sync_prefs_cache_v1:';
const PREFS_PENDING_PREFIX = 'kg_sync_prefs_pending_v1:';
const HISTORY_PREFIX = 'kg_sync_history_v1:';
const LAST_SYNC_AT_PREFIX = 'kg_sync_last_success_v1:';

const HISTORY_MAX_ITEMS = 200;
const HISTORY_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const DF_PENDING_PREFIX = 'df_pending_ops_v1:';
const DF_ATTENTION_PREFIX = 'df_needs_attention_v1:';
const FI_PENDING_ADD_PREFIX = 'fi_pending_additions_v1:';
const FI_PENDING_ADJ_PREFIX = 'fi_pending_adjustments_v1:';
const MP_PENDING_RECORDS_PREFIX = 'kg_mp_pending_records_v1:';
const MP_ATTENTION_PREFIX = 'kg_mp_needs_attention_v1:';

interface PendingSyncPrefsOp {
  idempotencyKey: string;
  draft: SyncPreferencesDraft;
  expectedVersion: number;
  createdAt: string;
}

interface BackendSyncSettingsResponse {
  preferences: SyncPreferencesDraft;
  version: number;
  updatedAt: string | null;
}

function createIdempotencyKey() {
  return `syncpref_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeInterval(val: unknown): PreferredSyncIntervalMinutes {
  if (val === 30 || val === 60) return val;
  return 15;
}

function fromBackendResponse(res: BackendSyncSettingsResponse): SyncPreferencesBundle {
  const p = res?.preferences;
  return {
    preferences: {
      automaticSyncEnabled:
        typeof p?.automaticSyncEnabled === 'boolean' ? p.automaticSyncEnabled : true,
      syncOnReconnect: typeof p?.syncOnReconnect === 'boolean' ? p.syncOnReconnect : true,
      backgroundSyncEnabled:
        typeof p?.backgroundSyncEnabled === 'boolean' ? p.backgroundSyncEnabled : true,
      preferredSyncIntervalMinutes: normalizeInterval(p?.preferredSyncIntervalMinutes),
    },
    version: typeof res?.version === 'number' ? res.version : 1,
    updatedAt: res?.updatedAt || null,
  };
}

export async function getCachedSyncPreferences(
  userId: string
): Promise<SyncPreferencesBundle | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncPreferencesBundle;
    if (!parsed?.preferences) return null;
    return {
      preferences: {
        automaticSyncEnabled: Boolean(parsed.preferences.automaticSyncEnabled),
        syncOnReconnect: Boolean(parsed.preferences.syncOnReconnect),
        backgroundSyncEnabled: Boolean(parsed.preferences.backgroundSyncEnabled),
        preferredSyncIntervalMinutes: normalizeInterval(
          parsed.preferences.preferredSyncIntervalMinutes
        ),
      },
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return null;
  }
}

async function setCachedSyncPreferences(
  userId: string,
  bundle: SyncPreferencesBundle
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${PREFS_CACHE_PREFIX}${userId}`, JSON.stringify(bundle));
  } catch {
    // Non-blocking
  }
}

export async function getPendingSyncPreferencesOp(
  userId: string
): Promise<PendingSyncPrefsOp | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_PENDING_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as PendingSyncPrefsOp) : null;
  } catch {
    return null;
  }
}

export async function queueOfflineSyncPreferenceUpdate(
  userId: string,
  op: PendingSyncPrefsOp | null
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

export async function fetchSyncPreferences(
  session: AuthSession
): Promise<SyncPreferencesBundle> {
  const userId = session.user?.id || '';
  const cached = userId ? await getCachedSyncPreferences(userId) : null;

  const online = await checkIsOnline();
  if (!online) {
    return (
      cached || {
        preferences: { ...DEFAULT_SYNC_PREFERENCES_DRAFT },
        version: 1,
        updatedAt: null,
      }
    );
  }

  const res = await apiRequest<BackendSyncSettingsResponse>('/api/profile/sync-settings', {
    method: 'GET',
    token: session.token,
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      const pending = await getPendingSyncPreferencesOp(userId);
      if (pending) {
        return {
          ...bundle,
          preferences: pending.draft,
        };
      }
      await setCachedSyncPreferences(userId, bundle);
    }
    return bundle;
  }

  if (cached) return cached;
  throw new Error(res.message || 'Unable to load sync settings');
}

export async function updateSyncPreferences(
  session: AuthSession,
  draft: SyncPreferencesDraft,
  expectedVersion: number
): Promise<UpdateSyncPreferencesResult> {
  const userId = session.user?.id || '';
  const idempotencyKey = createIdempotencyKey();
  const optimisticBundle: SyncPreferencesBundle = {
    preferences: { ...draft },
    version: expectedVersion,
    updatedAt: new Date().toISOString(),
  };

  if (userId) {
    await setCachedSyncPreferences(userId, optimisticBundle);
  }

  const online = await checkIsOnline();
  if (!online) {
    if (userId) {
      await queueOfflineSyncPreferenceUpdate(userId, {
        idempotencyKey,
        draft: { ...draft },
        expectedVersion,
        createdAt: new Date().toISOString(),
      });
    }
    return { bundle: optimisticBundle, pendingSync: true };
  }

  const res = await apiRequest<BackendSyncSettingsResponse>('/api/profile/sync-settings', {
    method: 'PATCH',
    token: session.token,
    body: {
      ...draft,
      version: expectedVersion,
      idempotencyKey,
    },
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedSyncPreferences(userId, bundle);
      await queueOfflineSyncPreferenceUpdate(userId, null);
    }
    return { bundle, pendingSync: false };
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendSyncSettingsResponse } | undefined)
      ?.latest;
    const latestBundle = latestRaw
      ? fromBackendResponse(latestRaw)
      : await fetchSyncPreferences(session);
    if (userId) {
      await setCachedSyncPreferences(userId, latestBundle);
      await queueOfflineSyncPreferenceUpdate(userId, null);
    }
    return {
      bundle: latestBundle,
      pendingSync: false,
      conflict: true,
      errorMessage: res.message || 'Sync settings changed on another device',
    };
  }

  if (!res.status || res.status >= 500) {
    if (userId) {
      await queueOfflineSyncPreferenceUpdate(userId, {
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

  throw new Error(res.message || 'Unable to save sync settings');
}

export async function resetSyncPreferences(
  session: AuthSession
): Promise<SyncPreferencesBundle> {
  const userId = session.user?.id || '';
  const online = await checkIsOnline();
  if (!online) {
    throw new Error('Internet connection required to reset sync settings on server');
  }

  const res = await apiRequest<BackendSyncSettingsResponse>('/api/profile/sync-settings/reset', {
    method: 'POST',
    token: session.token,
    body: {},
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedSyncPreferences(userId, bundle);
      await queueOfflineSyncPreferenceUpdate(userId, null);
    }
    return bundle;
  }

  throw new Error(res.message || 'Unable to reset sync settings');
}

export async function synchronizePendingSyncPreferences(
  session: AuthSession | null
): Promise<SyncPreferencesBundle | null> {
  if (!session?.token || !session.user?.id) return null;
  const userId = session.user.id;
  const pending = await getPendingSyncPreferencesOp(userId);
  if (!pending) return null;

  const online = await checkIsOnline();
  if (!online) return null;

  const res = await apiRequest<BackendSyncSettingsResponse>('/api/profile/sync-settings', {
    method: 'PATCH',
    token: session.token,
    body: {
      ...pending.draft,
      version: pending.expectedVersion,
      idempotencyKey: pending.idempotencyKey,
    },
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    await setCachedSyncPreferences(userId, bundle);
    await queueOfflineSyncPreferenceUpdate(userId, null);
    return bundle;
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendSyncSettingsResponse } | undefined)
      ?.latest;
    if (latestRaw) {
      const latestBundle = fromBackendResponse(latestRaw);
      await setCachedSyncPreferences(userId, latestBundle);
      await queueOfflineSyncPreferenceUpdate(userId, null);
      return latestBundle;
    }
  }

  return null;
}

export async function getLastSuccessfulSyncAt(userId: string): Promise<string | null> {
  if (!userId) return null;
  try {
    return (await AsyncStorage.getItem(`${LAST_SYNC_AT_PREFIX}${userId}`)) || null;
  } catch {
    return null;
  }
}

export async function setLastSuccessfulSyncAt(userId: string, iso: string): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${LAST_SYNC_AT_PREFIX}${userId}`, iso);
  } catch {
    // Non-blocking
  }
}

export async function loadSyncHistory(userId: string): Promise<SyncHistoryItem[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${HISTORY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SyncHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordSyncHistoryEvents(
  userId: string,
  events: SyncHistoryItem[]
): Promise<SyncHistoryItem[]> {
  if (!userId || events.length === 0) return loadSyncHistory(userId);
  const existing = await loadSyncHistory(userId);
  const cutoff = Date.now() - HISTORY_RETENTION_MS;
  const merged = [...events, ...existing]
    .filter((item) => {
      const ts = Date.parse(item.timestamp);
      return !Number.isFinite(ts) || ts >= cutoff;
    })
    .slice(0, HISTORY_MAX_ITEMS);
  try {
    await AsyncStorage.setItem(`${HISTORY_PREFIX}${userId}`, JSON.stringify(merged));
  } catch {
    // Non-blocking
  }
  return merged;
}

function mapOutboxModule(opType: string): SyncModuleKey {
  if (opType.includes('PLOT') || opType.includes('FIELD')) return 'plots';
  if (opType.includes('FARM') || opType.includes('COVER')) return 'farms';
  return 'other';
}

function routeHintForModule(key: SyncModuleKey): string | null {
  if (key === 'farms') return '/my-farms';
  if (key === 'plots') return '/my-farm';
  if (key === 'dairy_finance') return '/livestock/finances';
  if (key === 'feed_inventory') return '/livestock/feed-inventory';
  if (key === 'milk_production') return '/livestock/milk-production';
  if (key === 'preferences') return '/profile/sync-settings';
  return null;
}

function formatOperationLabel(opType: string): string {
  return opType
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function classifyFailureCategory(
  errorText: string | null | undefined,
  status?: string
): FailureCategory {
  if (status === 'conflict') return 'conflict';
  const msg = String(errorText || '').toLowerCase();
  if (msg.includes('conflict') || msg.includes('version') || msg.includes('modified elsewhere')) {
    return 'conflict';
  }
  if (
    msg.includes('validation') ||
    msg.includes('invalid') ||
    msg.includes('required') ||
    msg.includes('overpay') ||
    msg.includes('insufficient') ||
    msg.includes('400') ||
    msg.includes('403') ||
    msg.includes('422')
  ) {
    return 'validation';
  }
  return 'network';
}

function sanitizeFailureReason(raw: string | null | undefined, category: FailureCategory): string {
  const msg = String(raw || '').trim();
  if (!msg) {
    if (category === 'conflict') return 'Record changed on another device and requires review.';
    if (category === 'validation') return 'Submitted data could not be validated by the server.';
    return 'Network or server connection interrupted during upload.';
  }
  return msg.replace(/https?:\/\/\S+/gi, '[server]').slice(0, 140);
}

export async function loadReadOnlySyncOverview(params: {
  userId: string | null | undefined;
  farms: FarmRecord[];
  isOnline: boolean;
  isSyncing?: boolean;
  syncSummary?: OutboxSyncSummary;
}): Promise<ReadOnlySyncOverview> {
  const { userId, farms, isOnline, isSyncing = false, syncSummary } = params;
  if (!userId) {
    return {
      visualStatus: 'unavailable',
      lastSuccessfulSyncAt: null,
      pendingCount: null,
      syncedLast24hCount: null,
      failedCount: null,
      needsAttentionCount: 0,
      pendingItems: [],
      failedItems: [],
      historyAvailable: false,
      historyItems: [],
    };
  }

  const farmNameById = new Map<string, string>();
  for (const farm of farms) {
    if (farm.farmId) {
      farmNameById.set(farm.farmId, farm.name || farm.farmId);
    }
  }

  const pendingItems: PendingSyncItem[] = [];
  const failedItems: FailedSyncItem[] = [];
  let needsAttentionCount = 0;
  let readSucceeded = true;

  const [lastSuccessfulSyncAt, historyItems, pendingPrefOp] = await Promise.all([
    getLastSuccessfulSyncAt(userId),
    loadSyncHistory(userId),
    getPendingSyncPreferencesOp(userId),
  ]);

  if (pendingPrefOp) {
    pendingItems.push({
      id: `sync-pref-${pendingPrefOp.idempotencyKey}`,
      moduleKey: 'preferences',
      operationType: 'Sync Preferences Update',
      farmId: null,
      farmName: null,
      createdAt: pendingPrefOp.createdAt,
      nextRetryAt: null,
      status: isOnline ? 'pending' : 'waiting_for_network',
      attempts: null,
      routeHint: '/profile/sync-settings',
    });
  }

  try {
    const outbox: FarmOutboxEntry[] = await listUserOutboxEntries(userId);
    for (const entry of outbox) {
      const moduleKey = mapOutboxModule(entry.opType);
      const farmName = entry.farmId ? farmNameById.get(entry.farmId) || null : null;
      const opLabel = formatOperationLabel(entry.opType);

      if (entry.status === 'failed' || entry.status === 'conflict') {
        const category = classifyFailureCategory(entry.lastError, entry.status);
        if (entry.status === 'conflict' || category === 'conflict') {
          needsAttentionCount += 1;
        }
        failedItems.push({
          id: entry.opId,
          moduleKey,
          operationType: opLabel,
          farmId: entry.farmId || null,
          farmName,
          failureCategory: category,
          failureReason: sanitizeFailureReason(entry.lastError, category),
          lastAttemptAt: entry.nextRetryAt || entry.createdAt || null,
          attempts: typeof entry.retryCount === 'number' ? entry.retryCount : null,
          retryEligible: category === 'network',
          routeHint: routeHintForModule(moduleKey),
        });
      } else {
        let status: PendingItemStatus = isOnline ? 'pending' : 'waiting_for_network';
        if (String(entry.status) === 'processing') status = 'processing';
        else if (entry.nextRetryAt && Date.parse(entry.nextRetryAt) > Date.now()) {
          status = 'retry_scheduled';
        }
        pendingItems.push({
          id: entry.opId,
          moduleKey,
          operationType: opLabel,
          farmId: entry.farmId || null,
          farmName,
          createdAt: entry.createdAt || null,
          nextRetryAt: entry.nextRetryAt || null,
          status,
          attempts: typeof entry.retryCount === 'number' ? entry.retryCount : null,
          routeHint: routeHintForModule(moduleKey),
        });
      }
    }
  } catch {
    readSucceeded = false;
  }

  for (const farm of farms) {
    const fId = farm.farmId;
    if (!fId) continue;
    const fName = farm.name || fId;
    try {
      const [dfPendRaw, dfAttnRaw, fiAddRaw, fiAdjRaw, mpPendRaw, mpAttnRaw] = await Promise.all([
        AsyncStorage.getItem(`${DF_PENDING_PREFIX}${userId}:${fId}`),
        AsyncStorage.getItem(`${DF_ATTENTION_PREFIX}${userId}:${fId}`),
        AsyncStorage.getItem(`${FI_PENDING_ADD_PREFIX}${userId}:${fId}`),
        AsyncStorage.getItem(`${FI_PENDING_ADJ_PREFIX}${userId}:${fId}`),
        AsyncStorage.getItem(`${MP_PENDING_RECORDS_PREFIX}${userId}:${fId}`),
        AsyncStorage.getItem(`${MP_ATTENTION_PREFIX}${userId}:${fId}`),
      ]);

      if (dfPendRaw) {
        const parsed = JSON.parse(dfPendRaw) as Array<{ kind?: string; createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            pendingItems.push({
              id: `df-${fId}-${idx}`,
              moduleKey: 'dairy_finance',
              operationType: op.kind ? `Dairy ${op.kind}` : 'Dairy Finance Record',
              farmId: fId,
              farmName: fName,
              createdAt: op.createdAt || null,
              nextRetryAt: null,
              status: isOnline ? 'pending' : 'waiting_for_network',
              attempts: null,
              routeHint: '/livestock/finances',
            });
          });
        }
      }

      if (dfAttnRaw) {
        const parsed = JSON.parse(dfAttnRaw) as Array<{ kind?: string; error?: string; createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            needsAttentionCount += 1;
            const category = classifyFailureCategory(op.error);
            failedItems.push({
              id: `df-attn-${fId}-${idx}`,
              moduleKey: 'dairy_finance',
              operationType: op.kind ? `Dairy ${op.kind}` : 'Dairy Finance Record',
              farmId: fId,
              farmName: fName,
              failureCategory: category,
              failureReason: sanitizeFailureReason(op.error, category),
              lastAttemptAt: op.createdAt || null,
              attempts: null,
              retryEligible: category === 'network',
              routeHint: '/livestock/finances',
            });
          });
        }
      }

      if (fiAddRaw) {
        const parsed = JSON.parse(fiAddRaw) as Array<{ createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            pendingItems.push({
              id: `fi-add-${fId}-${idx}`,
              moduleKey: 'feed_inventory',
              operationType: 'Feed Stock Addition',
              farmId: fId,
              farmName: fName,
              createdAt: op.createdAt || null,
              nextRetryAt: null,
              status: isOnline ? 'pending' : 'waiting_for_network',
              attempts: null,
              routeHint: '/livestock/feed-inventory',
            });
          });
        }
      }

      if (fiAdjRaw) {
        const parsed = JSON.parse(fiAdjRaw) as Array<{ kind?: string; createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            pendingItems.push({
              id: `fi-adj-${fId}-${idx}`,
              moduleKey: 'feed_inventory',
              operationType: op.kind ? `Feed ${op.kind}` : 'Feed Stock Adjustment',
              farmId: fId,
              farmName: fName,
              createdAt: op.createdAt || null,
              nextRetryAt: null,
              status: isOnline ? 'pending' : 'waiting_for_network',
              attempts: null,
              routeHint: '/livestock/feed-inventory',
            });
          });
        }
      }

      if (mpPendRaw) {
        const parsed = JSON.parse(mpPendRaw) as Array<{ createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            pendingItems.push({
              id: `mp-${fId}-${idx}`,
              moduleKey: 'milk_production',
              operationType: 'Milk Production Record',
              farmId: fId,
              farmName: fName,
              createdAt: op.createdAt || null,
              nextRetryAt: null,
              status: isOnline ? 'pending' : 'waiting_for_network',
              attempts: null,
              routeHint: '/livestock/milk-production',
            });
          });
        }
      }

      if (mpAttnRaw) {
        const parsed = JSON.parse(mpAttnRaw) as Array<{ conflictReason?: string; createdAt?: string }>;
        if (Array.isArray(parsed)) {
          parsed.forEach((op, idx) => {
            needsAttentionCount += 1;
            const category = classifyFailureCategory(op.conflictReason, 'conflict');
            failedItems.push({
              id: `mp-attn-${fId}-${idx}`,
              moduleKey: 'milk_production',
              operationType: 'Milk Production Record',
              farmId: fId,
              farmName: fName,
              failureCategory: category,
              failureReason: sanitizeFailureReason(op.conflictReason, category),
              lastAttemptAt: op.createdAt || null,
              attempts: null,
              retryEligible: false,
              routeHint: '/livestock/milk-production',
            });
          });
        }
      }
    } catch {
      // Ignore individual module queue read errors
    }
  }

  const pendingCount = readSucceeded
    ? Math.max(pendingItems.length, syncSummary?.pendingCount ?? 0)
    : null;
  const failedCount = readSucceeded
    ? Math.max(failedItems.length, (syncSummary?.failedCount ?? 0) + (syncSummary?.conflictCount ?? 0))
    : null;

  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const syncedLast24hCount = historyItems.filter(
    (item) => item.result === 'synced' && Date.parse(item.timestamp) >= dayAgo
  ).length;

  let visualStatus: SyncOverviewVisualStatus = 'unavailable';
  if (!isOnline) {
    visualStatus = 'offline';
  } else if (isSyncing) {
    visualStatus = 'syncing';
  } else if (!readSucceeded || pendingCount === null || failedCount === null) {
    visualStatus = 'unavailable';
  } else if (needsAttentionCount > 0) {
    visualStatus = 'needs_attention';
  } else if (failedCount > 0) {
    visualStatus = 'failed';
  } else if (pendingCount > 0) {
    visualStatus = 'pending';
  } else {
    visualStatus = 'synced';
  }

  return {
    visualStatus,
    lastSuccessfulSyncAt,
    pendingCount,
    syncedLast24hCount,
    failedCount,
    needsAttentionCount,
    pendingItems,
    failedItems,
    historyAvailable: true,
    historyItems,
  };
}
