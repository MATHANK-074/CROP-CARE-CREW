import React, { useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { BellIcon } from '../../components/home/HomeIcons';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DASHBOARD_ASSETS,
  INVENTORY_ASSETS,
  MILK_ASSETS,
} from '../../components/livestock/v1/LivestockV1Shared';
import {
  CategoryIcon,
  DF_COLORS,
  DualTrendChart,
  PreviewModeBanner,
  getCategoryLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import {
  computeDairyFinanceSummary,
  formatInr,
  getTodayKolkataIso,
  groupExpenseCategories,
  resolveDateRangeBounds,
  shiftIsoDate,
} from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';
import type { FinanceDateRange } from '../../types/dairyFinance';

const DATE_RANGES: Array<{ id: FinanceDateRange; en: string; ta: string }> = [
  { id: 'today', en: 'Today', ta: 'இன்று' },
  { id: '7d', en: 'Last 7 Days', ta: '7 நாட்கள்' },
  { id: 'this_month', en: 'This Month', ta: 'இந்த மாதம்' },
  { id: 'last_month', en: 'Last Month', ta: 'கடந்த மாதம்' },
  { id: 'custom', en: 'Custom', ta: 'தேதி' },
];

export default function DairyFinancesDashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const {
    hasFarm,
    transactions,
    loading,
    isCached,
    pendingSyncCount,
    error,
    reload,
  } = useDairyFinance();

  const today = getTodayKolkataIso();
  const [range, setRange] = useState<FinanceDateRange>('this_month');
  const [customFrom, setCustomFrom] = useState(shiftIsoDate(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [farmModalVisible, setFarmModalVisible] = useState(false);

  const bounds = useMemo(
    () => resolveDateRangeBounds(range, customFrom, customTo),
    [range, customFrom, customTo]
  );

  const filteredTx = useMemo(
    () =>
      transactions
        .filter((t) => t.date >= bounds.from && t.date <= bounds.to)
        .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0)),
    [transactions, bounds.from, bounds.to]
  );

  const summary = useMemo(() => computeDairyFinanceSummary(filteredTx), [filteredTx]);
  const expenseCats = useMemo(() => groupExpenseCategories(filteredTx), [filteredTx]);

  const trendPoints = useMemo(() => {
    const byDate = new Map<string, { income: number; expense: number }>();
    for (const t of filteredTx) {
      if (!byDate.has(t.date)) byDate.set(t.date, { income: 0, expense: 0 });
      const row = byDate.get(t.date)!;
      if (t.type === 'income') row.income += t.settledAmountInr;
      else row.expense += t.settledAmountInr;
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([d, v]) => ({ label: d.slice(5), income: v.income, expense: v.expense }));
  }, [filteredTx]);

  const quickActions = [
    {
      id: 'add_income',
      en: 'Add Income',
      ta: 'வருமானம் சேர்க்க',
      image: MILK_ASSETS.milkQuantity,
      route: '/livestock/add-income',
    },
    {
      id: 'add_expense',
      en: 'Add Expense',
      ta: 'செலவு சேர்க்க',
      image: INVENTORY_ASSETS.addStock,
      route: '/livestock/add-expense',
    },
    {
      id: 'milk_payments',
      en: 'Milk Payments',
      ta: 'பால் விற்பனை பணம்',
      image: MILK_ASSETS.milkSuccess,
      route: '/livestock/milk-payments',
    },
    {
      id: 'analytics',
      en: 'Analytics & Reports',
      ta: 'பகுப்பாய்வு & அறிக்கை',
      image: DASHBOARD_ASSETS.careHistory,
      route: '/livestock/finance-analytics',
    },
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 84, 96) }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Dairy Finance Photography */}
        <View style={styles.heroWrap}>
          <Image
            source={DASHBOARD_ASSETS.incomeExpenses}
            style={styles.heroImg}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.94)', 'rgba(255,255,255,0.78)', 'rgba(255,255,255,0.18)']}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', '#FFFFFF']}
            locations={[0.7, 1]}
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
              >
                <BackArrowIcon size={18} color={DF_COLORS.text} />
              </Pressable>
              <KrishiGuardBrand compact variant="dark" />
            </View>
            <View style={styles.topActions}>
              <Pressable
                onPress={() => router.push('/livestock/notifications' as any)}
                style={styles.iconCircle}
                accessibilityLabel="Notifications"
              >
                <BellIcon size={18} color={DF_COLORS.text} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/profile' as any)}
                style={[styles.iconCircle, { backgroundColor: DF_COLORS.forest }]}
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
              {isTamil ? 'வருமானம் மற்றும் செலவுகள்' : 'Income & Expenses'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBold]} numberOfLines={2}>
              {isTamil
                ? 'பால் பண்ணை வரவு, செலவு மற்றும் நிலுவைத் தொகையை நிர்வகிக்கவும்.'
                : 'Manage dairy income, expenses and payments'}
            </Text>
            <Pressable onPress={() => setFarmModalVisible(true)} style={styles.farmPill}>
              <Text style={styles.farmPillText} numberOfLines={1}>
                {activeFarm
                  ? `${activeFarm.name}${activeFarm.district ? `, ${activeFarm.district}` : ''}`
                  : isTamil
                    ? 'பண்ணையைத் தேர்ந்தெடுக்கவும்'
                    : 'Select Farm'}{' '}
                ▾
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          <PreviewModeBanner
            isTamil={isTamil}
            isCached={isCached}
            pendingSyncCount={pendingSyncCount}
          />

          {/* Date Range Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {DATE_RANGES.map((dr) => {
              const active = range === dr.id;
              return (
                <Pressable
                  key={dr.id}
                  onPress={() => {
                    if (dr.id === 'custom') setShowCustomModal(true);
                    else setRange(dr.id);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? dr.ta : dr.en}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {!hasFarm ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {isTamil ? 'தொடர ஒரு பண்ணையைத் தேர்ந்தெடுக்கவும்.' : 'Please select a farm to view dairy finances.'}
              </Text>
            </View>
          ) : loading ? (
            <View style={{ paddingVertical: 28, alignItems: 'center' }}>
              <ActivityIndicator color={DF_COLORS.action} />
            </View>
          ) : error ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{error}</Text>
              <Pressable onPress={reload} style={styles.retryBtn}>
                <Text style={styles.retryText}>{isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* 4 Pastel Financial Summary Cards */}
              <View style={styles.statsGrid}>
                <View style={[styles.statCard, { backgroundColor: DF_COLORS.incomeBg }]}>
                  <Text style={[styles.statLabel, isTamil && styles.tamilBold]}>
                    {isTamil ? 'மொத்த வருமானம்' : 'Total Income'}
                  </Text>
                  <Text style={[styles.statVal, { color: DF_COLORS.incomeGreen }]}>
                    {formatInr(summary.incomeReceivedInr)}
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: DF_COLORS.expenseBg }]}>
                  <Text style={[styles.statLabel, isTamil && styles.tamilBold]}>
                    {isTamil ? 'மொத்த செலவுகள்' : 'Total Expenses'}
                  </Text>
                  <Text style={[styles.statVal, { color: DF_COLORS.expenseRed }]}>
                    {formatInr(summary.expensesPaidInr)}
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: DF_COLORS.surplusBg }]}>
                  <Text style={[styles.statLabel, isTamil && styles.tamilBold]}>
                    {isTamil ? 'நிகர பண இருப்பு' : 'Net Cash Surplus'}
                  </Text>
                  <Text style={[styles.statVal, { color: DF_COLORS.forest }]}>
                    {formatInr(summary.netCashSurplusInr)}
                  </Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: DF_COLORS.pendingBg }]}>
                  <Text style={[styles.statLabel, isTamil && styles.tamilBold]}>
                    {isTamil ? 'நிலுவைத் தொகை' : 'Pending Payments'}
                  </Text>
                  <Text style={[styles.statVal, { color: DF_COLORS.pendingAmber }]}>
                    {formatInr(summary.pendingPaymentsTotalInr)}
                  </Text>
                </View>
              </View>

              {/* Quick Actions (2x2 Photographic Grid) */}
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'விரைவு செயல்கள்' : 'Quick Actions'}
              </Text>
              <View style={styles.quickGrid}>
                {quickActions.map((act) => (
                  <Pressable
                    key={act.id}
                    onPress={() => router.push(act.route as any)}
                    style={styles.quickCard}
                  >
                    <Image source={act.image} style={styles.quickImg} contentFit="cover" />
                    <LinearGradient
                      colors={['rgba(0,0,0,0.08)', 'rgba(14,38,18,0.82)']}
                      locations={[0.3, 1]}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={[styles.quickText, isTamil && styles.tamilBold]}>
                      {isTamil ? act.ta : act.en}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Income vs Expenses Trend */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'வரவு vs செலவு போக்கு' : 'Income vs Expenses Trend'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Text style={{ fontSize: 11, color: DF_COLORS.incomeGreen, fontFamily: fontFamilies.bodySemiBold }}>
                    ● {isTamil ? 'வரவு' : 'Income'}
                  </Text>
                  <Text style={{ fontSize: 11, color: DF_COLORS.expenseOrange, fontFamily: fontFamilies.bodySemiBold }}>
                    ● {isTamil ? 'செலவு' : 'Expenses'}
                  </Text>
                </View>
              </View>
              <View style={styles.surfaceCard}>
                <DualTrendChart points={trendPoints} isTamil={isTamil} />
              </View>

              {/* Expense Categories */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'செலவு வகைகள்' : 'Expense Categories'}
                </Text>
                <Pressable onPress={() => router.push('/livestock/finance-analytics' as any)}>
                  <Text style={styles.linkText}>{isTamil ? 'விவரம் →' : 'View Details →'}</Text>
                </Pressable>
              </View>
              {expenseCats.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    {isTamil ? 'இந்தக் காலத்தில் செலவுகள் இல்லை.' : 'No expense records in this period.'}
                  </Text>
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {expenseCats.map((ec) => (
                    <Pressable
                      key={ec.category}
                      onPress={() => router.push('/livestock/finance-analytics' as any)}
                      style={styles.catBox}
                    >
                      <CategoryIcon category={ec.category} size={18} color={DF_COLORS.expenseRed} />
                      <Text style={styles.catName} numberOfLines={1}>
                        {getCategoryLabel(ec.category, isTamil)}
                      </Text>
                      <Text style={styles.catAmt}>{formatInr(ec.amountInr)}</Text>
                      <Text style={styles.catPct}>{ec.pct}%</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}

              {/* Recent Transactions */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'சமீபத்திய பரிவர்த்தனைகள்' : 'Recent Transactions'}
                </Text>
                <Pressable onPress={() => router.push('/livestock/finance-history' as any)}>
                  <Text style={styles.linkText}>{isTamil ? 'அனைத்தும் →' : 'View All →'}</Text>
                </Pressable>
              </View>

              {filteredTx.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    {isTamil
                      ? 'பரிவர்த்தனைகள் எதுவும் இல்லை. வரவு அல்லது செலவைச் சேர்க்கவும்.'
                      : 'No transactions in this period. Tap Add Income or Add Expense to start.'}
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {filteredTx.slice(0, 6).map((tx) => {
                    const isInc = tx.type === 'income';
                    return (
                      <Pressable
                        key={tx.id}
                        onPress={() =>
                          router.push(`/livestock/finance-details?id=${encodeURIComponent(tx.id)}` as any)
                        }
                        style={styles.txCard}
                      >
                        <View
                          style={[
                            styles.txIconBox,
                            { backgroundColor: isInc ? DF_COLORS.incomeBg : DF_COLORS.expenseBg },
                          ]}
                        >
                          <CategoryIcon
                            category={tx.category}
                            size={18}
                            color={isInc ? DF_COLORS.incomeGreen : DF_COLORS.expenseRed}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.txTitle} numberOfLines={1}>
                            {tx.title}
                          </Text>
                          <Text style={styles.txSub} numberOfLines={1}>
                            {tx.date} · {getCategoryLabel(tx.category, isTamil)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.txAmt,
                            { color: isInc ? DF_COLORS.incomeGreen : DF_COLORS.expenseRed },
                          ]}
                        >
                          {isInc ? '+' : '-'} {formatInr(tx.totalAmountInr)}
                        </Text>
                        <Text style={styles.chevron}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </>
          )}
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
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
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
  root: { flex: 1, backgroundColor: DF_COLORS.bg },
  heroWrap: { height: 205, position: 'relative', justifyContent: 'space-between', padding: 14 },
  heroImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: DF_COLORS.border,
  },
  heroTextWrap: { gap: 3, maxWidth: '76%' },
  heroTitle: { fontFamily: fontFamilies.displayBold, fontSize: 21, color: DF_COLORS.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  heroSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.sub },
  farmPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    marginTop: 4,
  },
  farmPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.forest },
  body: { paddingHorizontal: 14, gap: 12, paddingTop: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.sub },
  chipTextActive: { color: '#FFFFFF' },
  emptyCard: {
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: DF_COLORS.sub, textAlign: 'center' },
  retryBtn: { backgroundColor: DF_COLORS.action, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  retryText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: '#FFF' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { width: '48.5%', borderRadius: 14, padding: 11, gap: 2 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.sub },
  statVal: { fontFamily: fontFamilies.displayBold, fontSize: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  sectionTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: DF_COLORS.text },
  linkText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.action },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickCard: {
    width: '48.5%',
    height: 88,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
  },
  quickImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  quickText: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: '#FFFFFF' },
  surfaceCard: {
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 14,
    padding: 12,
    backgroundColor: '#FFF',
  },
  catBox: {
    width: 116,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 14,
    padding: 10,
    gap: 3,
    backgroundColor: '#FFF',
  },
  catName: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.text },
  catAmt: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: DF_COLORS.text },
  catPct: { fontFamily: fontFamilies.bodyMedium, fontSize: 10.5, color: DF_COLORS.sub },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 14,
    padding: 10,
    backgroundColor: '#FFF',
  },
  txIconBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: DF_COLORS.text },
  txSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: DF_COLORS.sub, marginTop: 1 },
  txAmt: { fontFamily: fontFamilies.displayBold, fontSize: 13.5 },
  chevron: { fontSize: 18, color: DF_COLORS.sub, paddingLeft: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10 },
  input: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  applyBtn: { flex: 1, backgroundColor: DF_COLORS.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
