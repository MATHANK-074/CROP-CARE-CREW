import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DF_COLORS,
  PreviewModeBanner,
  getCategoryLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import {
  computeDairyFinanceSummary,
  formatInr,
  groupExpenseCategories,
  resolveDateRangeBounds,
} from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';
import type { FinanceDateRange, FinancialReportType } from '../../types/dairyFinance';

const REPORT_TYPES: Array<{ id: FinancialReportType; en: string; ta: string }> = [
  { id: 'daily', en: 'Daily Report', ta: 'தினசரி அறிக்கை' },
  { id: 'weekly', en: 'Weekly Report', ta: 'வார அறிக்கை' },
  { id: 'monthly', en: 'Monthly Report', ta: 'மாதாந்திர அறிக்கை' },
  { id: 'income', en: 'Income Report', ta: 'வருமான அறிக்கை' },
  { id: 'expense', en: 'Expense Report', ta: 'செலவு அறிக்கை' },
  { id: 'outstanding', en: 'Outstanding Report', ta: 'நிலுவை அறிக்கை' },
  { id: 'complete', en: 'Complete Report', ta: 'முழு நிதி அறிக்கை' },
];

export default function DairyFinanceReportsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { transactions, exportReport } = useDairyFinance();

  const [reportType, setReportType] = useState<FinancialReportType>('monthly');
  const [range, setRange] = useState<FinanceDateRange>('this_month');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const bounds = useMemo(() => resolveDateRangeBounds(range), [range]);

  const reportTx = useMemo(() => {
    return transactions.filter((t) => {
      if (t.date < bounds.from || t.date > bounds.to) return false;
      if (reportType === 'income' && t.type !== 'income') return false;
      if (reportType === 'expense' && t.type !== 'expense') return false;
      if (reportType === 'outstanding' && t.outstandingAmountInr <= 0) return false;
      return true;
    });
  }, [transactions, bounds.from, bounds.to, reportType]);

  const summary = useMemo(() => computeDairyFinanceSummary(reportTx), [reportTx]);
  const expCats = useMemo(() => groupExpenseCategories(reportTx), [reportTx]);

  const handleExport = async (fmt: 'pdf' | 'csv') => {
    if (exporting) return;
    setExporting(true);
    setExportNotice(null);
    const res = await exportReport(reportType, bounds.from, bounds.to, fmt);
    setExporting(false);
    if (!res.ok) {
      setExportNotice(res.error || 'Export failed.');
      return;
    }
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob =
        fmt === 'csv'
          ? new Blob([res.text || ''], { type: 'text/csv;charset=utf-8;' })
          : res.blob;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `krishiguard_dairy_${reportType}_${bounds.from}_${bounds.to}.${fmt}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    }
    setExportNotice(
      isTamil
        ? `${fmt.toUpperCase()} அறிக்கை வெற்றிகரமாக உருவாக்கப்பட்டது.`
        : `${fmt.toUpperCase()} report generated successfully.`
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/finance-analytics' as any);
          }}
          style={styles.backBtn}
        >
          <BackArrowIcon size={18} color={DF_COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? 'நிதி அறிக்கைகள்' : 'Financial Reports'}
          </Text>
          <Text style={styles.sub}>{bounds.from} → {bounds.to}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {REPORT_TYPES.map((rt) => (
            <Pressable
              key={rt.id}
              onPress={() => {
                setReportType(rt.id);
                if (rt.id === 'daily') setRange('today');
                else if (rt.id === 'weekly') setRange('7d');
                else if (rt.id === 'monthly') setRange('this_month');
              }}
              style={[styles.chip, reportType === rt.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, reportType === rt.id && styles.chipTextActive]}>
                {isTamil ? rt.ta : rt.en}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isTamil ? 'அறிக்கை முன்னோட்டம்' : 'Report Preview'}</Text>
          <View style={styles.row}>
            <Text style={styles.k}>{isTamil ? 'பரிவர்த்தனைகள்' : 'Transactions'}</Text>
            <Text style={styles.v}>{summary.transactionCount}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>{isTamil ? 'பெற்ற வருமானம்' : 'Income Received'}</Text>
            <Text style={[styles.v, { color: DF_COLORS.incomeGreen }]}>{formatInr(summary.incomeReceivedInr)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>{isTamil ? 'செலுத்திய செலவு' : 'Expenses Paid'}</Text>
            <Text style={[styles.v, { color: DF_COLORS.expenseRed }]}>{formatInr(summary.expensesPaidInr)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>{isTamil ? 'நிகர பண இருப்பு' : 'Net Cash Surplus'}</Text>
            <Text style={styles.v}>{formatInr(summary.netCashSurplusInr)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.k}>{isTamil ? 'நிலுவைத் தொகை' : 'Pending Payments'}</Text>
            <Text style={[styles.v, { color: DF_COLORS.pendingAmber }]}>{formatInr(summary.pendingPaymentsTotalInr)}</Text>
          </View>
        </View>

        {expCats.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{isTamil ? 'செலவு வகை சுருக்கம்' : 'Expense Breakdown'}</Text>
            {expCats.map((e) => (
              <View key={e.category} style={styles.row}>
                <Text style={styles.k}>{getCategoryLabel(e.category, isTamil)} ({e.pct}%)</Text>
                <Text style={styles.v}>{formatInr(e.amountInr)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => handleExport('pdf')} disabled={exporting} style={[styles.exportBtn, { flex: 1 }]}>
            <Text style={styles.exportText}>Export PDF</Text>
          </Pressable>
          <Pressable onPress={() => handleExport('csv')} disabled={exporting} style={[styles.exportBtn, { flex: 1 }]}>
            <Text style={styles.exportText}>Export CSV</Text>
          </Pressable>
        </View>

        {exportNotice ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{exportNotice}</Text>
          </View>
        ) : null}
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
  card: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 12, gap: 8 },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: DF_COLORS.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: '#F3F5F2' },
  k: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: DF_COLORS.sub },
  v: { fontFamily: fontFamilies.displayBold, fontSize: 12.5, color: DF_COLORS.text },
  exportBtn: { backgroundColor: DF_COLORS.softGreen, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: DF_COLORS.border },
  exportText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: DF_COLORS.forest },
  noticeBox: { backgroundColor: '#FFF4D6', borderRadius: 10, padding: 10 },
  noticeText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: '#92400E' },
});
