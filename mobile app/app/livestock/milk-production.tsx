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
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Stop } from 'react-native-svg';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { BellIcon } from '../../components/home/HomeIcons';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DASHBOARD_ASSETS,
  MILK_ASSETS,
  V2_ASSETS,
  getAgeAppropriateCattlePhoto,
} from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchMilkDashboardSummary,
  getTodayKolkataIso,
  shiftIsoDate,
  type MilkDashboardSummary,
} from '../../services/milkProductionService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  greenCard: '#ECF7E8',
  blueCard: '#EBF5FC',
  yellowCard: '#FEF8E3',
  lavenderCard: '#F3EEFB',
};

type TrendRange = '7d' | 'month' | 'custom';

function TrendChart({ points }: { points: Array<{ date: string; totalLiters: number }> }) {
  const width = 220;
  const height = 96;
  const padX = 12;
  const padY = 12;

  if (!points || points.length === 0) {
    return (
      <View style={{ height, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub }}>
          No records in range
        </Text>
      </View>
    );
  }

  const maxVal = Math.max(10, ...points.map((p) => p.totalLiters));
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => {
    const x = points.length > 1 ? padX + i * stepX : width / 2;
    const y = height - padY - (p.totalLiters / maxVal) * (height - padY * 2);
    return { x, y, p };
  });

  const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaD = `${lineD} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <SvgGrad id="mpArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#16803C" stopOpacity="0.28" />
            <Stop offset="100%" stopColor="#16803C" stopOpacity="0.02" />
          </SvgGrad>
        </Defs>
        {coords.length > 1 ? <Path d={areaD} fill="url(#mpArea)" /> : null}
        {coords.length > 1 ? <Path d={lineD} stroke={C.action} strokeWidth="2.2" fill="none" /> : null}
        {coords.map((c) => (
          <Circle key={c.p.date} cx={c.x} cy={c.y} r="3.4" fill="#FFFFFF" stroke={C.action} strokeWidth="2" />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <Text style={styles.axisLabel}>{points[0]?.date.slice(5)}</Text>
        <Text style={styles.axisLabel}>{points[points.length - 1]?.date.slice(5)}</Text>
      </View>
    </View>
  );
}

export default function MilkProductionDashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarm();
  const { language } = useLanguage();
  const { formatLiquidVolume, formatCurrency } = useUnitsFormat();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const sessionToken = session?.token || null;
  const sessionUserId = session?.user?.id || null;

  const today = getTodayKolkataIso();
  const [range, setRange] = useState<TrendRange>('7d');
  const [customFrom, setCustomFrom] = useState(shiftIsoDate(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [farmModalVisible, setFarmModalVisible] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCached, setIsCached] = useState(false);
  const [summary, setSummary] = useState<MilkDashboardSummary | null>(null);

  const dateBounds = useMemo(() => {
    if (range === '7d') return { from: shiftIsoDate(today, -6), to: today };
    if (range === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
    return { from: customFrom, to: customTo };
  }, [range, today, customFrom, customTo]);

  const loadSummary = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !sessionToken || !sessionUserId) return;
    if (!activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetchMilkDashboardSummary(s, activeFarmId, dateBounds.from, dateBounds.to);
    setSummary(res.data);
    setIsCached(res.isCached);
    if (!res.data && res.error) setError(res.error);
    setLoading(false);
  }, [activeFarmId, dateBounds.from, dateBounds.to, sessionToken, sessionUserId]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useFocusEffect(
    useCallback(() => {
      loadSummary();
    }, [loadSummary])
  );

  const quickActions = [
    {
      id: 'record',
      en: 'Record Milk',
      ta: 'பால் பதிவு',
      image: DASHBOARD_ASSETS.recordMilk,
      route: '/livestock/milk',
    },
    {
      id: 'sales',
      en: 'Milk Sales',
      ta: 'பால் விற்பனை',
      image: MILK_ASSETS.milkSuccess,
      route: '/livestock/milk-sales',
    },
    {
      id: 'analytics',
      en: 'Analytics',
      ta: 'பகுப்பாய்வு',
      image: MILK_ASSETS.milkQuantity,
      route: '/livestock/milk-analytics',
    },
    {
      id: 'history',
      en: 'History',
      ta: 'பதிவுகள்',
      image: DASHBOARD_ASSETS.careHistory,
      route: '/livestock/milk-history',
    },
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 84, 96) }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cinematic Dairy Header */}
        <View style={styles.heroWrap}>
          <Image source={DASHBOARD_ASSETS.milkProduction} style={styles.heroImg} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.74)', 'rgba(255,255,255,0.18)']}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', '#FFFFFF']}
            locations={[0.68, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topBar}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => {
                  if (router.canGoBack()) router.back();
                  else router.replace('/livestock' as any);
                }}
                style={styles.iconCircle}
                accessibilityLabel="Back"
                accessibilityRole="button"
              >
                <BackArrowIcon size={18} color={C.text} />
              </Pressable>
              <KrishiGuardBrand compact variant="dark" />
            </View>
            <View style={styles.topActions}>
              <Pressable
                onPress={() => router.push('/livestock/notifications' as any)}
                style={styles.iconCircle}
                accessibilityLabel="Notifications"
              >
                <BellIcon size={18} color={C.text} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/profile' as any)}
                style={[styles.iconCircle, { backgroundColor: C.forest }]}
                accessibilityLabel="Profile"
              >
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.displayBold, fontSize: 13 }}>
                  {(session?.user?.name || 'F').slice(0, 1).toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.heroTextWrap}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பால் உற்பத்தி' : 'Milk Production'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={2}>
              {isTamil
                ? 'தினசரி பால் அளவு, விற்பனை மற்றும் உற்பத்திப் போக்கைப் பதிவு செய்யவும்.'
                : 'Record milk yield, track production, manage sales and income.'}
            </Text>
            <Pressable onPress={() => setFarmModalVisible(true)} style={styles.farmPill}>
              <Text style={styles.farmPillText} numberOfLines={1}>
                {activeFarm ? `${activeFarm.name}${activeFarm.district ? `, ${activeFarm.district}` : ''}` : 'Select Farm'} ▾
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          {isCached ? (
            <View style={styles.offlineBanner}>
              <Text style={styles.offlineText}>
                {isTamil ? 'ஆஃப்லைன் சேமிக்கப்பட்ட பால் விவரங்கள்' : 'Showing offline cached milk data'}
              </Text>
            </View>
          ) : null}

          {/* 4 Pastel Summary Cards */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: C.greenCard }]}>
              <Text style={[styles.statLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'இன்றைய பால்' : "Today's Milk"}
              </Text>
              <Text style={styles.statValue}>
                {summary ? formatLiquidVolume(summary.todayTotalLiters) : '—'}
              </Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: C.blueCard }]}>
              <Text style={[styles.statLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'பால் தரும் மாடுகள்' : 'Lactating Cattle'}
              </Text>
              <Text style={styles.statValue}>{summary ? String(summary.lactatingCattleCount) : '—'}</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: C.yellowCard }]}>
              <Text style={[styles.statLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'இன்றைய விற்பனை' : "Today's Sales"}
              </Text>
              <Text style={styles.statValue}>
                {summary ? formatCurrency(summary.todaySalesValueINR, 0) : '—'}
              </Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: C.lavenderCard }]}>
              <Text style={[styles.statLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'சராசரி தின உற்பத்தி' : 'Avg. Daily Yield'}
              </Text>
              <Text style={styles.statValue}>
                {summary && summary.averageDailyYieldLiters !== null
                  ? formatLiquidVolume(summary.averageDailyYieldLiters)
                  : '—'}
              </Text>
            </View>
          </View>

          {loading && !summary ? (
            <View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <ActivityIndicator color={C.action} />
            </View>
          ) : error && !summary ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{error}</Text>
              <Pressable onPress={loadSummary} style={styles.retryBtn}>
                <Text style={styles.retryText}>{isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Today's Milk Records */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'இன்றைய பால் பதிவுகள்' : "Today's Milk Records"}
            </Text>
            <Pressable onPress={() => router.push('/livestock/milk-history' as any)}>
              <Text style={styles.viewAllText}>{isTamil ? 'அனைத்தும் →' : 'View All →'}</Text>
            </Pressable>
          </View>

          {!summary || summary.todayCattleRecords.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {isTamil
                  ? 'பால் தரும் மாடுகள் எதுவும் இல்லை. மாடுகளைச் சேர்த்து பால் பதிவு செய்யவும்.'
                  : 'No lactating cattle found on this farm yet. Add cattle or record milk to start.'}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {summary.todayCattleRecords.map((row) => (
                <Pressable
                  key={row.cattleId}
                  onPress={() => router.push(`/livestock/milk-history?cattleId=${encodeURIComponent(row.cattleId)}` as any)}
                  style={styles.cattleRowCard}
                >
                  <Image
                    source={getAgeAppropriateCattlePhoto({ cattleStage: (row.cattleStage as any) || 'adult_cow', breed: row.breed })}
                    style={styles.cattleThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.cattleName, isTamil && styles.tamilBold]} numberOfLines={1}>
                      {row.name} ({row.tagId})
                    </Text>
                    <Text style={styles.cattleMeta} numberOfLines={1}>
                      {row.breed || 'Cow'} ·{' '}
                      {row.morningLiters !== null
                        ? `${formatLiquidVolume(row.morningLiters)} (${isTamil ? 'காலை' : 'AM'})`
                        : `${isTamil ? 'காலை' : 'AM'}: —`}
                      {' + '}
                      {row.eveningLiters !== null
                        ? `${formatLiquidVolume(row.eveningLiters)} (${isTamil ? 'மாலை' : 'PM'})`
                        : `${isTamil ? 'மாலை' : 'PM'}: —`}
                    </Text>
                  </View>
                  <View style={styles.totalPill}>
                    <Text style={styles.totalPillText}>{formatLiquidVolume(row.totalLiters)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {/* Quick Actions (4 Photographic Cards) */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold, { marginTop: 6 }]}>
            {isTamil ? 'விரைவு செயல்கள்' : 'Quick Actions'}
          </Text>
          <View style={styles.quickGrid}>
            {quickActions.map((act) => (
              <Pressable
                key={act.id}
                onPress={() => router.push(act.route as any)}
                style={styles.quickCard}
              >
                <Image source={act.image} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient
                  colors={['rgba(0,0,0,0.05)', 'rgba(12,35,16,0.78)']}
                  locations={[0.35, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={[styles.quickCardText, isTamil && styles.tamilBold]}>
                  {isTamil ? act.ta : act.en}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Production Trend */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'உற்பத்தி போக்கு' : 'Production Trend'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(
                [
                  { id: '7d', en: '7D', ta: '7நா' },
                  { id: 'month', en: 'Month', ta: 'மாதம்' },
                  { id: 'custom', en: 'Custom', ta: 'தேதி' },
                ] as const
              ).map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    if (opt.id === 'custom') setShowCustomModal(true);
                    else setRange(opt.id);
                  }}
                  style={[styles.rangeChip, range === opt.id && styles.rangeChipActive]}
                >
                  <Text style={[styles.rangeText, range === opt.id && styles.rangeTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.trendCard}>
            <View style={{ flex: 1.4 }}>
              <TrendChart points={summary?.trend?.points || []} />
            </View>
            <View style={styles.trendTotalBox}>
              <Image source={V2_ASSETS.milkCan3d} style={{ width: 28, height: 28 }} contentFit="contain" />
              <Text style={styles.trendTotalLabel}>{isTamil ? 'மொத்தம்' : 'Total'}</Text>
              <Text style={styles.trendTotalVal}>{summary ? formatLiquidVolume(summary.trend.totalLiters) : '—'}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="livestock" />

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={(id: string) => {
          selectFarm(id);
          setFarmModalVisible(false);
        }}
        onAddFarm={() => {
          setFarmModalVisible(false);
          router.push('/onboarding/farm-location?mode=add' as any);
        }}
        onClose={() => setFarmModalVisible(false)}
      />

      <Modal visible={showCustomModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{isTamil ? 'தேதி வரம்பு' : 'Custom Date Range'}</Text>
            <TextInput style={styles.input} value={customFrom} onChangeText={setCustomFrom} placeholder="YYYY-MM-DD" />
            <TextInput style={styles.input} value={customTo} onChangeText={setCustomTo} placeholder="YYYY-MM-DD" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setShowCustomModal(false)} style={styles.cancelBtn}>
                <Text style={{ color: C.text, fontFamily: fontFamilies.bodySemiBold }}>
                  {isTamil ? 'ரத்து' : 'Cancel'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setRange('custom');
                  setShowCustomModal(false);
                }}
                style={styles.applyBtn}
              >
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                  {isTamil ? 'பயன்படுத்து' : 'Apply'}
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
  heroWrap: { height: 210, position: 'relative', justifyContent: 'space-between', padding: 14 },
  heroImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { fontFamily: fontFamilies.displayBold, fontSize: 16, color: C.forest },
  brandTag: { fontFamily: fontFamilies.bodySemiBold, fontSize: 9, color: C.sub, letterSpacing: 0.6 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  heroTextWrap: { gap: 4, maxWidth: '72%' },
  heroTitle: { fontFamily: fontFamilies.displayBold, fontSize: 23, color: C.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilBold },
  heroSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub, lineHeight: 17 },
  farmPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: C.border,
    marginTop: 4,
  },
  farmPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.forest },
  body: { paddingHorizontal: 14, gap: 12, paddingTop: 4 },
  offlineBanner: { backgroundColor: '#FFF4D6', borderRadius: 10, padding: 8, alignItems: 'center' },
  offlineText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: '#92400E' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { width: '48.5%', borderRadius: 14, padding: 11, gap: 2 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  statValue: { fontFamily: fontFamilies.displayBold, fontSize: 19, color: C.text },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: C.text },
  viewAllText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.action },
  emptyCard: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub, textAlign: 'center' },
  retryBtn: { backgroundColor: C.action, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  retryText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: '#FFF' },
  cattleRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: C.border,
    borderLeftWidth: 4,
    borderLeftColor: C.action,
  },
  cattleThumb: { width: 46, height: 46, borderRadius: 10 },
  cattleName: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.text },
  cattleMeta: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub, marginTop: 2 },
  totalPill: { backgroundColor: C.softGreen, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  totalPillText: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: C.forest },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickCard: {
    width: '48.5%',
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
  },
  quickCardText: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: '#FFFFFF' },
  rangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  rangeChipActive: { backgroundColor: C.forest, borderColor: C.forest },
  rangeText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  rangeTextActive: { color: '#FFFFFF' },
  trendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  trendTotalBox: {
    width: 96,
    backgroundColor: C.softGreen,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 3,
  },
  trendTotalLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: C.sub },
  trendTotalVal: { fontFamily: fontFamilies.displayBold, fontSize: 16, color: C.forest },
  axisLabel: { fontFamily: fontFamilies.bodyMedium, fontSize: 10.5, color: C.sub },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
  },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  applyBtn: { flex: 1, backgroundColor: C.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
