import type { SupportedLanguage } from '../types';
import { translations, type TranslationBundle } from './translations';

export const DEFAULT_LANGUAGE: SupportedLanguage = 'ta';
export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['ta', 'en'] as const;

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'ta' || value === 'en';
}

export function getTranslations(language: SupportedLanguage): TranslationBundle {
  return translations[language] ?? translations[DEFAULT_LANGUAGE];
}

export { translations };
export type { TranslationBundle };
