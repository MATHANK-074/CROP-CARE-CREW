import React, { useMemo, useState } from 'react';
import {
  Modal,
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
  PreviewModeBanner,
  getPaymentStatusLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import { formatInr, getTodayKolkataIso } from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';
import type { DairyFinanceTransaction, PaymentMethod } from '../../types/dairyFinance';

type PayTab = 'pending' | 'partial' | 'received';

export default function MilkPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { transactions, recordPayment } = useDairyFinance();

  const [tab, setTab] = useState<PayTab>('pending');
  const [payingTx, setPayingTx] = useState<DairyFinanceTransaction | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayKolkataIso());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState('');
  const [saving, setSaving] = useState(false);

  const milkSales = useMemo(
    () => transactions.filter((t) => t.type === 'income' && t.category === 'milk_sales'),
    [transactions]
  );

  const totals = useMemo(() => {
    let salesValue = 0;
    let received = 0;
    let outstanding = 0;
    for (const m of milkSales) {
      salesValue += m.totalAmountInr;
      received += m.settledAmountInr;
      outstanding += m.outstandingAmountInr;
    }
    return { salesValue, received, outstanding };
  }, [milkSales]);

  const tabItems = useMemo(() => {
    if (tab === 'pending') return milkSales.filter((m) => m.paymentStatus === 'pending');
    if (tab === 'partial') return milkSales.filter((m) => m.paymentStatus === 'partially_received');
    return milkSales.filter((m) => m.paymentStatus === 'received');
  }, [milkSales, tab]);

  const handleSavePayment = async () => {
    if (!payingTx || saving) return;
    const amt = Number(payAmount.trim());
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError(isTamil ? 'சரியான தொகையை உள்ளிடவும்.' : 'Enter a valid payment amount.');
      return;
    }
    if (amt > payingTx.outstandingAmountInr) {
      setPayError(
        isTamil
          ? 'நிலுவைத் தொகையை விட அதிகமாகப் பதிவு செய்ய முடியாது.'
          : 'Payment amount cannot exceed outstanding balance.'
      );
      return;
    }
    setPayError('');
    setSaving(true);
    try {
      await recordPayment(payingTx.id, {
        amountInr: amt,
        paymentDate: payDate,
        paymentMethod: payMethod,
        notes: payNotes,
      });
      setPayingTx(null);
    } catch (e: any) {
      setPayError(e?.message || 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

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
            {isTamil ? 'பால் விற்பனை பணம்' : 'Milk Payments'}
          </Text>
          <Text style={styles.sub}>
            {isTamil ? 'வாங்குபவர் வாரியான நிலுவைத் தொகை' : 'Track milk sales receipts & receivables'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <View style={styles.summaryRow}>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.surplusBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'மொத்த விற்பனை' : 'Sales Value'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.forest }]}>{formatInr(totals.salesValue)}</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.incomeBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'பெறப்பட்டது' : 'Received'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.incomeGreen }]}>{formatInr(totals.received)}</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: DF_COLORS.pendingBg }]}>
            <Text style={styles.sumLabel}>{isTamil ? 'நிலுவை' : 'Outstanding'}</Text>
            <Text style={[styles.sumVal, { color: DF_COLORS.pendingAmber }]}>{formatInr(totals.outstanding)}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'pending', en: 'Pending', ta: 'நிலுவை' },
              { id: 'partial', en: 'Partially Paid', ta: 'பகுதி' },
              { id: 'received', en: 'Received', ta: 'பெறப்பட்டது' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.pill, tab === t.id && styles.pillActive]}
            >
              <Text style={[styles.pillText, tab === t.id && styles.pillTextActive]}>
                {isTamil ? t.ta : t.en}
              </Text>
            </Pressable>
          ))}
        </View>

        {tabItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.sub}>
              {isTamil ? 'இந்தப் பிரிவில் பால் விற்பனை பணம் இல்லை.' : 'No milk payment records in this tab.'}
            </Text>
          </View>
        ) : (
          tabItems.map((m) => (
            <View key={m.id} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>{m.partyName}</Text>
                <Text style={styles.amtText}>{formatInr(m.totalAmountInr)}</Text>
              </View>
              <Text style={styles.sub}>
                {m.title} · {m.date} · {getPaymentStatusLabel(m.paymentStatus, isTamil)}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Text style={styles.sub}>
                  {isTamil ? 'பெற்றது' : 'Received'}: {formatInr(m.settledAmountInr)} ·{' '}
                  {isTamil ? 'நிலுவை' : 'Pending'}: {formatInr(m.outstandingAmountInr)}
                </Text>
                {m.outstandingAmountInr > 0 ? (
                  <Pressable
                    onPress={() => {
                      setPayingTx(m);
                      setPayAmount(String(m.outstandingAmountInr));
                      setPayDate(getTodayKolkataIso());
                      setPayNotes('');
                      setPayError('');
                    }}
                    style={styles.payBtn}
                  >
                    <Text style={styles.payBtnText}>{isTamil ? 'பணம் பெறு' : 'Record Payment'}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={Boolean(payingTx)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>{isTamil ? 'பால் பணம் பெறுதல்' : 'Record Milk Payment'}</Text>
            <Text style={styles.sub}>
              {payingTx?.partyName} · {isTamil ? 'நிலுவை' : 'Outstanding'}: {formatInr(payingTx?.outstandingAmountInr || 0)}
            </Text>
            <TextInput
              style={styles.input}
              value={payAmount}
              onChangeText={(t) => setPayAmount(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
            />
            <TextInput style={styles.input} value={payDate} onChangeText={setPayDate} placeholder="YYYY-MM-DD" />
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {(['cash', 'upi', 'bank_transfer'] as const).map((pm) => (
                <Pressable
                  key={pm}
                  onPress={() => setPayMethod(pm)}
                  style={[styles.pill, payMethod === pm && styles.pillActive, { flex: 0, paddingHorizontal: 10 }]}
                >
                  <Text style={[styles.pillText, payMethod === pm && styles.pillTextActive]}>{pm}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput style={styles.input} value={payNotes} onChangeText={setPayNotes} placeholder="Notes (optional)" />
            {payError ? <Text style={{ color: DF_COLORS.expenseRed, fontSize: 12 }}>{payError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setPayingTx(null)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={handleSavePayment} disabled={saving} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                  {saving ? '...' : isTamil ? 'சேமி' : 'Confirm Payment'}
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
  summaryRow: { flexDirection: 'row', gap: 8 },
  sumBox: { flex: 1, borderRadius: 12, padding: 10, alignItems: 'center' },
  sumLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: DF_COLORS.sub },
  sumVal: { fontFamily: fontFamilies.displayBold, fontSize: 14 },
  pill: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: DF_COLORS.border, alignItems: 'center' },
  pillActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  pillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.sub },
  pillTextActive: { color: '#FFF' },
  emptyCard: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 20, alignItems: 'center' },
  card: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 12, gap: 4 },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: DF_COLORS.text },
  amtText: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: DF_COLORS.incomeGreen },
  payBtn: { backgroundColor: DF_COLORS.action, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  payBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: '#FFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10 },
  input: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  saveBtn: { flex: 1, backgroundColor: DF_COLORS.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
