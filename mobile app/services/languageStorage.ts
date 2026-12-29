import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupportedLanguage } from '../locales';
import type { SupportedLanguage } from '../types';

const LANGUAGE_STORAGE_KEY = '@krishiguard/selected_language';

export interface StorageResult<T> {
  ok: boolean;
  value?: T;
  error?: unknown;
}

export async function loadSavedLanguage(): Promise<StorageResult<SupportedLanguage | null>> {
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === null) {
      return { ok: true, value: null };
    }
    if (isSupportedLanguage(stored)) {
      return { ok: true, value: stored };
    }
    return { ok: true, value: null };
  } catch (error) {
    return { ok: false, value: null, error };
  }
}

export async function saveLanguage(language: SupportedLanguage): Promise<StorageResult<SupportedLanguage>> {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    return { ok: true, value: language };
  } catch (error) {
    return { ok: false, value: language, error };
  }
}

export { LANGUAGE_STORAGE_KEY };
