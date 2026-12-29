import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { useOnboarding } from './OnboardingContext';
import {
  archiveFarmApi,
  listArchivedFarmsApi,
  listUserFarms,
  restoreFarmApi,
  setDefaultFarmApi,
} from '../services/farmService';
import {
  getLocalFarms,
  replaceSyncedLocalFarms,
} from '../services/sync/farmSyncDb';
import {
  enqueueFarmOperation,
  flushFarmOutbox,
  getOutboxSyncSummary,
  type OutboxSyncSummary,
} from '../services/sync/farmOutboxService';
import { checkIsOnline, subscribeNetworkChanges } from '../services/sync/syncService';
import {
  flushPendingFarmPreferences,
  resolveInitialFarm,
  updateLastActiveFarm,
} from '../services/farmPreferencesService';
import { flushPendingNotificationSync } from '../services/notificationService';
import { synchronizePendingUnitsFormatPreferences } from '../services/unitsFormatService';
import type { FarmRecord } from '../types/location';

const DEFAULT_FARM_CACHE_PREFIX = '@krishiguard/default_farm_id:';

interface FarmContextValue {
  farms: FarmRecord[];
  archivedFarms: FarmRecord[];
  activeFarmId: string | null;
  activeFarm: FarmRecord | null;
  defaultFarmId: string | null;
  isLoadingFarms: boolean;
  farmsError: boolean;
  isFromCache: boolean;
  isOnline: boolean;
  syncSummary: OutboxSyncSummary;
  selectFarm: (farmId: string) => void;
  setDefaultFarm: (
    farmId: string
  ) => Promise<{ ok: boolean; pendingSync?: boolean; errorType?: 'server_error' }>;
  loadArchivedFarms: () => Promise<void>;
  archiveFarm: (
    farmId: string
  ) => Promise<{
    ok: boolean;
    pendingSync?: boolean;
    errorType?: 'offline' | 'active_cultivation' | 'server_error';
  }>;
  restoreFarm: (
    farmId: string
  ) => Promise<{ ok: boolean; pendingSync?: boolean; errorType?: 'server_error' }>;
  updateFarmInState: (updated: FarmRecord) => void;
  refreshFarms: (options?: { forceSync?: boolean }) => Promise<void>;
}

const FarmContext = createContext<FarmContextValue | undefined>(undefined);

function resolveInitialFarmId(params: {
  currentSelected: string | null;
  defaultFarmId: string | null;
  onboardingFarmId: string | null;
  farms: FarmRecord[];
}): string | null {
  const nonArchived = params.farms.filter((f) => f.cultivationStatus !== 'archived');
  if (nonArchived.length === 0) return null;

  if (
    params.currentSelected &&
    nonArchived.some((f) => f.farmId === params.currentSelected)
  ) {
    return params.currentSelected;
  }

  if (
    params.defaultFarmId &&
    nonArchived.some((f) => f.farmId === params.defaultFarmId)
  ) {
    return params.defaultFarmId;
  }
  if (
    params.onboardingFarmId &&
    nonArchived.some((f) => f.farmId === params.onboardingFarmId)
  ) {
    return params.onboardingFarmId;
  }
  return nonArchived[0].farmId;
}

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const { session, isAuthenticated, refreshProfile } = useAuth();
  const { activeFarmId: onboardingFarmId } = useOnboarding();

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [archivedFarms, setArchivedFarms] = useState<FarmRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [defaultFarmId, setDefaultFarmId] = useState<string | null>(null);
  const [isLoadingFarms, setIsLoadingFarms] = useState<boolean>(false);
  const [farmsError, setFarmsError] = useState<boolean>(false);
  const [isFromCache, setIsFromCache] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [syncSummary, setSyncSummary] = useState<OutboxSyncSummary>({
    pendingCount: 0,
    failedCount: 0,
    conflictCount: 0,
  });

  const userId = session?.user?.id || null;
  const serverDefaultFarmId = session?.user?.defaultFarmId ?? null;
  const prevUserIdRef = useRef<string | null>(null);
  const requestSeqRef = useRef<number>(0);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const lastRefreshAtRef = useRef<number>(0);

  const refreshSyncSummary = useCallback(async () => {
    if (!userId) {
      setSyncSummary({ pendingCount: 0, failedCount: 0, conflictCount: 0 });
      return;
    }
    const summary = await getOutboxSyncSummary(userId);
    setSyncSummary(summary);
  }, [userId]);

  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      setSelectedFarmId(null);
      setDefaultFarmId(serverDefaultFarmId);
    } else if (serverDefaultFarmId !== undefined && serverDefaultFarmId !== null) {
      setDefaultFarmId(serverDefaultFarmId);
    }
  }, [serverDefaultFarmId, userId]);

  const refreshFarms = useCallback(
    async (options?: { forceSync?: boolean }) => {
      if (!isAuthenticated || !session?.token || !userId) {
        setFarms([]);
        setSelectedFarmId(null);
        setDefaultFarmId(null);
        setIsLoadingFarms(false);
        setFarmsError(false);
        setIsFromCache(false);
        setSyncSummary({ pendingCount: 0, failedCount: 0, conflictCount: 0 });
        return;
      }

      if (!options?.forceSync) {
        if (inFlightRefreshRef.current) {
          return inFlightRefreshRef.current;
        }
        if (lastRefreshAtRef.current > 0 && Date.now() - lastRefreshAtRef.current < 5000) {
          return;
        }
      }

      const reqId = ++requestSeqRef.current;
      setIsLoadingFarms(true);
      setFarmsError(false);

      const defaultKey = `${DEFAULT_FARM_CACHE_PREFIX}${userId}`;

      const run = (async () => {
        try {
          const [cachedDefault, localRows] = await Promise.all([
          serverDefaultFarmId
            ? Promise.resolve(serverDefaultFarmId)
            : AsyncStorage.getItem(defaultKey),
          getLocalFarms(userId),
        ]);
        if (reqId !== requestSeqRef.current) return;

        if (cachedDefault) {
          setDefaultFarmId(cachedDefault);
        }
        if (localRows.length > 0) {
          setFarms(localRows);
          setSelectedFarmId((current) =>
            resolveInitialFarmId({
              currentSelected: current,
              defaultFarmId: cachedDefault,
              onboardingFarmId,
              farms: localRows,
            })
          );
        }

        const online = await checkIsOnline();
        if (reqId !== requestSeqRef.current) return;
        setIsOnline(online);

        if (!online) {
          setIsFromCache(localRows.length > 0);
          await refreshSyncSummary();
          return;
        }

        await flushFarmOutbox(session, { force: options?.forceSync });
        await flushPendingFarmPreferences(session).catch(() => {});
        await flushPendingNotificationSync(session).catch(() => {});
        await synchronizePendingUnitsFormatPreferences(session).catch(() => {});
        if (reqId !== requestSeqRef.current) return;

        const [res, initialRes] = await Promise.all([
          listUserFarms(session),
          resolveInitialFarm(session).catch(() => null),
        ]);
        if (reqId !== requestSeqRef.current) return;

        if (res.ok && res.data) {
          await replaceSyncedLocalFarms(userId, res.data);
          const mergedLocal = await getLocalFarms(userId);
          const finalList = mergedLocal.length > 0 ? mergedLocal : res.data;
          setFarms(finalList);
          setIsFromCache(false);
          setFarmsError(false);
          const effectiveDefault = initialRes?.defaultFarmId ?? cachedDefault;
          if (effectiveDefault) {
            setDefaultFarmId(effectiveDefault);
            await AsyncStorage.setItem(defaultKey, effectiveDefault).catch(() => {});
          }
          setSelectedFarmId((current) => {
            if (current && finalList.some((f) => f.cultivationStatus !== 'archived' && f.farmId === current)) {
              return current;
            }
            if (
              initialRes?.initialFarmId &&
              finalList.some((f) => f.cultivationStatus !== 'archived' && f.farmId === initialRes.initialFarmId)
            ) {
              return initialRes.initialFarmId;
            }
            return resolveInitialFarmId({
              currentSelected: current,
              defaultFarmId: effectiveDefault,
              onboardingFarmId,
              farms: finalList,
            });
          });
        } else {
          setFarmsError(true);
          if (localRows.length > 0) {
            setIsFromCache(true);
          }
        }
        await refreshSyncSummary();
      } catch {
        if (reqId === requestSeqRef.current) {
          setFarmsError(true);
        }
        } finally {
          if (reqId === requestSeqRef.current) {
            setIsLoadingFarms(false);
          }
          lastRefreshAtRef.current = Date.now();
          inFlightRefreshRef.current = null;
        }
      })();

      inFlightRefreshRef.current = run;
      return run;
    },
    [
      isAuthenticated,
      onboardingFarmId,
      refreshSyncSummary,
      serverDefaultFarmId,
      session,
      userId,
    ]
  );

  useEffect(() => {
    refreshFarms();
  }, [refreshFarms]);

  useEffect(() => {
    const unsubscribe = subscribeNetworkChanges((online) => {
      setIsOnline(online);
      if (online && isAuthenticated) {
        refreshFarms({ forceSync: true });
      }
    });

    const appSub = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active' && isAuthenticated) {
          refreshFarms();
        }
      }
    );

    return () => {
      unsubscribe();
      appSub.remove();
    };
  }, [isAuthenticated, refreshFarms]);

  const activeFarm = useMemo(() => {
    const valid = farms.filter((f) => f.cultivationStatus !== 'archived');
    if (!valid.length) return null;
    if (selectedFarmId) {
      const matched = valid.find((f) => f.farmId === selectedFarmId);
      if (matched) return matched;
    }
    return valid[0] || null;
  }, [farms, selectedFarmId]);

  const selectFarm = useCallback(
    (farmId: string) => {
      setSelectedFarmId(farmId);
      if (session && farmId) {
        updateLastActiveFarm(session, farmId).catch(() => {});
      }
    },
    [session]
  );

  const setDefaultFarm = useCallback(
    async (
      farmId: string
    ): Promise<{ ok: boolean; pendingSync?: boolean; errorType?: 'server_error' }> => {
      if (!session || !userId) {
        return { ok: false, errorType: 'server_error' };
      }

      const online = await checkIsOnline();
      if (!online) {
        await enqueueFarmOperation({
          userId,
          farmId,
          opType: 'set_default_farm',
          payload: { farmId },
          dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
        });
        setDefaultFarmId(farmId);
        await AsyncStorage.setItem(`${DEFAULT_FARM_CACHE_PREFIX}${userId}`, farmId).catch(
          () => {}
        );
        await refreshSyncSummary();
        return { ok: true, pendingSync: true };
      }

      const res = await setDefaultFarmApi(session, farmId);
      if (!res.ok || !res.data) {
        return { ok: false, errorType: 'server_error' };
      }

      setDefaultFarmId(res.data.defaultFarmId);
      await AsyncStorage.setItem(
        `${DEFAULT_FARM_CACHE_PREFIX}${userId}`,
        res.data.defaultFarmId
      ).catch(() => {});
      refreshProfile().catch(() => {});
      return { ok: true };
    },
    [refreshProfile, refreshSyncSummary, session, userId]
  );

  const loadArchivedFarms = useCallback(async () => {
    if (!session || !isAuthenticated) return;
    const online = await checkIsOnline();
    if (!online) return;
    const res = await listArchivedFarmsApi(session);
    if (res.ok && res.data) {
      setArchivedFarms(res.data);
    }
  }, [isAuthenticated, session]);

  const archiveFarm = useCallback(
    async (
      farmId: string
    ): Promise<{
      ok: boolean;
      pendingSync?: boolean;
      errorType?: 'offline' | 'active_cultivation' | 'server_error';
    }> => {
      if (!session || !userId) return { ok: false, errorType: 'server_error' };
      const online = await checkIsOnline();
      if (!online) {
        // Offline archive is queued as pending server validation; do not hide/delete before confirmation.
        await enqueueFarmOperation({
          userId,
          farmId,
          opType: 'archive_farm',
          payload: { farmId },
          dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
        });
        await refreshSyncSummary();
        return { ok: true, pendingSync: true };
      }

      const res = await archiveFarmApi(session, farmId);
      if (!res.ok || !res.data) {
        if (res.activeCultivationConflict) {
          return { ok: false, errorType: 'active_cultivation' };
        }
        return { ok: false, errorType: 'server_error' };
      }

      const remaining = farms.filter((f) => f.farmId !== farmId);
      setFarms(remaining);
      setArchivedFarms((prev) => [
        res.data!.farm,
        ...prev.filter((f) => f.farmId !== farmId),
      ]);

      const nextDefault =
        defaultFarmId === farmId
          ? res.data.fallbackDefaultFarmId ?? remaining[0]?.farmId ?? null
          : defaultFarmId;
      setDefaultFarmId(nextDefault);

      if (selectedFarmId === farmId) {
        setSelectedFarmId(
          resolveInitialFarmId({
            currentSelected: null,
            defaultFarmId: nextDefault,
            onboardingFarmId,
            farms: remaining,
          })
        );
      }

      await replaceSyncedLocalFarms(userId, remaining);
      refreshProfile().catch(() => {});
      return { ok: true };
    },
    [
      defaultFarmId,
      farms,
      onboardingFarmId,
      refreshProfile,
      refreshSyncSummary,
      selectedFarmId,
      session,
      userId,
    ]
  );

  const restoreFarm = useCallback(
    async (
      farmId: string
    ): Promise<{ ok: boolean; pendingSync?: boolean; errorType?: 'server_error' }> => {
      if (!session || !userId) return { ok: false, errorType: 'server_error' };
      const online = await checkIsOnline();
      if (!online) {
        await enqueueFarmOperation({
          userId,
          farmId,
          opType: 'restore_farm',
          payload: { farmId },
        });
        await refreshSyncSummary();
        return { ok: true, pendingSync: true };
      }

      const res = await restoreFarmApi(session, farmId);
      if (!res.ok || !res.data) {
        return { ok: false, errorType: 'server_error' };
      }

      setArchivedFarms((prev) => prev.filter((f) => f.farmId !== farmId));
      await refreshFarms();
      return { ok: true };
    },
    [refreshFarms, refreshSyncSummary, session, userId]
  );

  const updateFarmInState = useCallback((updated: FarmRecord) => {
    setFarms((prev) =>
      prev.map((item) => (item.farmId === updated.farmId ? updated : item))
    );
  }, []);

  const value = useMemo<FarmContextValue>(
    () => ({
      farms,
      archivedFarms,
      activeFarmId: activeFarm?.farmId || null,
      activeFarm,
      defaultFarmId,
      isLoadingFarms,
      farmsError,
      isFromCache,
      isOnline,
      syncSummary,
      selectFarm,
      setDefaultFarm,
      loadArchivedFarms,
      archiveFarm,
      restoreFarm,
      updateFarmInState,
      refreshFarms,
    }),
    [
      activeFarm,
      archiveFarm,
      archivedFarms,
      defaultFarmId,
      farms,
      farmsError,
      isFromCache,
      isLoadingFarms,
      isOnline,
      loadArchivedFarms,
      refreshFarms,
      restoreFarm,
      selectFarm,
      setDefaultFarm,
      syncSummary,
      updateFarmInState,
    ]
  );

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarm(): FarmContextValue {
  const ctx = useContext(FarmContext);
  if (!ctx) {
    throw new Error('useFarm must be used within a FarmProvider');
  }
  return ctx;
}
