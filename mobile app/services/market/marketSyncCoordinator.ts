import { AppState, type AppStateStatus } from 'react-native';
import { checkIsOnline, subscribeNetworkChanges } from '../sync/syncService';
import {
  cancelMarketSync,
  getMarketSyncStatusSnapshot,
  syncMarketData,
  type MarketSyncRunResult,
} from './marketSyncClient';
import type { MarketSyncStatusSnapshot } from '../../types/market';

type Listener = (snapshot: MarketSyncStatusSnapshot) => void;

const listeners = new Set<Listener>();
let initialized = false;
let unsubNetwork: (() => void) | null = null;
let appStateSub: { remove: () => void } | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

async function notifyListeners(isOnline?: boolean): Promise<void> {
  const online = isOnline ?? (await checkIsOnline());
  const snapshot = await getMarketSyncStatusSnapshot({ isOnline: online });
  for (const l of listeners) {
    try {
      l(snapshot);
    } catch {
      // Non-fatal listener failure
    }
  }
}

export async function triggerMarketSyncNow(options?: {
  force?: boolean;
}): Promise<MarketSyncRunResult> {
  const online = await checkIsOnline();
  await notifyListeners(online);
  const res = await syncMarketData({
    force: Boolean(options?.force),
    isOnline: online,
  });
  await notifyListeners(online);
  return res;
}

function scheduleDebouncedSync(delayMs = 1500): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    triggerMarketSyncNow({ force: false }).catch(() => {});
  }, delayMs);
}

/**
 * Registers singleton AppState resume & network reconnect listeners.
 * Safe to call repeatedly; prevents duplicate listener registration.
 */
export function startMarketSyncCoordinator(): () => void {
  if (!initialized) {
    initialized = true;

    unsubNetwork = subscribeNetworkChanges((online) => {
      notifyListeners(online).catch(() => {});
      if (online) {
        scheduleDebouncedSync(1500);
      }
    });

    appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        scheduleDebouncedSync(800);
      }
    });

    // Startup sync check
    scheduleDebouncedSync(1200);
  }

  return () => {
    stopMarketSyncCoordinator();
  };
}

export function stopMarketSyncCoordinator(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (unsubNetwork) {
    unsubNetwork();
    unsubNetwork = null;
  }
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
  cancelMarketSync();
  initialized = false;
}

export function subscribeMarketSyncStatus(listener: Listener): () => void {
  listeners.add(listener);
  notifyListeners().catch(() => {});
  return () => {
    listeners.delete(listener);
  };
}
