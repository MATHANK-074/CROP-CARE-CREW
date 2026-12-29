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
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { INVENTORY_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchFeedAnalytics,
  getTodayLocalIso,
  isValidIsoDate,
  type FeedAnalyticsResponse,
} from '../../services/feedInventoryService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  warnBg: '#FFF4D6',
  warnText: '#92400E',
  urgentBg: '#FDEBEC',
  urgentText: '#B91C1C',
};

type DatePreset = 'today' | 'last7' | 'this_month' | 'last_month' | 'custom';
type SortMode = 'consumed' | 'expenditure' | 'wastage';

function shiftDays(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function getPresetRange(preset: Exclude<DatePreset, 'custom'>): { from: string; to: string } {
  const today = getTodayLocalIso();
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'last7') return { from: shiftDays(today, -6), to: today };
  if (preset === 'this_month') return { from: `${today.slice(0, 7)}-01`, to: today };
  // last_month
  const firstThisMonth = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
  const lastPrev = new Date(firstThisMonth.getTime() - 86_400_000);
  const prevTo = lastPrev.toISOString().slice(0, 10);
  return { from: `${prevTo.slice(0, 7)}-01`, to: prevTo };
}

function getFeedImage(category: string) {
  const k = String(category || '').toLowerCase();
  if (k.includes('green')) return INVENTORY_ASSETS.greenFodder;
  if (k.includes('dry')) return INVENTORY_ASSETS.dryFodder;
  if (k.includes('protein')) return INVENTORY_ASSETS.proteinFeed;
  if (k.includes('energy')) return INVENTORY_ASSETS.energyFeed;
  if (k.includes('mineral') || k.includes('supplement')) return INVENTORY_ASSETS.mineralMixture;
  if (k.includes('calf')) return INVENTORY_ASSETS.calfFeed;
  if (k.includes('silage')) return INVENTORY_ASSETS.silage;
  return INVENTORY_ASSETS.commercialFeed;
}

function formatDimPair(massKg: number, volumeL: number): string {
  const parts: string[] = [];
  if (massKg > 0 || volumeL === 0) parts.push(`${massKg} kg`);
  if (volumeL > 0) parts.push(`${volumeL} L`);
  return parts.join(' · ');
}

export default function FeedAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const initialRange = getPresetRange('this_month');
  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [sortBy, setSortBy] = useState<SortMode>('consumed');

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<FeedAnalyticsResponse | null>(null);
  const [isCached, setIsCached] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAnalytics = useCallback(
    async (f: string, t: string) => {
      const s = sessionRef.current;
      if (!s || !activeFarmId) {
        setLoading(false);
        return;
      }
      if (!isValidIsoDate(f) || !isValidIsoDate(t) || f > t) {
        setErrorMsg(isTamil ? 'சரியான தேதி வரம்பைத் தேர்வு செய்க.' : 'Please select a valid date range.');
        return;
      }
      setErrorMsg('');
      setLoading(true);
      const res = await fetchFeedAnalytics(s, activeFarmId, f, t, null);
      setData(res.data);
      setIsCached(res.isCached);
      if (!res.data && res.error) setErrorMsg(res.error);
      setLoading(false);
    },
    [activeFarmId, isTamil]
  );

  useEffect(() => {
    loadAnalytics(fromDate, toDate);
  }, [fromDate, toDate, loadAnalytics]);

  const selectPreset = (p: DatePreset) => {
    setPreset(p);
    if (p !== 'custom') {
      const r = getPresetRange(p);
      setFromDate(r.from);
      setToDate(r.to);
    }
  };

  const sortedIngredients = useMemo(() => {
    if (!data) return [];
    const list = [...data.ingredientBreakdown];
    if (sortBy === 'expenditure') {
      return list.sort((a, b) => (b.recordedExpenditureINR || 0) - (a.recordedExpenditureINR || 0));
    }
    if (sortBy === 'wastage') {
      return list.sort((a, b) => b.wastedQty - a.wastedQty);
    }
    return list.sort((a, b) => b.consumedQty - a.consumedQty);
  }, [data, sortBy]);

  const maxDailyMass = useMemo(() => {
    if (!data || data.consumptionTrends.length === 0) return 1;
    return Math.max(1, ...data.consumptionTrends.map((d) => d.massKg));
  }, [data]);

  const maxDailyExp = useMemo(() => {
    if (!data || data.expenditureTrends.length === 0) return 1;
    return Math.max(1, ...data.expenditureTrends.map((d) => d.expenditureINR));
  }, [data]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/feed-inventory' as any);
          }}
          style={styles.backBtn}
          accessibilityRole="button"
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'தீவனப் பயன்பாட்டு பகுப்பாய்வு' : 'Feed Analytics'}
          </Text>
          <Text style={styles.headerSub}>
            {fromDate} → {toDate}
          </Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: Math.max(insets.bottom, 16) + 24 }}
      >
        {/* Date Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(
            [
              { id: 'today', en: 'Today', ta: 'இன்று' },
              { id: 'last7', en: 'Last 7 Days', ta: 'கடந்த 7 நாட்கள்' },
              { id: 'this_month', en: 'This Month', ta: 'இந்த மாதம்' },
              { id: 'last_month', en: 'Last Month', ta: 'கடந்த மாதம்' },
              { id: 'custom', en: 'Custom', ta: 'தேதி தேர்வு' },
            ] as const
          ).map((p) => {
            const active = preset === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => selectPreset(p.id)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && { color: '#FFFFFF' }]}>
                  {isTamil ? p.ta : p.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {preset === 'custom' ? (
          <View style={styles.row2}>
            <TextInput
              value={fromDate}
              onChangeText={setFromDate}
              placeholder="From YYYY-MM-DD"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={toDate}
              onChangeText={setToDate}
              placeholder="To YYYY-MM-DD"
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        ) : null}

        {isCached && data ? (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              {isTamil
                ? `ஆஃப்லைன் சேமிக்கப்பட்ட தகவல் (${data.lastUpdatedAt.slice(0, 16).replace('T', ' ')})`
                : `Showing cached offline analytics (Last updated: ${data.lastUpdatedAt.slice(0, 16).replace('T', ' ')})`}
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator size="small" color={C.action} style={{ marginTop: 24 }} />
        ) : !data ? (
          <View style={styles.emptyCard}>
            <Text style={styles.cardHeading}>{isTamil ? 'தகவல் கிடைக்கவில்லை' : 'Analytics Unavailable'}</Text>
            <Text style={styles.metaKey}>
              {errorMsg || (isTamil ? 'இணைய இணைப்பு இல்லை மற்றும் சேமிப்பு இல்லை.' : 'No cached analytics available offline.')}
            </Text>
          </View>
        ) : (
          <>
            {/* Overview Summary Grid */}
            <View style={styles.grid2}>
              <View style={[styles.statCard, { backgroundColor: C.softGreen, borderColor: '#CFE5C5' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'தீவனப் பயன்பாடு' : 'Feed Consumed'}</Text>
                <Text style={styles.statValue}>
                  {formatDimPair(data.consumedTotals.massKg, data.consumedTotals.volumeLiters)}
                </Text>
              </View>

              <View style={[styles.statCard, { backgroundColor: '#EAF4FB', borderColor: '#CFE4F5' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'வாங்கிய தீவனம்' : 'Feed Purchased'}</Text>
                <Text style={styles.statValue}>
                  {formatDimPair(data.purchasedTotals.massKg, data.purchasedTotals.volumeLiters)}
                </Text>
              </View>

              <View style={[styles.statCard, { backgroundColor: '#FEF5E6', borderColor: '#FDE68A' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'தீவனச் செலவு' : 'Purchase Expenditure'}</Text>
                <Text style={styles.statValue}>
                  {data.recordedPurchaseExpenditureINR !== null
                    ? `₹${data.recordedPurchaseExpenditureINR.toLocaleString('en-IN')}`
                    : isTamil ? 'பதிவில்லை' : 'Not recorded'}
                </Text>
              </View>

              <View style={[styles.statCard, { backgroundColor: C.urgentBg, borderColor: '#FECACA' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'தீவன வீணாக்கம்' : 'Feed Wasted'}</Text>
                <Text style={styles.statValue}>
                  {formatDimPair(data.wastedTotals.massKg, data.wastedTotals.volumeLiters)}
                </Text>
                <Text style={styles.statSub}>
                  {data.wastageShare.massPct !== null
                    ? `${isTamil ? 'வீணாக்க விகிதம்' : 'Share'}: ${data.wastageShare.massPct}%`
                    : isTamil ? 'கிடைக்கவில்லை' : 'Share: N/A'}
                </Text>
              </View>
            </View>

            {/* Daily Average & Consumption Cost Valuation */}
            <View style={styles.sectionCard}>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>{isTamil ? 'தினசரி சராசரி' : 'Daily Average (Recorded Days)'}</Text>
                <Text style={styles.metaVal}>
                  {data.averageDailyRecorded.recordedFeedingDays > 0
                    ? `${data.averageDailyRecorded.massKgPerRecordedDay ?? 0} kg/day`
                    : '—'}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>{isTamil ? 'பயன்பாட்டு மதிப்பு' : 'Consumption Cost'}</Text>
                <Text style={[styles.metaVal, { flex: 1, textAlign: 'right' }]}>
                  {data.consumptionCost.available && data.consumptionCost.amountINR !== null
                    ? `₹${data.consumptionCost.amountINR.toLocaleString('en-IN')}`
                    : isTamil
                    ? 'விலைப் பதிவுகள் போதாததால் கணக்கிட முடியவில்லை'
                    : data.consumptionCost.reason || 'Unavailable'}
                </Text>
              </View>
              {data.costCompleteness.missingPricePurchaseCount > 0 ? (
                <Text style={styles.statSub}>
                  {isTamil
                    ? `${data.costCompleteness.missingPricePurchaseCount} கொள்முதல் பதிவுகளில் விலை இல்லை.`
                    : `${data.costCompleteness.missingPricePurchaseCount} purchase record(s) have missing price info.`}
                </Text>
              ) : null}
            </View>

            {/* Daily Consumption Bar Chart */}
            <View style={styles.sectionCard}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'தினசரி தீவனப் பயன்பாடு (kg)' : 'Daily Consumption Trend (kg)'}
              </Text>
              {data.consumptionTrends.length === 0 ? (
                <Text style={styles.metaKey}>
                  {isTamil ? 'இந்தக் காலத்தில் தீவனப் பதிவுகள் இல்லை.' : 'No confirmed feeding records in this period.'}
                </Text>
              ) : (
                data.consumptionTrends.map((d) => (
                  <View key={d.date} style={styles.barRow}>
                    <Text style={styles.barDate}>{d.date.slice(5)}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.max(4, Math.round((d.massKg / maxDailyMass) * 100))}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.barVal}>
                      {d.massKg} kg{d.volumeLiters > 0 ? ` · ${d.volumeLiters} L` : ''}
                    </Text>
                  </View>
                ))
              )}
            </View>

            {/* Expenditure Trend */}
            {data.expenditureTrends.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                  {isTamil ? 'கொள்முதல் செலவு போக்கு' : 'Purchase Expenditure Trend'}
                </Text>
                {data.expenditureTrends.map((e) => (
                  <View key={e.date} style={styles.barRow}>
                    <Text style={styles.barDate}>{e.date.slice(5)}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFillAmber,
                          { width: `${Math.max(4, Math.round((e.expenditureINR / maxDailyExp) * 100))}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.barVal}>₹{e.expenditureINR}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Wastage By Reason */}
            {data.wastageByReason.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                  {isTamil ? 'வீணாக்க காரணங்கள்' : 'Wastage Reason Breakdown'}
                </Text>
                {data.wastageByReason.map((w) => (
                  <View key={w.reason} style={styles.metaRow}>
                    <Text style={styles.metaKey}>{w.reason.replace(/_/g, ' ')}</Text>
                    <Text style={[styles.metaVal, { color: C.urgentText }]}>
                      {formatDimPair(w.massKg, w.volumeLiters)} ({w.count})
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Ingredient-Wise Analysis */}
            <View style={styles.sectionCard}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவன வாரியான பகுப்பாய்வு' : 'Ingredient-Wise Analysis'}
              </Text>
              <View style={styles.sortRow}>
                {(
                  [
                    { id: 'consumed', en: 'Most Consumed', ta: 'அதிக பயன்பாடு' },
                    { id: 'expenditure', en: 'Highest Cost', ta: 'அதிக செலவு' },
                    { id: 'wastage', en: 'Highest Wastage', ta: 'அதிக வீணாக்கம்' },
                  ] as const
                ).map((s) => {
                  const active = sortBy === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setSortBy(s.id)}
                      style={[styles.sortPill, active && styles.sortPillActive]}
                    >
                      <Text style={[styles.sortText, active && { color: C.forest }]}>
                        {isTamil ? s.ta : s.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {sortedIngredients.length === 0 ? (
                <Text style={styles.metaKey}>{isTamil ? 'தீவனத் தரவு இல்லை.' : 'No ingredient activity recorded.'}</Text>
              ) : (
                sortedIngredients.map((ing) => (
                  <View key={ing.ingredientId} style={styles.ingRow}>
                    <Image source={getFeedImage(ing.category)} style={styles.ingThumb} contentFit="cover" />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.ingName, isTamil && styles.tamilBold]}>
                        {isTamil ? ing.feedNameTa : ing.feedName}
                      </Text>
                      <Text style={styles.metaKey}>
                        {isTamil ? 'பயன்பாடு' : 'Consumed'}: {ing.consumedQty} {ing.canonicalUnit} ·{' '}
                        {isTamil ? 'வீணாக்கம்' : 'Wasted'}: {ing.wastedQty} {ing.canonicalUnit}
                      </Text>
                      <Text style={styles.statSub}>
                        {isTamil ? 'இருப்பு' : 'Stock'}:{' '}
                        {ing.currentStockQty !== null ? `${ing.currentStockQty} ${ing.canonicalUnit}` : '—'}
                        {ing.recordedExpenditureINR !== null ? ` · ₹${ing.recordedExpenditureINR}` : ''}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Cattle-Wise Consumption */}
            {data.cattleConsumption.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                  {isTamil ? 'கால்நடை வாரியான பயன்பாடு' : 'Cattle & Group Consumption'}
                </Text>
                {data.cattleConsumption.map((c) => (
                  <View key={c.key} style={styles.cattleBlock}>
                    <View style={styles.metaRow}>
                      <Text style={styles.ingName}>{c.name}</Text>
                      <Text style={styles.statSub}>
                        {c.sessionsCount} {isTamil ? 'வேளைகள்' : 'sessions'}
                      </Text>
                    </View>
                    {c.ingredients.map((ci) => (
                      <Text key={ci.ingredientId} style={styles.metaKey}>
                        • {isTamil ? ci.feedNameTa : ci.feedName}: {ci.quantity} {ci.unit}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  backBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F6F8F4', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fontFamilies.displayBold, fontSize: 18.5, color: C.text },
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },

  filterPill: { minHeight: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  filterPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  filterText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },

  row2: { flexDirection: 'row', gap: 10 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#FAFBF9', paddingHorizontal: 12, fontFamily: fontFamilies.bodyMedium, fontSize: 13.5, color: C.text },

  warnBox: { backgroundColor: C.warnBg, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#FDE68A' },
  warnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.warnText },

  grid2: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  statCard: { width: '48.4%', borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  statValue: { fontFamily: fontFamilies.displayExtraBold, fontSize: 17, color: C.text },
  statSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub },

  sectionCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 14, gap: 8 },
  cardHeading: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  metaKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  metaVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barDate: { width: 44, fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#EEF2EC', overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, backgroundColor: C.action },
  barFillAmber: { height: 10, borderRadius: 5, backgroundColor: '#D97706' },
  barVal: { width: 76, textAlign: 'right', fontFamily: fontFamilies.bodyBold, fontSize: 11.5, color: C.text },

  sortRow: { flexDirection: 'row', gap: 6 },
  sortPill: { flex: 1, minHeight: 34, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  sortPillActive: { backgroundColor: C.softGreen, borderColor: C.action },
  sortText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: C.sub, textAlign: 'center' },

  ingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border },
  ingThumb: { width: 46, height: 46, borderRadius: 10 },
  ingName: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.text },

  cattleBlock: { paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border, gap: 2 },
  emptyCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, gap: 6 },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
});
