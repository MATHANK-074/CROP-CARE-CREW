import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';
import type { CowRecord } from './livestockService';

export type MilkSession = 'Morning' | 'Evening';
export type MilkHistoryPeriod = 'week' | 'month' | 'all';

export interface MilkRecordItem {
  _id: string;
  user: string;
  farmId?: string | null;
  livestock: string;
  date: string;
  recordingDate: string;
  session: MilkSession | 'Other';
  yieldLiters: number;
  quantityUnit?: 'L';
  notes?: string;
  linkedTaskId?: string | null;
  syncStatus?: 'synced' | 'pending_sync';
}

export interface MilkHistorySummary {
  totalMilkLiters: number;
  recordedDays: number;
  averagePerRecordedDayLiters: number | null;
}

export interface CreateMilkRecordPayload {
  farmId?: string | null;
  recordingDate: string;
  session: MilkSession;
  yieldLiters: number;
  notes?: string;
  linkedTaskId?: string | null;
  idempotencyKey: string;
}

export interface MilkDraft {
  animalId: string | null;
  recordingDate: string;
  session: MilkSession | null;
  quantityText: string;
  notes: string;
}

const DRAFT_PREFIX = '@krishiguard/milk_draft:';
const PENDING_PREFIX = '@krishiguard/milk_pending:';

export function getTodayLocalDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const d = new Date(`${val}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === val;
}

export function roundLiters(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function formatLitersDisplay(val: number): string {
  const r = roundLiters(val);
  return r % 1 === 0 ? r.toFixed(2) : String(Number(r.toFixed(3)));
}

export function evaluateCowMilkEligibilityClient(
  cow: CowRecord,
  recordingDate: string,
  todayIso: string
): { eligible: boolean; reason?: 'calf_or_male' | 'dry_today' | 'historical_review_required' } {
  const isCalf =
    cow.cattleStage === 'newborn_calf' ||
    cow.cattleStage === 'growing_calf' ||
    String(cow.category || '').toLowerCase() === 'calf';
  const isMale =
    cow.sex === 'male' ||
    String(cow.category || '').toLowerCase() === 'bull';
  if (isCalf || isMale) {
    return { eligible: false, reason: 'calf_or_male' };
  }

  const isCurrentlyLactating =
    cow.lactationStatus === 'lactating' || cow.status === 'Milking';

  if (recordingDate >= todayIso) {
    return isCurrentlyLactating
      ? { eligible: true }
      : { eligible: false, reason: 'dry_today' };
  }

  // Historical date: allow confirmed lactating or cows with known lactation/calving classification
  if (isCurrentlyLactating) return { eligible: true };
  if (cow.classification?.lifeStage === 'adult' && cow.lactationStatus === 'dry') {
    return { eligible: false, reason: 'historical_review_required' };
  }
  return { eligible: false, reason: 'historical_review_required' };
}

export function createInitialMilkDraft(
  animalId: string | null = null,
  session: MilkSession | null = null
): MilkDraft {
  return {
    animalId,
    recordingDate: getTodayLocalDateIso(),
    session,
    quantityText: '',
    notes: '',
  };
}

export async function saveMilkDraft(userId: string, farmId: string, draft: MilkDraft): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${DRAFT_PREFIX}${userId}:${farmId}`, JSON.stringify(draft));
  } catch {
    // Non-blocking
  }
}

export async function loadMilkDraft(userId: string, farmId: string): Promise<MilkDraft | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as MilkDraft) : null;
  } catch {
    return null;
  }
}

export async function clearMilkDraft(userId: string, farmId: string): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.removeItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
  } catch {
    // Non-blocking
  }
}

interface PendingMilkQueueItem {
  animalId: string;
  farmId: string;
  payload: CreateMilkRecordPayload;
}

async function listPendingMilkQueue(userId: string, farmId: string): Promise<PendingMilkQueueItem[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingMilkQueueItem[]) : [];
  } catch {
    return [];
  }
}

async function savePendingMilkQueue(
  userId: string,
  farmId: string,
  items: PendingMilkQueueItem[]
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${PENDING_PREFIX}${userId}:${farmId}`, JSON.stringify(items));
  } catch {
    // Non-blocking
  }
}

export async function flushPendingMilkRecords(session: AuthSession, farmId: string): Promise<number> {
  if (!session?.user?.id || !farmId) return 0;
  const online = await checkIsOnline();
  if (!online) return 0;

  const queue = await listPendingMilkQueue(session.user.id, farmId);
  if (queue.length === 0) return 0;

  const remaining: PendingMilkQueueItem[] = [];
  let synced = 0;

  for (const item of queue) {
    const res = await apiRequest<{ record: MilkRecordItem }>(
      `/api/livestock/${encodeURIComponent(item.animalId)}/milk/record`,
      {
        method: 'POST',
        token: session.token,
        body: item.payload,
      }
    );
    if (res.ok || res.status === 409) {
      if (res.ok) synced += 1;
    } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
      // Drop permanently invalid entry
    } else {
      remaining.push(item);
    }
  }

  await savePendingMilkQueue(session.user.id, farmId, remaining);
  return synced;
}

export async function recordMilkEntry(params: {
  session: AuthSession;
  animalId: string;
  farmId: string;
  payload: CreateMilkRecordPayload;
}): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  duplicate?: boolean;
  existingRecord?: MilkRecordItem;
  record?: MilkRecordItem;
  completedTaskId?: string | null;
  error?: string;
}> {
  const { session, animalId, farmId, payload } = params;
  const online = await checkIsOnline();

  if (!online) {
    const queue = await listPendingMilkQueue(session.user.id, farmId);
    const localDup = queue.find(
      (q) =>
        q.animalId === animalId &&
        q.payload.recordingDate === payload.recordingDate &&
        q.payload.session === payload.session
    );
    if (localDup) {
      return {
        ok: false,
        duplicate: true,
        error: 'A milk record is already queued offline for this cow, date, and session.',
      };
    }
    await savePendingMilkQueue(session.user.id, farmId, [
      ...queue,
      { animalId, farmId, payload },
    ]);
    const localRecord: MilkRecordItem = {
      _id: `local_${payload.idempotencyKey}`,
      user: session.user.id,
      farmId,
      livestock: animalId,
      date: `${payload.recordingDate}T06:00:00.000Z`,
      recordingDate: payload.recordingDate,
      session: payload.session,
      yieldLiters: payload.yieldLiters,
      quantityUnit: 'L',
      notes: payload.notes,
      linkedTaskId: payload.linkedTaskId ?? null,
      syncStatus: 'pending_sync',
    };
    return { ok: true, offlineQueued: true, record: localRecord };
  }

  const res = await apiRequest<{
    record?: MilkRecordItem;
    existingRecord?: MilkRecordItem;
    completedTaskId?: string | null;
    code?: string;
    message?: string;
  }>(`/api/livestock/${encodeURIComponent(animalId)}/milk/record`, {
    method: 'POST',
    token: session.token,
    body: { ...payload, farmId },
  });

  if (res.status === 409) {
    return {
      ok: false,
      duplicate: true,
      existingRecord: res.data?.existingRecord,
      error: res.message || 'Milk record already exists for this cow, date, and session.',
    };
  }

  if (!res.ok || !res.data?.record) {
    return { ok: false, error: res.message || 'Failed to save milk record.' };
  }

  return {
    ok: true,
    offlineQueued: false,
    record: { ...res.data.record, syncStatus: 'synced' },
    completedTaskId: res.data.completedTaskId ?? null,
  };
}

export async function fetchAnimalMilkHistory(
  session: AuthSession,
  animalId: string,
  farmId: string,
  period: MilkHistoryPeriod = 'all'
): Promise<{ ok: boolean; records: MilkRecordItem[]; summary: MilkHistorySummary }> {
  await flushPendingMilkRecords(session, farmId);

  const pending = (await listPendingMilkQueue(session.user.id, farmId))
    .filter((q) => q.animalId === animalId)
    .map<MilkRecordItem>((q) => ({
      _id: `local_${q.payload.idempotencyKey}`,
      user: session.user.id,
      farmId,
      livestock: animalId,
      date: `${q.payload.recordingDate}T06:00:00.000Z`,
      recordingDate: q.payload.recordingDate,
      session: q.payload.session,
      yieldLiters: q.payload.yieldLiters,
      quantityUnit: 'L',
      notes: q.payload.notes,
      syncStatus: 'pending_sync',
    }));

  const res = await apiRequest<{
    records?: MilkRecordItem[];
    summary?: MilkHistorySummary;
  }>(
    `/api/livestock/${encodeURIComponent(animalId)}/milk?farmId=${encodeURIComponent(farmId)}&period=${encodeURIComponent(period)}&withSummary=1`,
    { method: 'GET', token: session.token }
  );

  const serverRecords =
    res.ok && Array.isArray(res.data?.records)
      ? res.data.records.map((r) => ({ ...r, syncStatus: 'synced' as const }))
      : [];

  const combined = [...pending, ...serverRecords].sort((a, b) => {
    if (a.recordingDate !== b.recordingDate) return a.recordingDate < b.recordingDate ? 1 : -1;
    if (a.session === b.session) return 0;
    return a.session === 'Morning' ? -1 : 1;
  });

  const totalMilkLiters = roundLiters(
    combined.reduce((sum, r) => sum + Number(r.yieldLiters || 0), 0)
  );
  const recordedDays = new Set(combined.map((r) => r.recordingDate).filter(Boolean)).size;
  const averagePerRecordedDayLiters =
    recordedDays > 0 ? Math.round((totalMilkLiters / recordedDays) * 100) / 100 : null;

  return {
    ok: res.ok,
    records: combined,
    summary: {
      totalMilkLiters,
      recordedDays,
      averagePerRecordedDayLiters,
    },
  };
}

export async function updateMilkRecord(
  session: AuthSession,
  animalId: string,
  logId: string,
  updates: { yieldLiters?: number; notes?: string }
) {
  return apiRequest<{ record: MilkRecordItem }>(
    `/api/livestock/${encodeURIComponent(animalId)}/milk/${encodeURIComponent(logId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: updates,
    }
  );
}
