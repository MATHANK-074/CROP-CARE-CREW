import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_LANGUAGE, getTranslations, type TranslationBundle } from '../locales';
import { loadSavedLanguage, saveLanguage } from '../services/languageStorage';
import type { SupportedLanguage } from '../types';

interface LanguageContextValue {
  language: SupportedLanguage;
  hasSavedPreference: boolean;
  isHydrated: boolean;
  t: TranslationBundle;
  setLanguage: (next: SupportedLanguage) => void;
  persistLanguage: (next: SupportedLanguage) => Promise<boolean>;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [hasSavedPreference, setHasSavedPreference] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    loadSavedLanguage()
      .then((result) => {
        if (!active) return;
        if (result.ok && result.value) {
          setLanguageState(result.value);
          setHasSavedPreference(true);
        }
      })
      .finally(() => {
        if (active) {
          setIsHydrated(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const setLanguage = useCallback((next: SupportedLanguage) => {
    setLanguageState(next);
  }, []);

  const persistLanguage = useCallback(async (next: SupportedLanguage) => {
    setLanguageState(next);
    const result = await saveLanguage(next);
    if (result.ok) {
      setHasSavedPreference(true);
      return true;
    }
    return false;
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      hasSavedPreference,
      isHydrated,
      t: getTranslations(language),
      setLanguage,
      persistLanguage,
    }),
    [language, hasSavedPreference, isHydrated, setLanguage, persistLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
