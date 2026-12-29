import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  CategoryIcon,
  DF_COLORS,
  PreviewModeBanner,
  getCategoryLabel,
  getPaymentStatusLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import {
  computeDairyFinanceSummary,
  formatInr,
  getTodayKolkataIso,
  resolveDateRangeBounds,
  shiftIsoDate,
} from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';
import type { DairyFinanceTransaction, FinanceDateRange } from '../../types/dairyFinance';

type TypeTab = 'all' | 'income' | 'expense';
type SortMode = 'newest' | 'oldest' | 'highest' | 'lowest';

export default function DairyFinanceHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { transactions, loading, error, reload } = useDairyFinance();

  const today = getTodayKolkataIso();
  const yesterday = shiftIsoDate(today, -1);

  const [typeTab, setTypeTab] = useState<TypeTab>('all');
  const [range, setRange] = useState<FinanceDateRange>('this_month');
  const [statusFilter, setStatusFilter] = useState<'all' | 'settled' | 'outstanding'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [search, setSearch] = useState('');

  const bounds = useMemo(() => resolveDateRangeBounds(range), [range]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (t.date < bounds.from || t.date > bounds.to) return false;
      if (typeTab !== 'all' && t.type !== typeTab) return false;
      if (statusFilter === 'settled' && t.outstandingAmountInr > 0) return false;
      if (statusFilter === 'outstanding' && t.outstandingAmountInr <= 0) return false;
      if (q) {
        const hay = `${t.title} ${t.partyName} ${t.category} ${t.cattleName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'oldest') return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      if (sortMode === 'highest') return b.totalAmountInr - a.totalAmountInr;
      if (sortMode === 'lowest') return a.totalAmountInr - b.totalAmountInr;
      return a.date > b.date ? -1 : a.date < b.date ? 1 : 0;
    });
  }, [transactions, bounds.from, bounds.to, typeTab, statusFilter, search, sortMode]);

  const summary = useMemo(() => computeDairyFinanceSummary(filtered), [filtered]);

  const grouped = useMemo(() => {
    const map = new Map<string, DairyFinanceTransaction[]>();
    for (const t of filtered) {
      const label =
        t.date === today
          ? isTamil ? 'இன்று' : 'Today'
          : t.date === yesterday
            ? isTamil ? 'நேற்று' : 'Yesterday'
            : t.date;
      const arr = map.get(label) || [];
      arr.push(t);
      map.set(label, arr);
    }
    return Array.from(map.entries());
  }, [filtered, today, yesterday, isTamil]);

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
            {isTamil ? 'பரிவர்த்தனை வரலாறு' : 'Transaction History'}
          </Text>
          <Text style={styles.sub}>{bounds.from} → {bounds.to}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder={isTamil ? 'தேடு (தலைப்பு, வாங்குபவர், மாடு)...' : 'Search title, buyer, supplier, cattle...'}
        />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'all', en: 'All', ta: 'அனைத்தும்' },
              { id: 'income', en: 'Income', ta: 'வரவு' },
              { id: 'expense', en: 'Expenses', ta: 'செலவு' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTypeTab(t.id)}
              style={[styles.pill, typeTab === t.id && styles.pillActive]}
            >
              <Text style={[styles.pillText, typeTab === t.id && styles.pillTextActive]}>
                {isTamil ? t.ta : t.en}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(['today', '7d', 'this_month', 'last_month'] as const).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              style={[styles.chip, range === r && styles.chipActive]}
            >
              <Text style={[styles.chipText, range === r && styles.chipTextActive]}>
                {r === 'today' ? 'Today' : r === '7d' ? '7 Days' : r === 'this_month' ? 'This Month' : 'Last Month'}
              </Text>
            </Pressable>
          ))}
          {(['all', 'settled', 'outstanding'] as const).map((sf) => (
            <Pressable
              key={sf}
              onPress={() => setStatusFilter(sf)}
              style={[styles.chip, statusFilter === sf && styles.chipActive]}
            >
              <Text style={[styles.chipText, statusFilter === sf && styles.chipTextActive]}>
                {sf === 'all' ? 'Any Status' : sf === 'settled' ? 'Settled' : 'Pending'}
              </Text>
            </Pressable>
          ))}
          {(['newest', 'oldest', 'highest', 'lowest'] as const).map((sm) => (
            <Pressable
              key={sm}
              onPress={() => setSortMode(sm)}
              style={[styles.chip, sortMode === sm && styles.chipActive]}
            >
              <Text style={[styles.chipText, sortMode === sm && styles.chipTextActive]}>
                Sort: {sm}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.summaryRow}>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.incomeBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'வரவு' : 'Income'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.incomeGreen }]}>{formatInr(summary.incomeReceivedInr)}</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.expenseBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'செலவு' : 'Expenses'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.expenseRed }]}>{formatInr(summary.expensesPaidInr)}</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.surplusBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'நிகரம்' : 'Surplus'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.forest }]}>{formatInr(summary.netCashSurplusInr)}</Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={DF_COLORS.action} style={{ marginTop: 20 }} />
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.sub}>{error}</Text>
            <Pressable onPress={reload} style={styles.retryBtn}>
              <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>Retry</Text>
            </Pressable>
          </View>
        ) : grouped.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.sub}>
              {isTamil ? 'வடிகட்டிக்குப் பொருந்தும் பரிவர்த்தனைகள் இல்லை.' : 'No transactions match your filters.'}
            </Text>
          </View>
        ) : (
          grouped.map(([dateLabel, items]) => (
            <View key={dateLabel} style={{ gap: 6 }}>
              <Text style={styles.dateTitle}>{dateLabel}</Text>
              {items.map((tx) => {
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
                        styles.txIcon,
                        { backgroundColor: isInc ? DF_COLORS.incomeBg : DF_COLORS.expenseBg },
                      ]}
                    >
                      <CategoryIcon
                        category={tx.category}
                        size={18}
                        color={isInc ? DF_COLORS.incomeGreen : DF_COLORS.expenseRed}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txTitle} numberOfLines={1}>{tx.title}</Text>
                      <Text style={styles.txSub} numberOfLines={1}>
                        {getCategoryLabel(tx.category, isTamil)} · {getPaymentStatusLabel(tx.paymentStatus, isTamil)}
                        {tx.sourceModule !== 'manual_preview' ? ` · ${tx.sourceModule}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.txAmt, { color: isInc ? DF_COLORS.incomeGreen : DF_COLORS.expenseRed }]}>
                      {isInc ? '+' : '-'} {formatInr(tx.totalAmountInr)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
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
  searchInput: {
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#FAFBF9',
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
  },
  pill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  pillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.sub },
  pillTextActive: { color: '#FFF' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: DF_COLORS.border },
  chipActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: DF_COLORS.sub },
  chipTextActive: { color: '#FFF' },
  summaryRow: { flexDirection: 'row', gap: 8 },
  sumBox: { flex: 1, borderRadius: 12, padding: 9, alignItems: 'center' },
  sumLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: DF_COLORS.sub },
  sumVal: { fontFamily: fontFamilies.displayBold, fontSize: 13.5 },
  emptyCard: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 18, alignItems: 'center', gap: 8 },
  retryBtn: { backgroundColor: DF_COLORS.action, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  dateTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: DF_COLORS.forest, marginTop: 4 },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 14,
    padding: 10,
  },
  txIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: DF_COLORS.text },
  txSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: DF_COLORS.sub, marginTop: 1 },
  txAmt: { fontFamily: fontFamilies.displayBold, fontSize: 13.5 },
});
