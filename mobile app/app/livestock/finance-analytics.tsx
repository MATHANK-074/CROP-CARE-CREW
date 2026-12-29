import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DF_COLORS,
  DualTrendChart,
  ExpenseDonutChart,
  PreviewModeBanner,
  getCategoryLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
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

export default function DairyFinanceAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { transactions } = useDairyFinance();

  const today = getTodayKolkataIso();
  const [range, setRange] = useState<FinanceDateRange>('this_month');
  const [customFrom, setCustomFrom] = useState(shiftIsoDate(today, -6));
  const [customTo, setCustomTo] = useState(today);

  const bounds = useMemo(
    () => resolveDateRangeBounds(range, customFrom, customTo),
    [range, customFrom, customTo]
  );

  const filtered = useMemo(
    () => transactions.filter((t) => t.date >= bounds.from && t.date <= bounds.to),
    [transactions, bounds.from, bounds.to]
  );

  const summary = useMemo(() => computeDairyFinanceSummary(filtered), [filtered]);
  const expenseSlices = useMemo(
    () =>
      groupExpenseCategories(filtered).map((e) => ({
        label: getCategoryLabel(e.category, isTamil),
        amountInr: e.amountInr,
        pct: e.pct,
      })),
    [filtered, isTamil]
  );

  const trendPoints = useMemo(() => {
    const byDate = new Map<string, { income: number; expense: number }>();
    for (const t of filtered) {
      if (!byDate.has(t.date)) byDate.set(t.date, { income: 0, expense: 0 });
      const r = byDate.get(t.date)!;
      if (t.type === 'income') r.income += t.settledAmountInr;
      else r.expense += t.settledAmountInr;
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([d, v]) => ({ label: d.slice(5), income: v.income, expense: v.expense }));
  }, [filtered]);

  const buyerPending = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of filtered) {
      if (t.type === 'income' && t.outstandingAmountInr > 0) {
        map.set(t.partyName, (map.get(t.partyName) || 0) + t.outstandingAmountInr);
      }
    }
    return Array.from(map.entries()).map(([buyer, amt]) => ({ buyer, amt }));
  }, [filtered]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/finances' as any);
          }}
          style={styles.backBtn}
        >
          <BackArrowIcon size={18} color={DF_COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? 'பால் பண்ணை நிதி பகுப்பாய்வு' : 'Analytics & Reports'}
          </Text>
          <Text style={styles.sub}>{bounds.from} → {bounds.to}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['today', '7d', 'this_month', 'last_month', 'custom'] as const).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              style={[styles.chip, range === r && styles.chipActive]}
            >
              <Text style={[styles.chipText, range === r && styles.chipTextActive]}>
                {r === 'today' ? 'Today' : r === '7d' ? '7 Days' : r === 'this_month' ? 'This Month' : r === 'last_month' ? 'Last Month' : 'Custom'}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {range === 'custom' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[styles.input, { flex: 1 }]} value={customFrom} onChangeText={setCustomFrom} placeholder="YYYY-MM-DD" />
            <TextInput style={[styles.input, { flex: 1 }]} value={customTo} onChangeText={setCustomTo} placeholder="YYYY-MM-DD" />
          </View>
        ) : null}

        <View style={styles.grid2}>
          <View style={[styles.statBox, { backgroundColor: DF_COLORS.incomeBg }]}>
            <Text style={styles.statLabel}>{isTamil ? 'பெற்ற வருமானம்' : 'Income Received'}</Text>
            <Text style={[styles.statVal, { color: DF_COLORS.incomeGreen }]}>{formatInr(summary.incomeReceivedInr)}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: DF_COLORS.expenseBg }]}>
            <Text style={styles.statLabel}>{isTamil ? 'செலுத்திய செலவு' : 'Expenses Paid'}</Text>
            <Text style={[styles.statVal, { color: DF_COLORS.expenseRed }]}>{formatInr(summary.expensesPaidInr)}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: DF_COLORS.surplusBg }]}>
            <Text style={styles.statLabel}>{isTamil ? 'நிகர பண இருப்பு' : 'Net Cash Surplus'}</Text>
            <Text style={[styles.statVal, { color: DF_COLORS.forest }]}>{formatInr(summary.netCashSurplusInr)}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: DF_COLORS.pendingBg }]}>
            <Text style={styles.statLabel}>{isTamil ? 'பண இருப்பு விகிதம்' : 'Cash Surplus Margin'}</Text>
            <Text style={[styles.statVal, { color: DF_COLORS.pendingAmber }]}>
              {summary.cashSurplusMarginPct !== null ? `${summary.cashSurplusMarginPct}%` : isTamil ? 'கிடைக்கவில்லை' : 'Unavailable'}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isTamil ? 'நிலுவை விவரம்' : 'Receivables & Payables'}</Text>
          <Text style={styles.sub}>
            {isTamil ? 'வரவேண்டிய தொகை' : 'Outstanding Receivables'}: {formatInr(summary.outstandingReceivablesInr)} ·{' '}
            {isTamil ? 'செலுத்த வேண்டியது' : 'Outstanding Payables'}: {formatInr(summary.outstandingPayablesInr)}
          </Text>
          <Text style={styles.sub}>
            {isTamil ? 'தீவனச் செலவுகள்' : 'Feed Expenses'}: {formatInr(summary.feedExpensesInr)} ·{' '}
            {isTamil ? 'மருத்துவச் செலவுகள்' : 'Veterinary Expenses'}: {formatInr(summary.veterinaryExpensesInr)}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isTamil ? 'வரவு vs செலவு போக்கு' : 'Income vs Expenses Trend'}</Text>
          <DualTrendChart points={trendPoints} isTamil={isTamil} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isTamil ? 'செலவு வகைப் பிரிவு' : 'Expense Breakdown'}</Text>
          {expenseSlices.length === 0 ? (
            <Text style={styles.sub}>{isTamil ? 'செலவுப் பதிவுகள் இல்லை.' : 'No expense records in this period.'}</Text>
          ) : (
            <ExpenseDonutChart
              slices={expenseSlices}
              totalLabel={isTamil ? 'மொத்தம்' : 'Total'}
              totalValue={formatInr(summary.totalExpensesDueInr)}
            />
          )}
        </View>

        {buyerPending.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{isTamil ? 'வாங்குபவர் நிலுவை' : 'Buyer-wise Pending Payments'}</Text>
            {buyerPending.map((b) => (
              <View key={b.buyer} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.sub}>{b.buyer}</Text>
                <Text style={[styles.sub, { color: DF_COLORS.pendingAmber, fontFamily: fontFamilies.bodySemiBold }]}>
                  {formatInr(b.amt)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push('/livestock/finance-reports' as any)}
          style={styles.reportBtn}
        >
          <Text style={styles.reportBtnText}>
            {isTamil ? 'நிதி அறிக்கைகளைப் பார் →' : 'Open Financial Reports →'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: DF_COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: DF_COLORS.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.sub },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: DF_COLORS.border },
  chipActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.sub },
  chipTextActive: { color: '#FFF' },
  input: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: { width: '48.5%', borderRadius: 14, padding: 12, gap: 2 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.sub },
  statVal: { fontFamily: fontFamilies.displayBold, fontSize: 17 },
  card: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 12, gap: 8 },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: DF_COLORS.text },
  reportBtn: { backgroundColor: DF_COLORS.action, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  reportBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: '#FFF' },
});
