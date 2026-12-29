import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';
import {
  DEFAULT_UNITS_FORMAT_DRAFT,
  fetchUnitsFormatPreferences,
  getCachedUnitsFormatPreferences,
  getUnitsFormatNeedsAttention,
  resetUnitsFormatPreferences,
  synchronizePendingUnitsFormatPreferences,
  updateUnitsFormatPreferences,
  type UnitsFormatBundle,
  type UnitsFormatDraft,
  type UpdateUnitsFormatResult,
} from '../services/unitsFormatService';
import {
  formatCurrency,
  formatCurrencyFromPaise,
  formatDate,
  formatDateTime,
  formatLandArea,
  formatLiquidVolume,
  formatLiquidVolumeFromMl,
  formatNumber,
  formatTemperature,
  formatTime,
} from '../utils/unitFormatters';

interface UnitsFormatContextValue {
  preferences: UnitsFormatDraft;
  version: number;
  updatedAt: string | null;
  loading: boolean;
  saving: boolean;
  needsAttention: boolean;
  refreshPreferences: () => Promise<void>;
  savePreferences: (draft: UnitsFormatDraft) => Promise<UpdateUnitsFormatResult>;
  resetPreferences: () => Promise<UnitsFormatBundle>;
  syncLandAreaLocally: (landArea: UnitsFormatDraft['landArea']) => void;
  formatLandArea: (canonicalAcres: number) => string;
  formatWeight: (canonicalKg: number) => string;
  formatLiquidVolume: (liters: number) => string;
  formatLiquidVolumeFromMl: (canonicalMl: number) => string;
  formatTemperature: (canonicalCelsius: number, overrideDecimals?: number) => string;
  formatDate: (input: string | Date) => string;
  formatTime: (input: string | Date) => string;
  formatDateTime: (input: string | Date) => string;
  formatNumber: (value: number, decimals?: number) => string;
  formatCurrency: (amountInr: number, decimals?: number) => string;
  formatCurrencyFromPaise: (amountPaise: number, decimals?: number) => string;
}

const UnitsFormatContext = createContext<UnitsFormatContextValue | undefined>(undefined);

export function UnitsFormatProvider({ children }: { children: React.ReactNode }) {
  const { session, status } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [preferences, setPreferences] = useState<UnitsFormatDraft>({
    ...DEFAULT_UNITS_FORMAT_DRAFT,
  });
  const [version, setVersion] = useState<number>(1);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [needsAttention, setNeedsAttention] = useState<boolean>(false);

  const activeUserIdRef = useRef<string | null>(null);

  const applyBundle = useCallback((bundle: UnitsFormatBundle) => {
    setPreferences({ ...bundle.preferences });
    setVersion(bundle.version);
    setUpdatedAt(bundle.updatedAt);
  }, []);

  const refreshPreferences = useCallback(async () => {
    if (!session?.token || !session.user?.id) return;
    const userId = session.user.id;
    setLoading(true);
    try {
      const synced = await synchronizePendingUnitsFormatPreferences(session);
      if (synced && activeUserIdRef.current === userId) {
        applyBundle(synced);
      } else {
        const fetched = await fetchUnitsFormatPreferences(session);
        if (activeUserIdRef.current === userId) {
          applyBundle(fetched);
        }
      }
      const attention = await getUnitsFormatNeedsAttention(userId);
      if (activeUserIdRef.current === userId) {
        setNeedsAttention(attention);
      }
    } catch {
      // Preserve cached or default values on transient error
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
      setPreferences({ ...DEFAULT_UNITS_FORMAT_DRAFT });
      setVersion(1);
      setUpdatedAt(null);
      setNeedsAttention(false);
      setLoading(false);
      return;
    }

    if (activeUserIdRef.current !== userId) {
      activeUserIdRef.current = userId;
      getCachedUnitsFormatPreferences(userId)
        .then((cached) => {
          if (activeUserIdRef.current !== userId) return;
          if (cached) {
            applyBundle(cached);
          } else {
            setPreferences({ ...DEFAULT_UNITS_FORMAT_DRAFT });
            setVersion(1);
            setUpdatedAt(null);
          }
        })
        .catch(() => {});
    }

    void refreshPreferences();
  }, [applyBundle, refreshPreferences, session?.token, session?.user?.id, status]);

  const savePreferences = useCallback(
    async (draft: UnitsFormatDraft): Promise<UpdateUnitsFormatResult> => {
      if (!session?.token || !session.user?.id) {
        throw new Error('Authentication required');
      }
      setSaving(true);
      try {
        const result = await updateUnitsFormatPreferences(session, draft, version);
        applyBundle(result.bundle);
        setNeedsAttention(Boolean(result.conflict));
        return result;
      } finally {
        setSaving(false);
      }
    },
    [applyBundle, session, version]
  );

  const resetPreferences = useCallback(async (): Promise<UnitsFormatBundle> => {
    if (!session?.token || !session.user?.id) {
      throw new Error('Authentication required');
    }
    setSaving(true);
    try {
      const bundle = await resetUnitsFormatPreferences(session);
      applyBundle(bundle);
      setNeedsAttention(false);
      return bundle;
    } finally {
      setSaving(false);
    }
  }, [applyBundle, session]);

  const syncLandAreaLocally = useCallback((landArea: UnitsFormatDraft['landArea']) => {
    setPreferences((prev) =>
      prev.landArea === landArea ? prev : { ...prev, landArea }
    );
  }, []);

  const value = useMemo<UnitsFormatContextValue>(
    () => ({
      preferences,
      version,
      updatedAt,
      loading,
      saving,
      needsAttention,
      refreshPreferences,
      savePreferences,
      resetPreferences,
      syncLandAreaLocally,
      formatLandArea: (canonicalAcres: number) =>
        formatLandArea(canonicalAcres, preferences, isTamil),
      formatWeight: (canonicalKg: number) =>
        `${formatNumber(
          preferences.weight === 'g'
            ? Number(canonicalKg || 0) * 1000
            : preferences.weight === 't'
              ? Number(canonicalKg || 0) / 1000
              : Number(canonicalKg || 0),
          preferences.numberFormat,
          preferences.decimalPrecision
        )} ${preferences.weight}`,
      formatLiquidVolume: (liters: number) =>
        formatLiquidVolume(liters, preferences),
      formatLiquidVolumeFromMl: (canonicalMl: number) =>
        formatLiquidVolumeFromMl(canonicalMl, preferences),
      formatTemperature: (canonicalCelsius: number, overrideDecimals?: number) =>
        formatTemperature(canonicalCelsius, preferences, overrideDecimals),
      formatDate: (input: string | Date) =>
        formatDate(input, preferences.dateFormat),
      formatTime: (input: string | Date) =>
        formatTime(input, preferences.timeFormat),
      formatDateTime: (input: string | Date) =>
        formatDateTime(input, preferences),
      formatNumber: (val: number, decimals?: number) =>
        formatNumber(
          val,
          preferences.numberFormat,
          decimals !== undefined ? decimals : preferences.decimalPrecision
        ),
      formatCurrency: (amountInr: number, decimals = 2) =>
        formatCurrency(amountInr, preferences.numberFormat, decimals),
      formatCurrencyFromPaise: (amountPaise: number, decimals = 2) =>
        formatCurrencyFromPaise(amountPaise, preferences.numberFormat, decimals),
    }),
    [
      isTamil,
      loading,
      needsAttention,
      preferences,
      refreshPreferences,
      resetPreferences,
      savePreferences,
      saving,
      syncLandAreaLocally,
      updatedAt,
      version,
    ]
  );

  return (
    <UnitsFormatContext.Provider value={value}>
      {children}
    </UnitsFormatContext.Provider>
  );
}

export function useUnitsFormat() {
  const ctx = useContext(UnitsFormatContext);
  if (!ctx) {
    throw new Error('useUnitsFormat must be used within a UnitsFormatProvider');
  }
  return ctx;
}
