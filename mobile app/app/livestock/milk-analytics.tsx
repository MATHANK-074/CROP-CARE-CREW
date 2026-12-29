import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import {
  fetchMilkAnalyticsData,
  getTodayKolkataIso,
  shiftIsoDate,
  type MilkAnalyticsResponse,
} from '../../services/milkProductionService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  amber: '#F59E0B',
  blue: '#2563EB',
};

type Preset = 'today' | '7d' | 'this_month' | 'last_month' | 'custom';

function getRange(preset: Exclude<Preset, 'custom'>) {
  const today = getTodayKolkataIso();
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7d') return { from: shiftIsoDate(today, -6), to: today };
  if (preset === 'this_month') return { from: `${today.slice(0, 7)}-01`, to: today };
  const firstThis = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
  const prevLast = new Date(firstThis.getTime() - 86_400_000).toISOString().slice(0, 10);
  return { from: `${prevLast.slice(0, 7)}-01`, to: prevLast };
}

function DailyLineChart({ points }: { points: Array<{ date: string; totalLiters: number }> }) {
  const w = 300;
  const h = 110;
  const pad = 14;
  if (points.length === 0) return null;
  const maxVal = Math.max(5, ...points.map((p) => p.totalLiters));
  const stepX = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    x: points.length > 1 ? pad + i * stepX : w / 2,
    y: h - pad - (p.totalLiters / maxVal) * (h - pad * 2),
    p,
  }));
  const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
      {coords.length > 1 ? <Path d={d} stroke={C.action} strokeWidth="2.5" fill="none" /> : null}
      {coords.map((c) => (
        <Circle key={c.p.date} cx={c.x} cy={c.y} r="3.5" fill="#FFF" stroke={C.action} strokeWidth="2" />
      ))}
    </Svg>
  );
}

export default function MilkAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const sessionToken = session?.token || null;

  const init = getRange('this_month');
  const [preset, setPreset] = useState<Preset>('this_month');
  const [fromDate, setFromDate] = useState(init.from);
  const [toDate, setToDate] = useState(init.to);
  const [cattleId, setCattleId] = useState<string>('all');
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MilkAnalyticsResponse | null>(null);
  const [isCached, setIsCached] = useState(false);

  const loadAnalytics = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !sessionToken || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [anaRes, cowRes] = await Promise.all([
      fetchMilkAnalyticsData(s, activeFarmId, fromDate, toDate, cattleId === 'all' ? null : cattleId),
      fetchCowDashboardSummary(s, activeFarmId),
    ]);
    setData(anaRes.data);
    setIsCached(anaRes.isCached);
    if (cowRes.cows) setCows(cowRes.cows);
    setLoading(false);
  }, [activeFarmId, cattleId, fromDate, sessionToken, toDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics])
  );

  const selectPreset = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') {
      const r = getRange(p);
      setFromDate(r.from);
      setToDate(r.to);
    }
  };

  const sessionTotal = useMemo(() => {
    if (!data) return 0;
    return Math.max(1, data.morningTotalLiters + data.eveningTotalLiters);
  }, [data]);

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
            {isTamil ? 'பால் உற்பத்தி பகுப்பாய்வு' : 'Milk Analytics'}
          </Text>
          <Text style={styles.sub}>
            {isCached
              ? isTamil ? 'ஆஃப்லைன் சேமிக்கப்பட்ட பகுப்பாய்வு' : 'Cached offline analytics'
              : `${fromDate} → ${toDate}`}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(
            [
              { id: 'today', en: 'Today', ta: 'இன்று' },
              { id: '7d', en: 'Last 7 Days', ta: '7 நாட்கள்' },
              { id: 'this_month', en: 'This Month', ta: 'இந்த மாதம்' },
              { id: 'last_month', en: 'Last Month', ta: 'கடந்த மாதம்' },
              { id: 'custom', en: 'Custom', ta: 'தேதி' },
            ] as const
          ).map((p) => (
            <Pressable
              key={p.id}
              onPress={() => selectPreset(p.id)}
              style={[styles.chip, preset === p.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, preset === p.id && styles.chipTextActive]}>
                {isTamil ? p.ta : p.en}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {preset === 'custom' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[styles.input, { flex: 1 }]} value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" />
            <TextInput style={[styles.input, { flex: 1 }]} value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" />
          </View>
        ) : null}

        {cows.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setCattleId('all')}
              style={[styles.chip, cattleId === 'all' && styles.chipActive]}
            >
              <Text style={[styles.chipText, cattleId === 'all' && styles.chipTextActive]}>
                {isTamil ? 'அனைத்து மாடுகள்' : 'All Cattle'}
              </Text>
            </Pressable>
            {cows.map((c) => (
              <Pressable
                key={c._id}
                onPress={() => setCattleId(c._id)}
                style={[styles.chip, cattleId === c._id && styles.chipActive]}
              >
                <Text style={[styles.chipText, cattleId === c._id && styles.chipTextActive]}>{c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <ActivityIndicator color={C.action} style={{ marginTop: 24 }} />
        ) : !data ? (
          <View style={styles.card}>
            <Text style={styles.sub}>{isTamil ? 'பகுப்பாய்வு தரவு கிடைக்கவில்லை.' : 'No analytics data available.'}</Text>
          </View>
        ) : (
          <>
            <View style={styles.grid2}>
              <View style={[styles.statBox, { backgroundColor: '#ECF7E8' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'மொத்த பால் உற்பத்தி' : 'Total Production'}</Text>
                <Text style={styles.statVal}>{data.totalLiters} L</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#EBF5FC' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'தின சராசரி' : 'Avg. Daily Yield'}</Text>
                <Text style={styles.statVal}>
                  {data.averageDailyLiters !== null ? `${data.averageDailyLiters} L` : '—'}
                </Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#FEF8E3' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'அதிகபட்ச தின உற்பத்தி' : 'Highest Day'}</Text>
                <Text style={styles.statVal}>
                  {data.highestDailyLiters !== null ? `${data.highestDailyLiters} L` : '—'}
                </Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#F3EEFB' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'பதிவு செய்த நாட்கள்' : 'Recorded Days'}</Text>
                <Text style={styles.statVal}>
                  {data.recordedDaysCount} / {data.calendarDaysCount}
                </Text>
              </View>
            </View>

            {/* Morning vs Evening Bar */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'காலை vs மாலை உற்பத்தி' : 'Morning vs Evening'}</Text>
              <View style={{ gap: 6 }}>
                <View style={styles.barRow}>
                  <Text style={styles.barLabel}>{isTamil ? 'காலை' : 'Morning'}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { backgroundColor: C.amber, width: `${(data.morningTotalLiters / sessionTotal) * 100}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{data.morningTotalLiters} L</Text>
                </View>
                <View style={styles.barRow}>
                  <Text style={styles.barLabel}>{isTamil ? 'மாலை' : 'Evening'}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { backgroundColor: C.blue, width: `${(data.eveningTotalLiters / sessionTotal) * 100}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{data.eveningTotalLiters} L</Text>
                </View>
              </View>
            </View>

            {/* Daily Trend */}
            {data.dailyTrends.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{isTamil ? 'தினசரி உற்பத்தி போக்கு' : 'Daily Production Trend'}</Text>
                <DailyLineChart points={data.dailyTrends} />
              </View>
            ) : null}

            {/* Sales & Payments Summary */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'பால் விற்பனை & பணம்' : 'Sales & Payments'}</Text>
              <Text style={styles.sub}>
                {isTamil ? 'விற்ற பால்' : 'Milk Sold'}: {data.salesSummary.totalSoldLiters} L ·{' '}
                {isTamil ? 'விற்பனை மதிப்பு' : 'Sales Value'}: ₹{data.salesSummary.totalSalesValueINR}
              </Text>
              <Text style={styles.sub}>
                {isTamil ? 'பெறப்பட்ட தொகை' : 'Payment Received'}: ₹{data.salesSummary.totalReceivedINR} ·{' '}
                {isTamil ? 'நிலுவைத் தொகை' : 'Pending Payment'}: ₹{data.salesSummary.totalPendingINR}
              </Text>
            </View>

            {/* Cattle Comparison */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'மாடு வாரியான உற்பத்தி' : 'Cattle-wise Production'}</Text>
              {data.cattleComparison.length === 0 ? (
                <Text style={styles.sub}>{isTamil ? 'பதிவுகள் இல்லை.' : 'No cattle production recorded in this period.'}</Text>
              ) : (
                data.cattleComparison.map((c) => (
                  <View key={c.cattleId} style={styles.cattleRow}>
                    <Text style={styles.cattleName}>{c.name} ({c.tagId})</Text>
                    <Text style={styles.cattleVal}>{c.totalLiters} L</Text>
                  </View>
                ))
              )}
            </View>

            {/* Quality Summary */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'பால் தரம் (Fat / SNF)' : 'Milk Quality Summary'}</Text>
              {data.qualitySummary.measuredCount > 0 ? (
                <Text style={styles.sub}>
                  Avg Fat: {data.qualitySummary.avgFatPct ?? '—'}% · Avg SNF: {data.qualitySummary.avgSnfPct ?? '—'}% ({data.qualitySummary.measuredCount} readings)
                </Text>
              ) : (
                <Text style={styles.sub}>
                  {isTamil ? 'தர அளவீடுகள் பதிவு செய்யப்படவில்லை.' : 'No Fat/SNF quality measurements recorded in this period.'}
                </Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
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
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.forest, borderColor: C.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.sub },
  chipTextActive: { color: '#FFF' },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: { width: '48.5%', borderRadius: 14, padding: 12, gap: 2 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  statVal: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: C.text },
  card: { borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 12, gap: 8 },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.text },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 64, fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  barTrack: { flex: 1, height: 10, backgroundColor: '#F3F5F2', borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  barVal: { width: 58, textAlign: 'right', fontFamily: fontFamilies.displayBold, fontSize: 12, color: C.text },
  cattleRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  cattleName: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  cattleVal: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: C.action },
});
