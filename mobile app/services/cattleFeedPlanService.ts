import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import type { AuthSession } from '../types';
import type { FeedPlanStatus, PlanSession } from './feedPlanLabels';

const SUMMARY_CACHE_PREFIX = '@krishiguard/f4_summary_v1:';
const PLAN_DRAFT_PREFIX = '@krishiguard/f4_plan_draft_v1:';

export interface FeedPlanEntry {
  entryId: string;
  feedId: string;
  feedName: { en: string; ta: string };
  category: string;
  quantity: number;
  unit: 'kg' | 'g' | 'L' | 'ml';
  session: PlanSession;
  customSessionLabel?: string | null;
  pricePerUnit?: number | null;
  priceUnit?: string | null;
  priceSource?: string;
  quantitySource?: 'farmer_entered' | 'farmer_reported_veterinary_advice';
  isOwnGrown?: boolean;
  notes?: string | null;
}

export interface CattleFeedPlan {
  _id?: string;
  planId: string;
  planGroupId: string;
  ownerId: string;
  farmId: string;
  animalId: string;
  planName: string;
  planVersion: number;
  previousVersionPlanId?: string | null;
  planSource: 'f3_guided' | 'manual_farmer_practice' | 'copied_from_plan';
  incompatibleCopiedFeedIds?: string[];
  classificationSnapshot?: {
    lifeStage?: string | null;
    sex?: string | null;
    lactationStatus?: string | null;
    pregnancyStatus?: string | null;
    feedProfiles?: string[];
  };
  entries: FeedPlanEntry[];
  effectiveStartDate: string;
  effectiveEndDate?: string | null;
  status: FeedPlanStatus;
  warnings: string[];
  scientificallyValidatedRation: false;
  requiresReview: boolean;
  reviewReasonCodes: string[];
  costSummarySnapshot?: {
    dailyEstimatedCostINR: number | null;
    monthlyEstimatedCostINR: number | null;
    partialCost: boolean;
    missingPriceCount: number;
    sessionCosts?: {
      morning: number | null;
      afternoon: number | null;
      evening: number | null;
      custom: number | null;
    };
  };
  updatedAt?: string;
}

export interface FarmFeedPlanSummary {
  farmId: string;
  asOfDate: string;
  totalCattle: number;
  cattleWithActivePlans: number;
  cattleWithoutPlans: number;
  plansRequiringReview: number;
  combinedIngredients: Array<{
    feedId: string;
    feedName: { en: string; ta: string };
    category: string;
    totalDailyQuantity: number;
    unit: string;
  }>;
  combinedDailyEstimatedCostINR: number | null;
  combinedMonthlyEstimatedCostINR: number | null;
  partialCost: boolean;
  missingPricePlansCount: number;
  activePlanByAnimalId: Record<string, CattleFeedPlan>;
  isPlannedRequirementOnly: boolean;
}

export interface FeedPlanLocalDraft {
  planName: string;
  effectiveStartDate: string;
  effectiveEndDate: string;
  planSource: 'f3_guided' | 'manual_farmer_practice';
  entries: FeedPlanEntry[];
  updatedAt: string;
}

export async function fetchFarmFeedPlanSummary(
  session: AuthSession,
  farmId: string
): Promise<{ summary: FarmFeedPlanSummary | null; fromCache: boolean; lastSyncedAt: string | null }> {
  const userId = session.user.id;
  const cacheKey = `${SUMMARY_CACHE_PREFIX}${userId}:${farmId}`;
  const res = await apiRequest<FarmFeedPlanSummary>(
    `/api/livestock/feed-plans/summary?farmId=${encodeURIComponent(farmId)}`,
    { token: session.token }
  );

  if (res.ok && res.data) {
    const now = new Date().toISOString();
    try {
      await AsyncStorage.setItem(cacheKey, JSON.stringify({ summary: res.data, lastSyncedAt: now }));
    } catch {
      // Non-fatal
    }
    return { summary: res.data, fromCache: false, lastSyncedAt: now };
  }

  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        summary: parsed.summary || null,
        fromCache: true,
        lastSyncedAt: parsed.lastSyncedAt || null,
      };
    }
  } catch {
    // Ignore
  }

  return { summary: null, fromCache: false, lastSyncedAt: null };
}

export async function fetchAnimalFeedPlanHistory(
  session: AuthSession,
  animalId: string
): Promise<CattleFeedPlan[]> {
  const res = await apiRequest<{ plans: CattleFeedPlan[] }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans`,
    { token: session.token }
  );
  return res.ok && Array.isArray(res.data?.plans) ? res.data.plans : [];
}

export async function createOrActivateFeedPlan(
  session: AuthSession,
  animalId: string,
  farmId: string,
  payload: {
    planName: string;
    effectiveStartDate: string;
    effectiveEndDate?: string | null;
    planSource: 'f3_guided' | 'manual_farmer_practice';
    entries: FeedPlanEntry[];
    activate: boolean;
    idempotencyKey?: string;
  }
) {
  return apiRequest<{ plan: CattleFeedPlan; idempotentHit?: boolean }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans`,
    {
      method: 'POST',
      token: session.token,
      body: { farmId, ...payload },
    }
  );
}

export async function reviseFeedPlan(
  session: AuthSession,
  animalId: string,
  planId: string,
  payload: {
    planName?: string;
    effectiveStartDate?: string;
    effectiveEndDate?: string | null;
    entries?: FeedPlanEntry[];
    activate?: boolean;
    expectedVersion?: number;
  }
) {
  return apiRequest<{ plan: CattleFeedPlan }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans/${encodeURIComponent(planId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: payload,
    }
  );
}

export async function activateExistingFeedPlan(
  session: AuthSession,
  animalId: string,
  planId: string,
  expectedVersion?: number
) {
  return apiRequest<{ plan: CattleFeedPlan }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans/${encodeURIComponent(planId)}/activate`,
    {
      method: 'POST',
      token: session.token,
      body: { expectedVersion },
    }
  );
}

export async function pauseExistingFeedPlan(
  session: AuthSession,
  animalId: string,
  planId: string
) {
  return apiRequest<{ plan: CattleFeedPlan }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans/${encodeURIComponent(planId)}/pause`,
    { method: 'POST', token: session.token }
  );
}

export async function resumeExistingFeedPlan(
  session: AuthSession,
  animalId: string,
  planId: string
) {
  return apiRequest<{ plan: CattleFeedPlan }>(
    `/api/livestock/${encodeURIComponent(animalId)}/feed-plans/${encodeURIComponent(planId)}/resume`,
    { method: 'POST', token: session.token }
  );
}

export async function copyExistingFeedPlan(
  session: AuthSession,
  sourceAnimalId: string,
  planId: string,
  targetAnimalId: string
) {
  return apiRequest<{ plan: CattleFeedPlan }>(
    `/api/livestock/${encodeURIComponent(sourceAnimalId)}/feed-plans/${encodeURIComponent(planId)}/copy`,
    {
      method: 'POST',
      token: session.token,
      body: { targetAnimalId },
    }
  );
}

export async function saveFeedPlanLocalDraft(
  userId: string,
  farmId: string,
  animalId: string,
  draft: FeedPlanLocalDraft
): Promise<void> {
  if (!userId || !farmId || !animalId) return;
  try {
    await AsyncStorage.setItem(
      `${PLAN_DRAFT_PREFIX}${userId}:${farmId}:${animalId}`,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Non-fatal
  }
}

export async function loadFeedPlanLocalDraft(
  userId: string,
  farmId: string,
  animalId: string
): Promise<FeedPlanLocalDraft | null> {
  if (!userId || !farmId || !animalId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PLAN_DRAFT_PREFIX}${userId}:${farmId}:${animalId}`);
    return raw ? (JSON.parse(raw) as FeedPlanLocalDraft) : null;
  } catch {
    return null;
  }
}

export async function clearFeedPlanLocalDraft(
  userId: string,
  farmId: string,
  animalId: string
): Promise<void> {
  if (!userId || !farmId || !animalId) return;
  try {
    await AsyncStorage.removeItem(`${PLAN_DRAFT_PREFIX}${userId}:${farmId}:${animalId}`);
  } catch {
    // Ignore
  }
}
