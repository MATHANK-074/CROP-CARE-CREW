import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

export type MilkSessionType = 'Morning' | 'Evening' | 'Other';
export type MilkQualityStatus = 'normal' | 'colostrum' | 'unsafe_withdrawal' | 'spoiled';
export type MilkAllocationType = 'household' | 'calf_feeding' | 'wastage' | 'other' | 'sale';
export type MilkBuyerType = 'aavin_coop' | 'private_dairy' | 'direct_customer' | 'other';
export type MilkPaymentStatus = 'paid' | 'partial' | 'pending';
export type MilkPaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';

export interface MilkRecordDto {
  _id: string;
  recordId: string;
  farmId: string;
  cattleId: string;
  cattleNameSnapshot: string;
  cattleTagId?: string;
  cattleBreed?: string;
  recordingDate: string;
  milkingTimestamp: string;
  session: MilkSessionType;
  additionalSessionLabel?: string;
  quantityLiters: number;
  quantityMl: number;
  fatPercentage: number | null;
  snfPercentage: number | null;
  qualityStatus: MilkQualityStatus;
  zeroProductionReason?: string;
  notes?: string;
  version: number;
  syncStatus?: 'synced' | 'pending_sync' | 'needs_attention';
  correctionHistory?: Array<{
    previousQuantityLiters: number;
    newQuantityLiters: number;
    reason: string;
    correctedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CattleTodayMilkRow {
  cattleId: string;
  name: string;
  tagId: string;
  breed: string;
  cattleStage?: string;
  morningLiters: number | null;
  eveningLiters: number | null;
  otherLiters: number | null;
  totalLiters: number;
  sessionsRecordedCount: number;
  hasRecordsToday: boolean;
}

export interface MilkDashboardSummary {
  farmId: string;
  date: string;
  todayTotalLiters: number;
  lactatingCattleCount: number;
  todaySalesValueINR: number;
  todayPaymentsReceivedINR: number;
  averageDailyYieldLiters: number | null;
  avgObservationDays: number;
  todayCattleRecords: CattleTodayMilkRow[];
  trend: {
    totalLiters: number;
    points: Array<{ date: string; totalLiters: number }>;
  };
}

export interface MilkAnalyticsResponse {
  farmId: string;
  from: string;
  to: string;
  totalLiters: number;
  averageDailyLiters: number | null;
  recordedDaysCount: number;
  calendarDaysCount: number;
  morningTotalLiters: number;
  eveningTotalLiters: number;
  otherTotalLiters: number;
  highestDailyLiters: number | null;
  highestDailyDate: string | null;
  salesSummary: {
    totalSoldLiters: number;
    totalSalesValueINR: number;
    totalReceivedINR: number;
    totalPendingINR: number;
  };
  allocationSummary: {
    householdLiters: number;
    calfFeedingLiters: number;
    wastageLiters: number;
    otherLiters: number;
    saleLiters: number;
  };
  dailyTrends: Array<{
    date: string;
    totalLiters: number;
    morningLiters: number;
    eveningLiters: number;
    otherLiters: number;
  }>;
  cattleComparison: Array<{
    cattleId: string;
    name: string;
    tagId: string;
    totalLiters: number;
    sessionsCount: number;
  }>;
  qualitySummary: {
    measuredCount: number;
    avgFatPct: number | null;
    avgSnfPct: number | null;
    trends: Array<{ date: string; avgFatPct: number | null; avgSnfPct: number | null }>;
  };
}

export interface MilkAllocationDto {
  _id: string;
  allocationId: string;
  farmId: string;
  allocationDate: string;
  allocationType: MilkAllocationType;
  quantityLiters: number;
  notes?: string;
  saleId?: string | null;
  createdAt: string;
}

export interface MilkSaleDto {
  _id: string;
  saleId: string;
  farmId: string;
  saleDate: string;
  buyerType: MilkBuyerType;
  buyerName: string;
  quantityLiters: number;
  pricePerLiterINR: number;
  totalAmountINR: number;
  receivedAmountINR: number;
  pendingAmountINR: number;
  paymentStatus: MilkPaymentStatus;
  paymentMethod?: MilkPaymentMethod | null;
  fatPercentage?: number | null;
  snfPercentage?: number | null;
  linkedFinanceEntryId?: string | null;
  notes?: string;
  payments?: Array<{
    paymentId: string;
    amountINR: number;
    paymentDate: string;
    paymentMethod?: MilkPaymentMethod | null;
    linkedFinanceEntryId?: string | null;
    notes?: string;
  }>;
  syncStatus?: 'synced' | 'pending_sync';
  createdAt: string;
}

export interface MilkSalesDashboardData {
  farmId: string;
  date: string;
  todayProducedLiters: number;
  todayUnsafeLiters: number;
  allocatedBreakdown: {
    saleLiters: number;
    householdLiters: number;
    calfFeedingLiters: number;
    wastageLiters: number;
    otherLiters: number;
  };
  availableSaleableLiters: number;
  totalSalesValueINR: number;
  totalReceivedINR: number;
  totalPendingINR: number;
  sales: MilkSaleDto[];
  allocations: MilkAllocationDto[];
}

export function getTodayKolkataIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export interface EligibleMilkCattleItem {
  cattleId: string;
  name: string;
  tagId: string;
  breed: string;
  photoUrl: string | null;
  cattleStage: string;
  lactationStatus: string | null;
  status: string | null;
  morningRecorded: boolean;
  morningLiters: number | null;
  eveningRecorded: boolean;
  eveningLiters: number | null;
  otherSessionsCount: number;
  eligible: boolean;
  eligibilityReason: string | null;
}

export interface EligibleCattleResponse {
  farmId: string;
  date: string;
  eligibleCattle: EligibleMilkCattleItem[];
  ineligibleCount: number;
  ineligibleSummary: Array<{ cattleId: string; name: string; reason: string | null }>;
}

const ELIGIBLE_CATTLE_CACHE_PREFIX = 'kg_mp_eligible_v1:';
const NEEDS_ATTENTION_MP_PREFIX = 'kg_mp_needs_attention_v1:';
const SUMMARY_CACHE_PREFIX = 'kg_mp_summary_v1:';
const HISTORY_CACHE_PREFIX = 'kg_mp_history_v1:';
const ANALYTICS_CACHE_PREFIX = 'kg_mp_analytics_v1:';
const SALES_CACHE_PREFIX = 'kg_mp_sales_v1:';
const PENDING_MP_RECORDS_PREFIX = 'kg_mp_pending_records_v1:';

export interface PendingMilkRecordPayload {
  farmId: string;
  cattleId: string;
  recordingDate: string;
  session: MilkSessionType;
  additionalSessionId?: string | null;
  additionalSessionLabel?: string;
  quantityLiters: number;
  fatPercentage?: number | null;
  snfPercentage?: number | null;
  qualityStatus?: MilkQualityStatus;
  zeroProductionReason?: string;
  notes?: string;
  idempotencyKey: string;
}

export async function fetchEligibleCattle(
  session: AuthSession,
  farmId: string,
  date?: string
): Promise<{ data: EligibleCattleResponse | null; isCached: boolean; error?: string }> {
  const targetDate = date || getTodayKolkataIso();
  const cacheKey = `${ELIGIBLE_CATTLE_CACHE_PREFIX}${session.user.id}:${farmId}:${targetDate}`;
  const qs = new URLSearchParams({ farmId, date: targetDate });
  const res = await apiRequest<EligibleCattleResponse>(
    `/api/livestock/milk-production/eligible-cattle?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { data: JSON.parse(cached) as EligibleCattleResponse, isCached: true };
  } catch {
    // Ignore
  }
  return { data: null, isCached: false, error: res.message || 'Unable to load eligible cattle.' };
}

export async function listNeedsAttentionMilkRecords(
  userId: string,
  farmId: string
): Promise<Array<PendingMilkRecordPayload & { conflictReason: string }>> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${NEEDS_ATTENTION_MP_PREFIX}${userId}:${farmId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function listPendingMilkProductionQueue(
  userId: string,
  farmId: string
): Promise<PendingMilkRecordPayload[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_MP_RECORDS_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingMilkRecordPayload[]) : [];
  } catch {
    return [];
  }
}

export async function flushPendingMilkProductionQueue(
  session: AuthSession,
  farmId: string
): Promise<number> {
  const key = `${PENDING_MP_RECORDS_PREFIX}${session.user.id}:${farmId}`;
  const queue = await listPendingMilkProductionQueue(session.user.id, farmId);
  if (queue.length === 0) return 0;

  let synced = 0;
  const remaining: PendingMilkRecordPayload[] = [];
  const needsAttention: Array<PendingMilkRecordPayload & { conflictReason: string }> =
    await listNeedsAttentionMilkRecords(session.user.id, farmId);

  for (const item of queue) {
    const res = await apiRequest<{ message?: string }>('/api/livestock/milk-production', {
      method: 'POST',
      token: session.token,
      body: item,
    });
    if (res.ok) {
      synced += 1;
    } else if (res.status === 409) {
      // Preserve conflicted offline record for farmer review instead of silently discarding
      if (!needsAttention.some((n) => n.idempotencyKey === item.idempotencyKey)) {
        needsAttention.push({
          ...item,
          conflictReason: res.message || 'Conflicts with an existing server record.',
        });
      }
    } else {
      remaining.push(item);
    }
  }
  await AsyncStorage.setItem(key, JSON.stringify(remaining));
  await AsyncStorage.setItem(
    `${NEEDS_ATTENTION_MP_PREFIX}${session.user.id}:${farmId}`,
    JSON.stringify(needsAttention)
  );
  return synced;
}

export async function fetchMilkDashboardSummary(
  session: AuthSession,
  farmId: string,
  from: string,
  to: string
): Promise<{ data: MilkDashboardSummary | null; isCached: boolean; error?: string }> {
  await flushPendingMilkProductionQueue(session, farmId);
  const cacheKey = `${SUMMARY_CACHE_PREFIX}${session.user.id}:${farmId}:${from}:${to}`;
  const qs = new URLSearchParams({ farmId, from, to });
  const res = await apiRequest<MilkDashboardSummary>(
    `/api/livestock/milk-production/summary?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { data: JSON.parse(cached) as MilkDashboardSummary, isCached: true };
  } catch {
    // Ignore
  }
  return { data: null, isCached: false, error: res.message || 'Unable to load milk summary.' };
}

export async function submitMilkProductionRecord(
  session: AuthSession,
  payload: PendingMilkRecordPayload
): Promise<{
  ok: boolean;
  offlineQueued: boolean;
  record?: MilkRecordDto;
  duplicate?: boolean;
  error?: string;
}> {
  const online = await checkIsOnline();
  if (!online) {
    const key = `${PENDING_MP_RECORDS_PREFIX}${session.user.id}:${payload.farmId}`;
    const queue = await listPendingMilkProductionQueue(session.user.id, payload.farmId);
    if (!queue.some((q) => q.idempotencyKey === payload.idempotencyKey)) {
      await AsyncStorage.setItem(key, JSON.stringify([...queue, payload]));
    }
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{ record?: MilkRecordDto; code?: string; message?: string }>(
    '/api/livestock/milk-production',
    {
      method: 'POST',
      token: session.token,
      body: payload,
    }
  );
  if (!res.ok || !res.data?.record) {
    return {
      ok: false,
      offlineQueued: false,
      duplicate: res.data?.code === 'DUPLICATE_MILK_RECORD',
      error: res.message || 'Failed to save milk record.',
    };
  }
  return { ok: true, offlineQueued: false, record: res.data.record };
}

export async function fetchMilkProductionHistory(
  session: AuthSession,
  farmId: string,
  params: { cattleId?: string; from?: string; to?: string; session?: string } = {}
): Promise<{
  records: MilkRecordDto[];
  summary: { totalLiters: number; avgDailyLiters: number | null; recordedDaysCount: number };
  isCached: boolean;
  error?: string;
}> {
  const cacheKey = `${HISTORY_CACHE_PREFIX}${session.user.id}:${farmId}:${params.cattleId || 'all'}:${params.from || ''}:${params.to || ''}:${params.session || 'all'}`;
  const qs = new URLSearchParams({ farmId, limit: '100' });
  if (params.cattleId) qs.set('cattleId', params.cattleId);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.session && params.session !== 'all') qs.set('session', params.session);

  const res = await apiRequest<{
    records: MilkRecordDto[];
    summary: { totalLiters: number; avgDailyLiters: number | null; recordedDaysCount: number };
  }>(`/api/livestock/milk-production?${qs.toString()}`, {
    method: 'GET',
    token: session.token,
  });

  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { ...res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as {
        records: MilkRecordDto[];
        summary: { totalLiters: number; avgDailyLiters: number | null; recordedDaysCount: number };
      };
      return { ...parsed, isCached: true };
    }
  } catch {
    // Ignore
  }
  return {
    records: [],
    summary: { totalLiters: 0, avgDailyLiters: null, recordedDaysCount: 0 },
    isCached: false,
    error: res.message || 'Unable to load milk history.',
  };
}

export async function correctMilkProductionRecord(
  session: AuthSession,
  farmId: string,
  recordId: string,
  payload: {
    quantityLiters?: number;
    fatPercentage?: number | null;
    snfPercentage?: number | null;
    notes?: string;
    reason: string;
    expectedVersion: number;
  }
): Promise<{ ok: boolean; record?: MilkRecordDto; error?: string }> {
  const res = await apiRequest<{ record?: MilkRecordDto; message?: string }>(
    `/api/livestock/milk-production/${encodeURIComponent(recordId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: { farmId, ...payload },
    }
  );
  if (!res.ok || !res.data?.record) {
    return { ok: false, error: res.message || 'Failed to update milk record.' };
  }
  return { ok: true, record: res.data.record };
}

export async function fetchMilkAnalyticsData(
  session: AuthSession,
  farmId: string,
  from: string,
  to: string,
  cattleId?: string | null
): Promise<{ data: MilkAnalyticsResponse | null; isCached: boolean; error?: string }> {
  const cacheKey = `${ANALYTICS_CACHE_PREFIX}${session.user.id}:${farmId}:${from}:${to}:${cattleId || 'all'}`;
  const qs = new URLSearchParams({ farmId, from, to });
  if (cattleId) qs.set('cattleId', cattleId);
  const res = await apiRequest<MilkAnalyticsResponse>(
    `/api/livestock/milk-production/analytics?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { data: JSON.parse(cached) as MilkAnalyticsResponse, isCached: true };
  } catch {
    // Ignore
  }
  return { data: null, isCached: false, error: res.message || 'Unable to load milk analytics.' };
}

export async function fetchMilkSalesDashboard(
  session: AuthSession,
  farmId: string,
  date?: string
): Promise<{ data: MilkSalesDashboardData | null; isCached: boolean; error?: string }> {
  const d = date || getTodayKolkataIso();
  const cacheKey = `${SALES_CACHE_PREFIX}${session.user.id}:${farmId}:${d}`;
  const qs = new URLSearchParams({ farmId, date: d });
  const res = await apiRequest<MilkSalesDashboardData>(
    `/api/livestock/milk-sales/summary?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { data: JSON.parse(cached) as MilkSalesDashboardData, isCached: true };
  } catch {
    // Ignore
  }
  return { data: null, isCached: false, error: res.message || 'Unable to load milk sales.' };
}

export async function createMilkAllocation(
  session: AuthSession,
  payload: {
    farmId: string;
    allocationDate: string;
    allocationType: Exclude<MilkAllocationType, 'sale'>;
    quantityLiters: number;
    notes?: string;
    idempotencyKey: string;
  }
): Promise<{ ok: boolean; allocation?: MilkAllocationDto; error?: string }> {
  const res = await apiRequest<{ allocation?: MilkAllocationDto; message?: string }>(
    '/api/livestock/milk-allocations',
    {
      method: 'POST',
      token: session.token,
      body: payload,
    }
  );
  if (!res.ok || !res.data?.allocation) {
    return { ok: false, error: res.message || 'Failed to record milk allocation.' };
  }
  return { ok: true, allocation: res.data.allocation };
}

export async function createMilkSale(
  session: AuthSession,
  payload: {
    farmId: string;
    saleDate: string;
    buyerType: MilkBuyerType;
    buyerName: string;
    quantityLiters: number;
    pricePerLiterINR: number;
    receivedAmountINR?: number;
    paymentStatus: MilkPaymentStatus;
    paymentMethod?: MilkPaymentMethod | null;
    fatPercentage?: number | null;
    snfPercentage?: number | null;
    notes?: string;
    idempotencyKey: string;
  }
): Promise<{ ok: boolean; sale?: MilkSaleDto; error?: string }> {
  const res = await apiRequest<{ sale?: MilkSaleDto; message?: string }>(
    '/api/livestock/milk-sales',
    {
      method: 'POST',
      token: session.token,
      body: payload,
    }
  );
  if (!res.ok || !res.data?.sale) {
    return { ok: false, error: res.message || 'Failed to record milk sale.' };
  }
  return { ok: true, sale: res.data.sale };
}

export const submitMilkRecord = submitMilkProductionRecord;
export const fetchMilkProductionSummary = fetchMilkDashboardSummary;
export const fetchMilkRecords = fetchMilkProductionHistory;

export async function fetchMilkRecordDetails(
  session: AuthSession,
  farmId: string,
  recordId: string
): Promise<{ record: MilkRecordDto | null; error?: string }> {
  const res = await apiRequest<{ record?: MilkRecordDto; message?: string }>(
    `/api/livestock/milk-production/${encodeURIComponent(recordId)}?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  if (!res.ok || !res.data?.record) {
    return { record: null, error: res.message || 'Unable to load milk record details.' };
  }
  return { record: res.data.record };
}

export async function recordMilkSalePayment(
  session: AuthSession,
  farmId: string,
  saleId: string,
  payload: {
    amountINR: number;
    paymentDate: string;
    paymentMethod?: MilkPaymentMethod | null;
    notes?: string;
    idempotencyKey: string;
  }
): Promise<{ ok: boolean; sale?: MilkSaleDto; error?: string }> {
  const res = await apiRequest<{ sale?: MilkSaleDto; message?: string }>(
    `/api/livestock/milk-sales/${encodeURIComponent(saleId)}/payments`,
    {
      method: 'POST',
      token: session.token,
      body: { farmId, ...payload },
    }
  );
  if (!res.ok || !res.data?.sale) {
    return { ok: false, error: res.message || 'Failed to record payment.' };
  }
  return { ok: true, sale: res.data.sale };
}
