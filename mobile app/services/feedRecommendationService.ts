import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import type { AuthSession } from '../types';
import type { CattleClassificationResult } from './cattleClassificationLabels';
import type { FeedingSession, RecommendationMode } from './feedRecommendationLabels';

const CATALOGUE_CACHE_KEY = '@krishiguard/f3_feed_catalogue_v1';
const REC_CACHE_PREFIX = '@krishiguard/f3_feed_rec_v1:';
const PREVIEW_DRAFT_PREFIX = '@krishiguard/f3_preview_draft_v1:';

export interface FeedCatalogueItem {
  id: string;
  name: { en: string; ta: string };
  category: string;
  recordingUnit: string;
  availability: 'available' | 'unavailable' | 'unknown' | 'out_of_stock';
  availableQuantity: number | null;
  purchasePricePerUnit: number | null;
  status: string;
  isCustom?: boolean;
}

export interface SuggestedFeedItem {
  feedId: string;
  name: { en: string; ta: string };
  category: string;
  recordingUnit: string;
  availability: string;
  availableQuantity: number | null;
  priceINRPerUnit: number | null;
  isOwnGrown: boolean;
  quantity: number | null;
  quantityUnit?: string;
  quantitySource: 'farmer_entered' | null;
  estimatedItemCostINR?: number | null;
  priceStatus?: string;
  reasonCode: string;
}

export interface FeedRecommendationResult {
  animalId: string;
  farmId: string | null;
  engineVersion: string;
  mode: RecommendationMode;
  feedProfiles: string[];
  recommendationStatus:
    | 'ready_for_review'
    | 'partial'
    | 'insufficient_data'
    | 'review_required'
    | 'conflicting_data'
    | 'no_eligible_feed';
  feedingObjectives: string[];
  suggestedFeeds: SuggestedFeedItem[];
  missingFeedCategories: string[];
  missingAnimalInputs: string[];
  estimatedDailyCost: number | null;
  quantityValidationErrors?: Array<{ code: string; message: string; feedId?: string }>;
  warnings: string[];
  explanations: Array<{ ruleId: string; feedProfile: string; en: string; ta: string }>;
  preservesApprovedFeedPlan: boolean;
  hasApprovedFeedPlan: boolean;
  requiresFarmerConfirmation: boolean;
  scientificallyValidatedRation: false;
  categoryLevelGuidanceOnly: boolean;
}

export interface FarmerFeedSelection {
  feedId: string;
  availability: 'available' | 'unavailable' | 'unknown' | 'out_of_stock';
  purchasePricePerUnit?: number | null;
  isOwnGrown?: boolean;
}

export interface FarmerQuantityInput {
  feedId: string;
  session: FeedingSession;
  quantity: number;
  unit: string;
}

export interface FeedPreviewDraft {
  mode: RecommendationMode;
  selectedFeedIds: string[];
  pricesByFeedId: Record<string, string>;
  quantitiesByFeedId: Record<string, { quantity: string; session: FeedingSession; unit: string }>;
  updatedAt: string;
}

export async function fetchFeedCatalogue(session: AuthSession): Promise<{
  feeds: FeedCatalogueItem[];
  fromCache: boolean;
  lastUpdated: string | null;
}> {
  const res = await apiRequest<{ feeds: FeedCatalogueItem[] }>('/api/livestock/feed-catalogue', {
    token: session.token,
  });

  if (res.ok && res.data && Array.isArray(res.data.feeds)) {
    const payload = {
      feeds: res.data.feeds,
      lastUpdated: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(CATALOGUE_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Non-fatal
    }
    return { feeds: res.data.feeds, fromCache: false, lastUpdated: payload.lastUpdated };
  }

  try {
    const cachedRaw = await AsyncStorage.getItem(CATALOGUE_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed.feeds)) {
        return { feeds: parsed.feeds, fromCache: true, lastUpdated: parsed.lastUpdated || null };
      }
    }
  } catch {
    // Ignore
  }

  return { feeds: [], fromCache: false, lastUpdated: null };
}

export async function previewFeedRecommendation(
  session: AuthSession,
  animalId: string,
  farmId: string | null,
  body: {
    mode: RecommendationMode;
    availableFeeds: FarmerFeedSelection[];
    farmerQuantities: FarmerQuantityInput[];
  },
  currentProfileFingerprint?: string
): Promise<{
  classification: CattleClassificationResult | null;
  recommendation: FeedRecommendationResult | null;
  fromCache: boolean;
  isStale: boolean;
  lastUpdated: string | null;
  error?: string;
}> {
  const res = await apiRequest<{
    classification: CattleClassificationResult;
    recommendation: FeedRecommendationResult;
  }>(`/api/livestock/${encodeURIComponent(animalId)}/feed-recommendation/preview`, {
    method: 'POST',
    token: session.token,
    body: {
      farmId: farmId || undefined,
      ...body,
    },
  });

  if (res.ok && res.data?.recommendation) {
    const cachedPayload = {
      classification: res.data.classification,
      recommendation: res.data.recommendation,
      fingerprint: currentProfileFingerprint || JSON.stringify(res.data.classification?.feedProfiles || []),
      lastUpdated: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(`${REC_CACHE_PREFIX}${animalId}`, JSON.stringify(cachedPayload));
    } catch {
      // Non-fatal
    }
    return {
      classification: res.data.classification,
      recommendation: res.data.recommendation,
      fromCache: false,
      isStale: false,
      lastUpdated: cachedPayload.lastUpdated,
    };
  }

  try {
    const cachedRaw = await AsyncStorage.getItem(`${REC_CACHE_PREFIX}${animalId}`);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      const isStale = Boolean(
        currentProfileFingerprint &&
          parsed.fingerprint &&
          parsed.fingerprint !== currentProfileFingerprint
      );
      return {
        classification: parsed.classification || null,
        recommendation: parsed.recommendation || null,
        fromCache: true,
        isStale,
        lastUpdated: parsed.lastUpdated || null,
      };
    }
  } catch {
    // Ignore
  }

  return {
    classification: null,
    recommendation: null,
    fromCache: false,
    isStale: false,
    lastUpdated: null,
    error: res.message || 'Could not load feed recommendation.',
  };
}

export async function saveFeedPreviewDraft(
  userId: string,
  animalId: string,
  draft: FeedPreviewDraft
): Promise<void> {
  if (!userId || !animalId) return;
  try {
    await AsyncStorage.setItem(
      `${PREVIEW_DRAFT_PREFIX}${userId}:${animalId}`,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Non-fatal
  }
}

export async function loadFeedPreviewDraft(
  userId: string,
  animalId: string
): Promise<FeedPreviewDraft | null> {
  if (!userId || !animalId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PREVIEW_DRAFT_PREFIX}${userId}:${animalId}`);
    return raw ? (JSON.parse(raw) as FeedPreviewDraft) : null;
  } catch {
    return null;
  }
}
