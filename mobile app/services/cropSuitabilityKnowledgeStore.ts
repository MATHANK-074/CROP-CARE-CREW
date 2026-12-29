import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  KNOWLEDGE_BASE_VERSION,
  validateKnowledgeBase,
} from './cropSuitabilityCore';

const KB_CACHE_KEY = '@krishiguard/crop_kb_cache_v1';

export interface KnowledgeStoreResult {
  knowledgeBase: unknown | null;
  version: string;
  source: 'cached_update' | 'bundled_default';
  integrityValid: boolean;
  warnings: string[];
}

export async function loadActiveCropKnowledgeBase(): Promise<KnowledgeStoreResult> {
  try {
    const raw = await AsyncStorage.getItem(KB_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { schema_version?: string } | null;
      const check = validateKnowledgeBase(parsed);
      if (check.valid) {
        return {
          knowledgeBase: parsed,
          version: `krishiguard_crop_knowledge_v${parsed?.schema_version || '1.0.0'}`,
          source: 'cached_update',
          integrityValid: true,
          warnings: check.warnings,
        };
      }
    }
  } catch {
    // Corrupted or incomplete cached KB: safely fall back to bundled KB
  }

  const bundledCheck = validateKnowledgeBase();
  return {
    knowledgeBase: null,
    version: KNOWLEDGE_BASE_VERSION,
    source: 'bundled_default',
    integrityValid: bundledCheck.valid,
    warnings: bundledCheck.warnings,
  };
}

export async function applySafeKnowledgeBaseUpdate(
  candidate: unknown
): Promise<{ accepted: boolean; errors: string[]; version: string }> {
  const check = validateKnowledgeBase(candidate);
  if (!check.valid) {
    const current = await loadActiveCropKnowledgeBase();
    return {
      accepted: false,
      errors: check.errors,
      version: current.version,
    };
  }

  try {
    await AsyncStorage.setItem(KB_CACHE_KEY, JSON.stringify(candidate));
    const schemaVer =
      (candidate as { schema_version?: string } | null)?.schema_version || '1.0.0';
    return {
      accepted: true,
      errors: [],
      version: `krishiguard_crop_knowledge_v${schemaVer}`,
    };
  } catch {
    const current = await loadActiveCropKnowledgeBase();
    return {
      accepted: false,
      errors: ['Failed to persist validated knowledge base update'],
      version: current.version,
    };
  }
}
