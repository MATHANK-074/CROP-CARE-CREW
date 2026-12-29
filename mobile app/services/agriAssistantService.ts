import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { SOIL_ADVISORIES, SOIL_RULE_BUNDLE_VERSION, SOIL_SOURCES } from '../data/soilHealthKnowledge';

const ASSISTANT_CACHE_PREFIX = '@krishiguard/agri_assistant_cache:';

export type AgriAssistantMode =
  | 'grounded_answer'
  | 'reviewed_template'
  | 'device_offline'
  | 'insufficient_evidence';

export type AssistantStructuredData =
  | {
      type: 'weather';
      mode: 'forecast' | 'current';
      farmName: string;
      date: string;
      tempMin?: number | null;
      tempMax?: number | null;
      tempCurrent?: number | null;
      humidity?: number | null;
      windSpeed?: number | null;
      rainProbability?: number | null;
      rainMm?: number | null;
      source: string;
      timestamp: string;
    }
  | {
      type: 'crops';
      farmName: string;
      crops: Array<{ cropName: string; currentStage?: string | null; status?: string | null }>;
    }
  | {
      type: 'tasks';
      farmName: string;
      pendingToday: number;
      completedToday: number;
      overdue: number;
      tasks: string[];
    }
  | {
      type: 'soil';
      farmName: string;
      sampleDate: string;
      source: string;
      ph: number | null;
      ec: number | null;
      ecUnit: string;
      organicCarbon: number | null;
      n: number | null;
      p: number | null;
      k: number | null;
      npkUnit: string;
    }
  | {
      type: 'market';
      commodity: string;
      market: string | null;
      district: string | null;
      modalPricePerKg: number | null;
      minPricePerKg: number | null;
      maxPricePerKg: number | null;
      observationDate: string;
      isStale: boolean;
    }
  | {
      type: 'livestock';
      farmName: string;
      animalCount: number;
      feedItemCount: number;
      lowStockCount: number;
      recentBreedingCount: number;
      recentMilkCount: number;
    };

export interface AgriAssistantClaim {
  text: string;
  evidenceId?: string;
  claimId?: string;
  sourceIds: string[];
}

export interface AgriAssistantSource {
  sourceId: string;
  registryRef?: number;
  publisher?: string;
  title: string;
  url: string;
  date?: string;
}

export interface AgriAssistantSuggestedAction {
  type: string;
  label: string;
}

export type AssistantErrorType =
  | 'auth_expired'
  | 'timeout'
  | 'backend_unavailable'
  | null;

export interface AgriAssistantResponse {
  mode: AgriAssistantMode;
  retrieval: string;
  modelRevision?: string | null;
  finding: {
    basis: string;
    id?: string;
    sampleDate?: string;
    ocRating?: string | null;
  };
  claims: AgriAssistantClaim[];
  sources: AgriAssistantSource[];
  nextQuestion: string | null;
  dosageEnabled: boolean;
  knowledgeVersion: string;
  cachedAt?: string;
  // AI4 / AI5 / AI6 structured fields
  answer?: string;
  intent?: string;
  sourceReferences?: string[];
  evidenceStatus?: string;
  dataStatus?: string;
  dataSource?: string | null;
  dataTimestamp?: string | null;
  farmContext?: {
    farmId?: string;
    farmName?: string;
    district?: string | null;
    multipleFarms?: boolean;
    count?: number;
  } | null;
  structuredData?: AssistantStructuredData | null;
  clarificationQuestion?: string | null;
  safetyWarnings?: string[];
  suggestedActions?: AgriAssistantSuggestedAction[];
  errorType?: AssistantErrorType;
}

function buildOfflineFallback(params: {
  question: string;
  language: 'en' | 'ta';
  soilTestId?: string;
  errorType?: AssistantErrorType;
}): AgriAssistantResponse {
  const { question, language, soilTestId, errorType = null } = params;
  const q = question.toLowerCase();
  const isTa = language === 'ta';

  const matched =
    SOIL_ADVISORIES.find((a) => {
      if (q.includes('carbon') || q.includes('oc') || q.includes('கரிம')) {
        return a.id === 'adv_low_nitrogen' || a.id === 'adv_no_soil_test_guide';
      }
      if (q.includes('salin') || q.includes('ec') || q.includes('உப்பு')) {
        return a.id === 'adv_saline_ec';
      }
      if (q.includes('sample') || q.includes('மாதிரி')) {
        return a.id === 'adv_no_soil_test_guide';
      }
      return false;
    }) || SOIL_ADVISORIES[0];

  const src = SOIL_SOURCES.find((s) => s.id === matched.sourceId) || SOIL_SOURCES[0];

  return {
    mode: 'device_offline',
    retrieval: 'bundled_offline_rules',
    finding: soilTestId ? { basis: 'lab', id: soilTestId } : { basis: 'offline_bundle' },
    claims: [
      {
        text: isTa ? matched.summaryTa : matched.summaryEn,
        sourceIds: [src.id],
      },
    ],
    sources: [
      {
        sourceId: src.id,
        title: isTa ? src.nameTa : src.nameEn,
        url: src.url,
      },
    ],
    nextQuestion: isTa
      ? 'உங்கள் ஆய்வக அறிக்கையில் குறிப்பிட்ட உர அளவு உள்ளதா?'
      : 'Does your lab Soil Health Card list an application recommendation?',
    dosageEnabled: false,
    knowledgeVersion: SOIL_RULE_BUNDLE_VERSION,
    cachedAt: new Date().toISOString(),
    errorType,
  };
}

export async function askAgriAssistant(params: {
  token: string | null;
  userId: string;
  farmId?: string | null;
  sessionId?: string;
  plotId?: string;
  soilTestId?: string;
  cropName?: string | null;
  animalId?: string | null;
  language: 'en' | 'ta';
  question: string;
  explicitTool?: string | null;
}): Promise<AgriAssistantResponse> {
  const {
    token,
    userId,
    farmId,
    sessionId,
    plotId,
    soilTestId,
    cropName,
    animalId,
    language,
    question,
    explicitTool,
  } = params;
  const cacheKey = `${ASSISTANT_CACHE_PREFIX}${userId}:${farmId || 'none'}`;

  if (token) {
    try {
      const res = await apiRequest<AgriAssistantResponse & { success?: boolean; message?: string }>(
        '/api/tools/agri-assistant/ask',
        {
          method: 'POST',
          token,
          body: {
            ...(farmId ? { farmId } : {}),
            ...(sessionId ? { sessionId } : {}),
            ...(plotId ? { plotId } : {}),
            ...(soilTestId ? { soilTestId } : {}),
            ...(cropName ? { cropName } : {}),
            ...(animalId ? { animalId } : {}),
            ...(explicitTool ? { explicitTool } : {}),
            language,
            question,
          },
          timeoutMs: 12000,
        }
      );

      if (res.status === 401 || res.status === 403) {
        return buildOfflineFallback({
          question,
          language,
          soilTestId,
          errorType: 'auth_expired',
        });
      }

      if (res.ok && res.data && (res.data.answer || res.data.claims)) {
        const claims =
          res.data.claims && res.data.claims.length > 0
            ? res.data.claims
            : res.data.answer
              ? [{ text: res.data.answer, sourceIds: res.data.sourceReferences || [] }]
              : [];

        const result: AgriAssistantResponse = {
          mode: res.data.mode || 'grounded_answer',
          retrieval: res.data.retrieval || 'local_hybrid_bm25',
          modelRevision: res.data.modelRevision || null,
          finding: res.data.finding || { basis: res.data.dataStatus || 'knowledge_base' },
          claims,
          sources: res.data.sources || [],
          nextQuestion: res.data.clarificationQuestion || res.data.nextQuestion || null,
          dosageEnabled: false,
          knowledgeVersion: res.data.knowledgeVersion || SOIL_RULE_BUNDLE_VERSION,
          cachedAt: new Date().toISOString(),
          answer: res.data.answer,
          intent: res.data.intent,
          sourceReferences: res.data.sourceReferences || [],
          evidenceStatus: res.data.evidenceStatus,
          dataStatus: res.data.dataStatus,
          dataSource: res.data.dataSource || null,
          dataTimestamp: res.data.dataTimestamp || null,
          farmContext: res.data.farmContext || null,
          structuredData: res.data.structuredData || null,
          clarificationQuestion: res.data.clarificationQuestion || null,
          safetyWarnings: res.data.safetyWarnings || [],
          suggestedActions: res.data.suggestedActions || [],
          errorType: null,
        };
        try {
          await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
        } catch {
          // Ignore cache write errors
        }
        return result;
      }

      const isTimeout = Boolean(res.message && /timeout|abort/i.test(res.message));
      return buildOfflineFallback({
        question,
        language,
        soilTestId,
        errorType: isTimeout ? 'timeout' : 'backend_unavailable',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      const isTimeout = /timeout|abort/i.test(msg);
      return buildOfflineFallback({
        question,
        language,
        soilTestId,
        errorType: isTimeout ? 'timeout' : 'backend_unavailable',
      });
    }
  }

  return buildOfflineFallback({
    question,
    language,
    soilTestId,
    errorType: 'auth_expired',
  });
}
