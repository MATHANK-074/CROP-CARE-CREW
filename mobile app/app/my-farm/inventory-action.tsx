import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { BackArrowIcon } from '../../components/inventory/InventoryIcons';
import {
  fetchCultivations,
  fetchInventory,
  moveInventoryStock,
  type CultivationCycle,
  type FarmInventoryItem,
} from '../../services/farmModulesService';

type ActionMode = 'stock_in' | 'usage' | 'sale' | 'personal_consumption' | 'loss_damage' | 'adjustment';

const MODE_TITLES: Record<ActionMode, { en: string; ta: string; ctaEn: string; ctaTa: string }> = {
  stock_in: { en: 'Stock In / Purchase', ta: 'கொள்முதல் / இருப்பு சேர்', ctaEn: 'Confirm Stock In', ctaTa: 'இருப்பில் சேர்' },
  usage: { en: 'Record Usage', ta: 'பயன்பாட்டைப் பதிவு செய்', ctaEn: 'Confirm Usage', ctaTa: 'பயன்பாட்டைக் கழி' },
  sale: { en: 'Record Sale', ta: 'விற்பனையைப் பதிவு செய்', ctaEn: 'Confirm Sale', ctaTa: 'விற்பனையைச் சேமி' },
  personal_consumption: { en: 'Personal Consumption', ta: 'வீட்டுப் பயன்பாடு', ctaEn: 'Record Consumption', ctaTa: 'பதிவு செய்' },
  loss_damage: { en: 'Loss or Damage', ta: 'சேதம் / இழப்பு', ctaEn: 'Record Loss', ctaTa: 'சேதத்தைப் பதிவு செய்' },
  adjustment: { en: 'Stock Adjustment', ta: 'இருப்பு திருத்தம்', ctaEn: 'Apply Adjustment', ctaTa: 'திருத்தத்தைச் சேமி' },
};

export default function InventoryActionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    farmId?: string;
    itemId?: string;
    mode?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const mode: ActionMode =
    params.mode === 'usage' ||
    params.mode === 'sale' ||
    params.mode === 'personal_consumption' ||
    params.mode === 'loss_damage' ||
    params.mode === 'adjustment'
      ? params.mode
      : 'stock_in';

  const [items, setItems] = useState<FarmInventoryItem[]>([]);
  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [selectedItemId, setSelectedItemId] = useState(params.itemId || '');
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [adjustmentDirection, setAdjustmentDirection] = useState<'increase' | 'decrease'>('increase');

  // Stock In fields
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [addToExpenses, setAddToExpenses] = useState(true);
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  // Sale fields
  const [sellingPricePerUnit, setSellingPricePerUnit] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'received' | 'pending'>('received');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');

  // Usage / common
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) {
      setIsLoading(false);
      return;
    }
    Promise.all([
      fetchInventory(session, targetFarm.farmId),
      fetchCultivations(session, targetFarm.farmId),
    ])
      .then(([invRes, cycRes]) => {
        if (!active) return;
        if (invRes.ok && invRes.data?.items) {
          let eligible = invRes.data.items;
          if (mode === 'usage') {
            eligible = eligible.filter((i) => i.category !== 'equipment' && i.category !== 'harvest_stock');
          } else if (mode === 'sale' || mode === 'personal_consumption' || mode === 'loss_damage') {
            eligible = eligible.filter((i) => i.category === 'harvest_stock');
          }
          setItems(eligible);
          setSelectedItemId((prev) =>
            prev && eligible.some((i) => i.itemId === prev) ? prev : eligible[0]?.itemId || ''
          );
        }
        if (cycRes.ok && cycRes.data?.cycles) {
          setCycles(cycRes.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting'));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, session?.user.id, targetFarm?.farmId]);

  const selectedItem = useMemo(
    () => items.find((i) => i.itemId === selectedItemId) || null,
    [items, selectedItemId]
  );

  const saleTotalPreview = useMemo(() => {
    const q = Number(quantity);
    const p = Number(sellingPricePerUnit);
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p < 0) return null;
    return Math.round(q * p * 100) / 100;
  }, [quantity, sellingPricePerUnit]);

  const handleSubmit = async () => {
    if (!session || !targetFarm || !selectedItem || isSaving) return;
    setErrorMsg(null);

    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setErrorMsg(isTamil ? 'சரியான அளவை உள்ளிடவும்.' : 'Enter a valid positive quantity.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setErrorMsg(isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }

    const isDeduction =
      mode === 'usage' ||
      mode === 'sale' ||
      mode === 'personal_consumption' ||
      mode === 'loss_damage' ||
      (mode === 'adjustment' && adjustmentDirection === 'decrease');

    if (isDeduction && qty > selectedItem.quantity + 1e-6) {
      setErrorMsg(
        isTamil
          ? `போதுமான இருப்பு இல்லை (${selectedItem.quantity} ${selectedItem.unit} மட்டுமே உள்ளது).`
          : `Quantity exceeds available stock (${selectedItem.quantity} ${selectedItem.unit}).`
      );
      return;
    }

    if (mode === 'sale') {
      const sp = Number(sellingPricePerUnit);
      if (!sellingPricePerUnit.trim() || !Number.isFinite(sp) || sp < 0) {
        setErrorMsg(isTamil ? 'விற்பனை விலையை உள்ளிடவும்.' : 'Enter a valid selling price per unit.');
        return;
      }
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-mv-${mode}-${selectedItem.itemId}-${Date.now()}`;
    }

    const linkedCrop = cycles.find((c) => c.cycleId === selectedCycleId);

    setIsSaving(true);
    const payload: Record<string, unknown> = {
      movementType: mode,
      quantity: qty,
      date: date.trim(),
      cycleId: linkedCrop?.cycleId || null,
      cropName: linkedCrop?.cropName || '',
      purpose: purpose.trim(),
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    };

    if (mode === 'stock_in') {
      payload.purchaseAmountInr = purchaseAmount.trim() ? Number(purchaseAmount) : null;
      payload.addToFarmExpenses =
        purchaseAmount.trim() && Number(purchaseAmount) > 0 ? addToExpenses : false;
      payload.supplierName = supplierName.trim();
      payload.supplierPhone = supplierPhone.trim();
      payload.batchNumber = batchNumber.trim();
      payload.expiryDate = expiryDate.trim() || null;
    } else if (mode === 'sale') {
      payload.sellingPricePerUnit = Number(sellingPricePerUnit);
      payload.paymentStatus = paymentStatus;
      payload.buyerName = buyerName.trim();
      payload.buyerPhone = buyerPhone.trim();
    } else if (mode === 'adjustment') {
      payload.adjustmentDirection = adjustmentDirection;
    }

    const res = await moveInventoryStock(session, targetFarm.farmId, selectedItem.itemId, payload);
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.status === 409
          ? isTamil
            ? 'போதுமான இருப்பு இல்லை.'
            : res.message || 'Insufficient stock for this operation.'
          : res.message || 'Could not update inventory.'
      );
      return;
    }

    Alert.alert(
      isTamil ? 'சரக்கு இயக்கம்' : 'Stock Updated',
      res.pendingSync
        ? isTamil
          ? 'இணையம் இணைந்ததும் தானாக ஒத்திசைக்கப்படும்.'
          : 'Saved offline — will sync automatically when online.'
        : isTamil
          ? 'இருப்பு வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது.'
          : 'Inventory movement recorded successfully.'
    );
    router.back();
  };

  if (!isAuthenticated) return null;
  const meta = MODE_TITLES[mode];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <BackArrowIcon size={18} color="#142A10" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isTamil ? meta.ta : meta.en}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color="#164521" />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>
            {isTamil ? 'பொருத்தமான பொருள் இல்லை' : 'No eligible stock items found'}
          </Text>
          <Text style={styles.emptySub}>
            {mode === 'sale' || mode === 'personal_consumption' || mode === 'loss_damage'
              ? isTamil
                ? 'அறுவடை இருப்பில் பொருட்கள் இல்லை. முதலில் அறுவடையைப் பதிவு செய்யவும்.'
                : 'Add harvest produce to stock from Crops & Harvest first.'
              : isTamil
                ? 'முதலில் சரக்கு இருப்பில் ஒரு பொருளைச் சேர்க்கவும்.'
                : 'Add an inventory item before recording movements.'}
          </Text>
          <Pressable
            onPress={() => router.replace(`/my-farm/add-inventory-item?farmId=${encodeURIComponent(targetFarm?.farmId || '')}` as never)}
            style={styles.saveBtn}
          >
            <Text style={styles.saveBtnText}>{isTamil ? '+ பொருள் சேர்க்க' : '+ Add Inventory Item'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 92, 104) }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.label}>{isTamil ? 'பொருளைத் தேர்ந்தெடு *' : 'Select Item *'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
                {items.map((it) => {
                  const sel = selectedItemId === it.itemId;
                  return (
                    <Pressable
                      key={it.itemId}
                      onPress={() => setSelectedItemId(it.itemId)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                        {it.name} ({it.quantity} {it.unit})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {selectedItem ? (
                <View style={styles.availBanner}>
                  <Text style={styles.availText}>
                    {isTamil ? 'கையிருப்பு: ' : 'Available: '}
                    {selectedItem.quantity} {selectedItem.unit}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.card}>
              {mode === 'adjustment' ? (
                <View style={styles.pillRow}>
                  {(['increase', 'decrease'] as const).map((dir) => (
                    <Pressable
                      key={dir}
                      onPress={() => setAdjustmentDirection(dir)}
                      style={[styles.pill, adjustmentDirection === dir && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, adjustmentDirection === dir && styles.pillTextActive]}>
                        {dir === 'increase' ? '+ Increase' : '- Decrease'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Text style={styles.label}>
                {isTamil
                  ? `அளவு (${selectedItem?.unit || ''}) *`
                  : `Quantity (${selectedItem?.unit || ''}) *`}
              </Text>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
                placeholder="e.g., 10"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />

              <Text style={styles.label}>{isTamil ? 'தேதி *' : 'Date *'}</Text>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>

            {mode === 'stock_in' ? (
              <View style={styles.card}>
                <Text style={styles.label}>
                  {isTamil ? 'கொள்முதல் தொகை ₹ (விருப்பம்)' : 'Purchase Amount ₹ (Optional)'}
                </Text>
                <TextInput
                  value={purchaseAmount}
                  onChangeText={setPurchaseAmount}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
                {purchaseAmount.trim() && Number(purchaseAmount) > 0 ? (
                  <View style={styles.switchRow}>
                    <Text style={styles.helperText}>
                      {isTamil ? 'பண்ணைச் செலவில் தானாகச் சேர்க்கவும்' : 'Record as Farm Expense'}
                    </Text>
                    <Switch
                      value={addToExpenses}
                      onValueChange={setAddToExpenses}
                      trackColor={{ false: '#D0D7CE', true: '#164521' }}
                    />
                  </View>
                ) : null}

                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'விற்பனையாளர்' : 'Supplier'}</Text>
                    <TextInput value={supplierName} onChangeText={setSupplierName} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'தொலைபேசி' : 'Phone'}</Text>
                    <TextInput value={supplierPhone} onChangeText={setSupplierPhone} keyboardType="phone-pad" placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                </View>

                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'தொகுப்பு எண்' : 'Batch No.'}</Text>
                    <TextInput value={batchNumber} onChangeText={setBatchNumber} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'காலாவதி தேதி' : 'Expiry (YYYY-MM-DD)'}</Text>
                    <TextInput value={expiryDate} onChangeText={setExpiryDate} placeholder="YYYY-MM-DD" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                </View>
              </View>
            ) : null}

            {mode === 'sale' ? (
              <View style={styles.card}>
                <Text style={styles.label}>
                  {isTamil
                    ? `விற்பனை விலை / ${selectedItem?.unit || 'unit'} (₹) *`
                    : `Selling Price per ${selectedItem?.unit || 'unit'} (₹) *`}
                </Text>
                <TextInput
                  value={sellingPricePerUnit}
                  onChangeText={setSellingPricePerUnit}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 45"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />

                {saleTotalPreview !== null ? (
                  <View style={styles.totalPreview}>
                    <Text style={styles.totalPreviewLbl}>
                      {isTamil ? 'மொத்த விற்பனைத் தொகை:' : 'Total Sale Amount:'}
                    </Text>
                    <Text style={styles.totalPreviewVal}>
                      ₹{saleTotalPreview.toLocaleString('en-IN')}
                    </Text>
                  </View>
                ) : null}

                <Text style={styles.label}>{isTamil ? 'பண நிலை' : 'Payment Status'}</Text>
                <View style={styles.pillRow}>
                  <Pressable
                    onPress={() => setPaymentStatus('received')}
                    style={[styles.pill, paymentStatus === 'received' && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, paymentStatus === 'received' && styles.pillTextActive]}>
                      {isTamil ? 'பணம் பெறப்பட்டது' : 'Payment Received'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPaymentStatus('pending')}
                    style={[styles.pill, paymentStatus === 'pending' && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, paymentStatus === 'pending' && styles.pillTextActive]}>
                      {isTamil ? 'நிலுவையில் உள்ளது' : 'Payment Pending'}
                    </Text>
                  </Pressable>
                </View>
                {paymentStatus === 'pending' ? (
                  <Text style={styles.pendingNote}>
                    {isTamil
                      ? 'நிலுவைத் தொகை பெற்ற வருமானமாக நிதிப் பதிவில் சேர்க்கப்படாது.'
                      : 'Pending payment will be tracked as receivable and not counted as received cash income.'}
                  </Text>
                ) : null}

                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'வாங்குபவர் பெயர்' : 'Buyer Name'}</Text>
                    <TextInput value={buyerName} onChangeText={setBuyerName} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'வாங்குபவர் எண்' : 'Buyer Phone'}</Text>
                    <TextInput value={buyerPhone} onChangeText={setBuyerPhone} keyboardType="phone-pad" placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                </View>
              </View>
            ) : null}

            {mode === 'usage' ? (
              <View style={styles.card}>
                <Text style={styles.label}>
                  {isTamil ? 'தொடர்புடைய பயிர் (விருப்பம்)' : 'Associated Crop (Optional)'}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
                  <Pressable
                    onPress={() => setSelectedCycleId('')}
                    style={[styles.pill, selectedCycleId === '' && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, selectedCycleId === '' && styles.pillTextActive]}>
                      {isTamil ? 'பொது பண்ணைப் பயன்பாடு' : 'General Farm Usage'}
                    </Text>
                  </Pressable>
                  {cycles.map((c) => (
                    <Pressable
                      key={c.cycleId}
                      onPress={() => setSelectedCycleId(c.cycleId)}
                      style={[styles.pill, selectedCycleId === c.cycleId && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, selectedCycleId === c.cycleId && styles.pillTextActive]}>
                        {c.cropName}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={styles.label}>{isTamil ? 'பயன்பாட்டு நோக்கம்' : 'Purpose / Activity'}</Text>
                <TextInput
                  value={purpose}
                  onChangeText={setPurpose}
                  placeholder="e.g., Basal dose, Seed sowing, Pest spray"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (Optional)'}</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={2}
                placeholder="Optional notes or reason..."
                placeholderTextColor="#8B9887"
                style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
              />
            </View>
          </ScrollView>

          <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom + 10, 14) }]}>
            <Pressable
              disabled={isSaving}
              onPress={handleSubmit}
              style={[styles.saveBtn, isSaving && { opacity: 0.65 }]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? meta.ctaTa : meta.ctaEn}
                </Text>
              )}
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9EFE5',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { padding: 24, gap: 12, alignItems: 'center' },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', textAlign: 'center' },
  content: { padding: 16, gap: 14 },
  errorBox: {
    backgroundColor: '#FCECEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#B42318' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 10,
  },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  helperText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#465742', flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FFFFFF',
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
    minHeight: 40,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  availBanner: {
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  availText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
  totalPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  totalPreviewLbl: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#164521' },
  totalPreviewVal: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#164521' },
  pendingNote: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#B87B00' },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E9EFE5',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 50,
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
