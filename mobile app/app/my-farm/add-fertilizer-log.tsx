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
import {
  createFertilizerLog,
  fetchCultivations,
  fetchInventory,
  type CultivationCycle,
  type FarmInventoryItem,
} from '../../services/farmModulesService';

const NUTRIENT_TYPES = [
  { key: 'organic', en: 'Organic', ta: 'இயற்கை' },
  { key: 'npk', en: 'NPK', ta: 'NPK' },
  { key: 'urea', en: 'Urea', ta: 'யூரியா' },
  { key: 'biofertilizer', en: 'Biofertilizer', ta: 'உயிர் உரம்' },
  { key: 'micronutrient', en: 'Micronutrient', ta: 'நுண்ணூட்டம்' },
  { key: 'other', en: 'Other', ta: 'மற்றவை' },
] as const;

const METHODS = [
  { key: 'basal', en: 'Basal', ta: 'அடியுரம்' },
  { key: 'top_dressing', en: 'Top Dressing', ta: 'மேலுரம்' },
  { key: 'foliar', en: 'Foliar Spray', ta: 'இலை வழி' },
  { key: 'fertigation', en: 'Fertigation', ta: 'நீர் வழி' },
] as const;

const UNITS = ['kg', 'liters', 'bags', 'quintal'] as const;

export default function AddFertilizerLogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [stockItems, setStockItems] = useState<FarmInventoryItem[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [productName, setProductName] = useState('');
  const [nutrientType, setNutrientType] = useState<string>('organic');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<(typeof UNITS)[number]>('kg');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [appliedArea, setAppliedArea] = useState('');
  const [method, setMethod] = useState<string>('basal');
  const [costInr, setCostInr] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [notes, setNotes] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) return;
    Promise.all([
      fetchCultivations(session, targetFarm.farmId),
      fetchInventory(session, targetFarm.farmId),
    ]).then(([cycRes, invRes]) => {
      if (!active) return;
      if (cycRes.ok && cycRes.data?.cycles) {
        setCycles(cycRes.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting'));
      }
      if (invRes.ok && invRes.data?.items) {
        setStockItems(
          invRes.data.items.filter(
            (i) => (i.category === 'fertilizer' || i.category === 'organic') && i.quantity > 0
          )
        );
      }
    });
    return () => {
      active = false;
    };
  }, [session?.user.id, targetFarm?.farmId]);

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    if (!productName.trim()) {
      setErrorMsg(isTamil ? 'உரத்தின் பெயரை உள்ளிடவும்.' : 'Please enter fertilizer or input name.');
      return;
    }

    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setErrorMsg(isTamil ? 'சரியான அளவை உள்ளிடவும்.' : 'Please enter a valid positive quantity.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setErrorMsg(isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }

    const parsedArea = appliedArea.trim() ? Number(appliedArea) : null;
    if (appliedArea.trim() && (!Number.isFinite(parsedArea) || (parsedArea ?? 0) <= 0)) {
      setErrorMsg(isTamil ? 'சரியான பரப்பளவை உள்ளிடவும்.' : 'Enter a valid applied area.');
      return;
    }

    const parsedCost = costInr.trim() ? Number(costInr) : null;
    if (costInr.trim() && (!Number.isFinite(parsedCost) || (parsedCost ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான செலவு தொகையை உள்ளிடவும்.' : 'Enter a valid cost amount.');
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-fert-${targetFarm.farmId}-${Date.now()}`;
    }

    const linkedCycle = cycles.find((c) => c.cycleId === selectedCycleId);

    setIsSaving(true);
    const res = await createFertilizerLog(session, targetFarm.farmId, {
      productName: productName.trim(),
      nutrientType,
      quantity: qty,
      unit,
      date: date.trim(),
      cycleId: linkedCycle?.cycleId || null,
      cropName: linkedCycle?.cropName || '',
      appliedArea: parsedArea,
      appliedAreaUnit: 'acres',
      applicationMethod: method,
      costInr: parsedCost,
      recordFinanceExpense:
        !selectedInvId && parsedCost !== null && parsedCost > 0 ? recordExpense : false,
      deductFromInventory: Boolean(selectedInvId),
      inventoryItemId: selectedInvId || null,
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'உரப் பதிவைச் சேமிக்க முடியவில்லை.' : 'Could not save fertilizer log.'));
      return;
    }

    Alert.alert(
      isTamil ? 'உரப் பயன்பாடு' : 'Fertilizer Log Saved',
      res.pendingSync
        ? t.home.syncPending
        : isTamil
          ? 'உரப் பயன்பாட்டுப் பதிவு சேமிக்கப்பட்டது.'
          : 'Fertilizer application log recorded.'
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
          <Text style={styles.backText}>← {t.common.back}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'உரப் பயன்பாடு சேர்க்க' : 'Add Fertilizer Log'}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 28, 36) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {stockItems.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.label}>
              {isTamil ? 'சரக்கு இருப்பில் இருந்து கழிக்கவும் (விருப்பம்)' : 'Deduct from Inventory (Optional)'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
              <Pressable
                onPress={() => setSelectedInvId('')}
                style={[styles.pill, selectedInvId === '' && styles.pillActive]}
              >
                <Text style={[styles.pillText, selectedInvId === '' && styles.pillTextActive]}>
                  {isTamil ? 'இல்லை' : 'None'}
                </Text>
              </Pressable>
              {stockItems.map((it) => {
                const sel = selectedInvId === it.itemId;
                return (
                  <Pressable
                    key={it.itemId}
                    onPress={() => {
                      setSelectedInvId(it.itemId);
                      setProductName(it.name);
                      if (it.category === 'organic') setNutrientType('organic');
                    }}
                    style={[styles.pill, sel && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                      {it.name} ({it.quantity} {it.unit})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.label}>{isTamil ? 'உரம் / இடுபொருள் பெயர் *' : 'Input / Fertilizer Name *'}</Text>
          <TextInput
            value={productName}
            onChangeText={setProductName}
            placeholder={isTamil ? 'எ.கா. மண்புழு உரம், யூரியா' : 'e.g., Vermicompost, Urea, DAP'}
            placeholderTextColor="#8B9887"
            style={styles.input}
          />

          <Text style={styles.label}>{isTamil ? 'வகை' : 'Input Type'}</Text>
          <View style={styles.pillRow}>
            {NUTRIENT_TYPES.map((nt) => {
              const sel = nutrientType === nt.key;
              return (
                <Pressable
                  key={nt.key}
                  onPress={() => setNutrientType(nt.key)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                    {isTamil ? nt.ta : nt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'அளவு & அலகு *' : 'Applied Quantity & Unit *'}</Text>
          <TextInput
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            placeholder="e.g., 25"
            placeholderTextColor="#8B9887"
            style={styles.input}
          />
          <View style={styles.pillRow}>
            {UNITS.map((u) => {
              const sel = unit === u;
              return (
                <Pressable
                  key={u}
                  onPress={() => setUnit(u)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>{u}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'தேதி *' : 'Date *'}</Text>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'பரப்பளவு (ஏக்கர்)' : 'Area (acres)'}</Text>
              <TextInput
                value={appliedArea}
                onChangeText={setAppliedArea}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.5"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.label}>{isTamil ? 'இடும் முறை' : 'Application Method'}</Text>
          <View style={styles.pillRow}>
            {METHODS.map((m) => {
              const sel = method === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setMethod(m.key)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                    {isTamil ? m.ta : m.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {cycles.length > 0 ? (
            <>
              <Text style={styles.label}>
                {isTamil ? 'தொடர்புடைய பயிர் (விருப்பம்)' : 'Associated Crop (Optional)'}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
                <Pressable
                  onPress={() => setSelectedCycleId('')}
                  style={[styles.pill, selectedCycleId === '' && styles.pillActive]}
                >
                  <Text style={[styles.pillText, selectedCycleId === '' && styles.pillTextActive]}>
                    {isTamil ? 'பொது' : 'General'}
                  </Text>
                </Pressable>
                {cycles.map((c) => {
                  const sel = selectedCycleId === c.cycleId;
                  return (
                    <Pressable
                      key={c.cycleId}
                      onPress={() => setSelectedCycleId(c.cycleId)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>{c.cropName}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{isTamil ? 'செலவு ₹ (விருப்பம்)' : 'Cost in ₹ (Optional)'}</Text>
          <TextInput
            value={costInr}
            onChangeText={setCostInr}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#8B9887"
            style={styles.input}
          />
          {costInr.trim() && Number(costInr) > 0 ? (
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                {isTamil ? 'பண்ணைச் செலவில் தானாகச் சேர்க்கவும்' : 'Record as linked farm expense'}
              </Text>
              <Switch
                value={recordExpense}
                onValueChange={setRecordExpense}
                trackColor={{ false: '#D0D7CE', true: '#164521' }}
              />
            </View>
          ) : null}
          <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (Optional)'}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
            placeholder={isTamil ? 'கூடுதல் குறிப்பு...' : 'Optional notes...'}
            placeholderTextColor="#8B9887"
            style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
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
              {isTamil ? 'உரப் பதிவைச் சேமி' : 'Save Fertilizer Log'}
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
    backgroundColor: '#F3F7F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
  },
  backText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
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
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 6 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLabel: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
