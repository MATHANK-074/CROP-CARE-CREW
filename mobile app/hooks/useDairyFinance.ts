import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './index';
import { useFarm } from '../context/FarmContext';
import {
  addDairyExpense,
  addDairyIncome,
  exportDairyFinanceReport,
  loadDairyFinanceTransactions,
  recordPaymentAgainstTransaction,
  subscribeDairyFinance,
  updateManualDairyTransaction,
  voidManualDairyTransaction,
} from '../services/dairyFinanceService';
import type { DairyFinanceTransaction } from '../types/dairyFinance';

export function useDairyFinance() {
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const userId = session?.user?.id || '';
  const token = session?.token || '';
  const farmId = activeFarmId || '';

  const [transactions, setTransactions] = useState<DairyFinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCached, setIsCached] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !token || !userId || !farmId) {
      setTransactions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await loadDairyFinanceTransactions(s, farmId);
      setTransactions(res.transactions);
      setIsCached(res.isCached);
      setPendingSyncCount(res.pendingSyncCount);
    } catch (e: any) {
      setError(e?.message || 'Unable to load dairy financial records.');
    } finally {
      setLoading(false);
    }
  }, [userId, token, farmId]);

  useEffect(() => {
    reload();
    return subscribeDairyFinance(() => {
      reload();
    });
  }, [reload]);

  return {
    userId,
    farmId,
    hasFarm: Boolean(farmId),
    transactions,
    loading,
    isCached,
    pendingSyncCount,
    error,
    reload,
    addIncome: (input: Parameters<typeof addDairyIncome>[2]) => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return addDairyIncome(sessionRef.current, farmId, input);
    },
    addExpense: (input: Parameters<typeof addDairyExpense>[2]) => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return addDairyExpense(sessionRef.current, farmId, input);
    },
    recordPayment: (
      txId: string,
      input: Parameters<typeof recordPaymentAgainstTransaction>[3]
    ) => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return recordPaymentAgainstTransaction(sessionRef.current, farmId, txId, input);
    },
    updateTransaction: (
      txId: string,
      patch: Parameters<typeof updateManualDairyTransaction>[3]
    ) => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return updateManualDairyTransaction(sessionRef.current, farmId, txId, patch);
    },
    deleteTransaction: (txId: string) => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return voidManualDairyTransaction(sessionRef.current, farmId, txId);
    },
    exportReport: (reportType: string, from: string, to: string, format: 'pdf' | 'csv') => {
      if (!sessionRef.current) throw new Error('Not authenticated');
      return exportDairyFinanceReport(sessionRef.current, farmId, reportType, from, to, format);
    },
  };
}
