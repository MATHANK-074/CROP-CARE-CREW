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
  createIrrigationLog,
  fetchCultivations,
  fetchIrrigationLogs,
  updateIrrigationLog,
  type CultivationCycle,
} from '../../services/farmModulesService';
import { fetchFarmPreferences } from '../../services/farmPreferencesService';
import { cubicMetersToLiters } from '../../services/irrigationAdvisoryService';
import type { LandAreaUnit } from '../../types/plot';

const METHODS = [
  { key: 'drip', en: 'Drip', ta: 'சொட்டு நீர்' },
  { key: 'sprinkler', en: 'Sprinkler', ta: 'தெளிப்பு நீர்' },
  { key: 'surface', en: 'Surface / Flood', ta: 'வாய்க்கால் பாசனம்' },
  { key: 'manual', en: 'Manual', ta: 'கைமுறை' },
  { key: 'rain_dependent', en: 'Rainfed', ta: 'மானாவாரி' },
] as const;

const WATER_SOURCES = [
  { key: 'borewell', en: 'Borewell', ta: 'ஆழ்துளை கிணறு' },
  { key: 'open_well', en: 'Open Well', ta: 'திறந்த கிணறு' },
  { key: 'canal', en: 'Canal', ta: 'கால்வாய்' },
  { key: 'lake_tank', en: 'Lake / Tank', ta: 'ஏரி / குளம்' },
  { key: 'rainfed', en: 'Rainwater', ta: 'மழைநீர்' },
  { key: 'other', en: 'Other', ta: 'மற்றவை' },
] as const;

const AREA_UNITS: LandAreaUnit[] = ['acres', 'cents', 'hectares'];

export default function RecordIrrigationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string; cycleId?: string; logId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const isEditMode = Boolean(params.logId);

  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState(params.cycleId || '');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<string>(
    () => targetFarm?.waterResources?.irrigationMethods?.[0] || 'drip'
  );
  const [source, setSource] = useState<string>(
    () => targetFarm?.waterResources?.waterSources?.[0] || 'borewell'
  );
  const [irrigatedArea, setIrrigatedArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<LandAreaUnit>('acres');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const [waterQty, setWaterQty] = useState('');
  const [waterUnit, setWaterUnit] = useState<'liters' | 'm3'>('liters');
  const [flowRate, setFlowRate] = useState('');
  const [measurementType, setMeasurementType] = useState<'measured' | 'estimated'>('measured');
  const [costInr, setCostInr] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [notes, setNotes] = useState('');
  const prefsAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (isEditMode || !session || !targetFarm?.farmId) return;
    if (prefsAppliedRef.current === targetFarm.farmId) return;
    prefsAppliedRef.current = targetFarm.farmId;

    fetchFarmPreferences(session, targetFarm.farmId)
      .then((res) => {
        if (!active || !res.ok || !res.data) return;
        const irr = res.data.farmPreferences?.irrigationMethod;
        if (irr === 'drip' || irr === 'sprinkler') {
          setMethod(irr);
        } else if (irr === 'flood' || irr === 'furrow') {
          setMethod('surface');
        } else if (irr === 'rainfed') {
          setMethod('rain_dependent');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isEditMode, session, targetFarm?.farmId]);

  const [isLoadingEdit, setIsLoadingEdit] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) return;

    fetchCultivations(session, targetFarm.farmId).then((res) => {
      if (active && res.ok && res.data?.cycles) {
        const list = res.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting');
        setCycles(list);
      }
    });

    if (params.logId) {
      fetchIrrigationLogs(session, targetFarm.farmId)
        .then((res) => {
          if (!active) return;
          const found = res.data?.logs?.find((l) => l.logId === params.logId);
          if (found) {
            setSelectedCycleId(found.cycleId || '');
            setDate(found.date ? found.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
            setMethod(found.method || 'drip');
            setSource(found.source || 'borewell');
            if (found.irrigatedArea != null) setIrrigatedArea(String(found.irrigatedArea));
            if (found.irrigatedAreaUnit) setAreaUnit(found.irrigatedAreaUnit);
            if (found.durationMinutes != null) {
              setHours(String(Math.floor(found.durationMinutes / 60)));
              setMinutes(String(found.durationMinutes % 60));
            }
            if (found.waterVolumeLiters != null) {
              setWaterQty(String(found.waterVolumeLiters));
              setWaterUnit('liters');
            }
            if (found.measurementType === 'measured' || found.measurementType === 'estimated') {
              setMeasurementType(found.measurementType);
            }
            if (found.notes) setNotes(found.notes);
          }
        })
        .finally(() => {
          if (active) setIsLoadingEdit(false);
        });
    }

    return () => {
      active = false;
    };
  }, [params.logId, session?.user.id, targetFarm?.farmId]);

  const totalMinutes = useMemo(() => {
    const h = Number(hours) || 0;
    const m = Number(minutes) || 0;
    return Math.round(h * 60 + m);
  }, [hours, minutes]);

  const estimatedFromFlow = useMemo(() => {
    const fr = Number(flowRate);
    if (!Number.isFinite(fr) || fr <= 0 || totalMinutes <= 0) return null;
    return Math.round(fr * totalMinutes * 100) / 100;
  }, [flowRate, totalMinutes]);

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setErrorMsg(isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (date.trim() > todayStr) {
      setErrorMsg(
        isTamil ? 'எதிர்காலத் தேதியில் நீர்ப்பாசனத்தைப் பதிவு செய்ய முடியாது.' : 'Future irrigation dates are not allowed.'
      );
      return;
    }

    const parsedQty = waterQty.trim() ? Number(waterQty) : null;
    if (waterQty.trim() && (!Number.isFinite(parsedQty) || (parsedQty ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான நீர் அளவை உள்ளிடவும்.' : 'Enter a valid water quantity.');
      return;
    }

    const volumeLiters =
      parsedQty !== null
        ? waterUnit === 'm3'
          ? cubicMetersToLiters(parsedQty)
          : parsedQty
        : null;

    if (totalMinutes <= 0 && (volumeLiters === null || volumeLiters <= 0)) {
      setErrorMsg(
        isTamil
          ? 'நீர்ப்பாசன நேரம் அல்லது நீர் அளவை உள்ளிடவும்.'
          : 'Enter either irrigation duration or water quantity.'
      );
      return;
    }

    const parsedArea = irrigatedArea.trim() ? Number(irrigatedArea) : null;
    if (irrigatedArea.trim() && (!Number.isFinite(parsedArea) || (parsedArea ?? 0) <= 0)) {
      setErrorMsg(isTamil ? 'சரியான பரப்பளவை உள்ளிடவும்.' : 'Enter a valid irrigated area.');
      return;
    }

    const parsedCost = costInr.trim() ? Number(costInr) : null;
    if (costInr.trim() && (!Number.isFinite(parsedCost) || (parsedCost ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான செலவு தொகையை உள்ளிடவும்.' : 'Enter a valid cost.');
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-irrig-${targetFarm.farmId}-${Date.now()}`;
    }

    const linkedCycle = cycles.find((c) => c.cycleId === selectedCycleId);

    setIsSaving(true);
    const payload: Record<string, unknown> = {
      date: date.trim(),
      cycleId: linkedCycle?.cycleId || null,
      cropName: linkedCycle?.cropName || '',
      method,
      source,
      irrigatedArea: parsedArea,
      irrigatedAreaUnit: areaUnit,
      durationMinutes: totalMinutes > 0 ? totalMinutes : null,
      flowRateLitersPerMin: flowRate.trim() ? Number(flowRate) : null,
      waterVolumeLiters: volumeLiters,
      measurementType:
        volumeLiters !== null
          ? measurementType
          : estimatedFromFlow !== null
            ? 'estimated'
            : 'unrecorded',
      costInr: parsedCost,
      recordFinanceExpense: parsedCost !== null && parsedCost > 0 ? recordExpense : false,
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    };

    const res =
      isEditMode && params.logId
        ? await updateIrrigationLog(session, targetFarm.farmId, params.logId, payload)
        : await createIrrigationLog(session, targetFarm.farmId, payload);

    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.message ||
          (isTamil ? 'நீர்ப்பாசனப் பதிவைச் சேமிக்க முடியவில்லை.' : 'Could not save irrigation record.')
      );
      return;
    }

    Alert.alert(
      isTamil ? 'நீர்ப்பாசனம்' : 'Irrigation Saved',
      res.pendingSync
        ? t.home.syncPending
        : isEditMode
          ? isTamil
            ? 'நீர்ப்பாசனப் பதிவு புதுப்பிக்கப்பட்டது.'
            : 'Irrigation record updated.'
          : isTamil
            ? 'நீர்ப்பாசனப் பதிவு சேமிக்கப்பட்டது.'
            : 'Irrigation record saved successfully.'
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
            {isEditMode
              ? isTamil
                ? 'நீர்ப்பாசனப் பதிவைத் திருத்து'
                : 'Edit Irrigation Record'
              : isTamil
                ? 'நீர்ப்பாசனம் பதிவு செய்'
                : 'Record Irrigation'}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
      </View>

      {isLoadingEdit ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color="#164521" />
        </View>
      ) : (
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

          <View style={styles.card}>
            <Text style={styles.label}>{isTamil ? 'தேதி *' : 'Irrigation Date *'}</Text>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#8B9887"
              style={styles.input}
            />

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
                      {isTamil ? 'பொது (பண்ணை)' : 'Whole Farm'}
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

            <Text style={styles.label}>{isTamil ? 'நீர்ப்பாசன முறை' : 'Irrigation Method'}</Text>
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

            <Text style={styles.label}>{isTamil ? 'நீர் ஆதாரம்' : 'Water Source'}</Text>
            <View style={styles.pillRow}>
              {WATER_SOURCES.map((ws) => {
                const sel = source === ws.key;
                return (
                  <Pressable
                    key={ws.key}
                    onPress={() => setSource(ws.key)}
                    style={[styles.pill, sel && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                      {isTamil ? ws.ta : ws.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>{isTamil ? 'நீர்ப்பாசன நேரம்' : 'Duration (Hours & Minutes)'}</Text>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.smallLabel}>{isTamil ? 'மணி' : 'Hours'}</Text>
                <TextInput
                  value={hours}
                  onChangeText={setHours}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.smallLabel}>{isTamil ? 'நிமிடங்கள்' : 'Minutes'}</Text>
                <TextInput
                  value={minutes}
                  onChangeText={setMinutes}
                  keyboardType="number-pad"
                  placeholder="45"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>
              {isTamil ? 'நீர் அளவு (விருப்பம்)' : 'Water Quantity (Optional)'}
            </Text>
            <View style={styles.row2}>
              <TextInput
                value={waterQty}
                onChangeText={setWaterQty}
                keyboardType="decimal-pad"
                placeholder={isTamil ? 'பதிவு செய்யவில்லை எனில் காலியாக விடவும்' : 'Leave blank if unknown'}
                placeholderTextColor="#8B9887"
                style={[styles.input, { flex: 1.4 }]}
              />
              <View style={[styles.pillRow, { flex: 1 }]}>
                {(['liters', 'm3'] as const).map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => setWaterUnit(u)}
                    style={[styles.pill, waterUnit === u && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, waterUnit === u && styles.pillTextActive]}>
                      {u === 'm3' ? 'm³' : 'L'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {waterQty.trim() ? (
              <View style={styles.pillRow}>
                {(['measured', 'estimated'] as const).map((mt) => (
                  <Pressable
                    key={mt}
                    onPress={() => setMeasurementType(mt)}
                    style={[styles.pill, measurementType === mt && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, measurementType === mt && styles.pillTextActive]}>
                      {mt === 'measured'
                        ? isTamil
                          ? 'அளக்கப்பட்டது (மீட்டர்)'
                          : 'Measured (Meter)'
                        : isTamil
                          ? 'மதிப்பீடு'
                          : 'Estimated'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <>
                <Text style={styles.smallLabel}>
                  {isTamil ? 'அல்லது ஓட்ட வேகம் (லி/நிமிடம்)' : 'Or measured flow rate (L/min)'}
                </Text>
                <TextInput
                  value={flowRate}
                  onChangeText={setFlowRate}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 60"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
                {estimatedFromFlow !== null ? (
                  <Text style={styles.flowEstText}>
                    {isTamil ? 'மதிப்பிடப்பட்ட நீர் அளவு: ' : 'Estimated volume: '}
                    {estimatedFromFlow.toLocaleString('en-IN')} L (Estimated)
                  </Text>
                ) : null}
              </>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>
              {isTamil ? 'நீர்ப்பாசனம் செய்யப்பட்ட பரப்பளவு (விருப்பம்)' : 'Irrigated Area (Optional)'}
            </Text>
            <TextInput
              value={irrigatedArea}
              onChangeText={setIrrigatedArea}
              keyboardType="decimal-pad"
              placeholder="e.g. 0.5"
              placeholderTextColor="#8B9887"
              style={styles.input}
            />
            <View style={styles.pillRow}>
              {AREA_UNITS.map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setAreaUnit(u)}
                  style={[styles.pill, areaUnit === u && styles.pillActive]}
                >
                  <Text style={[styles.pillText, areaUnit === u && styles.pillTextActive]}>{u}</Text>
                </Pressable>
              ))}
            </View>

            {!isEditMode ? (
              <>
                <Text style={styles.label}>
                  {isTamil ? 'மின்சாரம் / டீசல் செலவு ₹ (விருப்பம்)' : 'Electricity / Diesel Cost ₹ (Optional)'}
                </Text>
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
                      {isTamil ? 'பண்ணைச் செலவில் சேர்க்கவும்' : 'Record as linked farm expense'}
                    </Text>
                    <Switch
                      value={recordExpense}
                      onValueChange={setRecordExpense}
                      trackColor={{ false: '#D0D7CE', true: '#164521' }}
                    />
                  </View>
                ) : null}
              </>
            ) : null}

            <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (Optional)'}</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
              placeholder={isTamil ? 'குறிப்பு...' : 'Optional irrigation notes...'}
              placeholderTextColor="#8B9887"
              style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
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
                {isEditMode
                  ? isTamil
                    ? 'மாற்றங்களைச் சேமி'
                    : 'Update Irrigation Record'
                  : isTamil
                    ? 'நீர்ப்பாசனத்தைச் சேமி'
                    : 'Save Irrigation Record'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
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
    backgroundColor: '#F3F7F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    minHeight: 40,
    justifyContent: 'center',
  },
  backText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  loadingWrap: { padding: 36, alignItems: 'center' },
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
  smallLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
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
    minHeight: 40,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  row2: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  col: { flex: 1, gap: 5 },
  flowEstText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#268BB8' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  switchLabel: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 50,
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});

