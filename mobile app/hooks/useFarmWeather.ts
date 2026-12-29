import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useOnboarding } from '../context/OnboardingContext';
import { useFarm } from '../context/FarmContext';
import {
  getCachedFarmWeather,
  isWeatherSnapshotStale,
  saveCachedFarmWeather,
} from '../services/weather/weatherCache';
import {
  fetchFarmWeatherLive,
  WEATHER_REFRESH_INTERVAL_MINUTES,
} from '../services/weather/weatherService';
import {
  checkIsOnline,
  computeSyncStatus,
  registerBackgroundWeatherSync,
  subscribeNetworkChanges,
} from '../services/sync/syncService';
import type { FarmRecord } from '../types/location';
import type { FarmWeatherSnapshot, SyncStatus } from '../types/weather';

export type WeatherErrorType =
  | 'no_farm'
  | 'no_coords'
  | 'offline_no_cache'
  | 'unavailable'
  | null;

function hasValidCoordinates(farm: FarmRecord | null): boolean {
  return Boolean(
    farm &&
      typeof farm.latitude === 'number' &&
      Number.isFinite(farm.latitude) &&
      typeof farm.longitude === 'number' &&
      Number.isFinite(farm.longitude)
  );
}

export function useFarmWeather() {
  const { session } = useAuth();
  const { completedSteps } = useOnboarding();
  const {
    farms,
    activeFarm,
    activeFarmId,
    isLoadingFarms,
    syncSummary,
    selectFarm: contextSelectFarm,
    updateFarmInState,
    refreshFarms,
  } = useFarm();

  const [weather, setWeather] = useState<FarmWeatherSnapshot | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncFailed, setLastSyncFailed] = useState<boolean>(false);
  const [errorType, setErrorType] = useState<WeatherErrorType>(null);

  const selectedFarmIdRef = useRef<string | null>(activeFarmId);
  selectedFarmIdRef.current = activeFarmId;

  const loadFarmWeather = useCallback(
    async (farm: FarmRecord | null, options?: { forceLive?: boolean }) => {
      if (!farm) {
        setWeather(null);
        setErrorType('no_farm');
        return;
      }

      const targetFarmId = farm.farmId;

      if (!hasValidCoordinates(farm)) {
        setWeather(null);
        setErrorType('no_coords');
        return;
      }

      const cached = await getCachedFarmWeather(targetFarmId);
      if (selectedFarmIdRef.current && selectedFarmIdRef.current !== targetFarmId) {
        return;
      }

      if (cached) {
        setWeather(cached);
        setErrorType(null);
      }

      const online = await checkIsOnline();
      setIsOnline(online);

      const stale = isWeatherSnapshotStale(cached, WEATHER_REFRESH_INTERVAL_MINUTES);
      const shouldFetch = Boolean(options?.forceLive || !cached || stale);

      if (!online) {
        if (!cached) {
          setWeather(null);
          setErrorType('offline_no_cache');
        }
        return;
      }

      if (!shouldFetch) {
        return;
      }

      setIsRefreshing(true);
      setLastSyncFailed(false);

      try {
        const live = await fetchFarmWeatherLive(session, farm);
        if (selectedFarmIdRef.current && selectedFarmIdRef.current !== targetFarmId) {
          return;
        }

        if (live) {
          await saveCachedFarmWeather(live);
          setWeather(live);
          setErrorType(null);
          setLastSyncFailed(false);

          if (
            live.elevationMeters !== null &&
            farm.elevationMeters !== live.elevationMeters
          ) {
            updateFarmInState({ ...farm, elevationMeters: live.elevationMeters });
          }
        } else {
          setLastSyncFailed(true);
          if (!cached) {
            setErrorType('unavailable');
          }
        }
      } catch {
        setLastSyncFailed(true);
        if (!cached) {
          setErrorType('unavailable');
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [session, updateFarmInState]
  );

  useEffect(() => {
    registerBackgroundWeatherSync().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLoadingFarms) {
      loadFarmWeather(activeFarm);
    }
  }, [activeFarm, isLoadingFarms, loadFarmWeather]);

  useEffect(() => {
    const unsubscribeNet = subscribeNetworkChanges((online) => {
      setIsOnline(online);
      if (online && activeFarm) {
        loadFarmWeather(activeFarm);
      }
    });

    const appStateSub = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active' && activeFarm) {
          loadFarmWeather(activeFarm);
        }
      }
    );

    return () => {
      unsubscribeNet();
      appStateSub.remove();
    };
  }, [activeFarm, loadFarmWeather]);

  const selectFarm = useCallback(
    (farmId: string) => {
      selectedFarmIdRef.current = farmId;
      contextSelectFarm(farmId);
      setWeather(null);
      setErrorType(null);
    },
    [contextSelectFarm]
  );

  const refreshWeather = useCallback(
    async (forceLive = true) => {
      await refreshFarms();
      await loadFarmWeather(activeFarm, { forceLive });
    },
    [activeFarm, loadFarmWeather, refreshFarms]
  );

  const syncStatus: SyncStatus = useMemo(() => {
    if (syncSummary.conflictCount > 0) {
      return 'conflict';
    }
    return computeSyncStatus({
      isOnline,
      isSyncing: isRefreshing || isLoadingFarms,
      hasPendingDrafts: syncSummary.pendingCount > 0,
      lastSyncFailed: lastSyncFailed || syncSummary.failedCount > 0,
      hasSyncedData: Boolean(weather) || completedSteps.length > 0 || farms.length > 0,
    });
  }, [
    completedSteps.length,
    farms.length,
    isLoadingFarms,
    isOnline,
    isRefreshing,
    lastSyncFailed,
    syncSummary.conflictCount,
    syncSummary.failedCount,
    syncSummary.pendingCount,
    weather,
  ]);

  return {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    weather,
    syncStatus,
    isOnline,
    isLoadingFarms,
    isRefreshing,
    errorType,
    refreshWeather,
  };
}
