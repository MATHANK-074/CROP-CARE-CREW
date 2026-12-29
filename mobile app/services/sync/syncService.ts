import { Platform } from 'react-native';
import * as Network from 'expo-network';
import type { SyncStatus } from '../../types/weather';

import { isDeviceDefinitelyOffline } from '../networkConnectivity';

const WEATHER_BG_TASK = 'KRISHIGUARD_WEATHER_SYNC_TASK';
let bgRegistered = false;

export async function checkIsOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return !isDeviceDefinitelyOffline(state);
  } catch {
    return true;
  }
}

export function subscribeNetworkChanges(
  onStatusChange: (online: boolean) => void
): () => void {
  try {
    const sub = Network.addNetworkStateListener((state) => {
      onStatusChange(!isDeviceDefinitelyOffline(state));
    });
    return () => {
      try {
        sub.remove();
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Registers background weather sync task on native devices when supported.
 * Never promises immediate execution when Android restricts background work.
 */
export async function registerBackgroundWeatherSync(): Promise<void> {
  if (Platform.OS === 'web' || bgRegistered) return;
  bgRegistered = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const TaskManager = require('expo-task-manager') as {
      defineTask?: (name: string, task: () => Promise<void>) => void;
      isTaskDefined?: (name: string) => boolean;
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const BackgroundTask = require('expo-background-task') as {
      registerTaskAsync?: (name: string, opts: { minimumInterval: number }) => Promise<void>;
    };

    if (
      TaskManager?.defineTask &&
      TaskManager?.isTaskDefined &&
      !TaskManager.isTaskDefined(WEATHER_BG_TASK)
    ) {
      TaskManager.defineTask(WEATHER_BG_TASK, async () => {
        // Background wakeup hook; active farm refresh runs on foreground/resume
      });
    }

    if (BackgroundTask?.registerTaskAsync) {
      await BackgroundTask.registerTaskAsync(WEATHER_BG_TASK, {
        minimumInterval: 120,
      }).catch(() => {});
    }
  } catch {
    // Unsupported in Expo Go or restricted runtime
  }
}

/**
 * Computes honest sync status from real network, pending draft, and sync states.
 * Never reports 'all_synced' merely because internet connectivity exists.
 */
export function computeSyncStatus(params: {
  isOnline: boolean;
  isSyncing: boolean;
  hasPendingDrafts: boolean;
  lastSyncFailed: boolean;
  hasSyncedData: boolean;
}): SyncStatus {
  if (!params.isOnline) return 'offline';
  if (params.isSyncing) return 'syncing';
  if (params.hasPendingDrafts) return 'pending_changes';
  if (params.lastSyncFailed) return 'sync_failed';
  if (params.hasSyncedData) return 'all_synced';
  return 'syncing';
}
