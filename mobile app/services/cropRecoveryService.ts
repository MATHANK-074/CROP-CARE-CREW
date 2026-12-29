import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { listRecoveryPlans as listLegacyDrafts } from './toolsStorageService';
import type { RecoveryStatus } from '../types/tools';

const CACHE_PREFIX = '@krishiguard/recovery_plans_cache:';
const OUTBOX_PREFIX = '@krishiguard/recovery_outbox:';

export type RecoverySourceType = 'disease_scan' | 'symptom_assessment' | 'manual';
export type ConditionVerificationStatus =
  | 'ai_screened_suspected'
  | 'symptom_assisted_suspected'
  | 'unverified_monitoring'
  | 'farmer_reported';
export type ManagementApproach = 'organic' | 'chemical' | 'integrated' | 'observation_only';
export type ProblemCategory =
  | 'disease'
  | 'pest_attack'
  | 'nutrient_deficiency'
  | 'environmental_stress'
  | 'unknown_condition'
  | 'other';

export interface RecoveryGuidance {
  immediateCare: string[];
  treatmentGuidance: string[];
  monitoring: string[];
  followUp: string;
  limitationNote?: string | null;
}

export interface RemoteRecoveryPlan {
  recoveryPlanId: string;
  farmId: string;
  farmName?: string;
  cultivationCycleId: string;
  cropId: string;
  cropNameSnapshot: string;
  sourceType: RecoverySourceType;
  diagnosisId?: string | null;
  conditionId: string;
  conditionName: string;
  conditionVerificationStatus: ConditionVerificationStatus;
  problemCategory: ProblemCategory;
  observedSeverity: 'low' | 'moderate' | 'high' | 'unknown';
  firstObservedAt: string;
  affectedArea?: { value: number | null; unit: string };
  symptoms: string[];
  notes?: string;
  initialPhotoReferences: string[];
  managementApproach: ManagementApproach;
  status: RecoveryStatus | 'archived';
  nextFollowUpDate?: string | null;
  advisorySourceReferences?: string[];
  guidance?: RecoveryGuidance | null;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  isOfflinePending?: boolean;
  isLegacyDraft?: boolean;
}

export interface RemoteTreatmentRecord {
  treatmentRecordId: string;
  recoveryPlanId: string;
  treatmentDate: string;
  treatmentType: 'organic' | 'chemical' | 'cultural' | 'mechanical' | 'other';
  productName: string;
  quantity?: number | null;
  unit?: string;
  applicationMethod?: string;
  notes?: string;
  expenseAmountInr?: number | null;
  linkedFinanceEntryId?: string | null;
  photoReference?: string | null;
  createdAt?: string;
}

export interface RemoteObservationRecord {
  observationId: string;
  recoveryPlanId: string;
  observationDate: string;
  currentSymptoms: string[];
  newSymptoms: string[];
  observedSeverity: 'low' | 'moderate' | 'high' | 'unknown';
  conditionChange: 'improving' | 'no_improvement' | 'worsening' | 'recovered' | 'not_sure';
  newAffectedCount?: number | null;
  photoReferences: string[];
  notes?: string;
  expertAssistanceNeeded: boolean;
  createdAt?: string;
}

interface OutboxMutation {
  mutationId: string;
  type: 'create_plan' | 'add_treatment' | 'add_observation' | 'update_status' | 'complete_plan' | 'archive_plan';
  planId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

async function getCachedPlans(userId: string): Promise<RemoteRecoveryPlan[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setCachedPlans(userId: string, items: RemoteRecoveryPlan[]): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

async function getOutbox(userId: string): Promise<OutboxMutation[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${OUTBOX_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setOutbox(userId: string, items: OutboxMutation[]): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${OUTBOX_PREFIX}${userId}`, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export async function getPendingRecoveryOutboxCount(userId: string): Promise<number> {
  const box = await getOutbox(userId);
  return box.length;
}

/**
 * Dependency-ordered outbox sync: parent `create_plan` items sync first and remap
 * temporary `local-...` IDs for any dependent treatment/observation/status mutations.
 */
export async function flushRecoveryOutbox(token: string, userId: string): Promise<number> {
  if (!token || !userId) return 0;
  let queue = await getOutbox(userId);
  if (queue.length === 0) return 0;

  const idMap = new Map<string, string>();
  const remaining: OutboxMutation[] = [];
  let synced = 0;

  // Sort so create_plan always runs before dependent mutations
  const ordered = [
    ...queue.filter((m) => m.type === 'create_plan'),
    ...queue.filter((m) => m.type !== 'create_plan'),
  ];

  for (const item of ordered) {
    const targetPlanId = idMap.get(item.planId) || item.planId;
    if (item.type !== 'create_plan' && targetPlanId.startsWith('local-')) {
      remaining.push({ ...item, planId: targetPlanId });
      continue;
    }

    let ok = false;
    if (item.type === 'create_plan') {
      const res = await apiRequest<{ success: boolean; plan?: RemoteRecoveryPlan }>(
        '/api/tools/recovery/plans',
        { method: 'POST', token, body: item.payload }
      );
      if (res.ok && res.data?.plan) {
        idMap.set(item.planId, res.data.plan.recoveryPlanId);
        ok = true;
      }
    } else if (item.type === 'add_treatment') {
      const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(targetPlanId)}/treatments`, {
        method: 'POST',
        token,
        body: item.payload,
      });
      ok = res.ok;
    } else if (item.type === 'add_observation') {
      const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(targetPlanId)}/observations`, {
        method: 'POST',
        token,
        body: item.payload,
      });
      ok = res.ok;
    } else if (item.type === 'update_status') {
      const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(targetPlanId)}/status`, {
        method: 'POST',
        token,
        body: item.payload,
      });
      ok = res.ok;
    } else if (item.type === 'complete_plan') {
      const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(targetPlanId)}/complete`, {
        method: 'POST',
        token,
        body: {},
      });
      ok = res.ok;
    } else if (item.type === 'archive_plan') {
      const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(targetPlanId)}/archive`, {
        method: 'POST',
        token,
        body: {},
      });
      ok = res.ok;
    }

    if (ok) {
      synced += 1;
    } else {
      remaining.push({ ...item, planId: targetPlanId });
    }
  }

  await setOutbox(userId, remaining);
  return synced;
}

export async function fetchRecoveryPlans(params: {
  token?: string;
  userId: string;
}): Promise<{ items: RemoteRecoveryPlan[]; isSynced: boolean; pendingCount: number }> {
  const { token, userId } = params;
  if (token && userId) {
    await flushRecoveryOutbox(token, userId);
    const res = await apiRequest<{ success: boolean; items: RemoteRecoveryPlan[] }>(
      '/api/tools/recovery/plans?limit=50',
      { method: 'GET', token }
    );
    if (res.ok && Array.isArray(res.data?.items)) {
      await setCachedPlans(userId, res.data.items);
      const pendingCount = await getPendingRecoveryOutboxCount(userId);
      return { items: res.data.items, isSynced: pendingCount === 0, pendingCount };
    }
  }

  const cached = await getCachedPlans(userId);
  const legacy = await listLegacyDrafts(userId);
  const legacyMapped: RemoteRecoveryPlan[] = legacy
    .filter((d) => !cached.some((c) => c.recoveryPlanId === d.id))
    .map((d) => ({
      recoveryPlanId: d.id,
      farmId: d.farmId,
      farmName: d.farmName,
      cultivationCycleId: 'legacy-draft',
      cropId: d.cropName.toLowerCase(),
      cropNameSnapshot: d.cropName,
      sourceType: 'manual',
      conditionId: d.diseaseName.toLowerCase().replace(/\s+/g, '_'),
      conditionName: d.diseaseName,
      conditionVerificationStatus: 'farmer_reported',
      problemCategory: 'disease',
      observedSeverity: 'moderate',
      firstObservedAt: d.initialObservationDate,
      symptoms: [],
      initialPhotoReferences: d.initialImageUri ? [d.initialImageUri] : [],
      managementApproach: 'observation_only',
      status: d.status,
      nextFollowUpDate: d.lastFollowUpDate,
      version: 1,
      isLegacyDraft: true,
    }));

  const pendingCount = await getPendingRecoveryOutboxCount(userId);
  return {
    items: [...cached, ...legacyMapped],
    isSynced: false,
    pendingCount,
  };
}

export async function createRecoveryPlan(params: {
  token?: string;
  userId: string;
  payload: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  plan?: RemoteRecoveryPlan;
  duplicatePlan?: RemoteRecoveryPlan;
  queuedOffline?: boolean;
  message?: string;
}> {
  const { token, userId, payload } = params;
  if (token) {
    const res = await apiRequest<{
      success: boolean;
      plan?: RemoteRecoveryPlan;
      existingPlan?: RemoteRecoveryPlan;
      errorCode?: string;
      message?: string;
    }>('/api/tools/recovery/plans', { method: 'POST', token, body: payload });
    if (res.ok && res.data?.plan) {
      const cached = await getCachedPlans(userId);
      await setCachedPlans(userId, [res.data.plan, ...cached.filter((p) => p.recoveryPlanId !== res.data!.plan!.recoveryPlanId)]);
      return { ok: true, plan: res.data.plan };
    }
    if (res.status === 409 && res.data?.existingPlan) {
      return { ok: false, duplicatePlan: res.data.existingPlan, message: res.data.message };
    }
    if (res.status >= 400 && res.status < 500) {
      return { ok: false, message: res.message || 'Validation error' };
    }
  }

  // Offline / unreachable fallback: save in cache + outbox
  const localId = `local-${Date.now()}`;
  const offlinePlan: RemoteRecoveryPlan = {
    recoveryPlanId: localId,
    farmId: String(payload.farmId || ''),
    farmName: String(payload.farmName || ''),
    cultivationCycleId: String(payload.cultivationCycleId || ''),
    cropId: String(payload.cropId || 'crop'),
    cropNameSnapshot: String(payload.cropName || 'Crop'),
    sourceType: (payload.sourceType as RecoverySourceType) || 'manual',
    diagnosisId: (payload.diagnosisId as string) || null,
    conditionId: String(payload.conditionId || 'unknown_condition'),
    conditionName: String(payload.conditionName || 'Observed Condition'),
    conditionVerificationStatus:
      (payload.conditionVerificationStatus as ConditionVerificationStatus) || 'farmer_reported',
    problemCategory: (payload.problemCategory as ProblemCategory) || 'disease',
    observedSeverity: (payload.observedSeverity as 'low' | 'moderate' | 'high' | 'unknown') || 'moderate',
    firstObservedAt: String(payload.firstObservedAt || new Date().toISOString().slice(0, 10)),
    symptoms: Array.isArray(payload.symptoms) ? (payload.symptoms as string[]) : [],
    notes: String(payload.notes || ''),
    initialPhotoReferences: Array.isArray(payload.initialPhotoReferences)
      ? (payload.initialPhotoReferences as string[])
      : [],
    managementApproach: (payload.managementApproach as ManagementApproach) || 'observation_only',
    status: 'not_started',
    nextFollowUpDate: (payload.nextFollowUpDate as string) || null,
    version: 1,
    isOfflinePending: true,
  };
  const cached = await getCachedPlans(userId);
  await setCachedPlans(userId, [offlinePlan, ...cached]);
  const box = await getOutbox(userId);
  box.push({
    mutationId: `mut-${Date.now()}`,
    type: 'create_plan',
    planId: localId,
    payload,
    createdAt: new Date().toISOString(),
  });
  await setOutbox(userId, box);
  return { ok: true, plan: offlinePlan, queuedOffline: true };
}

export async function fetchRecoveryPlanDetail(params: {
  token?: string;
  userId: string;
  planId: string;
}): Promise<{
  plan: RemoteRecoveryPlan | null;
  treatments: RemoteTreatmentRecord[];
  observations: RemoteObservationRecord[];
}> {
  const { token, userId, planId } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest<{
      success: boolean;
      plan: RemoteRecoveryPlan;
      treatments: RemoteTreatmentRecord[];
      observations: RemoteObservationRecord[];
    }>(`/api/tools/recovery/plans/${encodeURIComponent(planId)}`, { method: 'GET', token });
    if (res.ok && res.data?.plan) {
      return {
        plan: res.data.plan,
        treatments: res.data.treatments || [],
        observations: res.data.observations || [],
      };
    }
  }
  const cached = await getCachedPlans(userId);
  const found = cached.find((p) => p.recoveryPlanId === planId) || null;
  return { plan: found, treatments: [], observations: [] };
}

export async function recordRecoveryTreatment(params: {
  token?: string;
  userId: string;
  planId: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; queuedOffline?: boolean; message?: string }> {
  const { token, userId, planId, payload } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(planId)}/treatments`, {
      method: 'POST',
      token,
      body: payload,
    });
    if (res.ok) return { ok: true };
    if (res.status >= 400 && res.status < 500) return { ok: false, message: res.message };
  }
  const box = await getOutbox(userId);
  box.push({ mutationId: `mut-${Date.now()}`, type: 'add_treatment', planId, payload, createdAt: new Date().toISOString() });
  await setOutbox(userId, box);
  return { ok: true, queuedOffline: true };
}

export async function recordRecoveryObservation(params: {
  token?: string;
  userId: string;
  planId: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; queuedOffline?: boolean; message?: string }> {
  const { token, userId, planId, payload } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(planId)}/observations`, {
      method: 'POST',
      token,
      body: payload,
    });
    if (res.ok) return { ok: true };
    if (res.status >= 400 && res.status < 500) return { ok: false, message: res.message };
  }
  const box = await getOutbox(userId);
  box.push({ mutationId: `mut-${Date.now()}`, type: 'add_observation', planId, payload, createdAt: new Date().toISOString() });
  await setOutbox(userId, box);
  return { ok: true, queuedOffline: true };
}

export async function updateRecoveryPlanStatus(params: {
  token?: string;
  userId: string;
  planId: string;
  status: RecoveryStatus;
}): Promise<{ ok: boolean; queuedOffline?: boolean }> {
  const { token, userId, planId, status } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(planId)}/status`, {
      method: 'POST',
      token,
      body: { status },
    });
    if (res.ok) return { ok: true };
  }
  const box = await getOutbox(userId);
  box.push({ mutationId: `mut-${Date.now()}`, type: 'update_status', planId, payload: { status }, createdAt: new Date().toISOString() });
  await setOutbox(userId, box);
  return { ok: true, queuedOffline: true };
}

export async function completeRecoveryPlan(params: {
  token?: string;
  userId: string;
  planId: string;
}): Promise<{ ok: boolean; queuedOffline?: boolean }> {
  const { token, userId, planId } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(planId)}/complete`, {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) return { ok: true };
  }
  const box = await getOutbox(userId);
  box.push({ mutationId: `mut-${Date.now()}`, type: 'complete_plan', planId, payload: {}, createdAt: new Date().toISOString() });
  await setOutbox(userId, box);
  return { ok: true, queuedOffline: true };
}

export async function archiveRecoveryPlan(params: {
  token?: string;
  userId: string;
  planId: string;
}): Promise<{ ok: boolean; queuedOffline?: boolean }> {
  const { token, userId, planId } = params;
  if (token && !planId.startsWith('local-')) {
    const res = await apiRequest(`/api/tools/recovery/plans/${encodeURIComponent(planId)}/archive`, {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) return { ok: true };
  }
  const box = await getOutbox(userId);
  box.push({ mutationId: `mut-${Date.now()}`, type: 'archive_plan', planId, payload: {}, createdAt: new Date().toISOString() });
  await setOutbox(userId, box);
  return { ok: true, queuedOffline: true };
}
