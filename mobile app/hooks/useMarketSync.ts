import { useCallback, useEffect, useState } from 'react';
import {
  startMarketSyncCoordinator,
  subscribeMarketSyncStatus,
  triggerMarketSyncNow,
} from '../services/market/marketSyncCoordinator';
import type { MarketSyncStatusSnapshot } from '../types/market';

const INITIAL_STATUS: MarketSyncStatusSnapshot = {
  status: 'idle',
  lastAttemptedSync: null,
  lastSuccessfulSync: null,
  latestSourceMarketDate: null,
  publishedSnapshotId: null,
  recordsDownloaded: 0,
  recordsChanged: 0,
  hasCache: false,
  lastError: null,
  nextEligibleRefreshTime: null,
};

export function useMarketSync() {
  const [syncSnapshot, setSyncSnapshot] = useState<MarketSyncStatusSnapshot>(INITIAL_STATUS);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  useEffect(() => {
    startMarketSyncCoordinator();
    const unsub = subscribeMarketSyncStatus((next) => {
      setSyncSnapshot(next);
    });
    return unsub;
  }, []);

  const refreshMarket = useCallback(async (force = true) => {
    setIsManualRefreshing(true);
    try {
      return await triggerMarketSyncNow({ force });
    } finally {
      setIsManualRefreshing(false);
    }
  }, []);

  return {
    syncSnapshot,
    isManualRefreshing,
    refreshMarket,
  };
}
