import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

export type StockSource = 'purchased' | 'own_farm' | 'opening_stock';
export type StockStatus = 'not_recorded' | 'out_of_stock' | 'low_stock' | 'in_stock';
export type FeedingSession = 'Morning' | 'Afternoon' | 'Evening' | 'Other';
export type UsageRecipientType = 'individual' | 'multiple' | 'group';
export type UsageSyncStatus = 'pending_sync' | 'synchronizing' | 'confirmed' | 'needs_attention';
export type MovementType =
  | 'opening_stock'
  | 'stock_addition'
  | 'feed_usage'
  | 'wastage'
  | 'stock_correction';

export interface FeedInventoryItem {
  _id: string | null;
  farmId: string;
  ingredientId: string;
  feedName: string;
  feedNameTa: string;
  category: string;
  quantity: number | null;
  unit: 'kg' | 'liters';
  lowStockThreshold: number | null;
  stockStatus: StockStatus;
  costPerUnit: number | null;
  supplier: string;
  lastRestocked: string | null;
  version: number;
  syncStatus?: 'synced' | 'pending_sync';
}

export interface FeedStockMovementItem {
  _id: string;
  movementId: string;
  farmId: string;
  ingredientId: string;
  feedName?: string;
  feedNameTa?: string;
  category?: string;
  movementType: MovementType;
  stockSource: string;
  quantityAdded: number;
  canonicalUnit: 'kg' | 'liters';
  enteredQuantity: number;
  enteredUnit: string;
  balanceBefore: number;
  balanceAfter: number;
  unitPrice: number | null;
  totalPurchaseCost: number | null;
  priceBasisUnit?: string;
  supplier: string;
  paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'credit' | 'other' | null;
  paymentStatus?: 'paid' | 'pending' | 'partial' | null;
  billNumber?: string;
  recordInFarmFinance?: boolean;
  financeStatus?: 'not_applicable' | 'not_recorded' | 'cost_unavailable' | 'pending_sync' | 'recorded' | 'needs_attention';
  linkedFinanceEntryId?: string | null;
  financeError?: string;
  recordedDate: string;
  recordedTime?: string;
  reason?: string;
  notes: string;
  recipientSummary?: string;
  createdAt: string;
  syncStatus?: 'synced' | 'pending_sync';
}

export interface FeedUsageIngredientInput {
  ingredientId: string;
  quantity: number;
  unit: string;
  notes?: string;
}

export interface RecordUsagePayload {
  farmId: string;
  recipientType: UsageRecipientType;
  cattleIds: string[];
  groupId?: string | null;
  groupName?: string | null;
  ingredients: FeedUsageIngredientInput[];
  feedingDate: string;
  feedingTime: string;
  feedingSession: FeedingSession;
  notes?: string;
  linkedTaskId?: string | null;
  idempotencyKey: string;
}

export interface FeedUsageRecordItem {
  _id: string;
  usageId: string;
  farmId: string;
  recipientType: UsageRecipientType;
  cattleIds: string[];
  cattleNamesSnapshot: string[];
  groupName?: string | null;
  ingredients: Array<{
    ingredientId: string;
    feedName: string;
    feedNameTa?: string;
    category?: string;
    enteredQuantity: number;
    enteredUnit: string;
    normalizedQuantity: number;
    canonicalUnit: 'kg' | 'liters';
    balanceBefore: number;
    balanceAfter: number;
    notes?: string;
  }>;
  feedingDate: string;
  feedingTime: string;
  feedingSession: FeedingSession;
  notes?: string;
  syncStatus?: UsageSyncStatus;
  syncError?: string;
}

export interface PendingUsageQueueItem {
  farmId: string;
  payload: RecordUsagePayload;
  cattleNamesSnapshot: string[];
  ingredientMeta: Record<string, { feedName: string; feedNameTa: string; canonicalUnit: 'kg' | 'liters'; normalizedQuantity: number }>;
  syncStatus: UsageSyncStatus;
  errorMessage?: string;
  createdAt: string;
}

export interface CatalogueIngredient {
  id: string;
  name: { en: string; ta: string };
  category: string;
  recordingUnit: string;
  availability: string;
  availableQuantity: number | null;
}

export interface AddStockPayload {
  farmId: string;
  ingredientId: string;
  stockSource: StockSource;
  quantity: number;
  unit: string;
  recordedDate: string;
  pricePerUnit?: number | null;
  priceBasisUnit?: string;
  supplier?: string;
  paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'credit' | 'other' | null;
  paymentStatus?: 'paid' | 'pending' | 'partial' | null;
  billNumber?: string;
  recordInFarmFinance?: boolean;
  lowStockThreshold?: number | null;
  notes?: string;
  idempotencyKey: string;
}

export interface AddStockDraft {
  ingredientId: string | null;
  stockSource: StockSource;
  quantityText: string;
  unit: string;
  priceText: string;
  priceBasisUnit?: string;
  supplier: string;
  paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'credit' | 'other' | null;
  paymentStatus?: 'paid' | 'pending' | 'partial' | null;
  billNumber?: string;
  recordInFarmFinance?: boolean;
  recordedDate: string;
  thresholdText: string;
  notes: string;
}

export type WastageReasonId =
  | 'spoilage'
  | 'moisture_damage'
  | 'pest_damage'
  | 'expired_feed'
  | 'spillage'
  | 'contamination'
  | 'other';

export type CorrectionReasonId =
  | 'physical_count_difference'
  | 'incorrect_previous_entry'
  | 'measurement_difference'
  | 'unrecorded_loss'
  | 'other';

export interface RecordWastagePayload {
  farmId: string;
  ingredientId: string;
  quantity: number;
  unit: string;
  reason: WastageReasonId;
  customReason?: string;
  recordedDate: string;
  recordedTime: string;
  notes?: string;
  idempotencyKey: string;
}

export interface StockCorrectionPayload {
  farmId: string;
  ingredientId: string;
  actualQuantity: number;
  unit: string;
  reason: CorrectionReasonId;
  customReason?: string;
  recordedDate: string;
  recordedTime: string;
  expectedVersion: number;
  notes?: string;
  idempotencyKey: string;
}

export interface PendingAdjustmentItem {
  kind: 'wastage' | 'correction';
  farmId: string;
  payload: RecordWastagePayload | StockCorrectionPayload;
  syncStatus: 'pending_sync' | 'needs_attention';
  errorMessage?: string;
  createdAt: string;
}

const ADJ_PENDING_PREFIX = '@krishiguard/feed_adj_pending:';
const ANALYTICS_CACHE_PREFIX = '@krishiguard/feed_analytics:';

export interface DimensionTotals {
  massKg: number;
  volumeLiters: number;
}

export interface FeedAnalyticsIngredientRow {
  ingredientId: string;
  feedName: string;
  feedNameTa: string;
  category: string;
  canonicalUnit: 'kg' | 'liters';
  consumedQty: number;
  wastedQty: number;
  purchasedQty: number;
  currentStockQty: number | null;
  recordedExpenditureINR: number | null;
}

export interface FeedAnalyticsResponse {
  dateRange: { from: string; to: string };
  lastUpdatedAt: string;
  consumedTotals: DimensionTotals;
  purchasedTotals: DimensionTotals;
  ownFarmTotals: DimensionTotals;
  openingStockTotals: DimensionTotals;
  wastedTotals: DimensionTotals;
  correctionNetTotals: DimensionTotals;
  recordedPurchaseExpenditureINR: number | null;
  costCompleteness: {
    pricedPurchaseCount: number;
    missingPricePurchaseCount: number;
    unpricedOpeningOrOwnCount: number;
  };
  consumptionCost: {
    available: boolean;
    amountINR: number | null;
    method: string;
    reason: string | null;
  };
  averageDailyRecorded: {
    recordedFeedingDays: number;
    massKgPerRecordedDay: number | null;
    volumeLitersPerRecordedDay: number | null;
  };
  wastageShare: {
    massPct: number | null;
    volumePct: number | null;
  };
  ingredientBreakdown: FeedAnalyticsIngredientRow[];
  consumptionTrends: Array<{ date: string; massKg: number; volumeLiters: number }>;
  expenditureTrends: Array<{ date: string; expenditureINR: number }>;
  wastageByReason: Array<{ reason: string; massKg: number; volumeLiters: number; count: number }>;
  cattleConsumption: Array<{
    key: string;
    recipientType: string;
    cattleId: string | null;
    name: string;
    sessionsCount: number;
    ingredients: Array<{
      ingredientId: string;
      feedName: string;
      feedNameTa: string;
      quantity: number;
      unit: 'kg' | 'liters';
    }>;
  }>;
}
const INV_CACHE_PREFIX = '@krishiguard/feed_inv_cache:';
const CAT_CACHE_PREFIX = '@krishiguard/feed_cat_cache:';
const DRAFT_PREFIX = '@krishiguard/add_stock_draft:';
const PENDING_PREFIX = '@krishiguard/add_stock_pending:';
const USAGE_PENDING_PREFIX = '@krishiguard/feed_usage_pending:';

export function getCurrentLocalTimeHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getTodayLocalIso(): string {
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

export function getCompatibleUnits(canonicalUnit: string): string[] {
  const u = String(canonicalUnit || 'kg').toLowerCase();
  if (u === 'liters' || u === 'l' || u === 'ml') return ['liters', 'ml'];
  return ['kg', 'g'];
}

export function convertQtyToCanonicalClient(qty: number, enteredUnit: string, canonicalUnit: string): number {
  const u = enteredUnit.toLowerCase();
  if (canonicalUnit === 'liters') {
    return Math.round((u === 'ml' ? qty * 0.001 : qty) * 1000) / 1000;
  }
  return Math.round((u === 'g' ? qty * 0.001 : qty) * 1000) / 1000;
}

export function createInitialAddStockDraft(ingredientId: string | null = null, unit = 'kg'): AddStockDraft {
  return {
    ingredientId,
    stockSource: 'purchased',
    quantityText: '',
    unit,
    priceText: '',
    priceBasisUnit: unit,
    supplier: '',
    paymentMethod: null,
    paymentStatus: 'paid',
    billNumber: '',
    recordInFarmFinance: true,
    recordedDate: getTodayLocalIso(),
    thresholdText: '',
    notes: '',
  };
}

export async function saveAddStockDraft(userId: string, farmId: string, draft: AddStockDraft): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${DRAFT_PREFIX}${userId}:${farmId}`, JSON.stringify(draft));
  } catch {
    // Non-blocking
  }
}

export async function loadAddStockDraft(userId: string, farmId: string): Promise<AddStockDraft | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as AddStockDraft) : null;
  } catch {
    return null;
  }
}

export async function clearAddStockDraft(userId: string, farmId: string): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.removeItem(`${DRAFT_PREFIX}${userId}:${farmId}`);
  } catch {
    // Non-blocking
  }
}

async function listPendingAdditions(userId: string, farmId: string): Promise<AddStockPayload[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as AddStockPayload[]) : [];
  } catch {
    return [];
  }
}

async function savePendingAdditions(userId: string, farmId: string, items: AddStockPayload[]): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${PENDING_PREFIX}${userId}:${farmId}`, JSON.stringify(items));
  } catch {
    // Non-blocking
  }
}

export async function flushPendingStockAdditions(session: AuthSession, farmId: string): Promise<number> {
  if (!session?.user?.id || !farmId) return 0;
  const online = await checkIsOnline();
  if (!online) return 0;

  const queue = await listPendingAdditions(session.user.id, farmId);
  if (queue.length === 0) return 0;

  const remaining: AddStockPayload[] = [];
  let synced = 0;
  for (const payload of queue) {
    const res = await apiRequest('/api/livestock/feed-inventory/stock-additions', {
      method: 'POST',
      token: session.token,
      body: payload,
    });
    if (res.ok) synced += 1;
    else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
      // Drop permanently invalid entry
    } else {
      remaining.push(payload);
    }
  }
  await savePendingAdditions(session.user.id, farmId, remaining);
  return synced;
}

export interface FeedCatalogueLoadResult {
  feeds: CatalogueIngredient[];
  isCached: boolean;
  errorKind: 'none' | 'offline_empty' | 'api_error';
  errorMessage?: string;
}

export async function fetchFeedCatalogueDetailed(
  session: AuthSession,
  farmId: string
): Promise<FeedCatalogueLoadResult> {
  const cacheKey = `${CAT_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const online = await checkIsOnline();

  if (online) {
    const res = await apiRequest<{ feeds?: CatalogueIngredient[] }>(
      `/api/livestock/feed-catalogue?farmId=${encodeURIComponent(farmId)}`,
      { method: 'GET', token: session.token }
    );
    if (res.ok && Array.isArray(res.data?.feeds) && res.data.feeds.length > 0) {
      AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.feeds)).catch(() => {});
      return { feeds: res.data.feeds, isCached: false, errorKind: 'none' };
    }
    // Fallback to valid non-empty cache if API failed or returned empty
    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      const parsed = cached ? (JSON.parse(cached) as CatalogueIngredient[]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { feeds: parsed, isCached: true, errorKind: 'none' };
      }
    } catch {
      // Ignore parse error
    }
    return {
      feeds: [],
      isCached: false,
      errorKind: 'api_error',
      errorMessage: res.message || 'Unable to load feed ingredients. Please try again.',
    };
  }

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    const parsed = cached ? (JSON.parse(cached) as CatalogueIngredient[]) : [];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { feeds: parsed, isCached: true, errorKind: 'none' };
    }
  } catch {
    // Ignore parse error
  }

  return {
    feeds: [],
    isCached: false,
    errorKind: 'offline_empty',
    errorMessage: 'Feed catalogue unavailable offline. Connect to the internet and try again.',
  };
}

export async function fetchFeedCatalogueForFarm(
  session: AuthSession,
  farmId: string
): Promise<CatalogueIngredient[]> {
  const res = await fetchFeedCatalogueDetailed(session, farmId);
  return res.feeds;
}

export async function fetchFarmFeedInventory(
  session: AuthSession,
  farmId: string
): Promise<{
  items: FeedInventoryItem[];
  summary: { totalItems: number; lowStockCount: number; outOfStockCount: number };
  pendingSyncCount: number;
}> {
  await flushPendingStockAdditions(session, farmId);
  await flushPendingFeedAdjustments(session, farmId);
  const cacheKey = `${INV_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const pending = await listPendingAdditions(session.user.id, farmId);

  const res = await apiRequest<{
    items?: FeedInventoryItem[];
    summary?: { totalItems: number; lowStockCount: number; outOfStockCount: number };
  }>(`/api/livestock/feed-inventory?farmId=${encodeURIComponent(farmId)}`, {
    method: 'GET',
    token: session.token,
  });

  if (res.ok && Array.isArray(res.data?.items)) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.items)).catch(() => {});
    return {
      items: res.data.items,
      summary: res.data.summary || {
        totalItems: res.data.items.length,
        lowStockCount: res.data.items.filter((i) => i.stockStatus === 'low_stock').length,
        outOfStockCount: res.data.items.filter((i) => i.stockStatus === 'out_of_stock').length,
      },
      pendingSyncCount: pending.length,
    };
  }

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    const items: FeedInventoryItem[] = cached ? JSON.parse(cached) : [];
    return {
      items,
      summary: {
        totalItems: items.length,
        lowStockCount: items.filter((i) => i.stockStatus === 'low_stock').length,
        outOfStockCount: items.filter((i) => i.stockStatus === 'out_of_stock').length,
      },
      pendingSyncCount: pending.length,
    };
  } catch {
    return { items: [], summary: { totalItems: 0, lowStockCount: 0, outOfStockCount: 0 }, pendingSyncCount: pending.length };
  }
}

export async function fetchIngredientInventoryDetails(
  session: AuthSession,
  farmId: string,
  ingredientId: string
): Promise<{ item: FeedInventoryItem | null; recentMovements: FeedStockMovementItem[] }> {
  const res = await apiRequest<{
    item?: FeedInventoryItem;
    recentMovements?: FeedStockMovementItem[];
  }>(
    `/api/livestock/feed-inventory/${encodeURIComponent(ingredientId)}?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  return {
    item: res.ok && res.data?.item ? res.data.item : null,
    recentMovements: res.ok && Array.isArray(res.data?.recentMovements) ? res.data.recentMovements : [],
  };
}

export async function fetchFeedStockTransactions(
  session: AuthSession,
  farmId: string,
  page = 1,
  limit = 20
): Promise<{ transactions: FeedStockMovementItem[]; hasMore: boolean }> {
  const res = await apiRequest<{
    transactions?: FeedStockMovementItem[];
    pagination?: { hasMore?: boolean };
  }>(
    `/api/livestock/feed-inventory/transactions?farmId=${encodeURIComponent(farmId)}&page=${page}&limit=${limit}`,
    { method: 'GET', token: session.token }
  );
  return {
    transactions: res.ok && Array.isArray(res.data?.transactions) ? res.data.transactions : [],
    hasMore: Boolean(res.data?.pagination?.hasMore),
  };
}

export async function submitStockAddition(
  session: AuthSession,
  payload: AddStockPayload
): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  item?: FeedInventoryItem;
  movement?: FeedStockMovementItem;
  financeStatus?: FeedStockMovementItem['financeStatus'];
  financeEntry?: Record<string, unknown> | null;
  error?: string;
}> {
  const online = await checkIsOnline();
  if (!online) {
    const queue = await listPendingAdditions(session.user.id, payload.farmId);
    if (!queue.some((q) => q.idempotencyKey === payload.idempotencyKey)) {
      await savePendingAdditions(session.user.id, payload.farmId, [...queue, payload]);
    }
    return {
      ok: true,
      offlineQueued: true,
      financeStatus:
        payload.stockSource === 'purchased' && payload.recordInFarmFinance !== false && (payload.pricePerUnit || 0) > 0
          ? 'pending_sync'
          : 'not_recorded',
    };
  }

  const res = await apiRequest<{
    item?: FeedInventoryItem;
    movement?: FeedStockMovementItem;
    financeStatus?: FeedStockMovementItem['financeStatus'];
    financeEntry?: Record<string, unknown> | null;
    message?: string;
  }>('/api/livestock/feed-inventory/stock-additions', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.item) {
    return { ok: false, error: res.message || 'Failed to add feed stock.' };
  }

  return {
    ok: true,
    offlineQueued: false,
    item: res.data.item,
    movement: res.data.movement,
    financeStatus: res.data.financeStatus || res.data.movement?.financeStatus,
    financeEntry: res.data.financeEntry ?? null,
  };
}

export async function updateIngredientThreshold(
  session: AuthSession,
  farmId: string,
  ingredientId: string,
  lowStockThreshold: number | null,
  unit: string
): Promise<{ ok: boolean; item?: FeedInventoryItem; error?: string }> {
  const res = await apiRequest<{ item?: FeedInventoryItem; message?: string }>(
    `/api/livestock/feed-inventory/${encodeURIComponent(ingredientId)}/threshold`,
    {
      method: 'PATCH',
      token: session.token,
      body: { farmId, lowStockThreshold, unit },
    }
  );
  if (!res.ok || !res.data?.item) {
    return { ok: false, error: res.message || 'Could not update threshold.' };
  }
  return { ok: true, item: res.data.item };
}

export async function listPendingUsageQueue(userId: string, farmId: string): Promise<PendingUsageQueueItem[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${USAGE_PENDING_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingUsageQueueItem[]) : [];
  } catch {
    return [];
  }
}

async function savePendingUsageQueue(
  userId: string,
  farmId: string,
  items: PendingUsageQueueItem[]
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${USAGE_PENDING_PREFIX}${userId}:${farmId}`, JSON.stringify(items));
  } catch {
    // Non-blocking
  }
}

export async function removePendingUsageEntry(
  userId: string,
  farmId: string,
  idempotencyKey: string
): Promise<void> {
  const q = await listPendingUsageQueue(userId, farmId);
  await savePendingUsageQueue(
    userId,
    farmId,
    q.filter((i) => i.payload.idempotencyKey !== idempotencyKey)
  );
}

export async function flushPendingFeedUsage(session: AuthSession, farmId: string): Promise<number> {
  if (!session?.user?.id || !farmId) return 0;
  const online = await checkIsOnline();
  if (!online) return 0;

  // Always sync FI2 pending stock additions BEFORE FI3 usage deductions
  await flushPendingStockAdditions(session, farmId);

  const queue = await listPendingUsageQueue(session.user.id, farmId);
  if (queue.length === 0) return 0;

  const remaining: PendingUsageQueueItem[] = [];
  let synced = 0;

  for (const item of queue) {
    const res = await apiRequest<{ usageRecord?: FeedUsageRecordItem; message?: string }>(
      '/api/livestock/feed-inventory/usage',
      {
        method: 'POST',
        token: session.token,
        body: item.payload,
      }
    );
    if (res.ok) {
      synced += 1;
    } else if (res.status === 409 || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)) {
      // Preserve farmer record with actionable error status
      remaining.push({
        ...item,
        syncStatus: 'needs_attention',
        errorMessage: res.message || 'Server rejected usage record. Please review stock or quantities.',
      });
    } else {
      remaining.push({ ...item, syncStatus: 'pending_sync' });
    }
  }

  await savePendingUsageQueue(session.user.id, farmId, remaining);
  return synced;
}

export async function submitFeedUsage(params: {
  session: AuthSession;
  payload: RecordUsagePayload;
  cattleNamesSnapshot: string[];
  ingredientMeta: PendingUsageQueueItem['ingredientMeta'];
}): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  usageRecord?: FeedUsageRecordItem;
  movements?: FeedStockMovementItem[];
  errorCode?: string;
  details?: { ingredientId?: string; feedName?: string; availableQuantity?: number | null; requestedQuantity?: number; unit?: string };
  error?: string;
}> {
  const { session, payload, cattleNamesSnapshot, ingredientMeta } = params;
  const online = await checkIsOnline();

  if (!online) {
    const queue = await listPendingUsageQueue(session.user.id, payload.farmId);
    if (!queue.some((q) => q.payload.idempotencyKey === payload.idempotencyKey)) {
      await savePendingUsageQueue(session.user.id, payload.farmId, [
        ...queue,
        {
          farmId: payload.farmId,
          payload,
          cattleNamesSnapshot,
          ingredientMeta,
          syncStatus: 'pending_sync',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{
    usageRecord?: FeedUsageRecordItem;
    movements?: FeedStockMovementItem[];
    code?: string;
    message?: string;
    details?: any;
  }>('/api/livestock/feed-inventory/usage', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.usageRecord) {
    return {
      ok: false,
      errorCode: res.data?.code,
      details: res.data?.details,
      error: res.message || 'Failed to record feed usage.',
    };
  }

  return {
    ok: true,
    offlineQueued: false,
    usageRecord: { ...res.data.usageRecord, syncStatus: 'confirmed' },
    movements: res.data.movements,
  };
}

export async function fetchFeedUsageHistory(
  session: AuthSession,
  farmId: string
): Promise<FeedUsageRecordItem[]> {
  await flushPendingFeedUsage(session, farmId);
  const pending = (await listPendingUsageQueue(session.user.id, farmId)).map<FeedUsageRecordItem>(
    (p) => ({
      _id: `local_${p.payload.idempotencyKey}`,
      usageId: p.payload.idempotencyKey,
      farmId,
      recipientType: p.payload.recipientType,
      cattleIds: p.payload.cattleIds,
      cattleNamesSnapshot: p.cattleNamesSnapshot,
      groupName: p.payload.groupName,
      ingredients: p.payload.ingredients.map((ing) => {
        const meta = p.ingredientMeta[ing.ingredientId];
        return {
          ingredientId: ing.ingredientId,
          feedName: meta?.feedName || ing.ingredientId,
          feedNameTa: meta?.feedNameTa || meta?.feedName || ing.ingredientId,
          enteredQuantity: ing.quantity,
          enteredUnit: ing.unit,
          normalizedQuantity: meta?.normalizedQuantity ?? ing.quantity,
          canonicalUnit: meta?.canonicalUnit || 'kg',
          balanceBefore: 0,
          balanceAfter: 0,
          notes: ing.notes,
        };
      }),
      feedingDate: p.payload.feedingDate,
      feedingTime: p.payload.feedingTime,
      feedingSession: p.payload.feedingSession,
      notes: p.payload.notes,
      syncStatus: p.syncStatus,
      syncError: p.errorMessage,
    })
  );

  const res = await apiRequest<{ records?: FeedUsageRecordItem[] }>(
    `/api/livestock/feed-inventory/usage?farmId=${encodeURIComponent(farmId)}&limit=30`,
    { method: 'GET', token: session.token }
  );

  const serverRecords =
    res.ok && Array.isArray(res.data?.records)
      ? res.data.records.map((r) => ({ ...r, syncStatus: 'confirmed' as const }))
      : [];

  return [...pending, ...serverRecords];
}

export async function listPendingAdjustments(userId: string, farmId: string): Promise<PendingAdjustmentItem[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${ADJ_PENDING_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingAdjustmentItem[]) : [];
  } catch {
    return [];
  }
}

async function savePendingAdjustments(
  userId: string,
  farmId: string,
  items: PendingAdjustmentItem[]
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(`${ADJ_PENDING_PREFIX}${userId}:${farmId}`, JSON.stringify(items));
  } catch {
    // Non-blocking
  }
}

export async function flushPendingFeedAdjustments(session: AuthSession, farmId: string): Promise<number> {
  if (!session?.user?.id || !farmId) return 0;
  const online = await checkIsOnline();
  if (!online) return 0;

  const queue = await listPendingAdjustments(session.user.id, farmId);
  if (queue.length === 0) return 0;

  const remaining: PendingAdjustmentItem[] = [];
  let synced = 0;

  for (const item of queue) {
    const path =
      item.kind === 'wastage'
        ? '/api/livestock/feed-inventory/wastage'
        : '/api/livestock/feed-inventory/corrections';
    const res = await apiRequest<{ message?: string }>(path, {
      method: 'POST',
      token: session.token,
      body: item.payload,
    });
    if (res.ok) {
      synced += 1;
    } else if (res.status === 409 || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)) {
      remaining.push({
        ...item,
        syncStatus: 'needs_attention',
        errorMessage: res.message || 'Conflict or validation error during synchronization. Please review.',
      });
    } else {
      remaining.push(item);
    }
  }

  await savePendingAdjustments(session.user.id, farmId, remaining);
  return synced;
}

export async function submitFeedWastage(
  session: AuthSession,
  payload: RecordWastagePayload
): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  item?: FeedInventoryItem;
  movement?: FeedStockMovementItem;
  error?: string;
}> {
  const online = await checkIsOnline();
  if (!online) {
    const queue = await listPendingAdjustments(session.user.id, payload.farmId);
    if (!queue.some((q) => q.payload.idempotencyKey === payload.idempotencyKey)) {
      await savePendingAdjustments(session.user.id, payload.farmId, [
        ...queue,
        {
          kind: 'wastage',
          farmId: payload.farmId,
          payload,
          syncStatus: 'pending_sync',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{
    item?: FeedInventoryItem;
    movement?: FeedStockMovementItem;
    message?: string;
  }>('/api/livestock/feed-inventory/wastage', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.item) {
    return { ok: false, error: res.message || 'Failed to record feed wastage.' };
  }
  return { ok: true, offlineQueued: false, item: res.data.item, movement: res.data.movement };
}

export async function submitStockCorrection(
  session: AuthSession,
  payload: StockCorrectionPayload
): Promise<{
  ok: boolean;
  offlineQueued?: boolean;
  stale?: boolean;
  staleDetails?: { currentQuantity?: number; currentVersion?: number; unit?: string };
  item?: FeedInventoryItem;
  movement?: FeedStockMovementItem;
  error?: string;
}> {
  const online = await checkIsOnline();
  if (!online) {
    const queue = await listPendingAdjustments(session.user.id, payload.farmId);
    if (!queue.some((q) => q.payload.idempotencyKey === payload.idempotencyKey)) {
      await savePendingAdjustments(session.user.id, payload.farmId, [
        ...queue,
        {
          kind: 'correction',
          farmId: payload.farmId,
          payload,
          syncStatus: 'pending_sync',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{
    item?: FeedInventoryItem;
    movement?: FeedStockMovementItem;
    code?: string;
    message?: string;
    details?: { currentQuantity?: number; currentVersion?: number; unit?: string };
  }>('/api/livestock/feed-inventory/corrections', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.item) {
    return {
      ok: false,
      stale: res.data?.code === 'STALE_STOCK_CORRECTION',
      staleDetails: res.data?.details,
      error: res.message || 'Failed to save stock correction.',
    };
  }
  return { ok: true, offlineQueued: false, item: res.data.item, movement: res.data.movement };
}

export async function fetchFeedAnalytics(
  session: AuthSession,
  farmId: string,
  from: string,
  to: string,
  cattleId?: string | null
): Promise<{
  data: FeedAnalyticsResponse | null;
  isCached: boolean;
  error?: string;
}> {
  const cacheKey = `${ANALYTICS_CACHE_PREFIX}${session.user.id}:${farmId}:${from}:${to}:${cattleId || 'all'}`;
  const qs = new URLSearchParams({ farmId, from, to });
  if (cattleId) qs.set('cattleId', cattleId);

  const res = await apiRequest<FeedAnalyticsResponse>(
    `/api/livestock/feed-inventory/analytics?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );

  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      return { data: JSON.parse(cached) as FeedAnalyticsResponse, isCached: true };
    }
  } catch {
    // Ignore parse error
  }

  return { data: null, isCached: false, error: res.message || 'Analytics unavailable offline.' };
}

// ==================== FI6 ALERTS, COVERAGE, PREFERENCES & REMINDERS ====================

export type FeedAlertType = 'low_stock' | 'out_of_stock' | 'estimated_shortage';
export type FeedAlertStatus = 'active' | 'resolved';

export interface FeedInventoryAlertItem {
  _id: string;
  user: string;
  farmId: string;
  ingredientId: string;
  feedName: string;
  feedNameTa: string;
  category: string;
  alertCategory: 'stock_condition' | 'estimated_shortage';
  alertType: FeedAlertType;
  severity: 'warning' | 'critical';
  status: FeedAlertStatus;
  currentQuantity: number;
  canonicalUnit: 'kg' | 'liters';
  configuredThreshold: number | null;
  estimatedRemainingDays: number | null;
  averageDailyConsumption: number | null;
  messageEn: string;
  messageTa: string;
  read: boolean;
  readAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedAlertSummary {
  farmId: string;
  outOfStockCount: number;
  lowStockCount: number;
  estimatedShortageCount: number;
  unreadCount: number;
  activeRemindersCount: number;
  totalActiveAlerts: number;
  generatedAt: string;
}

export interface FeedNotificationSettings {
  farmId: string;
  lowStockAlerts: boolean;
  outOfStockAlerts: boolean;
  estimatedShortageAlerts: boolean;
  replenishmentReminders: boolean;
  pushNotificationsEnabled: boolean;
  shortageThresholdDays: number;
}

export interface IngredientCoverageItem {
  ingredientId: string;
  canonicalUnit: 'kg' | 'liters';
  observationDays: number;
  minDistinctDaysRequired: number;
  observedFeedingDays: number;
  totalConsumed: number;
  averageDailyConsumption: number | null;
  estimatedRemainingDays: number | null;
  coverageAvailable: boolean;
  messageEn: string;
  messageTa: string;
}

export interface FeedReplenishmentReminderItem {
  _id: string;
  farmId: string;
  ingredientId: string;
  feedName: string;
  feedNameTa: string;
  reminderDate: string;
  reminderTime: string;
  repeatFrequency: 'none' | 'daily' | 'weekly' | 'monthly';
  notes: string;
  enabled: boolean;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

const ALERTS_CACHE_PREFIX = 'kg_feed_alerts_v1:';
const ALERT_SUMMARY_CACHE_PREFIX = 'kg_feed_alert_summary_v1:';
const COVERAGE_CACHE_PREFIX = 'kg_feed_coverage_v1:';
const NOTIF_SETTINGS_CACHE_PREFIX = 'kg_feed_notif_settings_v1:';
const REMINDERS_CACHE_PREFIX = 'kg_feed_reminders_v1:';
const PENDING_FI6_QUEUE_PREFIX = 'kg_feed_fi6_pending_v1:';

type PendingFi6Op =
  | { type: 'mark_read'; alertId: string }
  | { type: 'mark_all_read' }
  | { type: 'update_settings'; settings: Partial<FeedNotificationSettings> };

async function enqueuePendingFi6Op(userId: string, farmId: string, op: PendingFi6Op): Promise<void> {
  const key = `${PENDING_FI6_QUEUE_PREFIX}${userId}:${farmId}`;
  try {
    const raw = await AsyncStorage.getItem(key);
    const list: PendingFi6Op[] = raw ? JSON.parse(raw) : [];
    list.push(op);
    await AsyncStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage error
  }
}

export async function flushPendingFi6Ops(session: AuthSession, farmId: string): Promise<void> {
  const key = `${PENDING_FI6_QUEUE_PREFIX}${session.user.id}:${farmId}`;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return;
    const list: PendingFi6Op[] = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return;

    const remaining: PendingFi6Op[] = [];
    for (const op of list) {
      let ok = false;
      if (op.type === 'mark_read') {
        const res = await apiRequest(`/api/livestock/feed-inventory/alerts/${encodeURIComponent(op.alertId)}/read`, {
          method: 'PATCH',
          token: session.token,
          body: { farmId },
        });
        ok = res.ok || res.status === 404;
      } else if (op.type === 'mark_all_read') {
        const res = await apiRequest('/api/livestock/feed-inventory/alerts/mark-all-read', {
          method: 'POST',
          token: session.token,
          body: { farmId },
        });
        ok = res.ok;
      } else if (op.type === 'update_settings') {
        const res = await apiRequest('/api/livestock/feed-inventory/notification-settings', {
          method: 'PATCH',
          token: session.token,
          body: { farmId, ...op.settings },
        });
        ok = res.ok;
      }
      if (!ok) remaining.push(op);
    }

    if (remaining.length === 0) {
      await AsyncStorage.removeItem(key);
    } else {
      await AsyncStorage.setItem(key, JSON.stringify(remaining));
    }
  } catch {
    // Ignore
  }
}

export async function fetchFeedAlerts(
  session: AuthSession,
  farmId: string,
  filter: 'all' | 'out_of_stock' | 'low_stock' | 'estimated_shortage' | 'resolved' = 'all'
): Promise<{
  alerts: FeedInventoryAlertItem[];
  isCached: boolean;
  lastSyncedAt: string | null;
}> {
  await flushPendingFi6Ops(session, farmId);
  const cacheKey = `${ALERTS_CACHE_PREFIX}${session.user.id}:${farmId}:${filter}`;
  const qs = new URLSearchParams({ farmId, filter, limit: '50' });
  const res = await apiRequest<{ alerts: FeedInventoryAlertItem[] }>(
    `/api/livestock/feed-inventory/alerts?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );

  if (res.ok && res.data) {
    const syncedAt = new Date().toISOString();
    AsyncStorage.setItem(cacheKey, JSON.stringify({ alerts: res.data.alerts || [], lastSyncedAt: syncedAt })).catch(() => {});
    return { alerts: res.data.alerts || [], isCached: false, lastSyncedAt: syncedAt };
  }

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as { alerts: FeedInventoryAlertItem[]; lastSyncedAt?: string };
      return { alerts: parsed.alerts || [], isCached: true, lastSyncedAt: parsed.lastSyncedAt || null };
    }
  } catch {
    // Ignore
  }
  return { alerts: [], isCached: false, lastSyncedAt: null };
}

export async function fetchFeedAlertSummary(
  session: AuthSession,
  farmId: string
): Promise<{ summary: FeedAlertSummary | null; isCached: boolean }> {
  const cacheKey = `${ALERT_SUMMARY_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const res = await apiRequest<FeedAlertSummary>(
    `/api/livestock/feed-inventory/alerts/summary?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { summary: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { summary: JSON.parse(cached) as FeedAlertSummary, isCached: true };
  } catch {
    // Ignore
  }
  return { summary: null, isCached: false };
}

export async function markFeedAlertRead(
  session: AuthSession,
  farmId: string,
  alertId: string
): Promise<{ ok: boolean; offlineQueued: boolean }> {
  const res = await apiRequest(`/api/livestock/feed-inventory/alerts/${encodeURIComponent(alertId)}/read`, {
    method: 'PATCH',
    token: session.token,
    body: { farmId },
  });
  if (res.ok) return { ok: true, offlineQueued: false };
  await enqueuePendingFi6Op(session.user.id, farmId, { type: 'mark_read', alertId });
  return { ok: true, offlineQueued: true };
}

export async function markAllFeedAlertsRead(
  session: AuthSession,
  farmId: string
): Promise<{ ok: boolean; offlineQueued: boolean }> {
  const res = await apiRequest('/api/livestock/feed-inventory/alerts/mark-all-read', {
    method: 'POST',
    token: session.token,
    body: { farmId },
  });
  if (res.ok) return { ok: true, offlineQueued: false };
  await enqueuePendingFi6Op(session.user.id, farmId, { type: 'mark_all_read' });
  return { ok: true, offlineQueued: true };
}

export async function fetchFeedNotificationSettings(
  session: AuthSession,
  farmId: string
): Promise<{ settings: FeedNotificationSettings; isCached: boolean }> {
  const cacheKey = `${NOTIF_SETTINGS_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const fallback: FeedNotificationSettings = {
    farmId,
    lowStockAlerts: true,
    outOfStockAlerts: true,
    estimatedShortageAlerts: true,
    replenishmentReminders: true,
    pushNotificationsEnabled: false,
    shortageThresholdDays: 3,
  };
  const res = await apiRequest<{ settings: FeedNotificationSettings }>(
    `/api/livestock/feed-inventory/notification-settings?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data?.settings) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.settings)).catch(() => {});
    return { settings: res.data.settings, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { settings: JSON.parse(cached) as FeedNotificationSettings, isCached: true };
  } catch {
    // Ignore
  }
  return { settings: fallback, isCached: false };
}

export async function updateFeedNotificationSettings(
  session: AuthSession,
  farmId: string,
  patch: Partial<FeedNotificationSettings>
): Promise<{ settings: FeedNotificationSettings | null; offlineQueued: boolean }> {
  const cacheKey = `${NOTIF_SETTINGS_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const res = await apiRequest<{ settings: FeedNotificationSettings }>(
    '/api/livestock/feed-inventory/notification-settings',
    {
      method: 'PATCH',
      token: session.token,
      body: { farmId, ...patch },
    }
  );
  if (res.ok && res.data?.settings) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.settings)).catch(() => {});
    return { settings: res.data.settings, offlineQueued: false };
  }
  await enqueuePendingFi6Op(session.user.id, farmId, { type: 'update_settings', settings: patch });
  return { settings: null, offlineQueued: true };
}

export async function fetchFarmStockCoverage(
  session: AuthSession,
  farmId: string
): Promise<{ items: IngredientCoverageItem[]; observationDays: number; isCached: boolean }> {
  const cacheKey = `${COVERAGE_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const res = await apiRequest<{ items: IngredientCoverageItem[]; observationDays: number }>(
    `/api/livestock/feed-inventory/coverage?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { items: res.data.items || [], observationDays: res.data.observationDays || 14, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as { items: IngredientCoverageItem[]; observationDays: number };
      return { items: parsed.items || [], observationDays: parsed.observationDays || 14, isCached: true };
    }
  } catch {
    // Ignore
  }
  return { items: [], observationDays: 14, isCached: false };
}

export async function fetchReplenishmentReminders(
  session: AuthSession,
  farmId: string
): Promise<{ reminders: FeedReplenishmentReminderItem[]; isCached: boolean }> {
  const cacheKey = `${REMINDERS_CACHE_PREFIX}${session.user.id}:${farmId}`;
  const res = await apiRequest<{ reminders: FeedReplenishmentReminderItem[] }>(
    `/api/livestock/feed-inventory/reminders?farmId=${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.reminders || [])).catch(() => {});
    return { reminders: res.data.reminders || [], isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { reminders: JSON.parse(cached) as FeedReplenishmentReminderItem[], isCached: true };
  } catch {
    // Ignore
  }
  return { reminders: [], isCached: false };
}

export async function createReplenishmentReminder(
  session: AuthSession,
  farmId: string,
  payload: {
    ingredientId: string;
    reminderDate: string;
    reminderTime: string;
    repeatFrequency: 'none' | 'daily' | 'weekly' | 'monthly';
    notes?: string;
    idempotencyKey?: string;
  }
): Promise<{ ok: boolean; reminder?: FeedReplenishmentReminderItem; error?: string }> {
  const res = await apiRequest<{ reminder: FeedReplenishmentReminderItem }>(
    '/api/livestock/feed-inventory/reminders',
    {
      method: 'POST',
      token: session.token,
      body: { farmId, ...payload },
    }
  );
  if (!res.ok || !res.data?.reminder) {
    return { ok: false, error: res.message || 'Failed to create reminder.' };
  }
  return { ok: true, reminder: res.data.reminder };
}

export async function updateReplenishmentReminder(
  session: AuthSession,
  farmId: string,
  reminderId: string,
  payload: Partial<{
    reminderDate: string;
    reminderTime: string;
    repeatFrequency: 'none' | 'daily' | 'weekly' | 'monthly';
    notes: string;
    enabled: boolean;
    status: 'scheduled' | 'completed' | 'cancelled';
  }>
): Promise<{ ok: boolean; reminder?: FeedReplenishmentReminderItem }> {
  const res = await apiRequest<{ reminder: FeedReplenishmentReminderItem }>(
    `/api/livestock/feed-inventory/reminders/${encodeURIComponent(reminderId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: { farmId, ...payload },
    }
  );
  return { ok: Boolean(res.ok && res.data?.reminder), reminder: res.data?.reminder };
}

export async function deleteReplenishmentReminder(
  session: AuthSession,
  farmId: string,
  reminderId: string
): Promise<boolean> {
  const res = await apiRequest(
    `/api/livestock/feed-inventory/reminders/${encodeURIComponent(reminderId)}?farmId=${encodeURIComponent(farmId)}`,
    { method: 'DELETE', token: session.token }
  );
  return Boolean(res.ok);
}

// ==================== FI7 PURCHASE COST PREVIEW & FINANCE RECONCILIATION ====================

export function computePurchaseCostPreview(
  enteredQty: number,
  enteredUnit: string,
  unitPrice: number | null,
  priceBasisUnit: string,
  canonicalUnit: 'kg' | 'liters'
): number | null {
  if (unitPrice === null || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(enteredQty) || enteredQty <= 0) {
    return null;
  }
  const canonicalQty = convertQtyToCanonicalClient(enteredQty, enteredUnit, canonicalUnit);
  if (canonicalQty === null) return null;
  const b = String(priceBasisUnit || canonicalUnit).toLowerCase();
  const factor = b === 'g' || b === 'ml' ? 0.001 : 1;
  const pricePerCanonical = unitPrice / factor;
  return Math.round(canonicalQty * pricePerCanonical * 100) / 100;
}

export async function createMissingFinanceExpense(
  session: AuthSession,
  farmId: string,
  movementId: string
): Promise<{ ok: boolean; movement?: FeedStockMovementItem; error?: string }> {
  const res = await apiRequest<{ ok?: boolean; movement?: FeedStockMovementItem; message?: string }>(
    `/api/livestock/feed-inventory/transactions/${encodeURIComponent(movementId)}/create-expense`,
    { method: 'POST', token: session.token, body: { farmId } }
  );
  return { ok: Boolean(res.ok && res.data?.ok), movement: res.data?.movement, error: res.message };
}

export async function linkManualFinanceExpense(
  session: AuthSession,
  farmId: string,
  movementId: string,
  entryId: string
): Promise<{ ok: boolean; movement?: FeedStockMovementItem; error?: string }> {
  const res = await apiRequest<{ movement?: FeedStockMovementItem; message?: string }>(
    `/api/livestock/feed-inventory/transactions/${encodeURIComponent(movementId)}/link-expense`,
    { method: 'POST', token: session.token, body: { farmId, entryId } }
  );
  return { ok: Boolean(res.ok), movement: res.data?.movement, error: res.message };
}
