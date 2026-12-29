import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  fetchCultivationDetail,
  recordHarvest,
  type CultivationCycle,
} from '../../services/farmModulesService';

const YIELD_UNITS = ['kg', 'quintal', 'ton', 'bags'] as const;
const QUALITY_OPTIONS = [
  { value: 'Grade A', en: 'Grade A', ta: 'தரம் A' },
  { value: 'Standard', en: 'Standard', ta: 'சாதாரணம்' },
  { value: 'Mixed', en: 'Mixed', ta: 'கலப்பு' },
] as const;

export default function RecordHarvestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string; cycleId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { activeFarm } = useFarm();

  const farmId = params.farmId || activeFarm?.farmId || '';
  const cycleId = params.cycleId || '';

  const [cycle, setCycle] = useState<CultivationCycle | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [yieldQty, setYieldQty] = useState('');
  const [yieldUnit, setYieldUnit] = useState<(typeof YIELD_UNITS)[number]>('kg');
  const [quality, setQuality] = useState<string>('Standard');
  const [soldQty, setSoldQty] = useState('');
  const [sellingPricePerUnit, setSellingPricePerUnit] = useState('');
  const [addToHarvestStock, setAddToHarvestStock] = useState(true);
  const [markCompleted, setMarkCompleted] = useState(false);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const idemKeyRef = useRef<string | null>(null);

  const loadCycle = useCallback(async () => {
    if (!session || !farmId || !cycleId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetchCultivationDetail(session, farmId, cycleId);
      if (res.ok && res.data?.cycle) {
        setCycle(res.data.cycle);
      }
    } finally {
      setIsLoading(false);
    }
  }, [cycleId, farmId, session?.user.id]);

  useEffect(() => {
    loadCycle();
  }, [loadCycle]);

  const computedRevenue = useMemo(() => {
    const sQty = Number(soldQty);
    const price = Number(sellingPricePerUnit);
    if (!Number.isFinite(sQty) || sQty <= 0 || !Number.isFinite(price) || price <= 0) {
      return null;
    }
    return Math.round(sQty * price * 100) / 100;
  }, [sellingPricePerUnit, soldQty]);

  const handleSave = async () => {
    if (!session || !farmId || !cycleId || isSaving) return;
    setErrorMsg(null);

    const parsedQty = Number(yieldQty);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setErrorMsg(
        isTamil ? 'சரியான அறுவடை அளவை உள்ளிடவும்.' : 'Please enter a valid harvested quantity.'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(harvestDate.trim())) {
      setErrorMsg(
        isTamil
          ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).'
          : 'Please enter a valid harvest date (YYYY-MM-DD).'
      );
      return;
    }

    const parsedSold = soldQty.trim() ? Number(soldQty) : 0;
    if (soldQty.trim() && (!Number.isFinite(parsedSold) || parsedSold < 0 || parsedSold > parsedQty)) {
      setErrorMsg(
        isTamil
          ? 'விற்கப்பட்ட அளவு அறுவடை அளவை விட அதிகமாக இருக்க முடியாது.'
          : 'Sold quantity cannot exceed harvested quantity.'
      );
      return;
    }

    const parsedPrice = sellingPricePerUnit.trim() ? Number(sellingPricePerUnit) : 0;
    if (sellingPricePerUnit.trim() && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setErrorMsg(
        isTamil ? 'சரியான விலையை உள்ளிடவும்.' : 'Please enter a valid selling price.'
      );
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-harvest-${cycleId}-${Date.now()}`;
    }

    setIsSaving(true);
    const res = await recordHarvest(session, farmId, cycleId, {
      harvestDate: harvestDate.trim(),
      yieldQty: parsedQty,
      yieldUnit,
      quality,
      soldQty: parsedSold,
      sellingPricePerUnit: parsedPrice,
      marketValueInr: computedRevenue ?? 0,
      addToHarvestStock,
      markCompleted,
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.message ||
          (isTamil ? 'அறுவடையைச் சேமிக்க முடியவில்லை.' : 'Could not record harvest. Please try again.')
      );
      return;
    }

    Alert.alert(
      isTamil ? 'அறுவடை பதிவு' : 'Harvest Recorded',
      res.pendingSync
        ? t.home.syncPending
        : markCompleted
          ? isTamil
            ? 'அறுவடை சேமிக்கப்பட்டு சாகுபடி முடிக்கப்பட்டது.'
            : 'Harvest recorded and cultivation marked as completed.'
          : isTamil
            ? 'அறுவடை வெற்றிகரமாகப் பதிவு செய்யப்பட்டது.'
            : 'Harvest recorded successfully.'
    );
    router.back();
  };

  if (!isAuthenticated) return null;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>← {t.common.back}</Text>
        </Pressable>
        <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'அறுவடை பதிவு' : 'Record Harvest'}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 32, 40) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color="#164521" />
          </View>
        ) : cycle ? (
          <View style={styles.cropBanner}>
            <Image
              source={getCropImageSource(cycle.cropName)}
              style={styles.cropBannerImg}
              contentFit="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.cropBannerName}>{cycle.cropName}</Text>
              <Text style={styles.cropBannerSub}>
                {cycle.variety ? `${cycle.variety} • ` : ''}
                {cycle.area ? `${cycle.area} ${cycle.areaUnit || 'acres'}` : ''}
              </Text>
            </View>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Harvest Date */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, isTamil && styles.tamilBold]}>
            {isTamil ? 'அறுவடை தேதி *' : 'Harvest Date *'}
          </Text>
          <TextInput
            value={harvestDate}
            onChangeText={setHarvestDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#8B9887"
            style={styles.input}
          />
        </View>

        {/* Quantity & Unit */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, isTamil && styles.tamilBold]}>
            {isTamil ? 'அறுவடை அளவு *' : 'Quantity Harvested *'}
          </Text>
          <TextInput
            value={yieldQty}
            onChangeText={setYieldQty}
            keyboardType="decimal-pad"
            placeholder={isTamil ? 'எ.கா. 250' : 'e.g., 250'}
            placeholderTextColor="#8B9887"
            style={styles.input}
          />
          <View style={styles.pillRow}>
            {YIELD_UNITS.map((u) => {
              const sel = yieldUnit === u;
              return (
                <Pressable
                  key={u}
                  onPress={() => setYieldUnit(u)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>{u}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Quality */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, isTamil && styles.tamilBold]}>
            {isTamil ? 'தரம் (விருப்பம்)' : 'Quality Grade (Optional)'}
          </Text>
          <View style={styles.pillRow}>
            {QUALITY_OPTIONS.map((q) => {
              const sel = quality === q.value;
              return (
                <Pressable
                  key={q.value}
                  onPress={() => setQuality(q.value)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                    {isTamil ? q.ta : q.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Optional Sales Section */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விற்பனை விவரம் (விருப்பம்)' : 'Sales Details (Optional)'}
          </Text>
          <Text style={styles.helperText}>
            {isTamil
              ? 'விற்பனை செய்த அளவு மற்றும் விலை உள்ளிடப்பட்டால் மட்டுமே வருமானம் கணக்கிடப்படும்.'
              : 'Revenue is calculated strictly from sold quantity × selling price.'}
          </Text>

          <View style={styles.row2}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.smallLabel}>
                {isTamil ? `விற்ற அளவு (${yieldUnit})` : `Sold Qty (${yieldUnit})`}
              </Text>
              <TextInput
                value={soldQty}
                onChangeText={setSoldQty}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.smallLabel}>
                {isTamil ? `விலை / ${yieldUnit} (₹)` : `Price / ${yieldUnit} (₹)`}
              </Text>
              <TextInput
                value={sellingPricePerUnit}
                onChangeText={setSellingPricePerUnit}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>

          {computedRevenue !== null ? (
            <View style={styles.revPreview}>
              <Text style={styles.revPreviewLabel}>
                {isTamil ? 'கணக்கிடப்பட்ட வருமானம்:' : 'Computed Revenue:'}
              </Text>
              <Text style={styles.revPreviewVal}>
                ₹{computedRevenue.toLocaleString('en-IN')}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Toggles */}
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>
                {isTamil ? 'அறுவடை இருப்பில் சேர்க்க' : 'Add to Harvest Stock'}
              </Text>
              <Text style={styles.switchSub}>
                {isTamil
                  ? 'விற்கப்படாத விளைபொருளை அறுவடை இருப்பில் பதிவு செய்கிறது.'
                  : 'Tracks harvested produce in your farm harvest stock.'}
              </Text>
            </View>
            <Switch
              value={addToHarvestStock}
              onValueChange={setAddToHarvestStock}
              trackColor={{ false: '#D0D7CE', true: '#164521' }}
            />
          </View>

          <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: '#EEF2EB', paddingTop: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>
                {isTamil ? 'சாகுபடியை முடித்து நிலத்தை விடுவிக்க' : 'Mark Cultivation as Completed'}
              </Text>
              <Text style={styles.switchSub}>
                {isTamil
                  ? 'பகுதி அறுவடை எனில் இதை அணைத்தே வைக்கவும்.'
                  : 'Leave off for partial harvests so land remains occupied.'}
              </Text>
            </View>
            <Switch
              value={markCompleted}
              onValueChange={setMarkCompleted}
              trackColor={{ false: '#D0D7CE', true: '#164521' }}
            />
          </View>
        </View>

        {/* Notes */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, isTamil && styles.tamilBold]}>
            {isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (Optional)'}
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            placeholder={isTamil ? 'அறுவடை குறிப்பு...' : 'Optional harvest notes...'}
            placeholderTextColor="#8B9887"
            style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
          />
        </View>

        <Pressable
          disabled={isSaving}
          onPress={handleSave}
          style={[styles.saveBtn, isSaving && { opacity: 0.65 }]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
              {isTamil ? 'அறுவடையைச் சேமி' : 'Save Harvest Record'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F3F7F0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  backBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  headerTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 14 },
  loadingCard: { padding: 24, alignItems: 'center' },
  cropBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F5F9F1',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D2',
    padding: 12,
  },
  cropBannerImg: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
  },
  cropBannerName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  cropBannerSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: '#FCECEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#B42318',
  },
  fieldGroup: { gap: 8 },
  label: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  smallLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#465742',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FFFFFF',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
  },
  pillActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  pillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#2B3E26',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  helperText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  row2: { flexDirection: 'row', gap: 10 },
  revPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  revPreviewLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#164521',
  },
  revPreviewVal: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#164521',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  switchSub: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    color: '#536052',
    marginTop: 2,
  },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
