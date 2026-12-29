import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CropDiagnosisResult,
  RecoveryObservation,
  RecoveryPlan,
  RecoveryStatus,
  SavedAdvisory,
} from '../types/tools';

const SAVED_ADVISORIES_PREFIX = '@krishiguard/tools_saved_advisories:';
const RECOVERY_PLANS_PREFIX = '@krishiguard/tools_recovery_plans:';
const PREDICTION_HISTORY_PREFIX = '@krishiguard/tools_prediction_history:';

export interface PredictionHistoryItem {
  id: string;
  userId: string;
  farmId?: string;
  farmName?: string;
  cropName: string;
  predictionType: 'disease' | 'nutrient' | 'pest';
  status: CropDiagnosisResult['status'];
  title: string;
  imageUri?: string | null;
  createdAt: string;
}

export async function listSavedAdvisories(userId: string): Promise<SavedAdvisory[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${SAVED_ADVISORIES_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveAdvisoryItem(
  userId: string,
  item: Omit<SavedAdvisory, 'userId' | 'savedAt'>
): Promise<SavedAdvisory[]> {
  const existing = await listSavedAdvisories(userId);
  const nextItem: SavedAdvisory = {
    ...item,
    userId,
    savedAt: new Date().toISOString(),
  };
  const deduped = existing.filter((x) => x.id !== item.id);
  const next = [nextItem, ...deduped].slice(0, 50);
  try {
    await AsyncStorage.setItem(`${SAVED_ADVISORIES_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export async function removeSavedAdvisory(
  userId: string,
  id: string
): Promise<SavedAdvisory[]> {
  const existing = await listSavedAdvisories(userId);
  const next = existing.filter((x) => x.id !== id);
  try {
    await AsyncStorage.setItem(`${SAVED_ADVISORIES_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export async function listRecoveryPlans(userId: string): Promise<RecoveryPlan[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${RECOVERY_PLANS_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveRecoveryPlanDraft(
  userId: string,
  plan: Omit<RecoveryPlan, 'isLocalDraft'>
): Promise<RecoveryPlan[]> {
  const existing = await listRecoveryPlans(userId);
  const nextPlan: RecoveryPlan = { ...plan, isLocalDraft: true };
  const next = [nextPlan, ...existing.filter((p) => p.id !== plan.id)].slice(0, 40);
  try {
    await AsyncStorage.setItem(`${RECOVERY_PLANS_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export async function addRecoveryObservationDraft(params: {
  userId: string;
  planId: string;
  status: RecoveryStatus;
  notes: string;
  photoUri?: string | null;
}): Promise<RecoveryPlan | null> {
  const plans = await listRecoveryPlans(params.userId);
  const idx = plans.findIndex((p) => p.id === params.planId);
  if (idx < 0) return null;

  const obs: RecoveryObservation = {
    id: `obs-${Date.now()}`,
    observedAt: new Date().toISOString().slice(0, 10),
    status: params.status,
    notes: params.notes.trim(),
    photoUri: params.photoUri ?? null,
  };

  const updated: RecoveryPlan = {
    ...plans[idx],
    status: params.status,
    lastFollowUpDate: obs.observedAt,
    observations: [obs, ...plans[idx].observations],
    isLocalDraft: true,
  };
  const next = [...plans];
  next[idx] = updated;

  try {
    await AsyncStorage.setItem(`${RECOVERY_PLANS_PREFIX}${params.userId}`, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return updated;
}

export async function listPredictionHistory(userId: string): Promise<PredictionHistoryItem[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PREDICTION_HISTORY_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
