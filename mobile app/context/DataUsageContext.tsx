import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import {
  DEFAULT_DATA_USAGE_DRAFT,
  fetchDataUsagePreferences,
  getCachedDataUsagePreferences,
  getDataUsageOverview,
  getEffectiveDataUsagePolicy,
  resetDataUsagePreferences,
  synchronizePendingDataUsagePreferences,
  updateDataUsagePreferences,
  type DataUsageOverview,
  type DataUsagePeriod,
  type DataUsagePreferencesBundle,
  type DataUsagePreferencesDraft,
  type EffectiveDataUsagePolicy,
  type UpdateDataUsagePreferencesResult,
} from '../services/dataUsageService';

interface DataUsageContextValue {
  preferences: DataUsagePreferencesDraft;
  effectivePolicy: EffectiveDataUsagePolicy;
  version: number;
  loading: boolean;
  saving: boolean;
  savePreferences: (
    draft: DataUsagePreferencesDraft
  ) => Promise<UpdateDataUsagePreferencesResult>;
  resetPreferences: () => Promise<DataUsagePreferencesBundle>;
  getOverviewForPeriod: (period: DataUsagePeriod) => Promise<DataUsageOverview>;
  refreshPreferences: () => Promise<void>;
}

const DataUsageContext = createContext<DataUsageContextValue | undefined>(undefined);

export function DataUsageProvider({ children }: { children: React.ReactNode }) {
  const { session, status } = useAuth();
  const [preferences, setPreferences] = useState<DataUsagePreferencesDraft>({
    ...DEFAULT_DATA_USAGE_DRAFT,
  });
  const [version, setVersion] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const activeUserIdRef = useRef<string | null>(null);

  const applyBundle = useCallback((bundle: DataUsagePreferencesBundle) => {
    setPreferences({ ...bundle.preferences });
    setVersion(bundle.version);
  }, []);

  const refreshPreferences = useCallback(async () => {
    if (!session?.token || !session.user?.id) return;
    const userId = session.user.id;
    setLoading(true);
    try {
      const synced = await synchronizePendingDataUsagePreferences(session).catch(() => null);
      if (synced && activeUserIdRef.current === userId) {
        applyBundle(synced);
      } else {
        const fetched = await fetchDataUsagePreferences(session);
        if (activeUserIdRef.current === userId) {
          applyBundle(fetched);
        }
      }
    } catch {
      // Keep cached or defaults
    } finally {
      if (activeUserIdRef.current === userId) {
        setLoading(false);
      }
    }
  }, [applyBundle, session]);

  useEffect(() => {
    const userId = session?.user?.id || null;
    if (status === 'unauthenticated' || !userId || !session?.token) {
      activeUserIdRef.current = null;
      setPreferences({ ...DEFAULT_DATA_USAGE_DRAFT });
      setVersion(1);
      setLoading(false);
      return;
    }

    if (activeUserIdRef.current !== userId) {
      activeUserIdRef.current = userId;
      getCachedDataUsagePreferences(userId)
        .then((cached) => {
          if (activeUserIdRef.current !== userId) return;
          if (cached) applyBundle(cached);
        })
        .catch(() => {});
    }

    void refreshPreferences();
  }, [applyBundle, refreshPreferences, session?.token, session?.user?.id, status]);

  const savePreferences = useCallback(
    async (draft: DataUsagePreferencesDraft): Promise<UpdateDataUsagePreferencesResult> => {
      if (!session?.token || !session.user?.id) {
        throw new Error('Authentication required');
      }
      setSaving(true);
      try {
        const res = await updateDataUsagePreferences(session, draft, version);
        applyBundle(res.bundle);
        return res;
      } finally {
        setSaving(false);
      }
    },
    [applyBundle, session, version]
  );

  const resetPreferences = useCallback(async (): Promise<DataUsagePreferencesBundle> => {
    if (!session?.token || !session.user?.id) {
      throw new Error('Authentication required');
    }
    setSaving(true);
    try {
      const bundle = await resetDataUsagePreferences(session);
      applyBundle(bundle);
      return bundle;
    } finally {
      setSaving(false);
    }
  }, [applyBundle, session]);

  const getOverviewForPeriod = useCallback(
    (period: DataUsagePeriod) => getDataUsageOverview(period, session?.user?.id),
    [session?.user?.id]
  );

  const effectivePolicy = useMemo(
    () => getEffectiveDataUsagePolicy(preferences),
    [preferences]
  );

  const value = useMemo<DataUsageContextValue>(
    () => ({
      preferences,
      effectivePolicy,
      version,
      loading,
      saving,
      savePreferences,
      resetPreferences,
      getOverviewForPeriod,
      refreshPreferences,
    }),
    [
      effectivePolicy,
      getOverviewForPeriod,
      loading,
      preferences,
      refreshPreferences,
      resetPreferences,
      savePreferences,
      saving,
      version,
    ]
  );

  return (
    <DataUsageContext.Provider value={value}>{children}</DataUsageContext.Provider>
  );
}

export function useDataUsage() {
  const ctx = useContext(DataUsageContext);
  if (!ctx) {
    throw new Error('useDataUsage must be used within a DataUsageProvider');
  }
  return ctx;
}
