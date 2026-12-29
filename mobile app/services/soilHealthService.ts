import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { evaluateSoilTestOffline } from '../utils/soilExpertEngine';
import type {
  SoilAdvisoryRecord,
  SoilImprovementPlanRecord,
  SoilImprovementStep,
  SoilTestInput,
} from '../types/soilHealth';

const TESTS_CACHE_PREFIX = '@krishiguard/soil_tests_cache:';
const ADVISORIES_CACHE_PREFIX = '@krishiguard/soil_advisories_cache:';
const PLANS_CACHE_PREFIX = '@krishiguard/soil_plans_cache:';
const PENDING_QUEUE_PREFIX = '@krishiguard/soil_pending_queue:';

interface PendingSoilMutation {
  id: string;
  kind: 'analyze' | 'create_plan' | 'update_plan';
  farmId: string;
  planId?: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function readJsonArray<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJsonArray<T>(key: string, items: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

async function enqueuePendingMutation(userId: string, item: PendingSoilMutation): Promise<void> {
  if (!userId) return;
  const key = `${PENDING_QUEUE_PREFIX}${userId}`;
  const current = await readJsonArray<PendingSoilMutation>(key);
  await writeJsonArray(key, [...current, item]);
}

export async function syncPendingSoilMutations(token: string | null, userId: string): Promise<number> {
  if (!token || !userId) return 0;
  const key = `${PENDING_QUEUE_PREFIX}${userId}`;
  const queue = await readJsonArray<PendingSoilMutation>(key);
  if (queue.length === 0) return 0;

  const remaining: PendingSoilMutation[] = [];
  let synced = 0;

  for (const item of queue) {
    if (item.kind === 'analyze') {
      const res = await apiRequest<{ success: boolean }>('/api/tools/soil/analyze', {
        method: 'POST',
        token,
        body: item.payload,
        timeoutMs: 12000,
      });
      if (res.ok) {
        synced += 1;
      } else if (res.errorKind === 'network' || res.errorKind === 'timeout') {
        remaining.push(item);
      }
    } else if (item.kind === 'create_plan') {
      const res = await apiRequest<{ success: boolean }>('/api/tools/soil/plans', {
        method: 'POST',
        token,
        body: item.payload,
        timeoutMs: 12000,
      });
      if (res.ok) {
        synced += 1;
      } else if (res.errorKind === 'network' || res.errorKind === 'timeout') {
        remaining.push(item);
      }
    } else if (item.kind === 'update_plan' && item.planId) {
      const res = await apiRequest<{ success: boolean }>(`/api/tools/soil/plans/${item.planId}`, {
        method: 'PATCH',
        token,
        body: item.payload,
        timeoutMs: 12000,
      });
      if (res.ok) {
        synced += 1;
      } else if (res.errorKind === 'network' || res.errorKind === 'timeout') {
        remaining.push(item);
      }
    }
  }

  await writeJsonArray(key, remaining);
  return synced;
}

export async function listFarmSoilTests(
  token: string | null,
  userId: string,
  farmId: string
): Promise<{ tests: SoilTestInput[]; fromCache: boolean }> {
  const cacheKey = `${TESTS_CACHE_PREFIX}${userId}:${farmId}`;
  if (token && farmId) {
    const res = await apiRequest<{ success: boolean; tests: SoilTestInput[] }>(
      `/api/tools/soil/tests?farmId=${encodeURIComponent(farmId)}`,
      { token, timeoutMs: 10000 }
    );
    if (res.ok && res.data?.tests) {
      await writeJsonArray(cacheKey, res.data.tests);
      return { tests: res.data.tests, fromCache: false };
    }
  }
  const cached = await readJsonArray<SoilTestInput>(cacheKey);
  return { tests: cached, fromCache: true };
}

export async function listFarmSoilAdvisories(
  token: string | null,
  userId: string,
  farmId: string
): Promise<{ advisories: SoilAdvisoryRecord[]; fromCache: boolean }> {
  const cacheKey = `${ADVISORIES_CACHE_PREFIX}${userId}:${farmId}`;
  if (token && farmId) {
    const res = await apiRequest<{ success: boolean; advisories: SoilAdvisoryRecord[] }>(
      `/api/tools/soil/advisories?farmId=${encodeURIComponent(farmId)}`,
      { token, timeoutMs: 10000 }
    );
    if (res.ok && res.data?.advisories) {
      const cached = await readJsonArray<SoilAdvisoryRecord>(cacheKey);
      const pendingOnly = cached.filter((a) => a.offlinePending);
      const merged = [...pendingOnly, ...res.data.advisories].slice(0, 40);
      await writeJsonArray(cacheKey, merged);
      return { advisories: merged, fromCache: false };
    }
  }
  const cached = await readJsonArray<SoilAdvisoryRecord>(cacheKey);
  return { advisories: cached, fromCache: true };
}

export async function getCachedAdvisoryById(
  userId: string,
  farmId: string,
  advisoryId?: string
): Promise<SoilAdvisoryRecord | null> {
  const cacheKey = `${ADVISORIES_CACHE_PREFIX}${userId}:${farmId}`;
  const cached = await readJsonArray<SoilAdvisoryRecord>(cacheKey);
  if (cached.length === 0) return null;
  if (advisoryId) {
    return cached.find((a) => a.advisoryId === advisoryId) || cached[0];
  }
  return cached[0];
}

export async function analyzeSoilHealth(params: {
  token: string | null;
  userId: string;
  input: SoilTestInput & { existingTestId?: string };
  language: 'en' | 'ta';
}): Promise<{
  ok: boolean;
  advisory?: SoilAdvisoryRecord;
  errorMessage?: string;
  offlineSaved?: boolean;
}> {
  const { token, userId, input, language } = params;
  const idempotencyKey = input.idempotencyKey || makeId('soil-idem');
  const payload = { ...input, language, idempotencyKey };

  // Validate deterministically first on client so invalid ranges never hit queue
  if (!input.existingTestId) {
    const localCheck = evaluateSoilTestOffline(input);
    if (!localCheck.evaluation.valid) {
      const err = localCheck.evaluation.errors?.[0];
      return {
        ok: false,
        errorMessage: language === 'ta' ? err?.messageTa : err?.messageEn,
      };
    }
  }

  if (token) {
    const res = await apiRequest<{
      success: boolean;
      advisory?: SoilAdvisoryRecord;
      message?: string;
    }>('/api/tools/soil/analyze', {
      method: 'POST',
      token,
      body: payload,
      timeoutMs: 15000,
    });

    if (res.ok && res.data?.advisory) {
      const cacheKey = `${ADVISORIES_CACHE_PREFIX}${userId}:${input.farmId}`;
      const prev = await readJsonArray<SoilAdvisoryRecord>(cacheKey);
      const next = [res.data.advisory, ...prev.filter((a) => a.advisoryId !== res.data!.advisory!.advisoryId)].slice(0, 40);
      await writeJsonArray(cacheKey, next);
      return { ok: true, advisory: res.data.advisory, offlineSaved: false };
    }

    if (res.errorKind !== 'network' && res.errorKind !== 'timeout') {
      return { ok: false, errorMessage: res.message || 'Soil analysis failed' };
    }
  }

  // Mandatory deterministic offline fallback
  const offlineResult = evaluateSoilTestOffline(input);
  const offlineAdvisory: SoilAdvisoryRecord = {
    advisoryId: makeId('offline-adv'),
    farmId: input.farmId,
    testId: input.existingTestId || input.testId || null,
    cropName: input.cropName || '',
    mode: input.mode === 'no_soil_test' ? 'no_soil_test' : 'soil_test',
    ruleBundleVersion: offlineResult.evaluation.ruleBundleVersion,
    evaluation: offlineResult.evaluation,
    recommendations: offlineResult.recommendations,
    createdAt: new Date().toISOString(),
    offlinePending: true,
  };

  const cacheKey = `${ADVISORIES_CACHE_PREFIX}${userId}:${input.farmId}`;
  const prev = await readJsonArray<SoilAdvisoryRecord>(cacheKey);
  await writeJsonArray(cacheKey, [offlineAdvisory, ...prev].slice(0, 40));

  await enqueuePendingMutation(userId, {
    id: makeId('mut'),
    kind: 'analyze',
    farmId: input.farmId,
    payload,
    createdAt: new Date().toISOString(),
  });

  return { ok: true, advisory: offlineAdvisory, offlineSaved: true };
}

export async function compareFarmSoilTests(params: {
  token: string | null;
  farmId: string;
  previousTestId: string;
  currentTestId: string;
}) {
  const { token, farmId, previousTestId, currentTestId } = params;
  if (!token) {
    return {
      ok: false,
      message: 'Online connection required to compare historical lab records.',
    };
  }
  const res = await apiRequest<{
    success: boolean;
    comparison: {
      comparable: boolean;
      mismatchReasonsEn: string[];
      mismatchReasonsTa: string[];
      deltas: Array<{
        parameter: string;
        previousValue: number;
        currentValue: number;
        delta: number;
        unit: string;
      }>;
    };
  }>(
    `/api/tools/soil/compare?farmId=${encodeURIComponent(farmId)}&previousTestId=${encodeURIComponent(previousTestId)}&currentTestId=${encodeURIComponent(currentTestId)}`,
    { token, timeoutMs: 10000 }
  );
  if (!res.ok || !res.data?.comparison) {
    return { ok: false, message: res.message || 'Unable to compare soil tests' };
  }
  return { ok: true, comparison: res.data.comparison };
}

export async function listSoilImprovementPlans(
  token: string | null,
  userId: string,
  farmId: string
): Promise<{ plans: SoilImprovementPlanRecord[]; fromCache: boolean }> {
  const cacheKey = `${PLANS_CACHE_PREFIX}${userId}:${farmId}`;
  if (token && farmId) {
    const res = await apiRequest<{ success: boolean; plans: SoilImprovementPlanRecord[] }>(
      `/api/tools/soil/plans?farmId=${encodeURIComponent(farmId)}`,
      { token, timeoutMs: 10000 }
    );
    if (res.ok && res.data?.plans) {
      await writeJsonArray(cacheKey, res.data.plans);
      return { plans: res.data.plans, fromCache: false };
    }
  }
  const cached = await readJsonArray<SoilImprovementPlanRecord>(cacheKey);
  return { plans: cached, fromCache: true };
}

export async function createSoilImprovementPlan(params: {
  token: string | null;
  userId: string;
  advisory: SoilAdvisoryRecord;
}): Promise<{ ok: boolean; plan?: SoilImprovementPlanRecord; errorMessage?: string }> {
  const { token, userId, advisory } = params;
  const steps: SoilImprovementStep[] = [];
  for (const adv of advisory.recommendations.advisories) {
    adv.actionStepsEn.forEach((stepEn, idx) => {
      steps.push({
        stepId: makeId('step'),
        titleEn: stepEn,
        titleTa: adv.actionStepsTa[idx] || stepEn,
        category: adv.category,
        status: 'pending',
        completedAt: null,
        notes: '',
      });
    });
  }

  if (steps.length === 0) {
    steps.push({
      stepId: makeId('step'),
      titleEn: 'Maintain periodic soil organic matter addition and schedule next seasonal soil test.',
      titleTa: 'தொடர்ந்து அங்கக உரம் இட்டு அடுத்த பருவ மண் பரிசோதனையை திட்டமிடவும்.',
      category: 'maintenance',
      status: 'pending',
      completedAt: null,
      notes: '',
    });
  }

  const payload = {
    farmId: advisory.farmId,
    advisoryId: advisory.advisoryId,
    testId: advisory.testId || null,
    cropName: advisory.cropName || '',
    titleEn: advisory.cropName
      ? `Soil Improvement Plan — ${advisory.cropName}`
      : 'Farm Soil Improvement Plan',
    titleTa: advisory.cropName
      ? `மண் வள மேம்பாட்டுத் திட்டம் — ${advisory.cropName}`
      : 'பண்ணை மண் வள மேம்பாட்டுத் திட்டம்',
    steps,
    idempotencyKey: makeId('plan-idem'),
  };

  if (token) {
    const res = await apiRequest<{ success: boolean; plan?: SoilImprovementPlanRecord; message?: string }>(
      '/api/tools/soil/plans',
      { method: 'POST', token, body: payload, timeoutMs: 12000 }
    );
    if (res.ok && res.data?.plan) {
      const cacheKey = `${PLANS_CACHE_PREFIX}${userId}:${advisory.farmId}`;
      const prev = await readJsonArray<SoilImprovementPlanRecord>(cacheKey);
      await writeJsonArray(cacheKey, [res.data.plan, ...prev].slice(0, 30));
      return { ok: true, plan: res.data.plan };
    }
    if (res.errorKind !== 'network' && res.errorKind !== 'timeout') {
      return { ok: false, errorMessage: res.message || 'Could not create plan' };
    }
  }

  const offlinePlan: SoilImprovementPlanRecord = {
    planId: makeId('offline-plan'),
    farmId: advisory.farmId,
    advisoryId: advisory.advisoryId,
    testId: advisory.testId || null,
    cropName: advisory.cropName || '',
    titleEn: payload.titleEn,
    titleTa: payload.titleTa,
    status: 'active',
    steps,
    progressLogs: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    offlinePending: true,
  };

  const cacheKey = `${PLANS_CACHE_PREFIX}${userId}:${advisory.farmId}`;
  const prev = await readJsonArray<SoilImprovementPlanRecord>(cacheKey);
  await writeJsonArray(cacheKey, [offlinePlan, ...prev].slice(0, 30));
  await enqueuePendingMutation(userId, {
    id: makeId('mut'),
    kind: 'create_plan',
    farmId: advisory.farmId,
    payload,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, plan: offlinePlan };
}

export async function updateSoilImprovementPlanStep(params: {
  token: string | null;
  userId: string;
  farmId: string;
  planId: string;
  stepId?: string;
  stepStatus?: SoilImprovementStep['status'];
  progressNote?: string;
}): Promise<{ ok: boolean; plan?: SoilImprovementPlanRecord; errorMessage?: string }> {
  const { token, userId, farmId, planId, stepId, stepStatus, progressNote } = params;
  const body = { stepId, stepStatus, progressNote };

  if (token && !planId.startsWith('offline-plan')) {
    const res = await apiRequest<{ success: boolean; plan?: SoilImprovementPlanRecord; message?: string }>(
      `/api/tools/soil/plans/${encodeURIComponent(planId)}`,
      { method: 'PATCH', token, body, timeoutMs: 12000 }
    );
    if (res.ok && res.data?.plan) {
      const cacheKey = `${PLANS_CACHE_PREFIX}${userId}:${farmId}`;
      const prev = await readJsonArray<SoilImprovementPlanRecord>(cacheKey);
      const next = prev.map((p) => (p.planId === planId ? res.data!.plan! : p));
      await writeJsonArray(cacheKey, next);
      return { ok: true, plan: res.data.plan };
    }
    if (res.errorKind !== 'network' && res.errorKind !== 'timeout') {
      return { ok: false, errorMessage: res.message || 'Failed to update plan' };
    }
  }

  // Offline local update
  const cacheKey = `${PLANS_CACHE_PREFIX}${userId}:${farmId}`;
  const prev = await readJsonArray<SoilImprovementPlanRecord>(cacheKey);
  let updatedPlan: SoilImprovementPlanRecord | undefined;
  const next = prev.map((p) => {
    if (p.planId !== planId) return p;
    const steps = p.steps.map((s) =>
      stepId && s.stepId === stepId && stepStatus
        ? { ...s, status: stepStatus, completedAt: stepStatus === 'completed' ? new Date().toISOString() : null }
        : s
    );
    const logs = progressNote?.trim()
      ? [
          {
            logId: makeId('log'),
            date: new Date().toISOString(),
            note: progressNote.trim(),
            completedCount: steps.filter((s) => s.status === 'completed').length,
          },
          ...p.progressLogs,
        ]
      : p.progressLogs;
    const allDone = steps.length > 0 && steps.every((s) => s.status === 'completed' || s.status === 'skipped');
    updatedPlan = {
      ...p,
      steps,
      progressLogs: logs,
      status: allDone ? 'completed' : 'active',
      updatedAt: new Date().toISOString(),
      offlinePending: true,
    };
    return updatedPlan;
  });
  await writeJsonArray(cacheKey, next);

  if (!planId.startsWith('offline-plan')) {
    await enqueuePendingMutation(userId, {
      id: makeId('mut'),
      kind: 'update_plan',
      farmId,
      planId,
      payload: body,
      createdAt: new Date().toISOString(),
    });
  }

  return { ok: Boolean(updatedPlan), plan: updatedPlan };
}

