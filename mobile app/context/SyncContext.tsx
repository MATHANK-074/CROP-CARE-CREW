import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { useFarm } from './FarmContext';
import { subscribeNetworkChanges } from '../services/sync/syncService';
import {
  retryEligibleFailedOperations,
  runCentralSync,
  type CentralSyncResult,
} from '../services/sync/syncCoordinator';
import { syncBackgroundTaskRegistration } from '../services/sync/backgroundSyncTask';
import {
  DEFAULT_SYNC_PREFERENCES_DRAFT,
  fetchSyncPreferences,
  getCachedSyncPreferences,
  loadReadOnlySyncOverview,
  resetSyncPreferences,
  synchronizePendingSyncPreferences,
  updateSyncPreferences,
  type ReadOnlySyncOverview,
  type SyncPreferencesBundle,
  type SyncPreferencesDraft,
  type UpdateSyncPreferencesResult,
} from '../services/syncSettingsService';

interface SyncContextValue {
  preferences: SyncPreferencesDraft;
  version: number;
  loading: boolean;
  saving: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  overview: ReadOnlySyncOverview;
  refreshSyncState: () => Promise<void>;
  savePreferences: (draft: SyncPreferencesDraft) => Promise<UpdateSyncPreferencesResult>;
  resetPreferences: () => Promise<SyncPreferencesBundle>;
  syncNow: () => Promise<CentralSyncResult>;
  retryOperation: (operationId: string) => Promise<CentralSyncResult>;
  retryAllEligible: () => Promise<CentralSyncResult>;
}

const EMPTY_OVERVIEW: ReadOnlySyncOverview = {
  visualStatus: 'unavailable',
  lastSuccessfulSyncAt: null,
  pendingCount: null,
  syncedLast24hCount: null,
  failedCount: null,
  needsAttentionCount: 0,
  pendingItems: [],
  failedItems: [],
  historyAvailable: true,
  historyItems: [],
};

const SyncContext = createContext<SyncContextValue | undefined>(undefined);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { session, status: authStatus } = useAuth();
  const { farms, isOnline, syncSummary, refreshFarms } = useFarm();

  const [preferences, setPreferences] = useState<SyncPreferencesDraft>({
    ...DEFAULT_SYNC_PREFERENCES_DRAFT,
  });
  const [version, setVersion] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [overview, setOverview] = useState<ReadOnlySyncOverview>(EMPTY_OVERVIEW);

  const activeUserIdRef = useRef<string | null>(null);
  const prevOnlineRef = useRef<boolean>(isOnline);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefsRef = useRef<SyncPreferencesDraft>(preferences);
  prefsRef.current = preferences;

  const applyBundle = useCallback((bundle: SyncPreferencesBundle) => {
    setPreferences({ ...bundle.preferences });
    setVersion(bundle.version);
  }, []);

  const refreshOverview = useCallback(
    async (syncingOverride?: boolean) => {
      const userId = session?.user?.id;
      if (!userId) {
        setOverview(EMPTY_OVERVIEW);
        return;
      }
      const next = await loadReadOnlySyncOverview({
        userId,
        farms,
        isOnline,
        isSyncing: syncingOverride ?? isSyncing,
        syncSummary,
      });
      if (activeUserIdRef.current === userId) {
        setOverview(next);
      }
    },
    [farms, isOnline, isSyncing, session?.user?.id, syncSummary]
  );

  const refreshSyncState = useCallback(async () => {
    if (!session?.token || !session.user?.id) return;
    const userId = session.user.id;
    setLoading(true);
    try {
      const synced = await synchronizePendingSyncPreferences(session).catch(() => null);
      if (synced && activeUserIdRef.current === userId) {
        applyBundle(synced);
      } else {
        const fetched = await fetchSyncPreferences(session);
        if (activeUserIdRef.current === userId) {
          applyBundle(fetched);
        }
      }
      await refreshOverview();
    } catch {
      await refreshOverview();
    } finally {
      if (activeUserIdRef.current === userId) {
        setLoading(false);
      }
    }
  }, [applyBundle, refreshOverview, session]);

  useEffect(() => {
    const userId = session?.user?.id || null;
    if (authStatus === 'unauthenticated' || !userId || !session?.token) {
      activeUserIdRef.current = null;
      setPreferences({ ...DEFAULT_SYNC_PREFERENCES_DRAFT });
      setVersion(1);
      setOverview(EMPTY_OVERVIEW);
      setIsSyncing(false);
      setLoading(false);
      void syncBackgroundTaskRegistration({
        authenticated: false,
        automaticSyncEnabled: false,
        backgroundSyncEnabled: false,
        preferredSyncIntervalMinutes: 15,
      });
      return;
    }

    if (activeUserIdRef.current !== userId) {
      activeUserIdRef.current = userId;
      getCachedSyncPreferences(userId)
        .then((cached) => {
          if (activeUserIdRef.current !== userId) return;
          if (cached) applyBundle(cached);
        })
        .catch(() => {});
    }

    void refreshSyncState();
  }, [applyBundle, authStatus, refreshSyncState, session?.token, session?.user?.id]);

  useEffect(() => {
    void refreshOverview();
  }, [refreshOverview]);

  useEffect(() => {
    const authenticated = Boolean(session?.token && session.user?.id);
    void syncBackgroundTaskRegistration({
      authenticated,
      automaticSyncEnabled: preferences.automaticSyncEnabled,
      backgroundSyncEnabled: preferences.backgroundSyncEnabled,
      preferredSyncIntervalMinutes: preferences.preferredSyncIntervalMinutes,
    });
  }, [
    preferences.automaticSyncEnabled,
    preferences.backgroundSyncEnabled,
    preferences.preferredSyncIntervalMinutes,
    session?.token,
    session?.user?.id,
  ]);

  const executeCoordinator = useCallback(
    async (
      trigger: 'manual' | 'automatic' | 'reconnection' | 'background',
      force = false
    ): Promise<CentralSyncResult> => {
      setIsSyncing(true);
      try {
        const result = await runCentralSync({
          session,
          farms,
          preferences: prefsRef.current,
          trigger,
          force,
        });
        if (!result.skippedByPolicy && !result.offline && !result.alreadyRunning) {
          await refreshFarms().catch(() => {});
        }
        return result;
      } finally {
        setIsSyncing(false);
        await refreshOverview(false);
      }
    },
    [farms, refreshFarms, refreshOverview, session]
  );

  // Debounced network reconnection trigger
  useEffect(() => {
    const unsubscribe = subscribeNetworkChanges((onlineNow) => {
      const wasOffline = !prevOnlineRef.current;
      prevOnlineRef.current = onlineNow;
      if (onlineNow && wasOffline && session?.token && session.user?.id) {
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          void executeCoordinator('reconnection');
        }, 1500);
      }
    });
    return () => {
      unsubscribe();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [executeCoordinator, session?.token, session?.user?.id]);

  // Foreground resume trigger
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && session?.token && session.user?.id) {
        void executeCoordinator('automatic');
      }
    });
    return () => {
      sub.remove();
    };
  }, [executeCoordinator, session?.token, session?.user?.id]);

  const savePreferences = useCallback(
    async (draft: SyncPreferencesDraft): Promise<UpdateSyncPreferencesResult> => {
      if (!session?.token || !session.user?.id) {
        throw new Error('Authentication required');
      }
      setSaving(true);
      try {
        const result = await updateSyncPreferences(session, draft, version);
        applyBundle(result.bundle);
        await refreshOverview();
        return result;
      } finally {
        setSaving(false);
      }
    },
    [applyBundle, refreshOverview, session, version]
  );

  const resetPreferences = useCallback(async (): Promise<SyncPreferencesBundle> => {
    if (!session?.token || !session.user?.id) {
      throw new Error('Authentication required');
    }
    setSaving(true);
    try {
      const bundle = await resetSyncPreferences(session);
      applyBundle(bundle);
      await refreshOverview();
      return bundle;
    } finally {
      setSaving(false);
    }
  }, [applyBundle, refreshOverview, session]);

  const syncNow = useCallback(
    () => executeCoordinator('manual', true),
    [executeCoordinator]
  );

  const retryOperation = useCallback(
    async (operationId: string): Promise<CentralSyncResult> => {
      setIsSyncing(true);
      try {
        const res = await retryEligibleFailedOperations({
          session,
          farms,
          preferences: prefsRef.current,
          targetOperationId: operationId,
        });
        await refreshFarms().catch(() => {});
        return res;
      } finally {
        setIsSyncing(false);
        await refreshOverview(false);
      }
    },
    [farms, refreshFarms, refreshOverview, session]
  );

  const retryAllEligible = useCallback(async (): Promise<CentralSyncResult> => {
    setIsSyncing(true);
    try {
      const res = await retryEligibleFailedOperations({
        session,
        farms,
        preferences: prefsRef.current,
      });
      await refreshFarms().catch(() => {});
      return res;
    } finally {
      setIsSyncing(false);
      await refreshOverview(false);
    }
  }, [farms, refreshFarms, refreshOverview, session]);

  const value = useMemo<SyncContextValue>(
    () => ({
      preferences,
      version,
      loading,
      saving,
      isSyncing,
      isOnline,
      overview,
      refreshSyncState,
      savePreferences,
      resetPreferences,
      syncNow,
      retryOperation,
      retryAllEligible,
    }),
    [
      isOnline,
      isSyncing,
      loading,
      overview,
      preferences,
      refreshSyncState,
      resetPreferences,
      retryAllEligible,
      retryOperation,
      savePreferences,
      saving,
      syncNow,
      version,
    ]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return ctx;
}
