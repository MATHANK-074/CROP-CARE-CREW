import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { API_BASE_URL } from '../config/api';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';
import type {
  DairyExpenseCategory,
  DairyFinanceSummary,
  DairyFinanceTransaction,
  DairyIncomeCategory,
  FinanceCategory,
  FinanceDateRange,
  PaymentMethod,
  PaymentStatus,
} from '../types/dairyFinance';

const TX_CACHE_PREFIX = 'kg_df_tx_cache_v2:';
const SUMMARY_CACHE_PREFIX = 'kg_df_summary_cache_v2:';
const PENDING_QUEUE_PREFIX = 'kg_df_pending_ops_v2:';
const NEEDS_ATTENTION_PREFIX = 'kg_df_needs_attention_v2:';

const listeners = new Set<() => void>();

export function subscribeDairyFinance(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore
    }
  });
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

export function resolveDateRangeBounds(
  range: FinanceDateRange,
  customFrom?: string,
  customTo?: string
): { from: string; to: string } {
  const today = getTodayKolkataIso();
  if (range === 'today') return { from: today, to: today };
  if (range === '7d') return { from: shiftIsoDate(today, -6), to: today };
  if (range === 'this_month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (range === 'last_month') {
    const firstThis = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
    const lastPrev = new Date(firstThis.getTime() - 86_400_000).toISOString().slice(0, 10);
    return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
  }
  return {
    from: customFrom || `${today.slice(0, 7)}-01`,
    to: customTo || today,
  };
}

export function formatInr(amount: number): string {
  const rounded = Math.round(Number(amount || 0) * 100) / 100;
  try {
    return `₹${rounded.toLocaleString('en-IN', {
      maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    })}`;
  } catch {
    return `₹${rounded}`;
  }
}

function roundMoney(v: number): number {
  return Math.round(Number(v || 0) * 100) / 100;
}

type PendingDfOp =
  | {
      opId: string;
      kind: 'income' | 'expense';
      idempotencyKey: string;
      payload: Record<string, unknown>;
    }
  | {
      opId: string;
      kind: 'payment';
      idempotencyKey: string;
      txId: string;
      payload: Record<string, unknown>;
    };

export async function listPendingDairyFinanceOps(
  userId: string,
  farmId: string
): Promise<PendingDfOp[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_QUEUE_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PendingDfOp[]) : [];
  } catch {
    return [];
  }
}

async function enqueuePendingOp(userId: string, farmId: string, op: PendingDfOp): Promise<void> {
  const list = await listPendingDairyFinanceOps(userId, farmId);
  if (!list.some((x) => x.idempotencyKey === op.idempotencyKey)) {
    await AsyncStorage.setItem(
      `${PENDING_QUEUE_PREFIX}${userId}:${farmId}`,
      JSON.stringify([...list, op])
    );
  }
  notifyListeners();
}

export async function flushPendingDairyFinanceOps(
  session: AuthSession,
  farmId: string
): Promise<number> {
  const key = `${PENDING_QUEUE_PREFIX}${session.user.id}:${farmId}`;
  const queue = await listPendingDairyFinanceOps(session.user.id, farmId);
  if (queue.length === 0) return 0;

  let synced = 0;
  const remaining: PendingDfOp[] = [];
  const naKey = `${NEEDS_ATTENTION_PREFIX}${session.user.id}:${farmId}`;
  let needsAttention: Array<PendingDfOp & { error: string }> = [];
  try {
    const naRaw = await AsyncStorage.getItem(naKey);
    if (naRaw) needsAttention = JSON.parse(naRaw);
  } catch {
    needsAttention = [];
  }

  for (const op of queue) {
    let res;
    if (op.kind === 'income') {
      res = await apiRequest('/api/livestock/dairy-finance/income', {
        method: 'POST',
        token: session.token,
        body: { ...op.payload, farmId, idempotencyKey: op.idempotencyKey },
      });
    } else if (op.kind === 'expense') {
      res = await apiRequest('/api/livestock/dairy-finance/expenses', {
        method: 'POST',
        token: session.token,
        body: { ...op.payload, farmId, idempotencyKey: op.idempotencyKey },
      });
    } else if (op.kind === 'payment') {
      res = await apiRequest(
        `/api/livestock/dairy-finance/transactions/${encodeURIComponent(op.txId)}/payments`,
        {
          method: 'POST',
          token: session.token,
          body: { ...op.payload, farmId, idempotencyKey: op.idempotencyKey },
        }
      );
    }

    if (!res) continue;

    if (res.ok) {
      synced += 1;
    } else if (res.status >= 400 && res.status < 500) {
      needsAttention.push({ ...op, error: res.message || 'Validation or conflict error.' });
    } else {
      remaining.push(op);
    }
  }

  await AsyncStorage.setItem(key, JSON.stringify(remaining));
  await AsyncStorage.setItem(naKey, JSON.stringify(needsAttention));
  return synced;
}

export async function loadDairyFinanceTransactions(
  session: AuthSession,
  farmId: string
): Promise<{ transactions: DairyFinanceTransaction[]; isCached: boolean; pendingSyncCount: number }> {
  if (!session?.user?.id || !farmId) {
    return { transactions: [], isCached: false, pendingSyncCount: 0 };
  }
  await flushPendingDairyFinanceOps(session, farmId);
  const pending = await listPendingDairyFinanceOps(session.user.id, farmId);
  const cacheKey = `${TX_CACHE_PREFIX}${session.user.id}:${farmId}`;

  const res = await apiRequest<{ transactions?: DairyFinanceTransaction[] }>(
    `/api/livestock/dairy-finance/transactions?farmId=${encodeURIComponent(farmId)}&limit=200`,
    { method: 'GET', token: session.token }
  );

  if (res.ok && Array.isArray(res.data?.transactions)) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.transactions)).catch(() => {});
    return { transactions: res.data.transactions, isCached: false, pendingSyncCount: pending.length };
  }

  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed) ? (parsed as DairyFinanceTransaction[]) : [],
        isCached: true,
        pendingSyncCount: pending.length,
      };
    }
  } catch {
    // Ignore
  }

  return { transactions: [], isCached: false, pendingSyncCount: pending.length };
}

export async function fetchDairyFinanceSummary(
  session: AuthSession,
  farmId: string,
  from: string,
  to: string
): Promise<{ data: Record<string, unknown> | null; isCached: boolean; error?: string }> {
  const cacheKey = `${SUMMARY_CACHE_PREFIX}${session.user.id}:${farmId}:${from}:${to}`;
  const qs = new URLSearchParams({ farmId, from, to });
  const res = await apiRequest<Record<string, unknown>>(
    `/api/livestock/dairy-finance/summary?${qs.toString()}`,
    { method: 'GET', token: session.token }
  );
  if (res.ok && res.data) {
    AsyncStorage.setItem(cacheKey, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, isCached: false };
  }
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return { data: JSON.parse(cached), isCached: true };
  } catch {
    // Ignore
  }
  return { data: null, isCached: false, error: res.message };
}

export async function addDairyIncome(
  session: AuthSession,
  farmId: string,
  input: {
    category: DairyIncomeCategory;
    title: string;
    partyName: string;
    totalAmountInr: number;
    settledAmountInr: number;
    date: string;
    paymentStatus: Extract<PaymentStatus, 'received' | 'partially_received' | 'pending'>;
    paymentMethod: PaymentMethod | null;
    cattleId?: string | null;
    notes?: string;
  }
): Promise<{ ok: boolean; offlineQueued: boolean; transaction?: DairyFinanceTransaction; error?: string }> {
  const idempotencyKey = `df_inc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload = {
    farmId,
    category: input.category,
    title: input.title.trim(),
    partyName: input.partyName.trim(),
    totalAmountInr: roundMoney(input.totalAmountInr),
    settledAmountInr: roundMoney(input.settledAmountInr),
    date: input.date,
    paymentStatus: input.paymentStatus,
    paymentMethod: input.paymentMethod,
    cattleIds: input.cattleId ? [input.cattleId] : [],
    notes: input.notes?.trim() || '',
    idempotencyKey,
  };

  const online = await checkIsOnline();
  if (!online) {
    await enqueuePendingOp(session.user.id, farmId, {
      opId: idempotencyKey,
      kind: 'income',
      idempotencyKey,
      payload,
    });
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{ transaction?: DairyFinanceTransaction; message?: string }>(
    '/api/livestock/dairy-finance/income',
    { method: 'POST', token: session.token, body: payload }
  );
  if (!res.ok || !res.data?.transaction) {
    return { ok: false, offlineQueued: false, error: res.message || 'Failed to save income.' };
  }
  notifyListeners();
  return { ok: true, offlineQueued: false, transaction: res.data.transaction };
}

export async function addDairyExpense(
  session: AuthSession,
  farmId: string,
  input: {
    category: DairyExpenseCategory;
    title: string;
    partyName: string;
    totalAmountInr: number;
    settledAmountInr: number;
    date: string;
    paymentStatus: Extract<PaymentStatus, 'paid' | 'partially_paid' | 'unpaid'>;
    paymentMethod: PaymentMethod | null;
    recipientScope: 'herd' | 'individual';
    cattleId?: string | null;
    notes?: string;
  }
): Promise<{ ok: boolean; offlineQueued: boolean; transaction?: DairyFinanceTransaction; error?: string }> {
  const idempotencyKey = `df_exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload = {
    farmId,
    category: input.category,
    title: input.title.trim(),
    partyName: input.partyName.trim(),
    totalAmountInr: roundMoney(input.totalAmountInr),
    settledAmountInr: roundMoney(input.settledAmountInr),
    date: input.date,
    paymentStatus: input.paymentStatus,
    paymentMethod: input.paymentMethod,
    cattleIds: input.recipientScope === 'individual' && input.cattleId ? [input.cattleId] : [],
    notes: input.notes?.trim() || '',
    idempotencyKey,
  };

  const online = await checkIsOnline();
  if (!online) {
    await enqueuePendingOp(session.user.id, farmId, {
      opId: idempotencyKey,
      kind: 'expense',
      idempotencyKey,
      payload,
    });
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{ transaction?: DairyFinanceTransaction; message?: string }>(
    '/api/livestock/dairy-finance/expenses',
    { method: 'POST', token: session.token, body: payload }
  );
  if (!res.ok || !res.data?.transaction) {
    return { ok: false, offlineQueued: false, error: res.message || 'Failed to save expense.' };
  }
  notifyListeners();
  return { ok: true, offlineQueued: false, transaction: res.data.transaction };
}

export async function recordPaymentAgainstTransaction(
  session: AuthSession,
  farmId: string,
  txId: string,
  input: {
    amountInr: number;
    paymentDate: string;
    paymentMethod: PaymentMethod | null;
    notes?: string;
  }
): Promise<{ ok: boolean; offlineQueued: boolean; transaction?: DairyFinanceTransaction; error?: string }> {
  const idempotencyKey = `df_pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload = {
    farmId,
    amountInr: roundMoney(input.amountInr),
    paymentDate: input.paymentDate,
    paymentMethod: input.paymentMethod,
    notes: input.notes?.trim() || '',
    idempotencyKey,
  };

  const online = await checkIsOnline();
  if (!online) {
    await enqueuePendingOp(session.user.id, farmId, {
      opId: idempotencyKey,
      kind: 'payment',
      idempotencyKey,
      txId,
      payload,
    });
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{ transaction?: DairyFinanceTransaction; message?: string }>(
    `/api/livestock/dairy-finance/transactions/${encodeURIComponent(txId)}/payments`,
    { method: 'POST', token: session.token, body: payload }
  );
  if (!res.ok || !res.data?.transaction) {
    throw new Error(res.message || 'Failed to record payment.');
  }
  notifyListeners();
  return { ok: true, offlineQueued: false, transaction: res.data.transaction };
}

export async function updateManualDairyTransaction(
  session: AuthSession,
  farmId: string,
  txId: string,
  patch: { title?: string; totalAmountInr?: number; notes?: string; reason?: string; expectedVersion?: number }
): Promise<DairyFinanceTransaction> {
  const res = await apiRequest<{ transaction?: DairyFinanceTransaction; message?: string }>(
    `/api/livestock/dairy-finance/transactions/${encodeURIComponent(txId)}`,
    {
      method: 'PATCH',
      token: session.token,
      body: {
        farmId,
        ...patch,
        reason: patch.reason || 'Manual correction',
      },
    }
  );
  if (!res.ok || !res.data?.transaction) {
    throw new Error(res.message || 'Unable to update transaction.');
  }
  notifyListeners();
  return res.data.transaction;
}

export async function voidManualDairyTransaction(
  session: AuthSession,
  farmId: string,
  txId: string,
  reason = 'Voided by farmer'
): Promise<void> {
  const res = await apiRequest(
    `/api/livestock/dairy-finance/transactions/${encodeURIComponent(txId)}/void`,
    {
      method: 'POST',
      token: session.token,
      body: { farmId, reason },
    }
  );
  if (!res.ok) {
    throw new Error(res.message || 'Unable to void transaction.');
  }
  notifyListeners();
}

export async function exportDairyFinanceReport(
  session: AuthSession,
  farmId: string,
  reportType: string,
  from: string,
  to: string,
  format: 'pdf' | 'csv',
  lang: 'en' | 'ta' = 'en'
): Promise<{ ok: boolean; contentType?: string; blob?: Blob; text?: string; error?: string }> {
  const qs = new URLSearchParams({ farmId, reportType, from, to, format, lang });
  const url = `${API_BASE_URL}/api/livestock/dairy-finance/reports/export?${qs.toString()}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!resp.ok) {
      return { ok: false, error: `Export failed (HTTP ${resp.status})` };
    }
    if (format === 'csv') {
      const text = await resp.text();
      return { ok: true, contentType: 'text/csv', text };
    }
    const blob = await resp.blob();
    return { ok: true, contentType: 'application/pdf', blob };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error exporting report.' };
  }
}

export function computeDairyFinanceSummary(
  transactions: DairyFinanceTransaction[]
): DairyFinanceSummary {
  let totalIncomeDueInr = 0;
  let incomeReceivedInr = 0;
  let totalExpensesDueInr = 0;
  let expensesPaidInr = 0;
  let outstandingReceivablesInr = 0;
  let outstandingPayablesInr = 0;
  let milkSalesValueInr = 0;
  let feedExpensesInr = 0;
  let veterinaryExpensesInr = 0;

  for (const t of transactions) {
    if (t.type === 'income') {
      totalIncomeDueInr += t.totalAmountInr;
      incomeReceivedInr += t.settledAmountInr;
      outstandingReceivablesInr += t.outstandingAmountInr;
      if (t.category === 'milk_sales' || (t.category as string) === 'milk_sale') {
        milkSalesValueInr += t.totalAmountInr;
      }
    } else {
      totalExpensesDueInr += t.totalAmountInr;
      expensesPaidInr += t.settledAmountInr;
      outstandingPayablesInr += t.outstandingAmountInr;
      if (t.category === 'feed_fodder' || (t.category as string) === 'feed_purchase') {
        feedExpensesInr += t.totalAmountInr;
      }
      if (t.category === 'veterinary' || t.category === 'medicines' || t.category === 'vaccination') {
        veterinaryExpensesInr += t.totalAmountInr;
      }
    }
  }

  const netCashSurplusInr = roundMoney(incomeReceivedInr - expensesPaidInr);
  const cashSurplusMarginPct =
    incomeReceivedInr > 0 ? Math.round((netCashSurplusInr / incomeReceivedInr) * 1000) / 10 : null;

  return {
    totalIncomeDueInr: roundMoney(totalIncomeDueInr),
    incomeReceivedInr: roundMoney(incomeReceivedInr),
    totalExpensesDueInr: roundMoney(totalExpensesDueInr),
    expensesPaidInr: roundMoney(expensesPaidInr),
    netCashSurplusInr,
    outstandingReceivablesInr: roundMoney(outstandingReceivablesInr),
    outstandingPayablesInr: roundMoney(outstandingPayablesInr),
    pendingPaymentsTotalInr: roundMoney(outstandingReceivablesInr + outstandingPayablesInr),
    cashSurplusMarginPct,
    milkSalesValueInr: roundMoney(milkSalesValueInr),
    feedExpensesInr: roundMoney(feedExpensesInr),
    veterinaryExpensesInr: roundMoney(veterinaryExpensesInr),
    transactionCount: transactions.length,
  };
}

export function groupExpenseCategories(
  transactions: DairyFinanceTransaction[]
): Array<{ category: FinanceCategory; amountInr: number; pct: number }> {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const total = expenses.reduce((acc, e) => acc + e.totalAmountInr, 0);
  const map = new Map<FinanceCategory, number>();
  for (const e of expenses) {
    map.set(e.category, roundMoney((map.get(e.category) || 0) + e.totalAmountInr));
  }
  return Array.from(map.entries())
    .map(([category, amountInr]) => ({
      category,
      amountInr,
      pct: total > 0 ? Math.round((amountInr / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amountInr - a.amountInr);
}
