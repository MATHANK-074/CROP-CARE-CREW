import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { API_BASE_URL, API_REQUEST_TIMEOUT_MS } from '../config/api';
import { apiRequest } from './api/client';
import { optimizeProfileImage } from './profilePhotoService';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';
import type { CattleClassificationResult } from './cattleClassificationLabels';
import type { CattleCareProfile } from './cattleCareProfileLabels';

const COW_DRAFT_PREFIX = '@krishiguard/cow_reg_draft_v2:';

export type CattleStageId = 'newborn_calf' | 'growing_calf' | 'adult_cow';
export type CattleSexId = 'female' | 'male' | 'unknown';

export interface CowRecord {
  _id: string;
  cowId?: string;
  name?: string;
  earTag?: string | null;
  tagId: string;
  species: string;
  category: string;
  cattleStage?: CattleStageId;
  sex?: CattleSexId;
  lifeStage?: string;
  breed?: string;
  breedOption?: string;
  status?: string;
  lactationStatus?: string;
  profile_img?: string;
  farmId?: string | null;
  todayMilkLiters?: number | null;
  classification?: CattleClassificationResult | null;
}

export interface LivestockDashboardSummary {
  cows: CowRecord[];
  totalCows: number;
  lactatingCowsCount: number;
  milkTodayLiters: number | null;
  careTasksCount: number | null;
  healthAlertsCount: number | null;
  farmScopedSupported: boolean;
}

export type BreedOptionId =
  | 'jersey'
  | 'hf'
  | 'kangayam'
  | 'gir'
  | 'sahiwal'
  | 'crossbred'
  | 'other'
  | 'not_sure';

export type AgeInputType = 'dob' | 'approx' | 'unknown';
export type LactationStatusId = 'lactating' | 'dry' | 'heifer' | 'not_sure';
export type PregnancyStatusId = 'confirmed_pregnant' | 'not_pregnant' | 'not_sure' | 'not_recorded';

export interface CowRegistrationDraft {
  cowId: string;
  idempotencyKey: string;
  farmId: string;
  cattleStage: CattleStageId;
  sex: CattleSexId;
  step: number;
  syncStatus: 'draft_saved' | 'pending_sync';
  name: string;
  earTag: string;
  photoUri: string | null;
  motherCowId: string;
  birthWeight: string;
  currentWeight: string;
  breedOption: BreedOptionId;
  customBreed: string;
  ageInputType: AgeInputType;
  birthDate: string;
  approxAgeYears: string;
  approxAgeMonths: string;
  lactationStatus: LactationStatusId;
  baselineMorningMilk: string;
  baselineEveningMilk: string;
  pregnancyStatus: PregnancyStatusId;
  lastCalvingDate: string;
  previousCalvingsCount: string;
  lastInseminationDate: string;
  farmerReportedHealthStatus: string;
  knownHealthConcerns: string;
  previousVaccination: string;
  ongoingTreatment: string;
  updatedAt: string;
}

export function createInitialCowDraft(
  farmId: string,
  cattleStage: CattleStageId = 'adult_cow'
): CowRegistrationDraft {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now();
  return {
    cowId: `cow_${ts}_${rand}`,
    idempotencyKey: `idem_${ts}_${rand}`,
    farmId,
    cattleStage,
    sex: cattleStage === 'adult_cow' ? 'female' : 'unknown',
    step: 0,
    syncStatus: 'draft_saved',
    name: '',
    earTag: '',
    photoUri: null,
    motherCowId: '',
    birthWeight: '',
    currentWeight: '',
    breedOption: 'not_sure',
    customBreed: '',
    ageInputType: 'unknown',
    birthDate: '',
    approxAgeYears: '',
    approxAgeMonths: '',
    lactationStatus: 'not_sure',
    baselineMorningMilk: '',
    baselineEveningMilk: '',
    pregnancyStatus: 'not_recorded',
    lastCalvingDate: '',
    previousCalvingsCount: '',
    lastInseminationDate: '',
    farmerReportedHealthStatus: 'not_recorded',
    knownHealthConcerns: '',
    previousVaccination: '',
    ongoingTreatment: '',
    updatedAt: new Date().toISOString(),
  };
}

export async function saveCowDraft(
  userId: string,
  farmId: string,
  draft: CowRegistrationDraft
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(
      `${COW_DRAFT_PREFIX}${userId}:${farmId}`,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Non-fatal
  }
}

export async function loadCowDraft(
  userId: string,
  farmId: string
): Promise<CowRegistrationDraft | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${COW_DRAFT_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CowRegistrationDraft;
  } catch {
    return null;
  }
}

export async function clearCowDraft(userId: string, farmId: string): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.removeItem(`${COW_DRAFT_PREFIX}${userId}:${farmId}`);
  } catch {
    // Ignore
  }
}

export async function fetchCowDashboardSummary(
  session: AuthSession,
  farmId: string
): Promise<LivestockDashboardSummary> {
  const qs = farmId ? `?farmId=${encodeURIComponent(farmId)}` : '';
  const [listRes, statsRes] = await Promise.all([
    apiRequest<Record<string, any>[]>(`/api/livestock${qs}`, { token: session.token }),
    apiRequest<Record<string, any>>('/api/livestock/dashboard/stats', { token: session.token }),
  ]);

  const rawList: Record<string, any>[] =
    listRes.ok && Array.isArray(listRes.data) ? listRes.data : [];

  const cowsOnly: CowRecord[] = rawList
    .filter((item) => {
      const cat = String(item?.category || '').toLowerCase();
      const sp = String(item?.species || '').toLowerCase();
      if (cat.includes('buffalo')) return false;
      if (cat === 'cow' || cat === 'calf' || cat === 'bull') return true;
      if (sp === 'cattle') return true;
      return false;
    })
    .filter((item) => !item?.farmId || String(item.farmId) === farmId)
    .map((item) => ({
      _id: String(item._id),
      cowId: item.cowId ? String(item.cowId) : undefined,
      name: item.name ? String(item.name) : undefined,
      earTag: item.earTag ? String(item.earTag) : null,
      tagId: String(item.tagId || item._id),
      species: String(item.species || 'Cattle'),
      category: String(item.category || 'Cow'),
      cattleStage: item.cattleStage || (item.category === 'Calf' ? 'growing_calf' : 'adult_cow'),
      sex: item.sex || (item.gender === 'Male' ? 'male' : item.gender === 'Female' ? 'female' : 'unknown'),
      lifeStage: item.lifeStage ? String(item.lifeStage) : undefined,
      breed: item.breed ? String(item.breed) : undefined,
      breedOption: item.breedOption ? String(item.breedOption) : undefined,
      status: item.status ? String(item.status) : undefined,
      lactationStatus: item.lactationStatus ? String(item.lactationStatus) : undefined,
      profile_img: item.profile_img ? String(item.profile_img) : undefined,
      farmId: item.farmId ? String(item.farmId) : null,
      todayMilkLiters:
        typeof item.todayMilkLiters === 'number' ? item.todayMilkLiters : null,
      classification: item.classification || null,
    }));

  const hasCows = cowsOnly.length > 0;
  // Exclude calves and male animals from lactating cow counts
  const lactatingCowsCount = cowsOnly.filter(
    (c) =>
      c.cattleStage === 'adult_cow' &&
      c.sex !== 'male' &&
      (c.lactationStatus === 'lactating' || c.status === 'Milking')
  ).length;

  const milkValues = cowsOnly
    .map((c) => c.todayMilkLiters)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const milkTodayLiters =
    milkValues.length > 0 ? Math.round(milkValues.reduce((a, b) => a + b, 0) * 10) / 10 : null;

  let careTasksCount: number | null = null;
  let healthAlertsCount: number | null = null;

  if (statsRes.ok && statsRes.data && hasCows) {
    const deliveries = Array.isArray(statsRes.data.upcomingDeliveries)
      ? statsRes.data.upcomingDeliveries.length
      : 0;
    const heat = Array.isArray(statsRes.data.dueForHeat) ? statsRes.data.dueForHeat.length : 0;
    careTasksCount = deliveries + heat;
    if (typeof statsRes.data.healthAlertsCount === 'number') {
      healthAlertsCount = statsRes.data.healthAlertsCount;
    }
  }

  return {
    cows: cowsOnly,
    totalCows: cowsOnly.length,
    lactatingCowsCount,
    milkTodayLiters,
    careTasksCount,
    healthAlertsCount,
    farmScopedSupported: rawList.every((item) => Boolean(item?.farmId)),
  };
}

async function uploadCowPhoto(
  session: AuthSession,
  animalMongoId: string,
  imageUri: string
): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);
  try {
    const optimized = await optimizeProfileImage(imageUri);
    const formData = new FormData();
    if (Platform.OS === 'web') {
      const blobRes = await fetch(optimized.uri);
      const blob = await blobRes.blob();
      formData.append('profileImage', blob, `cow_${animalMongoId}.jpg`);
    } else {
      formData.append('profileImage', {
        uri: optimized.uri,
        name: `cow_${animalMongoId}.jpg`,
        type: 'image/jpeg',
      } as unknown as Blob);
    }

    const res = await fetch(`${API_BASE_URL}/api/livestock/${animalMongoId}/profile-image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      body: formData,
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function registerCow(params: {
  session: AuthSession;
  userId: string;
  draft: CowRegistrationDraft;
}): Promise<{
  ok: boolean;
  status: 'completed' | 'pending_sync' | 'validation_error' | 'duplicate_ear_tag' | 'error';
  message?: string;
  cow?: CowRecord;
}> {
  const { session, userId, draft } = params;
  const online = await checkIsOnline();

  if (!online) {
    const pendingDraft: CowRegistrationDraft = {
      ...draft,
      syncStatus: 'pending_sync',
    };
    await saveCowDraft(userId, draft.farmId, pendingDraft);
    return { ok: true, status: 'pending_sync' };
  }

  const isAdultCow = draft.cattleStage === 'adult_cow';
  const payload = {
    farmId: draft.farmId,
    cowId: draft.cowId,
    idempotencyKey: draft.idempotencyKey,
    cattleStage: draft.cattleStage,
    sex: isAdultCow ? 'female' : draft.sex,
    name: draft.name.trim(),
    earTag: draft.earTag.trim() || null,
    motherCowId: draft.cattleStage === 'newborn_calf' && draft.motherCowId ? draft.motherCowId : null,
    birthWeight:
      draft.cattleStage === 'newborn_calf' && draft.birthWeight.trim() !== ''
        ? Number(draft.birthWeight)
        : null,
    currentWeight:
      draft.cattleStage === 'growing_calf' && draft.currentWeight.trim() !== ''
        ? Number(draft.currentWeight)
        : null,
    breedOption: draft.breedOption,
    customBreed: draft.breedOption === 'other' ? draft.customBreed.trim() : undefined,
    ageInputType:
      draft.cattleStage === 'newborn_calf'
        ? draft.birthDate.trim()
          ? 'dob'
          : 'unknown'
        : draft.ageInputType,
    birthDate:
      (draft.ageInputType === 'dob' || draft.cattleStage === 'newborn_calf') && draft.birthDate.trim()
        ? draft.birthDate.trim()
        : null,
    approxAgeYears:
      draft.cattleStage !== 'newborn_calf' &&
      draft.ageInputType === 'approx' &&
      draft.approxAgeYears.trim() !== ''
        ? Number(draft.approxAgeYears)
        : null,
    approxAgeMonths:
      draft.cattleStage !== 'newborn_calf' &&
      draft.ageInputType === 'approx' &&
      draft.approxAgeMonths.trim() !== ''
        ? Number(draft.approxAgeMonths)
        : null,
    lactationStatus: isAdultCow ? draft.lactationStatus : 'not_sure',
    baselineMorningMilkLiters:
      isAdultCow && draft.lactationStatus === 'lactating' && draft.baselineMorningMilk.trim() !== ''
        ? Number(draft.baselineMorningMilk)
        : null,
    baselineEveningMilkLiters:
      isAdultCow && draft.lactationStatus === 'lactating' && draft.baselineEveningMilk.trim() !== ''
        ? Number(draft.baselineEveningMilk)
        : null,
    breedingSummary: isAdultCow
      ? {
          pregnancyStatus: draft.pregnancyStatus,
          lastCalvingDate: draft.lastCalvingDate.trim() || null,
          previousCalvingsCount:
            draft.previousCalvingsCount.trim() !== '' ? Number(draft.previousCalvingsCount) : null,
          lastInseminationDate: draft.lastInseminationDate.trim() || null,
        }
      : {
          pregnancyStatus: 'not_recorded',
          lastCalvingDate: null,
          previousCalvingsCount: null,
          lastInseminationDate: null,
        },
    healthSummary: {
      farmerReportedStatus: draft.farmerReportedHealthStatus || 'not_recorded',
      knownConcerns: draft.knownHealthConcerns.trim() || null,
      previousVaccination: isAdultCow ? draft.previousVaccination.trim() || null : null,
      ongoingTreatment: isAdultCow ? draft.ongoingTreatment.trim() || null : null,
    },
  };

  // Pass plain object — apiRequest() calls JSON.stringify(body) internally!
  const res = await apiRequest<Record<string, any>>('/api/livestock/cows', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok) {
    if (res.status === 409) {
      return {
        ok: false,
        status: 'duplicate_ear_tag',
        message: res.message || 'An animal with this Ear Tag already exists.',
      };
    }
    if (res.status === 400 || res.status === 403 || res.status === 404) {
      return {
        ok: false,
        status: 'validation_error',
        message: res.message || 'Invalid cow registration details.',
      };
    }
    return {
      ok: false,
      status: 'error',
      message: res.message || 'Could not register animal. Your draft has been preserved.',
    };
  }

  const savedId = res.data?._id ? String(res.data._id) : '';
  if (savedId && draft.photoUri) {
    await uploadCowPhoto(session, savedId, draft.photoUri);
  }

  await clearCowDraft(userId, draft.farmId);
  return {
    ok: true,
    status: 'completed',
    cow: res.data as CowRecord,
  };
}

export async function fetchCattleCareProfile(
  session: AuthSession,
  animalId: string,
  farmId?: string | null
): Promise<CattleCareProfile | null> {
  const qs = farmId ? `?farmId=${encodeURIComponent(farmId)}` : '';
  const res = await apiRequest<{ careProfile: CattleCareProfile }>(
    `/api/livestock/${encodeURIComponent(animalId)}/care-profile${qs}`,
    { token: session.token }
  );
  return res.ok && res.data?.careProfile ? res.data.careProfile : null;
}

export interface CattleCareSummaryResponse {
  animal: {
    _id: string;
    name?: string;
    tagId: string;
    earTag?: string | null;
    cattleStage?: string;
    sex?: string;
    isArchived: boolean;
  };
  classification: CattleClassificationResult;
  careProfile: CattleCareProfile;
  configuredRoutines: Record<string, boolean>;
  veterinaryReminders: Array<{
    reminderId?: string;
    templateId: string;
    confirmedBy?: string;
    scheduledDate: string;
    notes?: string;
    sourceClassification?: string;
    status?: string;
  }>;
  todayPendingTasks: Array<{ _id: string; taskId: string; title: string; titleTa?: string; status: string }>;
  todayCompletedTasks: Array<{ _id: string; taskId: string; title: string; titleTa?: string; status: string }>;
  historyTasks: Array<{
    _id: string;
    taskId: string;
    title: string;
    titleTa?: string;
    scheduledLocalDate?: string;
    status: string;
  }>;
  completionPercent: number | null;
}

export async function fetchCattleCareSummary(
  session: AuthSession,
  animalId: string
): Promise<CattleCareSummaryResponse | null> {
  const res = await apiRequest<CattleCareSummaryResponse>(
    `/api/livestock/${encodeURIComponent(animalId)}/care-summary`,
    { token: session.token }
  );
  return res.ok && res.data?.careProfile ? res.data : null;
}

export async function updateCattleCareRoutines(
  session: AuthSession,
  animalId: string,
  payload: {
    configuredRoutines?: Record<string, boolean>;
    veterinaryReminder?: {
      templateId: string;
      confirmedBy?: string;
      scheduledDate: string;
      notes?: string;
    };
    cancelVeterinaryReminderId?: string;
  }
) {
  return apiRequest<{ animal: CowRecord; reconcileResult: unknown }>(
    `/api/livestock/${encodeURIComponent(animalId)}/care-routines`,
    {
      method: 'PATCH',
      token: session.token,
      body: payload,
    }
  );
}
