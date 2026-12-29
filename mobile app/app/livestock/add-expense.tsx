import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { INVENTORY_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import {
  CategoryIcon,
  DF_COLORS,
  EXPENSE_CATEGORIES,
  PreviewModeBanner,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import { formatInr, getTodayKolkataIso } from '../../services/dairyFinanceService';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import { fontFamilies } from '../../theme/typography';
import type { DairyExpenseCategory, PaymentMethod } from '../../types/dairyFinance';

export default function AddDairyExpenseScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { addExpense, hasFarm } = useDairyFinance();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const today = getTodayKolkataIso();
  const [category, setCategory] = useState<DairyExpenseCategory>('feed_fodder');
  const [title, setTitle] = useState('');
  const [partyName, setPartyName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(today);
  const [recipientScope, setRecipientScope] = useState<'herd' | 'individual'>('herd');
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [selectedCowId, setSelectedCowId] = useState<string>('');
  const [payStatus, setPayStatus] = useState<'paid' | 'partially_paid' | 'unpaid'>('paid');
  const [paidText, setPaidText] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    fetchCowDashboardSummary(s, activeFarmId).then((res) => {
      if (res.cows && res.cows.length > 0) {
        setCows(res.cows);
        setSelectedCowId(res.cows[0]._id);
      }
    });
  }, [activeFarmId]);

  const parsedTotal = useMemo(() => {
    const n = Number(amountText.trim());
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  }, [amountText]);

  const computedSettlement = useMemo(() => {
    if (parsedTotal === null) return { paid: 0, outstanding: 0 };
    if (payStatus === 'paid') return { paid: parsedTotal, outstanding: 0 };
    if (payStatus === 'unpaid') return { paid: 0, outstanding: parsedTotal };
    const p = Number(paidText.trim());
    const validPaid = Number.isFinite(p) && p >= 0 ? Math.round(p * 100) / 100 : 0;
    return {
      paid: validPaid,
      outstanding: Math.max(0, Math.round((parsedTotal - validPaid) * 100) / 100),
    };
  }, [parsedTotal, payStatus, paidText]);

  const handleSave = async () => {
    if (saving || !hasFarm) return;
    if (!title.trim()) {
      setError(isTamil ? 'செலவுத் தலைப்பு அவசியம்.' : 'Expense title is required.');
      return;
    }
    if (parsedTotal === null) {
      setError(isTamil ? 'சரியான நேர்மறைத் தொகையை உள்ளிடவும்.' : 'Enter a valid positive expense amount.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError(isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (payStatus === 'paid' && date.trim() > today) {
      setError(isTamil ? 'செலுத்திய செலவுக்கு எதிர்காலத் தேதி அனுமதிக்கப்படாது.' : 'Future dates are not allowed for completed payments.');
      return;
    }
    if (payStatus === 'partially_paid') {
      const p = Number(paidText.trim());
      if (!Number.isFinite(p) || p <= 0 || p >= parsedTotal) {
        setError(
          isTamil
            ? 'செலுத்திய தொகை 0-ஐ விட அதிகமாகவும் மொத்தத்தை விடக் குறைவாகவும் இருக்க வேண்டும்.'
            : 'Amount paid must be greater than 0 and less than total expense.'
        );
        return;
      }
    }
    if (recipientScope === 'individual' && !selectedCowId) {
      setError(isTamil ? 'தனிப்பட்ட மாட்டைத் தேர்ந்தெடுக்கவும்.' : 'Please select an individual cattle record.');
      return;
    }

    const cow = cows.find((c) => c._id === selectedCowId);
    setError('');
    setSaving(true);
    const res = await addExpense({
      category,
      title: title.trim(),
      partyName: partyName.trim() || (isTamil ? 'விற்பனையாளர்' : 'Supplier / Service'),
      totalAmountInr: parsedTotal,
      settledAmountInr: computedSettlement.paid,
      date: date.trim(),
      paymentStatus: payStatus,
      paymentMethod: payStatus === 'unpaid' ? null : payMethod,
      recipientScope,
      cattleId: recipientScope === 'individual' ? selectedCowId : null,
      notes,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || (isTamil ? 'செலவுப் பதிவைச் சேமிக்க முடியவில்லை.' : 'Could not save expense record.'));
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
        <Image source={INVENTORY_ASSETS.addStock} style={styles.heroImg} contentFit="cover" />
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
              {isTamil ? 'செலவு சேர்க்க' : 'Add Expense'}
            </Text>
            <Text style={styles.sub}>
              {isTamil ? 'பால் பண்ணை செலவுப் பதிவு (முன்னோட்டம்)' : 'Record dairy farm expense (Preview)'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        <Text style={styles.label}>{isTamil ? 'செலவு வகை' : 'Expense Category'}</Text>
        <View style={styles.catGrid}>
          {EXPENSE_CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setCategory(c.id)}
                style={[styles.catCard, active && styles.catCardActive]}
              >
                <CategoryIcon
                  category={c.id}
                  size={16}
                  color={active ? DF_COLORS.expenseRed : DF_COLORS.sub}
                />
                <Text style={[styles.catText, active && { color: DF_COLORS.forest }]} numberOfLines={1}>
                  {isTamil ? c.ta : c.en}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {category === 'feed_fodder' ? (
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              {isTamil
                ? 'தீவன கொள்முதல் செலவுகளைத் தீவன இருப்பில் இருந்தே இணைக்கலாம் (இருமுறை பதிவைத் தவிர்க்கவும்).'
                : 'Linked feed purchases can be recorded from Feed Inventory Add Stock without duplicating expenses.'}
            </Text>
            <Pressable onPress={() => router.push('/livestock/add-stock' as any)}>
              <Text style={styles.infoBtnText}>
                {isTamil ? 'தீவன இருப்பு சேர்க்கச் செல் →' : 'Open Feed Add Stock →'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.label}>{isTamil ? 'செலவு தலைப்பு *' : 'Expense Title *'}</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder={isTamil ? 'எ.கா. தவிடு கொள்முதல்' : 'e.g. Rice Bran Purchase'}
        />

        <Text style={styles.label}>{isTamil ? 'விற்பனையாளர் / சேவை வழங்குநர்' : 'Supplier / Service Provider'}</Text>
        <TextInput
          style={styles.input}
          value={partyName}
          onChangeText={setPartyName}
          placeholder={isTamil ? 'எ.கா. ஸ்ரீ முருகன் அக்ரோ' : 'e.g. Sri Murugan Feeds'}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{isTamil ? 'மொத்த செலவு (₹) *' : 'Total Expense (₹) *'}</Text>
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

        <Text style={styles.label}>{isTamil ? 'யாருக்கான செலவு' : 'Expense Recipient'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => setRecipientScope('herd')}
            style={[styles.pill, recipientScope === 'herd' && styles.pillActive]}
          >
            <Text style={[styles.pillText, recipientScope === 'herd' && styles.pillTextActive]}>
              {isTamil ? 'முழு மந்தை' : 'Entire Herd'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setRecipientScope('individual')}
            style={[styles.pill, recipientScope === 'individual' && styles.pillActive]}
          >
            <Text style={[styles.pillText, recipientScope === 'individual' && styles.pillTextActive]}>
              {isTamil ? 'தனிப்பட்ட மாடு' : 'Individual Cattle'}
            </Text>
          </Pressable>
        </View>

        {recipientScope === 'individual' ? (
          cows.length === 0 ? (
            <Text style={styles.sub}>
              {isTamil ? 'பண்ணையில் பதிவு செய்யப்பட்ட மாடுகள் இல்லை.' : 'No registered cattle found on this farm.'}
            </Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {cows.map((c) => (
                <Pressable
                  key={c._id}
                  onPress={() => setSelectedCowId(c._id)}
                  style={[styles.pill, selectedCowId === c._id && styles.pillActive, { flex: 0 }]}
                >
                  <Text style={[styles.pillText, selectedCowId === c._id && styles.pillTextActive]}>
                    {c.name} ({c.tagId})
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )
        ) : null}

        <Text style={styles.label}>{isTamil ? 'பணம் செலுத்திய நிலை' : 'Payment Status'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { id: 'paid', en: 'Paid', ta: 'செலுத்தியது' },
              { id: 'partially_paid', en: 'Partial', ta: 'பகுதி' },
              { id: 'unpaid', en: 'Unpaid', ta: 'நிலுவை' },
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

        {payStatus === 'partially_paid' ? (
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>{isTamil ? 'செலுத்திய தொகை (₹) *' : 'Amount Paid (₹) *'}</Text>
            <TextInput
              style={styles.input}
              value={paidText}
              onChangeText={(t) => setPaidText(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
        ) : null}

        {payStatus !== 'unpaid' ? (
          <>
            <Text style={styles.label}>{isTamil ? 'பணம் செலுத்தும் முறை' : 'Payment Method'}</Text>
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

        <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}</Text>
        <TextInput
          style={styles.input}
          value={notes}
          onChangeText={setNotes}
          placeholder={isTamil ? 'கூடுதல் விவரங்கள்...' : 'Optional notes...'}
        />

        {parsedTotal !== null ? (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLine}>
              {isTamil ? 'மொத்தம்' : 'Total'}: {formatInr(parsedTotal)} ·{' '}
              {isTamil ? 'செலுத்தியது' : 'Paid'}: {formatInr(computedSettlement.paid)} ·{' '}
              {isTamil ? 'நிலுவை' : 'Outstanding'}: {formatInr(computedSettlement.outstanding)}
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable onPress={handleSave} disabled={saving || !hasFarm} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>
            {saving ? '...' : isTamil ? 'பதிவைச் சேமிக்கவும்' : 'Save Expense Record'}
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
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catCard: {
    width: '48.8%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    backgroundColor: '#FFF',
  },
  catCardActive: { backgroundColor: DF_COLORS.expenseBg, borderColor: DF_COLORS.expenseRed },
  catText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.text, flex: 1 },
  infoCard: { backgroundColor: DF_COLORS.softGreen, borderRadius: 12, padding: 12, gap: 6 },
  infoText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.forest },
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
    minWidth: 74,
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
