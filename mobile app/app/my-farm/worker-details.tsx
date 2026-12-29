import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { BackArrowIcon } from '../../components/finances/FinanceIcons';
import { formatInr } from '../../components/finances/FinanceCharts';
import {
  fetchWorkerDetail,
  payPendingWage,
  recordAttendance,
  type FarmWorker,
  type WorkerAttendanceRecord,
  type WorkerWageRecord,
} from '../../services/farmModulesService';

export default function WorkerDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string; workerId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const farmId = params.farmId || activeFarm?.farmId || '';
  const workerId = params.workerId || '';
  const targetFarm = useMemo(
    () => farms.find((f) => f.farmId === farmId) || activeFarm,
    [activeFarm, farmId, farms]
  );

  const [worker, setWorker] = useState<FarmWorker | null>(null);
  const [attendance, setAttendance] = useState<WorkerAttendanceRecord[]>([]);
  const [wages, setWages] = useState<WorkerWageRecord[]>([]);
  const [totals, setTotals] = useState({ totalWages: 0, totalPaid: 0, totalPending: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);

  // Attendance modal
  const [attModalOpen, setAttModalOpen] = useState(false);
  const [attStatus, setAttStatus] = useState<'present' | 'absent' | 'half_day'>('present');

  // Pay Pending Wage modal
  const [payTarget, setPayTarget] = useState<WorkerWageRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const payIdemRef = useRef<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!session || !farmId || !workerId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetchWorkerDetail(session, farmId, workerId);
      if (res.ok && res.data) {
        setWorker(res.data.worker);
        setAttendance(res.data.attendance || []);
        setWages(res.data.wages || []);
        if (res.data.totals) setTotals(res.data.totals);
      }
    } finally {
      setIsLoading(false);
    }
  }, [farmId, session?.user.id, workerId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleMarkAttendance = async () => {
    if (!session || !farmId || !worker || isMutating) return;
    setIsMutating(true);
    const today = new Date().toISOString().slice(0, 10);
    const res = await recordAttendance(session, farmId, {
      workerId: worker.workerId,
      date: today,
      status: attStatus,
      activity: worker.customWorkType || worker.workType,
      idempotencyKey: `idem-att-${worker.workerId}-${today}`,
    });
    setIsMutating(false);
    setAttModalOpen(false);
    if (res.ok) {
      await loadDetail();
    } else {
      Alert.alert(
        isTamil ? 'வருகைப் பதிவு' : 'Attendance',
        res.message || 'Could not record attendance.'
      );
    }
  };

  const handleConfirmPayPending = async () => {
    if (!session || !farmId || !payTarget || isMutating) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > payTarget.pendingAmount + 0.01) {
      Alert.alert(
        isTamil ? 'கூலி செலுத்துதல்' : 'Pay Wages',
        `Enter a valid amount up to ₹${payTarget.pendingAmount}`
      );
      return;
    }
    if (!payIdemRef.current) {
      payIdemRef.current = `idem-pay-${payTarget.wageId}-${Date.now()}`;
    }
    setIsMutating(true);
    const res = await payPendingWage(session, farmId, payTarget.wageId, {
      amount: amt,
      paymentDate: new Date().toISOString().slice(0, 10),
      notes: payNotes.trim(),
      idempotencyKey: payIdemRef.current,
    });
    setIsMutating(false);
    payIdemRef.current = null;
    setPayTarget(null);
    setPayAmount('');
    setPayNotes('');
    if (res.ok) {
      await loadDetail();
    } else {
      Alert.alert('Pay Wages', res.message || 'Could not record payment.');
    }
  };

  if (!isAuthenticated) return null;

  const initials = (worker?.name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <BackArrowIcon size={18} color="#142A10" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {worker?.name || (isTamil ? 'தொழிலாளர் விவரம்' : 'Worker Details')}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
        {worker ? (
          <Pressable
            onPress={() =>
              router.push(
                `/my-farm/add-worker?farmId=${encodeURIComponent(farmId)}&workerId=${encodeURIComponent(
                  worker.workerId
                )}` as never
              )
            }
            style={styles.editBtn}
          >
            <Text style={styles.editBtnText}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color="#164521" />
        </View>
      ) : !worker ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Worker not found</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 28, 36) }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Card */}
          <View style={styles.card}>
            <View style={styles.profileRow}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.workerName}>{worker.name}</Text>
                <Text style={styles.workerMeta}>
                  {worker.customWorkType || worker.workType} • {worker.employmentType.replace('_', ' ')}
                </Text>
                {worker.phone ? <Text style={styles.workerPhone}>{worker.phone}</Text> : null}
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{formatInr(totals.totalWages)}</Text>
                <Text style={styles.kpiLbl}>{isTamil ? 'மொத்த கூலி' : 'Total Wages'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={[styles.kpiVal, { color: '#16803C' }]}>{formatInr(totals.totalPaid)}</Text>
                <Text style={styles.kpiLbl}>{isTamil ? 'செலுத்தியது' : 'Paid'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={[styles.kpiVal, { color: totals.totalPending > 0 ? '#E87924' : '#142A10' }]}>
                  {formatInr(totals.totalPending)}
                </Text>
                <Text style={styles.kpiLbl}>{isTamil ? 'நிலுவை' : 'Pending'}</Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <Pressable onPress={() => setAttModalOpen(true)} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>
                  {isTamil ? 'வருகை பதிவு' : 'Mark Attendance'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push(
                    `/my-farm/add-finance-entry?farmId=${encodeURIComponent(
                      farmId
                    )}&type=labour&workerId=${encodeURIComponent(worker.workerId)}` as never
                  )
                }
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {isTamil ? 'கூலி பதிவு' : 'Record Wage'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Wage & Payment History */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'கூலி & பணம் செலுத்திய வரலாறு' : 'Wage & Payment History'}
            </Text>
            {wages.length === 0 ? (
              <Text style={styles.emptyMuted}>No wage records yet.</Text>
            ) : (
              wages.map((w) => (
                <View key={w.wageId} style={styles.wageItem}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.wageTitle}>{w.activity || 'Farm Work'}</Text>
                    <Text style={styles.wageMeta}>
                      Agreed {formatInr(w.agreedWage)} • Paid {formatInr(w.amountPaid)}
                      {w.pendingAmount > 0 ? ` • Pending ${formatInr(w.pendingAmount)}` : ''}
                    </Text>
                  </View>
                  {w.pendingAmount > 0 ? (
                    <Pressable
                      onPress={() => {
                        setPayTarget(w);
                        setPayAmount(String(w.pendingAmount));
                      }}
                      style={styles.payNowBtn}
                    >
                      <Text style={styles.payNowText}>{isTamil ? 'செலுத்து' : 'Pay'}</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.paidBadge}>Paid</Text>
                  )}
                </View>
              ))
            )}
          </View>

          {/* Attendance History */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'வருகை வரலாறு' : 'Attendance History'}
            </Text>
            {attendance.length === 0 ? (
              <Text style={styles.emptyMuted}>No attendance recorded yet.</Text>
            ) : (
              attendance.slice(0, 12).map((a) => (
                <View key={a.attendanceId} style={styles.attRow}>
                  <Text style={styles.attDate}>{a.date}</Text>
                  <Text style={styles.attStatus}>{a.status.replace('_', ' ').toUpperCase()}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Attendance Modal */}
      <Modal visible={attModalOpen} transparent animationType="fade" onRequestClose={() => setAttModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setAttModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sectionTitle}>{isTamil ? 'இன்றைய வருகை' : "Mark Today's Attendance"}</Text>
            <View style={styles.pillRow}>
              {(['present', 'half_day', 'absent'] as const).map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setAttStatus(s)}
                  style={[styles.pill, attStatus === s && styles.pillActive]}
                >
                  <Text style={[styles.pillText, attStatus === s && styles.pillTextActive]}>
                    {s.replace('_', ' ')}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable disabled={isMutating} onPress={handleMarkAttendance} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{isMutating ? '...' : 'Save Attendance'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Pay Pending Wage Modal */}
      <Modal visible={!!payTarget} transparent animationType="fade" onRequestClose={() => setPayTarget(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPayTarget(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sectionTitle}>{isTamil ? 'நிலுவை கூலி செலுத்து' : 'Pay Pending Wage'}</Text>
            <Text style={styles.workerMeta}>
              Pending: {payTarget ? formatInr(payTarget.pendingAmount) : ''}
            </Text>
            <TextInput
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
              style={styles.input}
            />
            <TextInput
              value={payNotes}
              onChangeText={setPayNotes}
              placeholder="Payment notes (optional)"
              style={styles.input}
            />
            <Pressable disabled={isMutating} onPress={handleConfirmPayPending} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{isMutating ? '...' : 'Confirm Payment'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9EFE5',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  editBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  editBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  loadingWrap: { padding: 36, alignItems: 'center' },
  content: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 12,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F4F0FC',
    borderWidth: 1,
    borderColor: '#DCD0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#7955C7' },
  workerName: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  workerMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  workerPhone: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: '#F8FAF6',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  kpiVal: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  kpiLbl: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  actionRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#164521',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  emptyMuted: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#6A7866', fontStyle: 'italic' },
  wageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  wageTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  wageMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  payNowBtn: {
    backgroundColor: '#7955C7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  payNowText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  paidBadge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#16803C',
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  attRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  attDate: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  attStatus: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,28,12,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 12 },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    alignItems: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  pillTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
