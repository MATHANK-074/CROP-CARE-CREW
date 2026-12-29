import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  listUserOutboxEntries,
  reconcileTempFarmIdInDb,
  reconcileTempPlotIdInDb,
  removeOutboxEntry,
  saveLocalFarmAndEnqueueOp,
  updateOutboxEntry,
  type FarmOutboxEntry,
  type FarmOutboxOpType,
} from './farmSyncDb';
import {
  archiveFarmApi,
  createAdditionalFarm,
  restoreFarmApi,
  setDefaultFarmApi,
  updateFarmPartial,
} from '../farmService';
import {
  archivePlotApi,
  createPlotApi,
  restorePlotApi,
  updatePlotApi,
} from '../plotService';
import { API_BASE_URL } from '../../config/api';
import { apiRequest } from '../api/client';
import {
  removeFarmCoverPhoto,
  uploadFarmCoverPhoto,
} from '../farmCoverService';
import { invalidateFarmPassportCache } from './farmPassportCache';
import { checkIsOnline } from './syncService';
import type { AuthSession } from '../../types';
import type { FarmRecord } from '../../types/location';

const MAX_RETRIES = 6;
const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 300_000;
const DEFAULT_FARM_CACHE_PREFIX = '@krishiguard/default_farm_id:';

export interface OutboxSyncSummary {
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
}

export async function getOutboxSyncSummary(userId: string): Promise<OutboxSyncSummary> {
  if (!userId) return { pendingCount: 0, failedCount: 0, conflictCount: 0 };
  const entries = await listUserOutboxEntries(userId);
  let pendingCount = 0;
  let failedCount = 0;
  let conflictCount = 0;
  for (const e of entries) {
    if (e.status === 'conflict') conflictCount += 1;
    else if (e.status === 'failed') failedCount += 1;
    else pendingCount += 1;
  }
  return { pendingCount, failedCount, conflictCount };
}

export async function enqueueFarmOperation(params: {
  userId: string;
  farmId: string;
  opType: FarmOutboxOpType;
  payload: unknown;
  idempotencyKey?: string;
  expectedUpdatedAt?: string | null;
  dependsOnFarmId?: string | null;
  optimisticFarm?: FarmRecord | null;
}): Promise<FarmOutboxEntry> {
  const entry: FarmOutboxEntry = {
    opId: `op-${params.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId: params.userId,
    farmId: params.farmId,
    opType: params.opType,
    payload: JSON.stringify(params.payload ?? {}),
    idempotencyKey:
      params.idempotencyKey ||
      `idem-${params.opType}-${params.farmId}-${Date.now()}`,
    expectedUpdatedAt: params.expectedUpdatedAt ?? null,
    dependsOnFarmId: params.dependsOnFarmId ?? null,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    nextRetryAt: null,
    status: 'pending',
    lastError: null,
  };

  await saveLocalFarmAndEnqueueOp({
    userId: params.userId,
    farm: params.optimisticFarm ?? null,
    isPending: Boolean(params.optimisticFarm),
    entry,
  });

  return entry;
}

/**
 * Converts a local image URI into a persistent data URL stored inside the
 * durable SQLite outbox row so it survives app restarts & cache clears.
 */
export async function readImageAsPersistentDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:image/')) return uri;
  const res = await fetch(uri);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to encode image'));
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

let flushInFlight: Promise<{ authExpired: boolean }> | null = null;

export function computeNextBackoffIso(retryCount: number): string {
  const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, retryCount));
  return new Date(Date.now() + delay).toISOString();
}

export async function flushFarmOutbox(
  session: AuthSession | null,
  options?: { force?: boolean }
): Promise<{ authExpired: boolean }> {
  if (!session?.token || !session.user?.id) {
    return { authExpired: false };
  }
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    const online = await checkIsOnline();
    if (!online) return { authExpired: false };

    const userId = session.user.id;
    const allEntries = await listUserOutboxEntries(userId);
    // Process structured operations before media uploads
    const sorted = [...allEntries].sort((a, b) => {
      const aMedia = a.opType === 'upload_cover_photo' ? 1 : 0;
      const bMedia = b.opType === 'upload_cover_photo' ? 1 : 0;
      if (aMedia !== bMedia) return aMedia - bMedia;
      return a.createdAt.localeCompare(b.createdAt);
    });

    const tempIdMap = new Map<string, string>();
    const tempPlotIdMap = new Map<string, string>();
    const nowMs = Date.now();

    for (const rawEntry of sorted) {
      if (rawEntry.status === 'conflict' || rawEntry.status === 'failed') continue;
      if (!options?.force && rawEntry.nextRetryAt) {
        const nextMs = Date.parse(rawEntry.nextRetryAt);
        if (Number.isFinite(nextMs) && nextMs > nowMs) continue;
      }

      const resolvedFarmId = tempIdMap.get(rawEntry.farmId) || rawEntry.farmId;
      const parsedPayload = JSON.parse(rawEntry.payload || '{}');

      try {
        if (rawEntry.opType === 'create_farm') {
          const res = await createAdditionalFarm(session, {
            ...parsedPayload,
            idempotencyKey: rawEntry.idempotencyKey,
          });
          if (res.ok && res.data) {
            tempIdMap.set(rawEntry.farmId, res.data.farmId);
            await reconcileTempFarmIdInDb({
              userId,
              tempFarmId: rawEntry.farmId,
              serverFarm: res.data,
            });
            const defaultKey = `${DEFAULT_FARM_CACHE_PREFIX}${userId}`;
            const curDefault = await AsyncStorage.getItem(defaultKey);
            if (curDefault === rawEntry.farmId) {
              await AsyncStorage.setItem(defaultKey, res.data.farmId);
            }
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'create_failed');
        }

        if (rawEntry.opType === 'update_farm') {
          const res = await updateFarmPartial(session, resolvedFarmId, parsedPayload);
          if (res.ok) {
            await invalidateFarmPassportCache(userId, resolvedFarmId);
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.conflict || res.allocationConflict || res.archivedConflict) {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: res.allocationConflict
                ? 'farm_area_below_allocated_plots'
                : res.archivedConflict
                ? 'archived_farm'
                : 'edit_conflict',
            });
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'update_failed');
        }

        if (rawEntry.opType === 'set_default_farm') {
          const res = await setDefaultFarmApi(session, resolvedFarmId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'default_failed');
        }

        if (rawEntry.opType === 'archive_farm') {
          const res = await archiveFarmApi(session, resolvedFarmId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.activeCultivationConflict) {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: 'active_cultivation_exists',
            });
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'archive_failed');
        }

        if (rawEntry.opType === 'restore_farm') {
          const res = await restoreFarmApi(session, resolvedFarmId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'restore_failed');
        }

        if (rawEntry.opType === 'upload_cover_photo') {
          const res = await uploadFarmCoverPhoto(
            session,
            resolvedFarmId,
            parsedPayload.dataUrl || parsedPayload.uri
          );
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'unauthorized') return { authExpired: true };
          if (res.errorCode === 'too_large') {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'failed',
              lastError: 'too_large',
            });
            continue;
          }
          throw new Error(res.errorCode || 'cover_upload_failed');
        }

        if (rawEntry.opType === 'remove_cover_photo') {
          const res = await removeFarmCoverPhoto(session, resolvedFarmId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'unauthorized') return { authExpired: true };
          throw new Error(res.errorCode || 'cover_remove_failed');
        }

        if (rawEntry.opType === 'create_plot') {
          const clientPlotId = String(parsedPayload.plotId || '');
          const res = await createPlotApi(session, resolvedFarmId, {
            ...parsedPayload,
            idempotencyKey: rawEntry.idempotencyKey,
          });
          if (res.ok && res.data) {
            if (clientPlotId) tempPlotIdMap.set(clientPlotId, res.data.plotId);
            await reconcileTempPlotIdInDb({
              userId,
              farmId: resolvedFarmId,
              tempPlotId: clientPlotId,
              serverPlot: res.data,
            });
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          if (res.errorCode === 'exceeds_farm_area') {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: 'exceeds_farm_area',
            });
            continue;
          }
          throw new Error(res.errorCode || 'create_plot_failed');
        }

        if (rawEntry.opType === 'update_plot') {
          const rawPlotId = String(parsedPayload.plotId || '');
          const resolvedPlotId = tempPlotIdMap.get(rawPlotId) || rawPlotId;
          const res = await updatePlotApi(session, resolvedFarmId, resolvedPlotId, parsedPayload);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          if (res.errorCode === 'edit_conflict' || res.errorCode === 'exceeds_farm_area') {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: res.errorCode,
            });
            continue;
          }
          throw new Error(res.errorCode || 'update_plot_failed');
        }

        if (rawEntry.opType === 'archive_plot') {
          const rawPlotId = String(parsedPayload.plotId || '');
          const resolvedPlotId = tempPlotIdMap.get(rawPlotId) || rawPlotId;
          const res = await archivePlotApi(session, resolvedFarmId, resolvedPlotId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          throw new Error(res.errorCode || 'archive_plot_failed');
        }

        if (rawEntry.opType === 'restore_plot') {
          const rawPlotId = String(parsedPayload.plotId || '');
          const resolvedPlotId = tempPlotIdMap.get(rawPlotId) || rawPlotId;
          const res = await restorePlotApi(session, resolvedFarmId, resolvedPlotId);
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.errorCode === 'session_expired') return { authExpired: true };
          if (res.errorCode === 'exceeds_farm_area') {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: 'exceeds_farm_area',
            });
            continue;
          }
          throw new Error(res.errorCode || 'restore_plot_failed');
        }

        if (rawEntry.opType === 'module_request') {
          const targetPath = String(parsedPayload.path || '').replace(
            rawEntry.farmId,
            resolvedFarmId
          );
          if (parsedPayload.isDiaryPhoto && parsedPayload.dataUrl) {
            const blobRes = await fetch(String(parsedPayload.dataUrl));
            const blob = await blobRes.blob();
            const ext = blob.type.includes('png')
              ? 'png'
              : blob.type.includes('webp')
              ? 'webp'
              : 'jpg';
            const fd = new FormData();
            fd.append('photo', blob, `diary-photo.${ext}`);
            const uploadRes = await fetch(`${API_BASE_URL}${targetPath}`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${session.token}` },
              body: fd,
            });
            if (uploadRes.ok) {
              await removeOutboxEntry(userId, rawEntry.opId);
              continue;
            }
            if (uploadRes.status === 401) return { authExpired: true };
            if (uploadRes.status >= 400 && uploadRes.status < 500) {
              await updateOutboxEntry({
                ...rawEntry,
                status: 'failed',
                lastError: `http_${uploadRes.status}`,
              });
              continue;
            }
            throw new Error(`http_${uploadRes.status}`);
          }
          const bodyObj =
            typeof parsedPayload.body === 'string'
              ? JSON.parse(parsedPayload.body)
              : parsedPayload.body;
          const res = await apiRequest(targetPath, {
            method: parsedPayload.method || 'POST',
            token: session.token,
            body: bodyObj,
          });
          if (res.ok) {
            await removeOutboxEntry(userId, rawEntry.opId);
            continue;
          }
          if (res.status === 401) return { authExpired: true };
          if (res.status === 409) {
            await updateOutboxEntry({
              ...rawEntry,
              status: 'conflict',
              lastError: res.message || 'conflict',
            });
            continue;
          }
          throw new Error(res.message || 'module_sync_failed');
        }
      } catch (err) {
        const nextRetry = rawEntry.retryCount + 1;
        await updateOutboxEntry({
          ...rawEntry,
          retryCount: nextRetry,
          nextRetryAt:
            nextRetry >= MAX_RETRIES ? null : computeNextBackoffIso(rawEntry.retryCount),
          status: nextRetry >= MAX_RETRIES ? 'failed' : 'pending',
          lastError: err instanceof Error ? err.message : 'sync_error',
        });
      }
    }

    return { authExpired: false };
  })();

  try {
    return await flushInFlight;
  } finally {
    flushInFlight = null;
  }
}
