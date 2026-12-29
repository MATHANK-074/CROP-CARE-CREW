import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import {
  correctMilkProductionRecord,
  fetchMilkProductionHistory,
  getTodayKolkataIso,
  shiftIsoDate,
  type MilkRecordDto,
} from '../../services/milkProductionService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  urgentText: '#B91C1C',
};

export default function MilkHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { cattleId: paramCattleId } = useLocalSearchParams<{ cattleId?: string }>();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const sessionToken = session?.token || null;

  const today = getTodayKolkataIso();
  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('30d');
  const [sessionFilter, setSessionFilter] = useState<'all' | 'Morning' | 'Evening' | 'Other'>('all');
  const [cattleFilter, setCattleFilter] = useState<string>(paramCattleId ? String(paramCattleId) : 'all');
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<MilkRecordDto[]>([]);
  const [summary, setSummary] = useState({ totalLiters: 0, avgDailyLiters: null as number | null, recordedDaysCount: 0 });
  const [isCached, setIsCached] = useState(false);

  // Correction modal
  const [editing, setEditing] = useState<MilkRecordDto | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadHistory = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !sessionToken || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const from = period === '7d' ? shiftIsoDate(today, -6) : period === '30d' ? shiftIsoDate(today, -29) : undefined;
    const to = period === 'all' ? undefined : today;
    const [histRes, cowRes] = await Promise.all([
      fetchMilkProductionHistory(s, activeFarmId, {
        cattleId: cattleFilter === 'all' ? undefined : cattleFilter,
        from,
        to,
        session: sessionFilter,
      }),
      fetchCowDashboardSummary(s, activeFarmId),
    ]);
    setRecords(histRes.records);
    setSummary(histRes.summary);
    setIsCached(histRes.isCached);
    if (cowRes.cows) setCows(cowRes.cows);
    setLoading(false);
  }, [activeFarmId, cattleFilter, period, sessionFilter, sessionToken, today]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, MilkRecordDto[]>();
    for (const r of records) {
      const list = map.get(r.recordingDate) || [];
      list.push(r);
      map.set(r.recordingDate, list);
    }
    return Array.from(map.entries());
  }, [records]);

  const handleSaveCorrection = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || !editing || saving) return;
    const q = Number(editQty.trim());
    if (!Number.isFinite(q) || q < 0 || q > 100) {
      setEditError(isTamil ? 'சரியான பால் அளவை (0–100 L) உள்ளிடவும்.' : 'Enter valid quantity (0–100 L).');
      return;
    }
    if (!editReason.trim()) {
      setEditError(isTamil ? 'திருத்தத்திற்கான காரணம் அவசியம்.' : 'Correction reason is required.');
      return;
    }
    setEditError('');
    setSaving(true);
    const res = await correctMilkProductionRecord(s, activeFarmId, editing.recordId, {
      quantityLiters: q,
      reason: editReason.trim(),
      expectedVersion: editing.version,
    });
    setSaving(false);
    if (!res.ok) {
      setEditError(res.error || 'Could not update record.');
      return;
    }
    setEditing(null);
    loadHistory();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/milk-production' as any);
          }}
          style={styles.backBtn}
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? 'பால் பதிவு வரலாறு' : 'Milk History'}
          </Text>
          <Text style={styles.sub}>
            {isCached
              ? isTamil ? 'ஆஃப்லைன் சேமிக்கப்பட்ட பதிவுகள்' : 'Cached offline records'
              : isTamil ? 'மாடு மற்றும் அமர்வு வாரியான பதிவுகள்' : 'Daily cattle-wise milking records'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <View style={styles.summaryRow}>
          <View style={styles.sumBox}>
            <Text style={styles.sumVal}>{summary.totalLiters} L</Text>
            <Text style={styles.sumLabel}>{isTamil ? 'மொத்த பால்' : 'Total Milk'}</Text>
          </View>
          <View style={styles.sumBox}>
            <Text style={styles.sumVal}>{summary.avgDailyLiters !== null ? `${summary.avgDailyLiters} L` : '—'}</Text>
            <Text style={styles.sumLabel}>{isTamil ? 'தின சராசரி' : 'Avg / Day'}</Text>
          </View>
          <View style={styles.sumBox}>
            <Text style={styles.sumVal}>{summary.recordedDaysCount}</Text>
            <Text style={styles.sumLabel}>{isTamil ? 'நாட்கள்' : 'Days'}</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['7d', '30d', 'all'] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              style={[styles.chip, period === p && styles.chipActive]}
            >
              <Text style={[styles.chipText, period === p && styles.chipTextActive]}>
                {p === '7d' ? (isTamil ? '7 நாட்கள்' : 'Last 7 Days') : p === '30d' ? (isTamil ? '30 நாட்கள்' : 'Last 30 Days') : (isTamil ? 'அனைத்தும்' : 'All')}
              </Text>
            </Pressable>
          ))}
          {(['all', 'Morning', 'Evening', 'Other'] as const).map((s) => (
            <Pressable
              key={`s_${s}`}
              onPress={() => setSessionFilter(s)}
              style={[styles.chip, sessionFilter === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, sessionFilter === s && styles.chipTextActive]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {cows.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setCattleFilter('all')}
              style={[styles.chip, cattleFilter === 'all' && styles.chipActive]}
            >
              <Text style={[styles.chipText, cattleFilter === 'all' && styles.chipTextActive]}>
                {isTamil ? 'அனைத்து மாடுகள்' : 'All Cattle'}
              </Text>
            </Pressable>
            {cows.map((c) => (
              <Pressable
                key={c._id}
                onPress={() => setCattleFilter(c._id)}
                style={[styles.chip, cattleFilter === c._id && styles.chipActive]}
              >
                <Text style={[styles.chipText, cattleFilter === c._id && styles.chipTextActive]}>{c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <ActivityIndicator color={C.action} style={{ marginTop: 24 }} />
        ) : groupedByDate.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {isTamil ? 'இந்த வரம்பில் பால் பதிவுகள் இல்லை.' : 'No milk records found for this filter.'}
            </Text>
          </View>
        ) : (
          groupedByDate.map(([dateStr, items]) => (
            <View key={dateStr} style={{ gap: 6 }}>
              <Text style={styles.dateTitle}>{dateStr}</Text>
              {items.map((item) => (
                <View key={item.recordId} style={styles.card}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {item.cattleNameSnapshot} · {item.session}
                      {item.additionalSessionLabel ? ` (${item.additionalSessionLabel})` : ''}
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.fatPercentage !== null ? `Fat ${item.fatPercentage}% · ` : ''}
                      {item.snfPercentage !== null ? `SNF ${item.snfPercentage}% · ` : ''}
                      {item.syncStatus === 'pending_sync'
                        ? isTamil ? 'ஒத்திசைவு நிலுவையில்' : 'Pending sync'
                        : isTamil ? 'சேமிக்கப்பட்டது' : 'Confirmed'}
                    </Text>
                  </View>
                  <Text style={styles.qtyText}>{item.quantityLiters} L</Text>
                  <Pressable
                    onPress={() => {
                      setEditing(item);
                      setEditQty(String(item.quantityLiters));
                      setEditReason('');
                      setEditError('');
                    }}
                    style={styles.correctBtn}
                  >
                    <Text style={styles.correctText}>{isTamil ? 'திருத்து' : 'Correct'}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={Boolean(editing)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>{isTamil ? 'பால் அளவு திருத்தம்' : 'Correct Milk Record'}</Text>
            <Text style={styles.sub}>
              {editing?.cattleNameSnapshot} · {editing?.recordingDate} ({editing?.session})
            </Text>
            <TextInput
              value={editQty}
              onChangeText={(t) => setEditQty(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Quantity (L)"
              style={styles.input}
            />
            <TextInput
              value={editReason}
              onChangeText={setEditReason}
              placeholder={isTamil ? 'திருத்தக் காரணம் (கட்டாயம்)' : 'Correction reason (required)'}
              style={styles.input}
            />
            {editError ? <Text style={{ color: C.urgentText, fontSize: 12 }}>{editError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setEditing(null)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={handleSaveCorrection} disabled={saving} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                  {saving ? '...' : isTamil ? 'சேமி' : 'Save'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: C.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  summaryRow: { flexDirection: 'row', gap: 8 },
  sumBox: { flex: 1, backgroundColor: C.softGreen, borderRadius: 14, padding: 10, alignItems: 'center' },
  sumVal: { fontFamily: fontFamilies.displayBold, fontSize: 17, color: C.forest },
  sumLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: C.sub },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipActive: { backgroundColor: C.forest, borderColor: C.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.sub },
  chipTextActive: { color: '#FFFFFF' },
  emptyBox: { borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 20, alignItems: 'center' },
  emptyText: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub },
  dateTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: C.forest, marginTop: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 10,
  },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: C.text },
  cardSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub, marginTop: 2 },
  qtyText: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.action },
  correctBtn: { backgroundColor: C.softGreen, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  correctText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.forest },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10 },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  saveBtn: { flex: 1, backgroundColor: C.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
