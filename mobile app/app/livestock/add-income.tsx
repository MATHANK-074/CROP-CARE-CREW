import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { MILK_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import {
  CategoryIcon,
  DF_COLORS,
  INCOME_CATEGORIES,
  PreviewModeBanner,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import { formatInr, getTodayKolkataIso } from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';
import type { DairyIncomeCategory, PaymentMethod } from '../../types/dairyFinance';

export default function AddDairyIncomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { addIncome, hasFarm } = useDairyFinance();

  const today = getTodayKolkataIso();
  const [category, setCategory] = useState<DairyIncomeCategory>('milk_sales');
  const [title, setTitle] = useState('');
  const [partyName, setPartyName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(today);
  const [payStatus, setPayStatus] = useState<'received' | 'partially_received' | 'pending'>('received');
  const [receivedText, setReceivedText] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const parsedTotal = useMemo(() => {
    const n = Number(amountText.trim());
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  }, [amountText]);

  const computedSettlement = useMemo(() => {
    if (parsedTotal === null) return { received: 0, pending: 0 };
    if (payStatus === 'received') return { received: parsedTotal, pending: 0 };
    if (payStatus === 'pending') return { received: 0, pending: parsedTotal };
    const rec = Number(receivedText.trim());
    const validRec = Number.isFinite(rec) && rec >= 0 ? Math.round(rec * 100) / 100 : 0;
    return {
      received: validRec,
      pending: Math.max(0, Math.round((parsedTotal - validRec) * 100) / 100),
    };
  }, [parsedTotal, payStatus, receivedText]);

  const handleSave = async () => {
    if (saving || !hasFarm) return;
    if (!title.trim()) {
      setError(isTamil ? 'வருமானத் தலைப்பு அவசியம்.' : 'Income title is required.');
      return;
    }
    if (parsedTotal === null) {
      setError(isTamil ? 'சரியான நேர்மறைத் தொகையை உள்ளிடவும்.' : 'Enter a valid positive total amount.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError(isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (payStatus === 'received' && date.trim() > today) {
      setError(isTamil ? 'முழுமையாகப் பெற்ற வருமானத்திற்கு எதிர்காலத் தேதி அனுமதிக்கப்படாது.' : 'Future dates are not allowed for completed transactions.');
      return;
    }
    if (payStatus === 'partially_received') {
      const rec = Number(receivedText.trim());
      if (!Number.isFinite(rec) || rec <= 0 || rec >= parsedTotal) {
        setError(
          isTamil
            ? 'பகுதித் தொகை 0-ஐ விட அதிகமாகவும் மொத்தத்தை விடக் குறைவாகவும் இருக்க வேண்டும்.'
            : 'Received amount must be greater than 0 and less than total amount.'
        );
        return;
      }
    }

    setError('');
    setSaving(true);
    const res = await addIncome({
      category,
      title: title.trim(),
      partyName: partyName.trim() || (isTamil ? 'பண்ணை வாங்குபவர்' : 'Dairy Buyer'),
      totalAmountInr: parsedTotal,
      settledAmountInr: computedSettlement.received,
      date: date.trim(),
      paymentStatus: payStatus,
      paymentMethod: payStatus === 'pending' ? null : payMethod,
      notes: [notes.trim(), receiptNote.trim()].filter(Boolean).join(' · '),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || (isTamil ? 'வருமானப் பதிவைச் சேமிக்க முடியவில்லை.' : 'Could not save income record.'));
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/livestock/finances' as any);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={styles.heroWrap}>
        <Image source={MILK_ASSETS.milkQuantity} style={styles.heroImg} contentFit="cover" />
        <LinearGradient
          colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.6)', '#FFFFFF']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.headerRow}>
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
              {isTamil ? 'வருமானம் சேர்க்க' : 'Add Income'}
            </Text>
            <Text style={styles.sub}>
              {isTamil ? 'பால் பண்ணை வரவுப் பதிவு (முன்னோட்டம்)' : 'Record dairy farm income (Preview)'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <Text style={styles.label}>{isTamil ? 'வருமான வகை' : 'Income Category'}</Text>
        <View style={styles.catGrid}>
          {INCOME_CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setCategory(c.id)}
                style={[styles.catCard, active && styles.catCardActive]}
              >
                <CategoryIcon
                  category={c.id}
                  size={18}
                  color={active ? DF_COLORS.action : DF_COLORS.sub}
                />
                <Text style={[styles.catText, active && { color: DF_COLORS.forest }]}>
                  {isTamil ? c.ta : c.en}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {category === 'milk_sales' ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              {isTamil
                ? 'பால் விற்பனையை நேரடியாக பால் விற்பனைப் பிரிவிலும் பதிவு செய்யலாம் (இருமுறை பதிவைத் தவிர்க்கவும்).'
                : 'For milk sales, you can also use the Milk Sales module to record quantity, buyer, and payment without duplicating records.'}
            </Text>
            <Pressable
              onPress={() => router.push('/livestock/milk-sales' as any)}
              style={styles.infoBtn}
            >
              <Text style={styles.infoBtnText}>
                {isTamil ? 'பால் விற்பனைக்குச் செல் →' : 'Go to Milk Sales →'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.label}>{isTamil ? 'தலைப்பு *' : 'Income Title *'}</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder={isTamil ? 'எ.கா. ஆவின் பால் விற்பனை' : 'e.g. Milk Sale – Aavin'}
        />

        <Text style={styles.label}>{isTamil ? 'வாங்குபவர் / மூலம்' : 'Buyer or Income Source'}</Text>
        <TextInput
          style={styles.input}
          value={partyName}
          onChangeText={setPartyName}
          placeholder={isTamil ? 'எ.கா. ஈரோடு ஆவின் கூட்டுறவு' : 'e.g. Aavin Milk Cooperative'}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{isTamil ? 'மொத்த தொகை (₹) *' : 'Total Amount (₹) *'}</Text>
            <TextInput
              style={styles.input}
              value={amountText}
              onChangeText={(t) => setAmountText(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{isTamil ? 'தேதி (YYYY-MM-DD)' : 'Date'}</Text>
            <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
          </View>
        </View>

        <Text style={styles.label}>{isTamil ? 'பணம் பெற்ற நிலை' : 'Payment Status'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'received', en: 'Received', ta: 'பெறப்பட்டது' },
              { id: 'partially_received', en: 'Partial', ta: 'பகுதி' },
              { id: 'pending', en: 'Pending', ta: 'நிலுவை' },
            ] as const
          ).map((ps) => (
            <Pressable
              key={ps.id}
              onPress={() => setPayStatus(ps.id)}
              style={[styles.pill, payStatus === ps.id && styles.pillActive]}
            >
              <Text style={[styles.pillText, payStatus === ps.id && styles.pillTextActive]}>
                {isTamil ? ps.ta : ps.en}
              </Text>
            </Pressable>
          ))}
        </View>

        {payStatus === 'partially_received' ? (
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>{isTamil ? 'பெறப்பட்ட தொகை (₹) *' : 'Received Amount (₹) *'}</Text>
            <TextInput
              style={styles.input}
              value={receivedText}
              onChangeText={(t) => setReceivedText(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
        ) : null}

        {payStatus !== 'pending' ? (
          <>
            <Text style={styles.label}>{isTamil ? 'பணம் பெற்ற முறை' : 'Payment Method'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {(['cash', 'upi', 'bank_transfer', 'cheque'] as const).map((pm) => (
                <Pressable
                  key={pm}
                  onPress={() => setPayMethod(pm)}
                  style={[styles.pill, payMethod === pm && styles.pillActive]}
                >
                  <Text style={[styles.pillText, payMethod === pm && styles.pillTextActive]}>
                    {pm.replace('_', ' ').toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes / Receipt Ref (optional)'}</Text>
        <TextInput
          style={styles.input}
          value={notes}
          onChangeText={setNotes}
          placeholder={isTamil ? 'கூடுதல் விவரங்கள்...' : 'Optional notes...'}
        />

        {parsedTotal !== null ? (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLine}>
              {isTamil ? 'மொத்த தொகை' : 'Total'}: {formatInr(parsedTotal)} ·{' '}
              {isTamil ? 'பெற்றது' : 'Received'}: {formatInr(computedSettlement.received)} ·{' '}
              {isTamil ? 'நிலுவை' : 'Pending'}: {formatInr(computedSettlement.pending)}
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable onPress={handleSave} disabled={saving || !hasFarm} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>
            {saving ? '...' : isTamil ? 'பதிவைச் சேமிக்கவும்' : 'Save Income Record'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: DF_COLORS.bg },
  heroWrap: { height: 108, position: 'relative', justifyContent: 'center', paddingHorizontal: 14 },
  heroImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 19, color: DF_COLORS.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.sub },
  label: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: DF_COLORS.text },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    backgroundColor: '#FFF',
  },
  catCardActive: { backgroundColor: DF_COLORS.softGreen, borderColor: DF_COLORS.action },
  catText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.text, flex: 1 },
  infoCard: { backgroundColor: DF_COLORS.softGreen, borderRadius: 12, padding: 12, gap: 6 },
  infoText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.forest },
  infoBtn: { alignSelf: 'flex-start' },
  infoBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: DF_COLORS.action },
  input: {
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13.5,
    backgroundColor: '#FAFBF9',
  },
  pill: {
    flex: 1,
    minWidth: 76,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: DF_COLORS.forest, borderColor: DF_COLORS.forest },
  pillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: DF_COLORS.sub },
  pillTextActive: { color: '#FFF' },
  summaryBox: { backgroundColor: DF_COLORS.softGreen, borderRadius: 10, padding: 10 },
  summaryLine: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: DF_COLORS.forest },
  errorText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: DF_COLORS.expenseRed },
  saveBtn: { backgroundColor: DF_COLORS.action, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  saveBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: '#FFF' },
});
