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
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  createMilkAllocation,
  createMilkSale,
  fetchMilkSalesDashboard,
  getTodayKolkataIso,
  recordMilkSalePayment,
  type MilkAllocationType,
  type MilkBuyerType,
  type MilkPaymentMethod,
  type MilkPaymentStatus,
  type MilkSaleDto,
  type MilkSalesDashboardData,
} from '../../services/milkProductionService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  urgentText: '#B91C1C',
};

export default function MilkSalesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const sessionToken = session?.token || null;

  const today = getTodayKolkataIso();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MilkSalesDashboardData | null>(null);
  const [isCached, setIsCached] = useState(false);

  // Record Sale modal
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [saleDate, setSaleDate] = useState(today);
  const [buyerType, setBuyerType] = useState<MilkBuyerType>('aavin_coop');
  const [buyerName, setBuyerName] = useState('');
  const [saleQty, setSaleQty] = useState('');
  const [pricePerL, setPricePerL] = useState('');
  const [payStatus, setPayStatus] = useState<MilkPaymentStatus>('paid');
  const [receivedText, setReceivedText] = useState('');
  const [payMethod, setPayMethod] = useState<MilkPaymentMethod>('cash');
  const [saleNotes, setSaleNotes] = useState('');
  const [saleError, setSaleError] = useState('');
  const [savingSale, setSavingSale] = useState(false);

  // Record Allocation modal
  const [showAllocModal, setShowAllocModal] = useState(false);
  const [allocType, setAllocType] = useState<Exclude<MilkAllocationType, 'sale'>>('household');
  const [allocQty, setAllocQty] = useState('');
  const [allocNotes, setAllocNotes] = useState('');
  const [allocError, setAllocError] = useState('');
  const [savingAlloc, setSavingAlloc] = useState(false);

  // Record Payment modal
  const [payingSale, setPayingSale] = useState<MilkSaleDto | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payError, setPayError] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  const loadSales = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !sessionToken || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchMilkSalesDashboard(s, activeFarmId, today);
    setData(res.data);
    setIsCached(res.isCached);
    setLoading(false);
  }, [activeFarmId, sessionToken, today]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  useFocusEffect(
    useCallback(() => {
      loadSales();
    }, [loadSales])
  );

  const computedTotal = useMemo(() => {
    const q = Number(saleQty.trim());
    const p = Number(pricePerL.trim());
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p < 0) return null;
    return Math.round(q * p * 100) / 100;
  }, [saleQty, pricePerL]);

  const handleCreateSale = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || savingSale) return;
    const q = Number(saleQty.trim());
    const p = Number(pricePerL.trim());
    if (!Number.isFinite(q) || q <= 0) {
      setSaleError(isTamil ? 'சரியான பால் அளவை உள்ளிடவும்.' : 'Enter a valid quantity > 0.');
      return;
    }
    if (!Number.isFinite(p) || p <= 0) {
      setSaleError(isTamil ? 'லிட்டர் விலையை உள்ளிடவும்.' : 'Enter a valid price per liter.');
      return;
    }
    if (!buyerName.trim()) {
      setSaleError(isTamil ? 'வாங்குபவர் பெயர் அவசியம்.' : 'Buyer name is required.');
      return;
    }
    const total = Math.round(q * p * 100) / 100;
    let recAmt = total;
    if (payStatus === 'pending') recAmt = 0;
    else if (payStatus === 'partial') {
      recAmt = Number(receivedText.trim());
      if (!Number.isFinite(recAmt) || recAmt <= 0 || recAmt >= total) {
        setSaleError(isTamil ? 'சரியான பகுதித் தொகையை உள்ளிடவும்.' : 'Received amount must be > 0 and < total.');
        return;
      }
    }

    setSaleError('');
    setSavingSale(true);
    const res = await createMilkSale(s, {
      farmId: activeFarmId,
      saleDate,
      buyerType,
      buyerName: buyerName.trim(),
      quantityLiters: q,
      pricePerLiterINR: p,
      receivedAmountINR: recAmt,
      paymentStatus: payStatus,
      paymentMethod: payStatus === 'pending' ? null : payMethod,
      notes: saleNotes.trim(),
      idempotencyKey: `msale_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    setSavingSale(false);
    if (!res.ok) {
      setSaleError(res.error || 'Could not record sale.');
      return;
    }
    setShowSaleModal(false);
    setSaleQty('');
    setPricePerL('');
    setBuyerName('');
    setReceivedText('');
    setSaleNotes('');
    loadSales();
  };

  const handleCreateAllocation = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || savingAlloc) return;
    const q = Number(allocQty.trim());
    if (!Number.isFinite(q) || q <= 0) {
      setAllocError(isTamil ? 'சரியான அளவை உள்ளிடவும்.' : 'Enter valid quantity > 0.');
      return;
    }
    setAllocError('');
    setSavingAlloc(true);
    const res = await createMilkAllocation(s, {
      farmId: activeFarmId,
      allocationDate: today,
      allocationType: allocType,
      quantityLiters: q,
      notes: allocNotes.trim(),
      idempotencyKey: `malloc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    setSavingAlloc(false);
    if (!res.ok) {
      setAllocError(res.error || 'Could not record allocation.');
      return;
    }
    setShowAllocModal(false);
    setAllocQty('');
    setAllocNotes('');
    loadSales();
  };

  const handleRecordPayment = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || !payingSale || savingPay) return;
    const amt = Number(payAmount.trim());
    if (!Number.isFinite(amt) || amt <= 0 || amt > payingSale.pendingAmountINR) {
      setPayError(isTamil ? 'சரியான நிலுவைத் தொகையை உள்ளிடவும்.' : 'Enter valid payment amount <= pending.');
      return;
    }
    setPayError('');
    setSavingPay(true);
    const res = await recordMilkSalePayment(s, activeFarmId, payingSale.saleId, {
      amountINR: amt,
      paymentDate: today,
      paymentMethod: payMethod,
      idempotencyKey: `mpay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    setSavingPay(false);
    if (!res.ok) {
      setPayError(res.error || 'Could not record payment.');
      return;
    }
    setPayingSale(null);
    loadSales();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/milk-production' as any);
          }}
          style={styles.backBtn}
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? 'பால் விற்பனை & ஒதுக்கீடு' : 'Milk Sales & Allocation'}
          </Text>
          <Text style={styles.sub}>
            {isCached
              ? isTamil ? 'ஆஃப்லைன் சேமிக்கப்பட்ட விற்பனை' : 'Cached offline sales'
              : isTamil ? 'விற்பனை, வீட்டு உபயோகம் மற்றும் நிலுவைத் தொகை' : 'Track available milk, sales and payments'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        {loading && !data ? (
          <ActivityIndicator color={C.action} style={{ marginTop: 24 }} />
        ) : (
          <>
            <View style={styles.grid2}>
              <View style={[styles.statBox, { backgroundColor: '#ECF7E8' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'இன்றைய உற்பத்தி' : "Today's Milk"}</Text>
                <Text style={styles.statVal}>{data?.todayProducedLiters ?? 0} L</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#EBF5FC' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'விற்கக் கிடைக்கும் பால்' : 'Saleable Available'}</Text>
                <Text style={styles.statVal}>{data?.availableSaleableLiters ?? 0} L</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#FEF8E3' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'விற்பனை மதிப்பு' : 'Sales Value'}</Text>
                <Text style={styles.statVal}>₹{data?.totalSalesValueINR ?? 0}</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: '#F3EEFB' }]}>
                <Text style={styles.statLabel}>{isTamil ? 'பெற்ற / நிலுவை' : 'Received / Pending'}</Text>
                <Text style={styles.statVal}>
                  ₹{data?.totalReceivedINR ?? 0} / ₹{data?.totalPendingINR ?? 0}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setShowSaleModal(true)} style={[styles.primaryBtn, { flex: 1 }]}>
                <Text style={styles.primaryBtnText}>+ {isTamil ? 'விற்பனை பதிவு' : 'Record Milk Sale'}</Text>
              </Pressable>
              <Pressable onPress={() => setShowAllocModal(true)} style={[styles.secondaryBtn, { flex: 1 }]}>
                <Text style={styles.secondaryBtnText}>{isTamil ? 'பால் ஒதுக்கீடு' : 'Allocate Milk'}</Text>
              </Pressable>
            </View>

            {data ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{isTamil ? 'இன்றைய ஒதுக்கீடு' : "Today's Milk Breakdown"}</Text>
                <Text style={styles.sub}>
                  {isTamil ? 'விற்பனை' : 'Sold'}: {data.allocatedBreakdown.saleLiters} L ·{' '}
                  {isTamil ? 'வீடு' : 'Household'}: {data.allocatedBreakdown.householdLiters} L ·{' '}
                  {isTamil ? 'கன்று' : 'Calf'}: {data.allocatedBreakdown.calfFeedingLiters} L ·{' '}
                  {isTamil ? 'வீணானது' : 'Wastage'}: {data.allocatedBreakdown.wastageLiters} L
                </Text>
              </View>
            ) : null}

            <Text style={styles.cardTitle}>{isTamil ? 'சமீபத்திய விற்பனைகள்' : 'Recent Sales'}</Text>
            {!data || data.sales.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.sub}>{isTamil ? 'விற்பனைப் பதிவுகள் இல்லை.' : 'No milk sales recorded yet.'}</Text>
              </View>
            ) : (
              data.sales.map((sale) => (
                <View key={sale.saleId} style={styles.card}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.cardTitle}>{sale.buyerName}</Text>
                    <Text style={styles.amountText}>₹{sale.totalAmountINR}</Text>
                  </View>
                  <Text style={styles.sub}>
                    {sale.saleDate} · {sale.quantityLiters} L @ ₹{sale.pricePerLiterINR}/L
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.sub}>
                      {isTamil ? 'பெற்றது' : 'Received'}: ₹{sale.receivedAmountINR} ·{' '}
                      {isTamil ? 'நிலுவை' : 'Pending'}: ₹{sale.pendingAmountINR}
                    </Text>
                    {sale.pendingAmountINR > 0 ? (
                      <Pressable
                        onPress={() => {
                          setPayingSale(sale);
                          setPayAmount(String(sale.pendingAmountINR));
                          setPayError('');
                        }}
                        style={styles.payChip}
                      >
                        <Text style={styles.payChipText}>{isTamil ? 'பணம் பெறு' : 'Record Payment'}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Record Sale Modal */}
      <Modal visible={showSaleModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 18 }}>
            <View style={styles.modalCard}>
              <Text style={styles.title}>{isTamil ? 'பால் விற்பனை பதிவு' : 'Record Milk Sale'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    { id: 'aavin_coop', label: 'Aavin / Co-op' },
                    { id: 'private_dairy', label: 'Private Dairy' },
                    { id: 'direct_customer', label: 'Customer' },
                    { id: 'other', label: 'Other' },
                  ] as const
                ).map((bt) => (
                  <Pressable
                    key={bt.id}
                    onPress={() => setBuyerType(bt.id)}
                    style={[styles.chip, buyerType === bt.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, buyerType === bt.id && styles.chipTextActive]}>{bt.label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={styles.input} value={buyerName} onChangeText={setBuyerName} placeholder={isTamil ? 'வாங்குபவர் பெயர்' : 'Buyer name'} />
              <TextInput style={styles.input} value={saleDate} onChangeText={setSaleDate} placeholder="YYYY-MM-DD" />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={saleQty}
                  onChangeText={(t) => setSaleQty(t.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'அளவு (L)' : 'Quantity (L)'}
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={pricePerL}
                  onChangeText={(t) => setPricePerL(t.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="₹ / L"
                />
              </View>
              {computedTotal !== null ? (
                <Text style={{ fontFamily: fontFamilies.displayBold, color: C.action }}>
                  {isTamil ? 'மொத்த தொகை' : 'Total Amount'}: ₹{computedTotal}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['paid', 'partial', 'pending'] as const).map((ps) => (
                  <Pressable
                    key={ps}
                    onPress={() => setPayStatus(ps)}
                    style={[styles.chip, payStatus === ps && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, payStatus === ps && styles.chipTextActive]}>{ps.toUpperCase()}</Text>
                  </Pressable>
                ))}
              </View>
              {payStatus === 'partial' ? (
                <TextInput
                  style={styles.input}
                  value={receivedText}
                  onChangeText={(t) => setReceivedText(t.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'பெற்ற தொகை (₹)' : 'Received amount (₹)'}
                />
              ) : null}
              {payStatus !== 'pending' ? (
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {(['cash', 'upi', 'bank_transfer'] as const).map((pm) => (
                    <Pressable
                      key={pm}
                      onPress={() => setPayMethod(pm)}
                      style={[styles.chip, payMethod === pm && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, payMethod === pm && styles.chipTextActive]}>{pm}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <TextInput style={styles.input} value={saleNotes} onChangeText={setSaleNotes} placeholder={isTamil ? 'குறிப்புகள்' : 'Notes (optional)'} />
              {saleError ? <Text style={{ color: C.urgentText, fontSize: 12 }}>{saleError}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => setShowSaleModal(false)} style={styles.cancelBtn}>
                  <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
                </Pressable>
                <Pressable onPress={handleCreateSale} disabled={savingSale} style={styles.saveBtn}>
                  <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                    {savingSale ? '...' : isTamil ? 'சேமி' : 'Save Sale'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Allocation Modal */}
      <Modal visible={showAllocModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>{isTamil ? 'பால் ஒதுக்கீடு' : 'Allocate Milk'}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  { id: 'household', label: isTamil ? 'வீடு' : 'Household' },
                  { id: 'calf_feeding', label: isTamil ? 'கன்று' : 'Calf Feeding' },
                  { id: 'wastage', label: isTamil ? 'வீணானது' : 'Wastage' },
                  { id: 'other', label: isTamil ? 'மற்றவை' : 'Other' },
                ] as const
              ).map((at) => (
                <Pressable
                  key={at.id}
                  onPress={() => setAllocType(at.id)}
                  style={[styles.chip, allocType === at.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, allocType === at.id && styles.chipTextActive]}>{at.label}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.input}
              value={allocQty}
              onChangeText={(t) => setAllocQty(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder={isTamil ? 'அளவு (L)' : 'Quantity (L)'}
            />
            <TextInput style={styles.input} value={allocNotes} onChangeText={setAllocNotes} placeholder={isTamil ? 'குறிப்புகள்' : 'Notes (optional)'} />
            {allocError ? <Text style={{ color: C.urgentText, fontSize: 12 }}>{allocError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setShowAllocModal(false)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={handleCreateAllocation} disabled={savingAlloc} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                  {savingAlloc ? '...' : isTamil ? 'சேமி' : 'Save'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Record Payment Modal */}
      <Modal visible={Boolean(payingSale)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>{isTamil ? 'நிலுவைத் தொகை பெறு' : 'Record Payment'}</Text>
            <Text style={styles.sub}>
              {payingSale?.buyerName} · {isTamil ? 'நிலுவை' : 'Pending'}: ₹{payingSale?.pendingAmountINR}
            </Text>
            <TextInput
              style={styles.input}
              value={payAmount}
              onChangeText={(t) => setPayAmount(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
            />
            {payError ? <Text style={{ color: C.urgentText, fontSize: 12 }}>{payError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setPayingSale(null)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={handleRecordPayment} disabled={savingPay} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>
                  {savingPay ? '...' : isTamil ? 'சேமி' : 'Save Payment'}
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: C.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: { width: '48.5%', borderRadius: 14, padding: 12, gap: 2 },
  statLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  statVal: { fontFamily: fontFamilies.displayBold, fontSize: 17, color: C.text },
  primaryBtn: { backgroundColor: C.action, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: '#FFF' },
  secondaryBtn: { backgroundColor: C.softGreen, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.forest },
  card: { borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 12, gap: 6 },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.text },
  amountText: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.action },
  payChip: { backgroundColor: C.softGreen, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  payChipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.forest },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center' },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10, marginHorizontal: 18 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.forest, borderColor: C.forest },
  chipText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },
  chipTextActive: { color: '#FFF' },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  saveBtn: { flex: 1, backgroundColor: C.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
