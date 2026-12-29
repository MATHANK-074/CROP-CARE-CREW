import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import {
  ExpenseDonutChart,
  IncomeExpenseBarChart,
  formatInr,
} from '../../components/finances/FinanceCharts';
import {
  BackArrowIcon,
  CalendarIcon,
  CategoryVectorIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CoinStackIcon,
  CropsTabIcon,
  DownloadIcon,
  GrowthTrendIcon,
  LabourTabIcon,
  OverviewTabIcon,
  PercentBadgeIcon,
  PlusIcon,
  ReceiptActionIcon,
  ReportDocIcon,
  ReportsTabIcon,
  SearchIcon,
  ShareIcon,
  SparkleAiIcon,
  TransactionsTabIcon,
  WalletExpenseIcon,
} from '../../components/finances/FinanceIcons';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  archiveWorker,
  fetchAttendance,
  fetchCultivations,
  fetchFinances,
  fetchWages,
  fetchWorkers,
  getCachedCultivations,
  getCachedFinances,
  getCachedWages,
  getCachedWorkers,
  recordAttendance,
  type CultivationCycle,
  type FarmFinanceEntry,
  type FarmWorker,
  type FinanceSummary,
  type WorkerAttendanceRecord,
  type WorkerWageRecord,
} from '../../services/farmModulesService';

const HERO_BG = require('../../assets/images/finances/finance-hero.webp');
const EMPTY_BG = require('../../assets/images/finances/finance-empty-state.webp');
const LABOUR_BG = require('../../assets/images/finances/labour-background.webp');

type FinanceTab = 'overview' | 'transactions' | 'labour' | 'crops' | 'reports';
type LabourSubTab = 'overview' | 'attendance' | 'wages';
type TxTypeFilter = 'all' | 'income' | 'expense';
type PeriodFilter = 'month' | '3m' | 'all';
type ReportPeriodFilter = 'monthly' | 'seasonal' | 'crop_wise';

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export default function FarmFinancesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated, isHydrating } = useAuth();

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const {
    activeTab,
    navigateToTab: setActiveTab,
    handleBack,
  } = useModuleNavigation<FinanceTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [labourTab, setLabourTab] = useState<LabourSubTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey(new Date()));
  const [monthModalOpen, setMonthModalOpen] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<PeriodFilter>('all');

  // Transactions filters
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<TxTypeFilter>('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>('all');
  const [txCropFilter, setTxCropFilter] = useState<string>('all');

  const [reportFilter, setReportFilter] = useState<ReportPeriodFilter>('monthly');
  const [farmSelectorOpen, setFarmSelectorOpen] = useState(false);

  const [entries, setEntries] = useState<FarmFinanceEntry[]>([]);
  const [summary, setSummary] = useState<FinanceSummary>({
    totalRevenue: 0,
    totalExpenses: 0,
    labourCost: 0,
    netProfit: 0,
  });
  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [workers, setWorkers] = useState<FarmWorker[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<WorkerAttendanceRecord[]>([]);
  const [wageRecords, setWageRecords] = useState<WorkerWageRecord[]>([]);
  const [workerSearch, setWorkerSearch] = useState('');
  const [workerMenuTarget, setWorkerMenuTarget] = useState<FarmWorker | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const monthOptions = useMemo(() => {
    const set = new Set<string>([getMonthKey(new Date())]);
    for (const e of entries) {
      const d = new Date(e.date);
      if (!Number.isNaN(d.getTime())) set.add(getMonthKey(d));
    }
    return ['all', ...Array.from(set).sort().reverse()];
  }, [entries]);

  const loadFinanceData = useCallback(
    async (silent = false) => {
      if (!session || !targetFarm) {
        setIsLoading(false);
        return;
      }
      const seq = ++loadSeqRef.current;
      const farmId = targetFarm.farmId;
      const userId = session.user.id;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      const [cachedFin, cachedCyc, cachedW, cachedWg] = await Promise.all([
        getCachedFinances(userId, farmId),
        getCachedCultivations(userId, farmId),
        getCachedWorkers(userId, farmId),
        getCachedWages(userId, farmId),
      ]);
      if (seq !== loadSeqRef.current) return;

      if (cachedFin) {
        setEntries(cachedFin.entries);
        setSummary(cachedFin.summary);
      }
      if (cachedCyc?.cycles) setCycles(cachedCyc.cycles);
      if (cachedW) setWorkers(cachedW);
      if (cachedWg) setWageRecords(cachedWg);

      try {
        const todayStr = new Date().toISOString().slice(0, 10);
        const [finRes, cycRes, wRes, attRes, wgRes] = await Promise.all([
          fetchFinances(session, farmId),
          fetchCultivations(session, farmId),
          fetchWorkers(session, farmId),
          fetchAttendance(session, farmId, { date: todayStr }),
          fetchWages(session, farmId),
        ]);
        if (seq !== loadSeqRef.current) return;

        if (finRes.ok && finRes.data) {
          setEntries(finRes.data.entries || []);
          if (finRes.data.summary) setSummary(finRes.data.summary);
        } else if (!cachedFin) {
          setLoadError(finRes.message || 'Could not load financial records.');
        }

        if (cycRes.ok && cycRes.data?.cycles) {
          setCycles(cycRes.data.cycles);
        }
        if (wRes.ok && wRes.data?.workers) setWorkers(wRes.data.workers);
        if (attRes.ok && attRes.data?.records) setAttendanceRecords(attRes.data.records);
        if (wgRes.ok && wgRes.data?.wages) setWageRecords(wgRes.data.wages);
      } finally {
        if (seq === loadSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [session?.user.id, targetFarm?.farmId]
  );

  useFocusEffect(
    useCallback(() => {
      loadFinanceData();
    }, [loadFinanceData])
  );

  const openAddEntry = (type: 'income' | 'expense' | 'labour' = 'expense', cycleId?: string) => {
    if (!targetFarm) return;
    const qs = `farmId=${encodeURIComponent(targetFarm.farmId)}&type=${type}${
      cycleId ? `&cycleId=${encodeURIComponent(cycleId)}` : ''
    }`;
    router.push(`/my-farm/add-finance-entry?${qs}` as never);
  };

  // Period-filtered entries for overview/reports when a specific month is chosen
  const periodEntries = useMemo(() => {
    if (selectedMonth === 'all') return entries;
    return entries.filter((e) => {
      const d = new Date(e.date);
      return !Number.isNaN(d.getTime()) && getMonthKey(d) === selectedMonth;
    });
  }, [entries, selectedMonth]);

  const periodSummary = useMemo(() => {
    if (selectedMonth === 'all') return summary;
    let inc = 0;
    let exp = 0;
    let lab = 0;
    for (const e of periodEntries) {
      const amt = Number(e.amountInr) || 0;
      if (e.type === 'income') inc += amt;
      else {
        exp += amt;
        if (e.type === 'labour' || e.category === 'labour') lab += amt;
      }
    }
    return {
      totalRevenue: inc,
      totalExpenses: exp,
      labourCost: lab,
      netProfit: inc - exp,
    };
  }, [periodEntries, selectedMonth, summary]);

  const chartEntries = useMemo(() => {
    if (chartPeriod === 'all') return entries;
    const now = Date.now();
    const maxDays = chartPeriod === 'month' ? 31 : 92;
    return entries.filter((e) => {
      const ms = new Date(e.date).getTime();
      return !Number.isNaN(ms) && (now - ms) / 86_400_000 <= maxDays;
    });
  }, [chartPeriod, entries]);

  const marginPct = useMemo(() => {
    if (periodSummary.totalRevenue <= 0) return null;
    return Math.round((periodSummary.netProfit / periodSummary.totalRevenue) * 100);
  }, [periodSummary.netProfit, periodSummary.totalRevenue]);

  const topExpenseInsight = useMemo(() => {
    if (periodEntries.length === 0) return null;
    const catTotals = new Map<string, number>();
    let expTotal = 0;
    for (const e of periodEntries) {
      if (e.type === 'income') continue;
      const cat = e.type === 'labour' ? 'labour' : e.category || 'other';
      catTotals.set(cat, (catTotals.get(cat) || 0) + (e.amountInr || 0));
      expTotal += e.amountInr || 0;
    }
    if (expTotal <= 0) return null;
    const top = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1])[0];
    if (!top) return null;
    const pct = Math.round((top[1] / expTotal) * 100);
    return { category: top[0], pct, amount: top[1] };
  }, [periodEntries]);

  const groupedTransactions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const filtered = periodEntries.filter((e) => {
      if (txTypeFilter === 'income' && e.type !== 'income') return false;
      if (txTypeFilter === 'expense' && e.type === 'income') return false;
      if (txCategoryFilter !== 'all') {
        const cat = e.type === 'labour' ? 'labour' : e.category || 'other';
        const customKey =
          cat === 'other' && e.customCategory?.trim() ? `custom:${e.customCategory.trim()}` : cat;
        if (txCategoryFilter !== customKey && txCategoryFilter !== cat) return false;
      }
      if (txCropFilter !== 'all' && e.cycleId !== txCropFilter) return false;
      if (q) {
        const hay = `${e.description || ''} ${e.category || ''} ${e.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const groups = new Map<string, FarmFinanceEntry[]>();
    for (const item of filtered) {
      const dateKey = formatShortDate(item.date);
      const list = groups.get(dateKey) || [];
      list.push(item);
      groups.set(dateKey, list);
    }
    return Array.from(groups.entries());
  }, [periodEntries, searchText, txCategoryFilter, txCropFilter, txTypeFilter]);

  const labourEntries = useMemo(
    () => periodEntries.filter((e) => e.type === 'labour' || e.category === 'labour'),
    [periodEntries]
  );

  const totalWorkersLogged = useMemo(
    () => labourEntries.reduce((sum, e) => sum + (e.workerCount || 0), 0),
    [labourEntries]
  );

  const cropFinancials = useMemo(() => {
    return cycles.map((c) => {
      const linked = entries.filter((e) => e.cycleId === c.cycleId);
      const linkedExpenses = linked
        .filter((e) => e.type !== 'income')
        .reduce((s, e) => s + (e.amountInr || 0), 0);
      const linkedIncome = linked
        .filter((e) => e.type === 'income')
        .reduce((s, e) => s + (e.amountInr || 0), 0);
      const recordedIncome = Math.max(c.totalRevenueInr || 0, linkedIncome);
      const hasRecords = linked.length > 0 || (c.totalRevenueInr || 0) > 0;
      const net = recordedIncome - linkedExpenses;
      return {
        cycle: c,
        expenses: linkedExpenses,
        income: recordedIncome,
        net,
        hasRecords,
      };
    });
  }, [cycles, entries]);

  const handleShareReport = async () => {
    if (!targetFarm) return;
    const periodName =
      selectedMonth === 'all' ? 'All Recorded Periods' : formatMonthLabel(selectedMonth);
    const lines = [
      `KrishiGuard Financial Statement — ${targetFarm.name} (${periodName})`,
      `Total Income: ${formatInr(periodSummary.totalRevenue)}`,
      `Total Expenses: ${formatInr(periodSummary.totalExpenses)}`,
      `Net Cash Surplus: ${formatInr(periodSummary.netProfit)}`,
      marginPct !== null ? `Cash Surplus Margin: ${marginPct}%` : 'Cash Surplus Margin: Unavailable',
    ].join('\n');
    try {
      await Share.share({ message: lines });
    } catch {
      // Dismissed
    }
  };

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <StatusBar style="dark" />
        <ActivityIndicator size="small" color="#164521" />
      </View>
    );
  }

  const isNarrow = width < 360;
  const periodLabel =
    selectedMonth === 'all'
      ? isTamil
        ? 'அனைத்து மாதங்கள்'
        : 'All Months'
      : formatMonthLabel(selectedMonth);

  const tabs: Array<{
    key: FinanceTab;
    en: string;
    ta: string;
    renderIcon: (color: string) => React.ReactNode;
  }> = [
    { key: 'overview', en: 'Overview', ta: 'சுருக்கம்', renderIcon: (c) => <OverviewTabIcon size={17} color={c} /> },
    { key: 'transactions', en: 'Transactions', ta: 'பரிவர்த்தனை', renderIcon: (c) => <TransactionsTabIcon size={17} color={c} /> },
    { key: 'labour', en: 'Labour', ta: 'கூலி', renderIcon: (c) => <LabourTabIcon size={17} color={c} /> },
    { key: 'crops', en: 'Crops', ta: 'பயிர்கள்', renderIcon: (c) => <CropsTabIcon size={17} color={c} /> },
    { key: 'reports', en: 'Reports', ta: 'அறிக்கை', renderIcon: (c) => <ReportsTabIcon size={17} color={c} /> },
  ];

  const surplusPositive = periodSummary.netProfit > 0;
  const surplusNegative = periodSummary.netProfit < 0;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 36) }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadFinanceData(true);
            }}
            tintColor="#164521"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Compact Cinematic Header — farmhouse visible on right */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top + 8, 16) }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" contentPosition="right" />
          <LinearGradient
            colors={['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.58)', 'rgba(255,255,255,0.0)']}
            locations={[0, 0.45, 0.85]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', '#FFFFFF']}
            locations={[0.65, 0.88, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topBar}>
            <Pressable
              onPress={handleBack}
              style={styles.backCircle}
            >
              <BackArrowIcon size={18} color="#142A10" />
            </Pressable>
            <Pressable onPress={() => openAddEntry('expense')} style={styles.heroAddBtn}>
              <PlusIcon size={15} color="#FFFFFF" />
              <Text style={styles.heroAddText}>{isTamil ? 'பதிவு' : 'Add Entry'}</Text>
            </Pressable>
          </View>

          <View style={styles.heroContent}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பண்ணை நிதி\n& கூலி' : 'Farm Finances &\nLabour'}
            </Text>
            <View style={styles.heroControls}>
              <Pressable onPress={() => setFarmSelectorOpen(true)} style={styles.selectorPill}>
                <Text style={styles.selectorText} numberOfLines={1}>
                  {targetFarm?.name || 'Select Farm'}
                </Text>
                <ChevronDownIcon size={13} color="#164521" />
              </Pressable>
              <Pressable onPress={() => setMonthModalOpen(true)} style={styles.selectorPill}>
                <CalendarIcon size={13} color="#164521" />
                <Text style={styles.selectorText}>{periodLabel}</Text>
                <ChevronDownIcon size={13} color="#164521" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* 5-Item Icon-Above-Label Navigation Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navStrip}
        >
          {tabs.map((tab) => {
            const sel = activeTab === tab.key;
            const fg = sel ? '#FFFFFF' : '#2B3E26';
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.navItem, sel && styles.navItemActive]}
              >
                {tab.renderIcon(fg)}
                <Text
                  style={[styles.navLabel, sel && styles.navLabelActive, isTamil && styles.tamilBold]}
                  numberOfLines={1}
                >
                  {isTamil ? tab.ta : tab.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.body}>
          {loadError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
            </View>
          ) : null}

          {isLoading && entries.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={styles.loadingText}>
                {isTamil ? 'நிதி விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading farm finances...'}
              </Text>
            </View>
          ) : activeTab === 'overview' ? (
            <>
              {/* Section 6: Financial Overview 2x2 */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeadRow}>
                  <CoinStackIcon size={20} color="#164521" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'நிதிச் சுருக்கம்' : 'Financial Overview'}
                    </Text>
                    <Text style={styles.sectionSub}>
                      {periodEntries.length === 0
                        ? isTamil
                          ? 'இந்தக் காலத்திற்குப் பதிவுகள் இல்லை'
                          : 'No transactions recorded for this period'
                        : isTamil
                          ? 'தேர்ந்தெடுக்கப்பட்ட காலத்திற்கான சுருக்கம்'
                          : `Performance for ${periodLabel}`}
                    </Text>
                  </View>
                </View>

                <View style={styles.kpiGrid}>
                  <LinearGradient colors={['#F3FAEE', '#E7F3DC']} style={styles.kpiCard}>
                    <View style={styles.kpiTop}>
                      <CoinStackIcon size={24} color="#16803C" />
                      <Text style={styles.kpiLabel}>{isTamil ? 'மொத்த வரவு' : 'Total Income'}</Text>
                    </View>
                    <Text style={[styles.kpiAmount, { color: '#16803C' }]}>
                      {formatInr(periodSummary.totalRevenue)}
                    </Text>
                  </LinearGradient>

                  <LinearGradient colors={['#FFF7EF', '#FDEBD9']} style={styles.kpiCard}>
                    <View style={styles.kpiTop}>
                      <WalletExpenseIcon size={24} color="#E87924" />
                      <Text style={styles.kpiLabel}>{isTamil ? 'மொத்த செலவு' : 'Total Expenses'}</Text>
                    </View>
                    <Text style={[styles.kpiAmount, { color: '#E87924' }]}>
                      {formatInr(periodSummary.totalExpenses)}
                    </Text>
                  </LinearGradient>

                  <LinearGradient
                    colors={
                      surplusNegative
                        ? ['#FDF2F2', '#FBE2E2']
                        : surplusPositive
                          ? ['#F3FAEE', '#E7F3DC']
                          : ['#F8FAF6', '#EEF3EB']
                    }
                    style={styles.kpiCard}
                  >
                    <View style={styles.kpiTop}>
                      <GrowthTrendIcon
                        size={24}
                        color={surplusNegative ? '#C83D3D' : surplusPositive ? '#164521' : '#536052'}
                      />
                      <Text style={styles.kpiLabel}>{isTamil ? 'நிகர ரொக்க உபரி' : 'Net Cash Surplus'}</Text>
                    </View>
                    <Text
                      style={[
                        styles.kpiAmount,
                        {
                          color: surplusNegative
                            ? '#C83D3D'
                            : surplusPositive
                              ? '#164521'
                              : '#142A10',
                        },
                      ]}
                    >
                      {formatInr(periodSummary.netProfit)}
                    </Text>
                  </LinearGradient>

                  <LinearGradient colors={['#FFFBF0', '#FBF0D3']} style={styles.kpiCard}>
                    <View style={styles.kpiTop}>
                      <PercentBadgeIcon size={24} color="#B87B00" />
                      <Text style={styles.kpiLabel}>{isTamil ? 'உபரி விகிதம்' : 'Cash Surplus Margin'}</Text>
                    </View>
                    <Text style={[styles.kpiAmount, { color: '#142A10' }]}>
                      {marginPct !== null ? `${marginPct}%` : '—'}
                    </Text>
                  </LinearGradient>
                </View>
              </View>

              {/* Section 7: Quick Actions */}
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'விரைவுச் செயல்கள்' : 'Quick Actions'}
                </Text>
                <View style={styles.quickGrid}>
                  <Pressable
                    onPress={() => openAddEntry('income')}
                    style={[styles.quickCard, isNarrow && styles.quickCardHalf, { backgroundColor: '#FFF9E8', borderColor: '#F3DFAC' }]}
                  >
                    <CoinStackIcon size={28} color="#D48806" />
                    <Text style={styles.quickLbl}>{isTamil ? 'வரவு சேர்க்க' : 'Add Income'}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => openAddEntry('expense')}
                    style={[styles.quickCard, isNarrow && styles.quickCardHalf, { backgroundColor: '#FFF3E8', borderColor: '#F6D7BA' }]}
                  >
                    <ReceiptActionIcon size={28} color="#E87924" />
                    <Text style={styles.quickLbl}>{isTamil ? 'செலவு சேர்க்க' : 'Add Expense'}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => openAddEntry('labour')}
                    style={[styles.quickCard, isNarrow && styles.quickCardHalf, { backgroundColor: '#F4F0FC', borderColor: '#DCD0F5' }]}
                  >
                    <LabourTabIcon size={28} color="#7955C7" />
                    <Text style={styles.quickLbl}>{isTamil ? 'கூலி சேர்க்க' : 'Add Labour'}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setActiveTab('reports')}
                    style={[styles.quickCard, isNarrow && styles.quickCardHalf, { backgroundColor: '#EEF5FC', borderColor: '#C9DDF6' }]}
                  >
                    <ReportDocIcon size={28} color="#2879C7" />
                    <Text style={styles.quickLbl}>{isTamil ? 'அறிக்கை' : 'Generate Report'}</Text>
                  </Pressable>
                </View>
              </View>

              {/* Section 8: Income vs Expenses Chart */}
              <View style={styles.surfaceCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.sectionHeadRow}>
                    <GrowthTrendIcon size={19} color="#164521" />
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'வரவு & செலவு' : 'Income vs Expenses'}
                    </Text>
                  </View>
                  <View style={styles.periodPills}>
                    {(
                      [
                        { key: 'month', label: '1M' },
                        { key: '3m', label: '3M' },
                        { key: 'all', label: 'All' },
                      ] as const
                    ).map((p) => (
                      <Pressable
                        key={p.key}
                        onPress={() => setChartPeriod(p.key)}
                        style={[styles.miniPill, chartPeriod === p.key && styles.miniPillActive]}
                      >
                        <Text
                          style={[
                            styles.miniPillText,
                            chartPeriod === p.key && styles.miniPillTextActive,
                          ]}
                        >
                          {p.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <IncomeExpenseBarChart
                  entries={chartEntries}
                  isTamil={isTamil}
                  onAddFirst={() => openAddEntry('expense')}
                />
              </View>

              {/* Section 9: Expense Breakdown */}
              <View style={styles.surfaceCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'செலவுப் பிரிவு' : 'Expense Breakdown'}
                  </Text>
                  <Text style={styles.sectionSub}>{formatInr(periodSummary.totalExpenses)}</Text>
                </View>
                <ExpenseDonutChart
                  entries={periodEntries}
                  isTamil={isTamil}
                  onSelectCategory={(cat) => {
                    setTxTypeFilter('expense');
                    setTxCategoryFilter(cat);
                    setActiveTab('transactions');
                  }}
                  onAddExpense={() => openAddEntry('expense')}
                />
              </View>

              {/* Section 14: KrishiGuard Intelligence */}
              <View style={styles.intelCard}>
                <View style={styles.sectionHeadRow}>
                  <View style={styles.intelIconWrap}>
                    <SparkleAiIcon size={18} color="#164521" />
                  </View>
                  <Text style={[styles.intelTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'கிருஷிகார்ட் நிதி அறிவு' : 'KrishiGuard Intelligence'}
                  </Text>
                </View>
                {periodEntries.length === 0 ? (
                  <Text style={styles.intelBody}>
                    {isTamil
                      ? 'நிதி நுண்ணறிவைப் பெற உங்கள் பண்ணை வரவு மற்றும் செலவுகளைப் பதிவு செய்யுங்கள்.'
                      : 'Record your farm income and expenses to unlock insights based on your actual farm records.'}
                  </Text>
                ) : (
                  <View style={{ gap: 6 }}>
                    {topExpenseInsight ? (
                      <Text style={styles.intelBody}>
                        • {topExpenseInsight.category} represents {topExpenseInsight.pct}% (
                        {formatInr(topExpenseInsight.amount)}) of recorded expenses in {periodLabel}.
                      </Text>
                    ) : null}
                    <Text style={styles.intelBody}>
                      • Recorded net cash surplus is {formatInr(periodSummary.netProfit)} across{' '}
                      {periodEntries.length} transaction(s).
                    </Text>
                  </View>
                )}
              </View>
            </>
          ) : activeTab === 'transactions' ? (
            /* Section 10: Transactions Screen */
            <View style={{ gap: 14 }}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'பரிவர்த்தனைகள்' : 'Transactions'}
                  </Text>
                  <Text style={styles.sectionSub}>{periodLabel}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable
                    onPress={() => setSearchOpen((p) => !p)}
                    style={styles.iconBtnSquare}
                  >
                    <SearchIcon size={17} color="#142A10" />
                  </Pressable>
                  <Pressable onPress={() => openAddEntry('expense')} style={styles.inlinePrimaryBtn}>
                    <PlusIcon size={14} color="#FFFFFF" />
                    <Text style={styles.inlinePrimaryText}>{isTamil ? 'சேர்க்க' : 'Add Entry'}</Text>
                  </Pressable>
                </View>
              </View>

              {searchOpen ? (
                <TextInput
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder={isTamil ? 'விளக்கம் அல்லது வகை தேடு...' : 'Search description or category...'}
                  placeholderTextColor="#7E8C7B"
                  style={styles.searchInput}
                />
              ) : null}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {(
                  [
                    { key: 'all', en: 'All Types', ta: 'அனைத்தும்' },
                    { key: 'income', en: 'Income', ta: 'வரவு' },
                    { key: 'expense', en: 'Expenses', ta: 'செலவு' },
                  ] as const
                ).map((f) => (
                  <Pressable
                    key={f.key}
                    onPress={() => {
                      setTxTypeFilter(f.key);
                      setTxCategoryFilter('all');
                    }}
                    style={[styles.filterChip, txTypeFilter === f.key && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        txTypeFilter === f.key && styles.filterChipTextActive,
                      ]}
                    >
                      {isTamil ? f.ta : f.en}
                    </Text>
                  </Pressable>
                ))}
                {cycles.map((c) => (
                  <Pressable
                    key={c.cycleId}
                    onPress={() =>
                      setTxCropFilter((prev) => (prev === c.cycleId ? 'all' : c.cycleId))
                    }
                    style={[styles.filterChip, txCropFilter === c.cycleId && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        txCropFilter === c.cycleId && styles.filterChipTextActive,
                      ]}
                    >
                      {c.cropName}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {groupedTransactions.length === 0 ? (
                <View style={styles.emptyPhotoCard}>
                  <Image source={EMPTY_BG} style={styles.emptyPhotoImg} contentFit="cover" />
                  <View style={styles.emptyPhotoBody}>
                    <Text style={[styles.emptyPhotoTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'பண்ணைக் கணக்குகளைத் தெளிவாக வையுங்கள்' : 'Keep your farm accounts clear.'}
                    </Text>
                    <Text style={styles.emptyPhotoDesc}>
                      {isTamil
                        ? 'உங்கள் வரவு, செலவு மற்றும் கூலிப் பணத்தை ஒரே இடத்தில் பதிவு செய்யுங்கள்.'
                        : 'Record your income, expenses and labour payments in one place.'}
                    </Text>
                    <Pressable onPress={() => openAddEntry('expense')} style={styles.fullPrimaryBtn}>
                      <PlusIcon size={16} color="#FFFFFF" />
                      <Text style={styles.fullPrimaryText}>
                        {isTamil ? 'முதல் பதிவைச் சேர்க்க' : 'Add First Transaction'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                groupedTransactions.map(([dateLabel, items]) => (
                  <View key={dateLabel} style={{ gap: 8 }}>
                    <Text style={styles.dateGroupTitle}>{dateLabel}</Text>
                    <View style={styles.surfaceCard}>
                      {items.map((item, idx) => {
                        const isInc = item.type === 'income';
                        const cat = item.type === 'labour' ? 'labour' : item.category || 'other';
                        const isFeedLinked =
                          item.sourceModule === 'livestock_feed_inventory' || Boolean(item.isLockedFromInventory);
                        const displayCat =
                          cat === 'feed_purchase'
                            ? isTamil ? 'தீவனம் கொள்முதல்' : 'Feed Purchase'
                            : cat === 'other' && item.customCategory?.trim()
                            ? item.customCategory.trim()
                            : cat;
                        return (
                          <Pressable
                            key={item.entryId}
                            onPress={() => {
                              if (isFeedLinked) {
                                router.push(
                                  `/livestock/feed-inventory?ingredientId=${encodeURIComponent(
                                    item.sourceIngredientId || ''
                                  )}` as never
                                );
                              } else {
                                router.push(
                                  `/my-farm/add-finance-entry?farmId=${encodeURIComponent(
                                    targetFarm?.farmId || ''
                                  )}&entryId=${encodeURIComponent(item.entryId)}` as never
                                );
                              }
                            }}
                            style={[styles.txRow, idx === 0 && { borderTopWidth: 0, paddingTop: 0 }]}
                          >
                            <View style={styles.txIconBox}>
                              <CategoryVectorIcon category={cat} size={18} />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.txTitle} numberOfLines={1}>
                                {item.description || displayCat}
                              </Text>
                              <Text style={styles.txSub} numberOfLines={1}>
                                {displayCat}
                                {item.supplier ? ` • ${item.supplier}` : ''}
                                {item.workerName ? ` • ${item.workerName}` : ''}
                                {item.workerCount ? ` • ${item.workerCount} workers` : ''}
                                {isFeedLinked ? ` • ${isTamil ? 'இருப்பு இணைக்கப்பட்டது' : 'View Stock'}` : ''}
                              </Text>
                            </View>
                            <Text style={[styles.txAmount, { color: isInc ? '#16803C' : '#C83D3D' }]}>
                              {isInc ? '+' : '-'}
                              {formatInr(item.amountInr)}
                            </Text>
                            <ChevronRightIcon size={15} color="#8E9B8B" />
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : activeTab === 'labour' ? (
            /* Section 11: Labour Management Screen */
            <View style={{ gap: 14 }}>
              <View style={styles.labourBannerCard}>
                <Image source={LABOUR_BG} style={styles.labourBannerImg} contentFit="cover" />
                <LinearGradient
                  colors={['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.12)']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.labourBannerContent}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'தொழிலாளர் & கூலி மேலாண்மை' : 'Labour Management'}
                  </Text>
                  <Text style={styles.sectionSub}>
                    {isTamil ? 'தொழிலாளர்கள், வருகை மற்றும் கூலி' : 'Track workers, attendance and wages'}
                  </Text>
                  <Pressable
                    onPress={() =>
                      router.push(
                        `/my-farm/add-worker?farmId=${encodeURIComponent(targetFarm?.farmId || '')}` as never
                      )
                    }
                    style={styles.labourAddBtn}
                  >
                    <PlusIcon size={14} color="#FFFFFF" />
                    <Text style={styles.labourAddText}>
                      {isTamil ? 'தொழிலாளர் சேர்க்க' : 'Add Worker'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.filterRow}>
                {(
                  [
                    { key: 'overview', en: 'Overview', ta: 'சுருக்கம்' },
                    { key: 'attendance', en: 'Attendance', ta: 'வருகை' },
                    { key: 'wages', en: 'Wages', ta: 'கூலி' },
                  ] as const
                ).map((st) => (
                  <Pressable
                    key={st.key}
                    onPress={() => setLabourTab(st.key)}
                    style={[styles.filterChip, labourTab === st.key && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        labourTab === st.key && styles.filterChipTextActive,
                      ]}
                    >
                      {isTamil ? st.ta : st.en}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.labourStatsRow}>
                <View style={styles.labourStatBox}>
                  <LabourTabIcon size={20} color="#164521" />
                  <Text style={styles.labourStatVal}>{workers.length}</Text>
                  <Text style={styles.labourStatLbl}>
                    {isTamil ? 'தொழிலாளர்கள்' : 'Total Workers'}
                  </Text>
                </View>
                <View style={styles.labourStatBox}>
                  <GrowthTrendIcon size={20} color="#08752B" />
                  <Text style={styles.labourStatVal}>
                    {attendanceRecords.filter((a) => a.status === 'present' || a.status === 'half_day').length}
                  </Text>
                  <Text style={styles.labourStatLbl}>
                    {isTamil ? 'இன்று வருகை' : 'Present Today'}
                  </Text>
                </View>
                <View style={styles.labourStatBox}>
                  <WalletExpenseIcon size={20} color="#7955C7" />
                  <Text style={[styles.labourStatVal, { color: '#E87924' }]}>
                    {formatInr(wageRecords.reduce((s, w) => s + (w.pendingAmount || 0), 0))}
                  </Text>
                  <Text style={styles.labourStatLbl}>
                    {isTamil ? 'நிலுவை கூலி' : 'Pending Wages'}
                  </Text>
                </View>
              </View>

              {labourTab === 'overview' ? (
                workers.length === 0 ? (
                  <View style={styles.emptyPhotoCard}>
                    <Image source={LABOUR_BG} style={styles.emptyPhotoImg} contentFit="cover" />
                    <View style={styles.emptyPhotoBody}>
                      <Text style={[styles.emptyPhotoTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? 'உங்கள் பண்ணைத் தொழிலாளர்களைச் சேர்க்கவும்' : 'Build Your Farm Workforce.'}
                      </Text>
                      <Text style={styles.emptyPhotoDesc}>
                        {isTamil
                          ? 'வருகை, கூலி மற்றும் பண்ணைப் பணிகளை எளிதாக நிர்வகிக்க தொழிலாளர்களைப் பதிவு செய்யுங்கள்.'
                          : 'Register your workers to manage attendance, wages and farm activities easily.'}
                      </Text>
                      <Pressable
                        onPress={() =>
                          router.push(
                            `/my-farm/add-worker?farmId=${encodeURIComponent(targetFarm?.farmId || '')}` as never
                          )
                        }
                        style={styles.fullPrimaryBtn}
                      >
                        <PlusIcon size={16} color="#FFFFFF" />
                        <Text style={styles.fullPrimaryText}>
                          {isTamil ? 'முதல் தொழிலாளரைச் சேர்க்க' : 'Add First Worker'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: 10 }}>
                    <TextInput
                      value={workerSearch}
                      onChangeText={setWorkerSearch}
                      placeholder={isTamil ? 'பெயர் அல்லது கைபேசி எண் தேடு...' : 'Search by worker name or phone...'}
                      placeholderTextColor="#7E8C7B"
                      style={styles.searchInput}
                    />
                    {workers
                      .filter((w) => {
                        const q = workerSearch.trim().toLowerCase();
                        if (!q) return true;
                        return w.name.toLowerCase().includes(q) || (w.phone || '').toLowerCase().includes(q);
                      })
                      .map((w) => {
                        const initials = w.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() || '')
                          .join('');
                        const statusText =
                          w.paymentStatus === 'paid'
                            ? isTamil
                              ? 'செலுத்தப்பட்டது'
                              : 'Paid'
                            : w.paymentStatus === 'partial'
                              ? isTamil
                                ? 'பகுதி'
                                : 'Partial'
                              : w.paymentStatus === 'pending'
                                ? isTamil
                                  ? 'நிலுவை'
                                  : 'Pending'
                                : isTamil
                                  ? 'கூலி இல்லை'
                                  : 'No wages';
                        return (
                          <Pressable
                            key={w.workerId}
                            onPress={() =>
                              router.push(
                                `/my-farm/worker-details?farmId=${encodeURIComponent(
                                  targetFarm?.farmId || ''
                                )}&workerId=${encodeURIComponent(w.workerId)}` as never
                              )
                            }
                            style={styles.surfaceCard}
                          >
                            <View style={styles.cardHeaderRow}>
                              <View style={styles.workerAvatar}>
                                <Text style={styles.workerAvatarText}>{initials}</Text>
                              </View>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={styles.txTitle} numberOfLines={1}>
                                  {w.name}
                                </Text>
                                <Text style={styles.txSub} numberOfLines={1}>
                                  {w.customWorkType || w.workType}
                                  {w.phone ? ` • ${w.phone}` : ''}
                                </Text>
                              </View>
                              <View style={{ alignItems: 'flex-end', gap: 3 }}>
                                {w.defaultWage ? (
                                  <Text style={styles.txAmount}>{formatInr(w.defaultWage)}</Text>
                                ) : null}
                                <Text style={styles.workerPayStatus}>{statusText}</Text>
                              </View>
                              <Pressable
                                onPress={() => setWorkerMenuTarget(w)}
                                style={styles.workerMoreBtn}
                              >
                                <Text style={{ fontFamily: 'Manrope_700Bold', color: '#465742' }}>•••</Text>
                              </Pressable>
                            </View>
                          </Pressable>
                        );
                      })}
                  </View>
                )
              ) : labourTab === 'attendance' ? (
                <View style={styles.surfaceCard}>
                  <Text style={styles.sectionTitle}>
                    {isTamil ? 'இன்றைய வருகை' : "Today's Attendance"}
                  </Text>
                  {workers.length === 0 ? (
                    <Text style={styles.sectionSub}>
                      {isTamil ? 'முதலில் தொழிலாளர்களைப் பதிவு செய்யுங்கள்.' : 'Register workers first to mark attendance.'}
                    </Text>
                  ) : (
                    workers.map((w) => {
                      const today = new Date().toISOString().slice(0, 10);
                      const rec = attendanceRecords.find((a) => a.workerId === w.workerId);
                      return (
                        <View key={w.workerId} style={styles.txRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.txTitle}>{w.name}</Text>
                            <Text style={styles.txSub}>{w.customWorkType || w.workType}</Text>
                          </View>
                          {rec ? (
                            <Text style={styles.workerPayStatus}>{rec.status.replace('_', ' ').toUpperCase()}</Text>
                          ) : (
                            <Pressable
                              onPress={async () => {
                                if (!session || !targetFarm) return;
                                const res = await recordAttendance(session, targetFarm.farmId, {
                                  workerId: w.workerId,
                                  date: today,
                                  status: 'present',
                                  activity: w.customWorkType || w.workType,
                                  idempotencyKey: `idem-att-${w.workerId}-${today}`,
                                });
                                if (res.ok) loadFinanceData(true);
                              }}
                              style={styles.cropAddTxBtn}
                            >
                              <Text style={styles.cropAddTxText}>
                                {isTamil ? 'வருகை குறி' : 'Mark Present'}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>
              ) : (
                <View style={styles.surfaceCard}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'பதிவு செய்யப்பட்ட கூலி' : 'Wage Records'}
                    </Text>
                    <Pressable onPress={() => openAddEntry('labour')} style={styles.cropAddTxBtn}>
                      <PlusIcon size={13} color="#164521" />
                      <Text style={styles.cropAddTxText}>{isTamil ? 'கூலி' : 'Record Wage'}</Text>
                    </Pressable>
                  </View>
                  {wageRecords.length === 0 ? (
                    <Text style={styles.sectionSub}>
                      {isTamil
                        ? 'கூலிப் பதிவுகள் இன்னும் இல்லை.'
                        : 'No individual wage records logged yet.'}
                    </Text>
                  ) : (
                    wageRecords.map((wg, idx) => (
                      <Pressable
                        key={wg.wageId}
                        onPress={() =>
                          wg.workerId &&
                          router.push(
                            `/my-farm/worker-details?farmId=${encodeURIComponent(
                              targetFarm?.farmId || ''
                            )}&workerId=${encodeURIComponent(wg.workerId)}` as never
                          )
                        }
                        style={[styles.txRow, idx === 0 && { borderTopWidth: 0 }]}
                      >
                        <View style={[styles.txIconBox, { backgroundColor: '#F4F0FC' }]}>
                          <LabourTabIcon size={18} color="#7955C7" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.txTitle}>{wg.workerName}</Text>
                          <Text style={styles.txSub}>
                            {wg.activity || 'Farm Work'} • Paid {formatInr(wg.amountPaid)}
                            {wg.pendingAmount > 0 ? ` • Pending ${formatInr(wg.pendingAmount)}` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.txAmount, { color: '#7955C7' }]}>
                          {formatInr(wg.agreedWage)}
                        </Text>
                      </Pressable>
                    ))
                  )}
                </View>
              )}
            </View>
          ) : activeTab === 'crops' ? (
            /* Section 12: Crop Financial Performance */
            <View style={{ gap: 14 }}>
              <View>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பயிர் வாரியான நிதி நிலை' : 'Crop Financial Performance'}
                </Text>
                <Text style={styles.sectionSub}>
                  {isTamil
                    ? 'பயிர் செலவு, வருமானம் மற்றும் நிகர உபரி'
                    : 'Compare recorded investment, income and cash surplus'}
                </Text>
              </View>

              {cropFinancials.length === 0 ? (
                <View style={styles.surfaceCard}>
                  <Text style={styles.sectionSub}>
                    {isTamil
                      ? 'பயிர் சாகுபடிப் பதிவுகள் இன்னும் இல்லை.'
                      : 'No cultivation cycles recorded on this farm yet.'}
                  </Text>
                </View>
              ) : (
                cropFinancials.map(({ cycle, expenses, income, net, hasRecords }) => (
                  <View key={cycle.cycleId} style={styles.surfaceCard}>
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/my-farm/crop-details?farmId=${encodeURIComponent(
                            targetFarm?.farmId || ''
                          )}&cycleId=${encodeURIComponent(cycle.cycleId)}` as never
                        )
                      }
                      style={styles.cropPerfTop}
                    >
                      <Image
                        source={getCropImageSource(cycle.cropName)}
                        style={styles.cropLargeThumb}
                        contentFit="cover"
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cropTitle}>{cycle.cropName}</Text>
                        <Text style={styles.sectionSub}>
                          {cycle.area ? `${cycle.area} ${cycle.areaUnit || 'acres'}` : 'Area not recorded'}
                          {cycle.plantingDate ? ` • ${formatShortDate(cycle.plantingDate)}` : ''}
                        </Text>
                      </View>
                      {hasRecords ? (
                        <View
                          style={[
                            styles.netPill,
                            {
                              backgroundColor:
                                net > 0 ? '#EDF6E5' : net < 0 ? '#FCECEC' : '#F3F7F0',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.netPillText,
                              {
                                color:
                                  net > 0 ? '#16803C' : net < 0 ? '#C83D3D' : '#465742',
                              },
                            ]}
                          >
                            {net > 0 ? '+' : ''}
                            {formatInr(net)}
                          </Text>
                        </View>
                      ) : null}
                      <ChevronRightIcon size={16} color="#7A8777" />
                    </Pressable>

                    {!hasRecords ? (
                      <View style={styles.cropEmptyRow}>
                        <Text style={styles.sectionSub}>
                          {isTamil ? 'நிதிப் பதிவுகள் இன்னும் இல்லை.' : 'No financial records yet.'}
                        </Text>
                        <Pressable
                          onPress={() => openAddEntry('expense', cycle.cycleId)}
                          style={styles.cropAddTxBtn}
                        >
                          <PlusIcon size={13} color="#164521" />
                          <Text style={styles.cropAddTxText}>
                            {isTamil ? 'பதிவு சேர்க்க' : 'Add Transaction'}
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.cropMetricsRow}>
                        <View style={styles.cropMetricCol}>
                          <Text style={styles.cropMetricLbl}>{isTamil ? 'செலவு' : 'Expenses'}</Text>
                          <Text style={styles.cropMetricVal}>{formatInr(expenses)}</Text>
                        </View>
                        <View style={styles.cropMetricCol}>
                          <Text style={styles.cropMetricLbl}>{isTamil ? 'வருமானம்' : 'Income'}</Text>
                          <Text style={styles.cropMetricVal}>{formatInr(income)}</Text>
                        </View>
                        <View style={styles.cropMetricCol}>
                          <Text style={styles.cropMetricLbl}>{isTamil ? 'உபரி' : 'Surplus'}</Text>
                          <Text
                            style={[
                              styles.cropMetricVal,
                              { color: net > 0 ? '#16803C' : net < 0 ? '#C83D3D' : '#142A10' },
                            ]}
                          >
                            {formatInr(net)}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          ) : (
            /* Section 13: Reports Studio */
            <View style={{ gap: 14 }}>
              <View>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'நிதி அறிக்கைகள்' : 'Reports'}
                </Text>
                <Text style={styles.sectionSub}>
                  {targetFarm?.name || ''} • {isTamil ? 'பண்ணை நிதி அறிக்கை' : 'Financial & farm performance statement'}
                </Text>
              </View>

              <View style={styles.filterRow}>
                {(
                  [
                    { key: 'monthly', en: 'Monthly', ta: 'மாதாந்திர' },
                    { key: 'seasonal', en: 'Seasonal', ta: 'பருவ' },
                    { key: 'crop_wise', en: 'Crop Wise', ta: 'பயிர் வாரியாக' },
                  ] as const
                ).map((rf) => (
                  <Pressable
                    key={rf.key}
                    onPress={() => setReportFilter(rf.key)}
                    style={[styles.filterChip, reportFilter === rf.key && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        reportFilter === rf.key && styles.filterChipTextActive,
                      ]}
                    >
                      {isTamil ? rf.ta : rf.en}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.statementCard}>
                <View style={styles.statementHead}>
                  <CalendarIcon size={18} color="#164521" />
                  <Text style={styles.statementTitle}>
                    {periodLabel} {isTamil ? 'அறிக்கை' : 'Statement'}
                  </Text>
                </View>

                {periodEntries.length === 0 ? (
                  <Text style={styles.sectionSub}>
                    {isTamil
                      ? 'தேர்ந்தெடுக்கப்பட்ட காலத்திற்கு நிதி செயல்பாடு எதுவும் பதிவு செய்யப்படவில்லை.'
                      : 'No recorded financial activity for the selected period.'}
                  </Text>
                ) : (
                  <>
                    <View style={styles.statementRow}>
                      <Text style={styles.kvLbl}>{isTamil ? 'மொத்த வரவு' : 'Total Income'}</Text>
                      <Text style={[styles.kvVal, { color: '#16803C' }]}>
                        {formatInr(periodSummary.totalRevenue)}
                      </Text>
                    </View>
                    <View style={styles.statementRow}>
                      <Text style={styles.kvLbl}>{isTamil ? 'மொத்த செலவு' : 'Total Expenses'}</Text>
                      <Text style={[styles.kvVal, { color: '#C83D3D' }]}>
                        {formatInr(periodSummary.totalExpenses)}
                      </Text>
                    </View>
                    <View style={styles.statementDivider} />
                    <View style={styles.statementRow}>
                      <Text style={styles.statementTotalLbl}>
                        {isTamil ? 'நிகர ரொக்க உபரி' : 'Net Cash Surplus'}
                      </Text>
                      <Text style={styles.statementTotalVal}>{formatInr(periodSummary.netProfit)}</Text>
                    </View>
                    <View style={styles.statementRow}>
                      <Text style={styles.kvLbl}>{isTamil ? 'உபரி விகிதம்' : 'Cash Surplus Margin'}</Text>
                      <Text style={styles.kvVal}>{marginPct !== null ? `${marginPct}%` : '—'}</Text>
                    </View>
                  </>
                )}

                <View style={styles.reportActions}>
                  <Pressable
                    onPress={() =>
                      Alert.alert(
                        isTamil ? 'PDF ஏற்றுமதி இல்லை' : 'Export PDF Unavailable',
                        isTamil
                          ? 'PDF உருவாக்கும் வசதி இந்தப் பதிப்பில் இல்லை. "பகிர்" மூலம் அறிக்கையைப் பகிரலாம்.'
                          : 'PDF export is not available in this build. Use Share to send this financial statement.'
                      )
                    }
                    style={styles.reportPrimaryBtn}
                  >
                    <DownloadIcon size={15} color="#FFFFFF" />
                    <Text style={styles.reportPrimaryText}>
                      {isTamil ? 'PDF அறிக்கை' : 'Export PDF'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={handleShareReport} style={styles.reportSecondaryBtn}>
                    <ShareIcon size={15} color="#164521" />
                    <Text style={styles.reportSecondaryText}>{isTamil ? 'பகிர்' : 'Share'}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <FarmSelectorModal
        visible={farmSelectorOpen}
        onClose={() => setFarmSelectorOpen(false)}
        farms={farms}
        activeFarmId={targetFarm?.farmId ?? null}
        onSelectFarm={(nextFarmId) => {
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
          setFarmSelectorOpen(false);
        }}
        onAddFarm={() => {
          setFarmSelectorOpen(false);
          router.push('/onboarding/farm-location?mode=add' as never);
        }}
      />

      <Modal
        visible={monthModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMonthModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMonthModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'மாதத்தைத் தேர்ந்தெடுக்கவும்' : 'Select Reporting Period'}
            </Text>
            {monthOptions.map((m) => {
              const sel = selectedMonth === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    setSelectedMonth(m);
                    setMonthModalOpen(false);
                  }}
                  style={[styles.monthOption, sel && styles.monthOptionActive]}
                >
                  <Text style={[styles.monthOptionText, sel && styles.monthOptionTextActive]}>
                    {m === 'all' ? (isTamil ? 'அனைத்து மாதங்கள்' : 'All Months') : formatMonthLabel(m)}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        visible={!!workerMenuTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setWorkerMenuTarget(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setWorkerMenuTarget(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sectionTitle}>{workerMenuTarget?.name}</Text>
            <Pressable
              onPress={() => {
                const w = workerMenuTarget;
                setWorkerMenuTarget(null);
                if (w) {
                  router.push(
                    `/my-farm/add-worker?farmId=${encodeURIComponent(
                      targetFarm?.farmId || ''
                    )}&workerId=${encodeURIComponent(w.workerId)}` as never
                  );
                }
              }}
              style={styles.monthOption}
            >
              <Text style={styles.monthOptionText}>{isTamil ? 'திருத்து' : 'Edit Worker'}</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                const w = workerMenuTarget;
                setWorkerMenuTarget(null);
                if (w && session && targetFarm) {
                  await archiveWorker(session, targetFarm.farmId, w.workerId);
                  loadFinanceData(true);
                }
              }}
              style={[styles.monthOption, { backgroundColor: '#FCECEC', borderColor: '#F5C2C0' }]}
            >
              <Text style={[styles.monthOptionText, { color: '#B42318' }]}>
                {isTamil ? 'காப்பகப்படுத்து' : 'Archive Worker'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: { paddingHorizontal: 18, paddingBottom: 14, position: 'relative', overflow: 'hidden' },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: '#DCE5D7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    minHeight: 44,
  },
  heroAddText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  heroContent: { gap: 8, maxWidth: '78%' },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 22, color: '#142A10', lineHeight: 28 },
  heroControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CFE0C6',
  },
  selectorText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521', maxWidth: 130 },
  navStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#F5F7F3',
    borderWidth: 1,
    borderColor: '#E3E9DF',
    minWidth: 66,
    minHeight: 52,
  },
  navItemActive: { backgroundColor: '#164521', borderColor: '#164521' },
  navLabel: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#2B3E26' },
  navLabelActive: { color: '#FFFFFF' },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 18 },
  errorBox: {
    backgroundColor: '#FCECEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#B42318' },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 32,
    backgroundColor: '#F8FAF6',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  loadingText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  sectionBlock: { gap: 12 },
  sectionHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  sectionSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.2%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 13,
    gap: 8,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  kpiLabel: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#465742' },
  kpiAmount: { fontFamily: 'Manrope_800ExtraBold', fontSize: 20 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    flex: 1,
    minWidth: 74,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 82,
  },
  quickCardHalf: { flex: 0, width: '48.2%' },
  quickLbl: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10', textAlign: 'center' },
  surfaceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 15,
    gap: 12,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  periodPills: { flexDirection: 'row', gap: 5 },
  miniPill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, backgroundColor: '#F3F7F0' },
  miniPillActive: { backgroundColor: '#164521' },
  miniPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#2B3E26' },
  miniPillTextActive: { color: '#FFFFFF' },
  intelCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#CFE4BE',
    padding: 15,
    gap: 8,
  },
  intelIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intelTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#164521' },
  intelBody: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#2B3E26', lineHeight: 19 },
  iconBtnSquare: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F5F7F3',
    borderWidth: 1,
    borderColor: '#E3E9DF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlinePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#164521',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    minHeight: 42,
  },
  inlinePrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#F3F7F0',
    minHeight: 38,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: '#164521' },
  filterChipText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#2B3E26' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyPhotoCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  emptyPhotoImg: { width: '100%', height: 150 },
  emptyPhotoBody: { padding: 16, gap: 8, alignItems: 'center' },
  emptyPhotoTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10', textAlign: 'center' },
  emptyPhotoDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
    textAlign: 'center',
    lineHeight: 19,
  },
  fullPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#164521',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
    minHeight: 48,
    width: '100%',
  },
  fullPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#FFFFFF' },
  dateGroupTitle: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#536052', paddingLeft: 2 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  txIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  txSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  txAmount: { fontFamily: 'Manrope_800ExtraBold', fontSize: 14 },
  labourBannerCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
    minHeight: 126,
    justifyContent: 'center',
  },
  labourBannerImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  labourBannerContent: { padding: 15, gap: 6, maxWidth: '75%' },
  labourAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#164521',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 4,
    minHeight: 40,
  },
  labourAddText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  labourStatsRow: { flexDirection: 'row', gap: 8 },
  labourStatBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 11,
    alignItems: 'center',
    gap: 4,
  },
  labourStatVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 16, color: '#142A10' },
  labourStatLbl: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052', textAlign: 'center' },
  cropPerfTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cropLargeThumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: '#EDF6E5' },
  cropTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  netPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  netPillText: { fontFamily: 'Manrope_800ExtraBold', fontSize: 12.5 },
  cropEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
    paddingTop: 10,
    gap: 8,
  },
  cropAddTxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  cropAddTxText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  cropMetricsRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#EEF2EB', paddingTop: 10 },
  cropMetricCol: { flex: 1, gap: 2 },
  cropMetricLbl: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  cropMetricVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 14, color: '#142A10' },
  statementCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    padding: 16,
    gap: 12,
  },
  statementHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statementTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  statementRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statementDivider: { height: 1, backgroundColor: '#E5ECE0' },
  statementTotalLbl: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  statementTotalVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 16, color: '#142A10' },
  kvLbl: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  kvVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 14, color: '#142A10' },
  reportActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  reportPrimaryBtn: {
    flex: 1.2,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#164521',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  reportPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  reportSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CFE0C6',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  reportSecondaryText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,28,12,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 10,
  },
  monthOption: {
    padding: 13,
    borderRadius: 12,
    backgroundColor: '#F8FAF6',
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  monthOptionActive: { backgroundColor: '#EDF6E5', borderColor: '#164521' },
  monthOptionText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  monthOptionTextActive: { color: '#164521' },
  workerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F4F0FC',
    borderWidth: 1,
    borderColor: '#DCD0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workerAvatarText: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#7955C7' },
  workerPayStatus: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#16803C' },
  workerMoreBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
