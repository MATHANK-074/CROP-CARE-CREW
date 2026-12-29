import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkIsOnline } from './syncService';
import { flushFarmOutbox, getOutboxSyncSummary } from './farmOutboxService';
import { listUserOutboxEntries, updateOutboxEntry } from './farmSyncDb';
import { flushPendingFarmPreferences } from '../farmPreferencesService';
import { flushPendingNotificationSync } from '../notificationService';
import { synchronizePendingUnitsFormatPreferences } from '../unitsFormatService';
import { synchronizePendingDataUsagePreferences } from '../dataUsageService';
import {
  flushPendingFeedAdjustments,
  flushPendingStockAdditions,
} from '../feedInventoryService';
import { flushPendingDairyFinanceOps } from '../dairyFinanceService';
import { flushPendingMilkProductionQueue } from '../milkProductionService';
import {
  loadReadOnlySyncOverview,
  recordSyncHistoryEvents,
  setLastSuccessfulSyncAt,
  synchronizePendingSyncPreferences,
  type SyncHistoryItem,
  type SyncPreferencesDraft,
  type SyncTriggerType,
} from '../syncSettingsService';
import type { AuthSession } from '../../types';
import type { FarmRecord } from '../../types/location';

const LOCK_PREFIX = 'kg_sync_lock_v1:';
const LOCK_TTL_MS = 90_000;

const inMemoryRunLocks = new Map<string, Promise<CentralSyncResult>>();

export interface CentralSyncResult {
  ok: boolean;
  offline: boolean;
  skippedByPolicy: boolean;
  alreadyRunning: boolean;
  syncedCount: number;
  remainingPendingCount: number;
  failedCount: number;
  needsAttentionCount: number;
  completedAt: string | null;
}

export function isTriggerPermittedByPolicy(
  prefs: SyncPreferencesDraft,
  trigger: SyncTriggerType
): boolean {
  if (trigger === 'manual') return true;
  if (!prefs.automaticSyncEnabled) return false;
  if (trigger === 'reconnection') return prefs.syncOnReconnect;
  if (trigger === 'background') return prefs.backgroundSyncEnabled;
  return true;
}

async function acquireDurableClaim(userId: string): Promise<boolean> {
  const key = `${LOCK_PREFIX}${userId}`;
  const now = Date.now();
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { claimedAt?: number };
      if (parsed?.claimedAt && now - parsed.claimedAt < LOCK_TTL_MS) {
        return false;
      }
    }
    await AsyncStorage.setItem(key, JSON.stringify({ claimedAt: now }));
    return true;
  } catch {
    return true;
  }
}

async function releaseDurableClaim(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${LOCK_PREFIX}${userId}`);
  } catch {
    // Non-blocking
  }
}

export async function runCentralSync(params: {
  session: AuthSession | null;
  farms: FarmRecord[];
  preferences: SyncPreferencesDraft;
  trigger: SyncTriggerType;
  force?: boolean;
}): Promise<CentralSyncResult> {
  const { session, farms, preferences, trigger, force = false } = params;

  if (!session?.token || !session.user?.id) {
    return {
      ok: false,
      offline: false,
      skippedByPolicy: true,
      alreadyRunning: false,
      syncedCount: 0,
      remainingPendingCount: 0,
      failedCount: 0,
      needsAttentionCount: 0,
      completedAt: null,
    };
  }

  const userId = session.user.id;

  if (!isTriggerPermittedByPolicy(preferences, trigger)) {
    return {
      ok: false,
      offline: false,
      skippedByPolicy: true,
      alreadyRunning: false,
      syncedCount: 0,
      remainingPendingCount: 0,
      failedCount: 0,
      needsAttentionCount: 0,
      completedAt: null,
    };
  }

  const existingPromise = inMemoryRunLocks.get(userId);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<CentralSyncResult> => {
    const online = await checkIsOnline();
    if (!online) {
      const overview = await loadReadOnlySyncOverview({
        userId,
        farms,
        isOnline: false,
      });
      return {
        ok: false,
        offline: true,
        skippedByPolicy: false,
        alreadyRunning: false,
        syncedCount: 0,
        remainingPendingCount: overview.pendingCount ?? 0,
        failedCount: overview.failedCount ?? 0,
        needsAttentionCount: overview.needsAttentionCount,
        completedAt: null,
      };
    }

    const claimed = await acquireDurableClaim(userId);
    if (!claimed) {
      return {
        ok: false,
        offline: false,
        skippedByPolicy: false,
        alreadyRunning: true,
        syncedCount: 0,
        remainingPendingCount: 0,
        failedCount: 0,
        needsAttentionCount: 0,
        completedAt: null,
      };
    }

    const attemptTimestamp = new Date().toISOString();
    const beforeOverview = await loadReadOnlySyncOverview({
      userId,
      farms,
      isOnline: true,
    });
    const beforePendingIds = new Set(beforeOverview.pendingItems.map((i) => i.id));
    const historyEvents: SyncHistoryItem[] = [];
    let syncedCount = 0;

    try {
      // 1. Farms & plots outbox (dependency-safe order: farms before plots & cover photos)
      const outboxRes = await flushFarmOutbox(session, { force: force || trigger === 'manual' }).catch(
        () => ({ processed: 0, remaining: 0, failed: 0, conflicts: 0 })
      );
      syncedCount += 'processed' in outboxRes ? outboxRes.processed : 0;

      // 2. Profile preferences control-plane queues
      await flushPendingFarmPreferences(session).catch(() => {});
      await flushPendingNotificationSync(session).catch(() => {});
      await synchronizePendingUnitsFormatPreferences(session).catch(() => {});
      await synchronizePendingDataUsagePreferences(session).catch(() => {});
      const syncPrefRes = await synchronizePendingSyncPreferences(session).catch(() => null);
      if (syncPrefRes) {
        syncedCount += 1;
        historyEvents.push({
          id: `hist-pref-${Date.now()}`,
          operationId: `pref-${Date.now()}`,
          moduleKey: 'preferences',
          description: 'Synchronized sync preferences',
          farmId: null,
          farmName: null,
          attemptTimestamp,
          timestamp: new Date().toISOString(),
          result: 'synced',
          triggerType: trigger,
        });
      }

      // 3. Per-farm agricultural & dairy queues (dependency-safe order: Feed Stock -> Milk -> Dairy Finance)
      for (const farm of farms) {
        if (!farm.farmId) continue;
        await flushPendingStockAdditions(session, farm.farmId).catch(() => 0);
        await flushPendingFeedAdjustments(session, farm.farmId).catch(() => 0);
        const mpSynced = await flushPendingMilkProductionQueue(session, farm.farmId).catch(() => 0);
        syncedCount += typeof mpSynced === 'number' ? mpSynced : 0;
        const dfSynced = await flushPendingDairyFinanceOps(session, farm.farmId).catch(() => 0);
        syncedCount += dfSynced || 0;
      }

      const syncSummary = await getOutboxSyncSummary(userId).catch(() => undefined);
      const afterOverview = await loadReadOnlySyncOverview({
        userId,
        farms,
        isOnline: true,
        syncSummary,
      });
      const afterPendingIds = new Set(afterOverview.pendingItems.map((i) => i.id));
      const completedAt = new Date().toISOString();

      for (const item of beforeOverview.pendingItems) {
        if (!afterPendingIds.has(item.id) && beforePendingIds.has(item.id)) {
          historyEvents.push({
            id: `hist-${item.id}-${Date.now()}`,
            operationId: item.id,
            moduleKey: item.moduleKey,
            description: item.operationType,
            farmId: item.farmId,
            farmName: item.farmName,
            attemptTimestamp,
            timestamp: completedAt,
            result: 'synced',
            triggerType: trigger,
          });
        }
      }

      for (const failedItem of afterOverview.failedItems) {
        if (beforePendingIds.has(failedItem.id)) {
          historyEvents.push({
            id: `hist-fail-${failedItem.id}-${Date.now()}`,
            operationId: failedItem.id,
            moduleKey: failedItem.moduleKey,
            description: failedItem.operationType,
            farmId: failedItem.farmId,
            farmName: failedItem.farmName,
            attemptTimestamp,
            timestamp: completedAt,
            result: 'failed',
            failureCategory: failedItem.failureCategory,
            triggerType: trigger,
          });
        }
      }

      if (historyEvents.length > 0) {
        await recordSyncHistoryEvents(userId, historyEvents);
      }

      const remainingPendingCount = afterOverview.pendingCount ?? 0;
      const failedCount = afterOverview.failedCount ?? 0;
      if (remainingPendingCount === 0 && failedCount === 0) {
        await setLastSuccessfulSyncAt(userId, completedAt);
      } else if (syncedCount > 0) {
        await setLastSuccessfulSyncAt(userId, completedAt);
      }

      return {
        ok: failedCount === 0,
        offline: false,
        skippedByPolicy: false,
        alreadyRunning: false,
        syncedCount,
        remainingPendingCount,
        failedCount,
        needsAttentionCount: afterOverview.needsAttentionCount,
        completedAt,
      };
    } finally {
      await releaseDurableClaim(userId);
    }
  })();

  inMemoryRunLocks.set(userId, run);
  try {
    return await run;
  } finally {
    inMemoryRunLocks.delete(userId);
  }
}

export async function retryEligibleFailedOperations(params: {
  session: AuthSession | null;
  farms: FarmRecord[];
  preferences: SyncPreferencesDraft;
  targetOperationId?: string;
}): Promise<CentralSyncResult> {
  const { session, farms, preferences, targetOperationId } = params;
  if (!session?.user?.id || !session.token) {
    return {
      ok: false,
      offline: false,
      skippedByPolicy: true,
      alreadyRunning: false,
      syncedCount: 0,
      remainingPendingCount: 0,
      failedCount: 0,
      needsAttentionCount: 0,
      completedAt: null,
    };
  }

  const userId = session.user.id;
  const overview = await loadReadOnlySyncOverview({
    userId,
    farms,
    isOnline: await checkIsOnline(),
  });

  const eligibleIds = new Set(
    overview.failedItems
      .filter((item) => item.retryEligible && (!targetOperationId || item.id === targetOperationId))
      .map((item) => item.id)
  );

  // Reset retryable outbox entries from 'failed' back to 'pending' while preserving idempotencyKey
  const outbox = await listUserOutboxEntries(userId).catch(() => []);
  for (const entry of outbox) {
    if (eligibleIds.has(entry.opId) && entry.status === 'failed') {
      await updateOutboxEntry({
        ...entry,
        status: 'pending',
        nextRetryAt: null,
      }).catch(() => {});
    }
  }

  return runCentralSync({
    session,
    farms,
    preferences,
    trigger: 'manual',
    force: true,
  });
}
