import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
  createSoilTest,
  fetchCultivations,
  type CultivationCycle,
} from '../../services/farmModulesService';

const SOURCES = [
  { key: 'lab_report', method: 'lab_standard', en: 'Lab Report', ta: 'ஆய்வக அறிக்கை' },
  { key: 'govt_soil_health_card', method: 'soil_health_card', en: 'Soil Health Card', ta: 'மண் வள அட்டை' },
  { key: 'field_kit', method: 'kit_colorimetric', en: 'Field Test Kit', ta: 'கள சோதனை கருவி' },
  { key: 'iot_sensor', method: 'iot_probe', en: 'Soil Sensor (IoT)', ta: 'மண் சென்சார் (IoT)' },
  { key: 'farmer_estimate', method: 'manual_estimate', en: 'Manual Entry', ta: 'கைமுறை பதிவு' },
] as const;

const NPK_UNITS = ['kg/ha', 'ppm', 'mg/kg'] as const;
const EC_UNITS = ['dS/m', 'mS/cm'] as const;

export default function AddSoilTestScreen() {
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
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [sourceIdx, setSourceIdx] = useState(0);
  const [sampleDate, setSampleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sampleLocation, setSampleLocation] = useState('');
  const [sampleDepthCm, setSampleDepthCm] = useState('');
  const [labName, setLabName] = useState('');
  const [npkUnit, setNpkUnit] = useState<(typeof NPK_UNITS)[number]>('kg/ha');
  const [ecUnit, setEcUnit] = useState<(typeof EC_UNITS)[number]>('dS/m');

  const [nitrogen, setNitrogen] = useState('');
  const [phosphorus, setPhosphorus] = useState('');
  const [potassium, setPotassium] = useState('');
  const [ph, setPh] = useState('');
  const [moisture, setMoisture] = useState('');
  const [organicCarbon, setOrganicCarbon] = useState('');
  const [ec, setEc] = useState('');

  const [showMicro, setShowMicro] = useState(false);
  const [zinc, setZinc] = useState('');
  const [boron, setBoron] = useState('');
  const [iron, setIron] = useState('');
  const [sulphur, setSulphur] = useState('');
  const [notes, setNotes] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) return;
    fetchCultivations(session, targetFarm.farmId).then((res) => {
      if (active && res.ok && res.data?.cycles) {
        setCycles(res.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting'));
      }
    });
    return () => {
      active = false;
    };
  }, [session?.user.id, targetFarm?.farmId]);

  const parseOpt = (raw: string, label: string, maxVal?: number): number | null | 'invalid' => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0 || (maxVal !== undefined && n > maxVal)) {
      setErrorMsg(
        isTamil ? `${label} சரியான மதிப்பாக இருக்க வேண்டும்.` : `Please enter a valid ${label}.`
      );
      return 'invalid';
    }
    return n;
  };

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(sampleDate.trim())) {
      setErrorMsg(
        isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid sample date (YYYY-MM-DD).'
      );
      return;
    }

    const nVal = parseOpt(nitrogen, 'Nitrogen');
    const pVal = parseOpt(phosphorus, 'Phosphorus');
    const kVal = parseOpt(potassium, 'Potassium');
    const phVal = parseOpt(ph, 'pH (0-14)', 14);
    const mVal = parseOpt(moisture, 'Moisture % (0-100)', 100);
    const ocVal = parseOpt(organicCarbon, 'Organic Carbon');
    const ecVal = parseOpt(ec, 'EC');
    const depthVal = parseOpt(sampleDepthCm, 'Sample Depth', 300);
    const znVal = parseOpt(zinc, 'Zinc');
    const bVal = parseOpt(boron, 'Boron');
    const feVal = parseOpt(iron, 'Iron');
    const sVal = parseOpt(sulphur, 'Sulphur');

    const allVals = [nVal, pVal, kVal, phVal, mVal, ocVal, ecVal, depthVal, znVal, bVal, feVal, sVal];
    if (allVals.includes('invalid')) return;

    const hasAnyMeasurement = [nVal, pVal, kVal, phVal, mVal, ocVal, ecVal, znVal, bVal, feVal, sVal].some(
      (v) => v !== null
    );
    if (!hasAnyMeasurement) {
      setErrorMsg(
        isTamil
          ? 'குறைந்தது ஒரு மண் அளவீட்டையாவது உள்ளிடவும்.'
          : 'Enter at least one soil measurement before saving.'
      );
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-soil-${targetFarm.farmId}-${Date.now()}`;
    }

    const chosenSource = SOURCES[sourceIdx] || SOURCES[0];
    const linkedCycle = cycles.find((c) => c.cycleId === selectedCycleId);

    setIsSaving(true);
    const res = await createSoilTest(session, targetFarm.farmId, {
      sampleDate: sampleDate.trim(),
      sampleLocation: sampleLocation.trim(),
      sampleDepthCm: depthVal,
      cycleId: linkedCycle?.cycleId || null,
      cropName: linkedCycle?.cropName || '',
      source: chosenSource.key,
      measurementMethod: chosenSource.method,
      labName: labName.trim(),
      npkUnit,
      ecUnit,
      nitrogenKgHa: nVal,
      phosphorusKgHa: pVal,
      potassiumKgHa: kVal,
      ph: phVal,
      moisturePercent: mVal,
      organicCarbon: ocVal,
      ec: ecVal,
      micronutrients: {
        zincPpm: znVal,
        boronPpm: bVal,
        ironPpm: feVal,
        sulphurPpm: sVal,
      },
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.message ||
          (isTamil ? 'மண் பரிசோதனையைச் சேமிக்க முடியவில்லை.' : 'Could not save soil test.')
      );
      return;
    }

    Alert.alert(
      isTamil ? 'மண் பரிசோதனை' : 'Soil Test Saved',
      res.pendingSync
        ? t.home.syncPending
        : isTamil
          ? 'மண் பரிசோதனை முடிவுகள் சேமிக்கப்பட்டன.'
          : 'Soil test record saved successfully.'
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
            {isTamil ? 'மண் பரிசோதனை சேர்க்க' : 'Add Soil Test'}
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

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'அளவீட்டு ஆதாரம்' : 'Measurement Source'}
          </Text>
          <View style={styles.pillRow}>
            {SOURCES.map((s, idx) => {
              const sel = sourceIdx === idx;
              return (
                <Pressable
                  key={s.key}
                  onPress={() => setSourceIdx(idx)}
                  style={[styles.pill, sel && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                    {isTamil ? s.ta : s.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'மாதிரி தேதி *' : 'Sample Date *'}</Text>
              <TextInput
                value={sampleDate}
                onChangeText={setSampleDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'ஆழம் (செ.மீ)' : 'Depth (cm)'}</Text>
              <TextInput
                value={sampleDepthCm}
                onChangeText={setSampleDepthCm}
                keyboardType="decimal-pad"
                placeholder="e.g. 15"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.label}>
            {isTamil ? 'மாதிரி இடம் / பகுதி (விருப்பம்)' : 'Sample Location (Optional)'}
          </Text>
          <TextInput
            value={sampleLocation}
            onChangeText={setSampleLocation}
            placeholder={isTamil ? 'எ.கா. கிழக்குப் பகுதி' : 'e.g., East field / Near borewell'}
            placeholderTextColor="#8B9887"
            style={styles.input}
          />

          <Text style={styles.label}>
            {isTamil ? 'ஆய்வகம் / கருவி பெயர் (விருப்பம்)' : 'Lab / Device Name (Optional)'}
          </Text>
          <TextInput
            value={labName}
            onChangeText={setLabName}
            placeholder={isTamil ? 'எ.கா. TNAU மண் ஆய்வகம்' : 'e.g., TNAU Soil Lab'}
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
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'முக்கிய ஊட்டச்சத்துக்கள் (NPK)' : 'Macronutrients (NPK)'}
            </Text>
            <View style={styles.unitSwitchRow}>
              {NPK_UNITS.map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setNpkUnit(u)}
                  style={[styles.unitChip, npkUnit === u && styles.unitChipActive]}
                >
                  <Text style={[styles.unitChipText, npkUnit === u && styles.unitChipTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Text style={styles.helperText}>
            {isTamil
              ? 'தெரியாத அளவீடுகளை காலியாக விடவும்; 0 என மாற்றப்படாது.'
              : 'Leave unmeasured fields blank — missing values stay unrecorded.'}
          </Text>

          <View style={styles.row3}>
            <View style={styles.col}>
              <Text style={styles.label}>N ({npkUnit})</Text>
              <TextInput
                value={nitrogen}
                onChangeText={setNitrogen}
                keyboardType="decimal-pad"
                placeholder="—"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>P ({npkUnit})</Text>
              <TextInput
                value={phosphorus}
                onChangeText={setPhosphorus}
                keyboardType="decimal-pad"
                placeholder="—"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>K ({npkUnit})</Text>
              <TextInput
                value={potassium}
                onChangeText={setPotassium}
                keyboardType="decimal-pad"
                placeholder="—"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'மண் பண்புகள்' : 'Soil Properties'}
          </Text>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'மண் pH' : 'Soil pH'}</Text>
              <TextInput
                value={ph}
                onChangeText={setPh}
                keyboardType="decimal-pad"
                placeholder="e.g. 6.8"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'ஈரப்பதம் (%)' : 'Moisture (%)'}</Text>
              <TextInput
                value={moisture}
                onChangeText={setMoisture}
                keyboardType="decimal-pad"
                placeholder="e.g. 32"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{isTamil ? 'அங்கக கரிமம் (%)' : 'Organic Carbon (%)'}</Text>
              <TextInput
                value={organicCarbon}
                onChangeText={setOrganicCarbon}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.65"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>EC ({ecUnit})</Text>
                <Pressable onPress={() => setEcUnit((u) => (u === 'dS/m' ? 'mS/cm' : 'dS/m'))}>
                  <Text style={styles.swapUnitText}>{isTamil ? 'அலகு மாற்று' : 'Switch'}</Text>
                </Pressable>
              </View>
              <TextInput
                value={ec}
                onChangeText={setEc}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.42"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Pressable onPress={() => setShowMicro((p) => !p)} style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'நுண்ணூட்டச்சத்துக்கள் (விருப்பம்)' : 'Micronutrients (Optional)'}
            </Text>
            <Text style={styles.swapUnitText}>{showMicro ? '▲' : '▼'}</Text>
          </Pressable>
          {showMicro ? (
            <View style={{ gap: 10, marginTop: 6 }}>
              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.label}>Zinc (ppm)</Text>
                  <TextInput value={zinc} onChangeText={setZinc} keyboardType="decimal-pad" placeholder="—" style={styles.input} />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Boron (ppm)</Text>
                  <TextInput value={boron} onChangeText={setBoron} keyboardType="decimal-pad" placeholder="—" style={styles.input} />
                </View>
              </View>
              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.label}>Iron (ppm)</Text>
                  <TextInput value={iron} onChangeText={setIron} keyboardType="decimal-pad" placeholder="—" style={styles.input} />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Sulphur (ppm)</Text>
                  <TextInput value={sulphur} onChangeText={setSulphur} keyboardType="decimal-pad" placeholder="—" style={styles.input} />
                </View>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (Optional)'}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            placeholder={isTamil ? 'ஆய்வகக் குறிப்புகள்...' : 'Any lab notes or field observations...'}
            placeholderTextColor="#8B9887"
            style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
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
              {isTamil ? 'மண் பரிசோதனையைச் சேமி' : 'Save Soil Test'}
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
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  helperText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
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
  row3: { flexDirection: 'row', gap: 8 },
  col: { flex: 1, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unitSwitchRow: { flexDirection: 'row', gap: 6 },
  unitChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#F2F5F0',
  },
  unitChipActive: { backgroundColor: '#164521' },
  unitChipText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#465742' },
  unitChipTextActive: { color: '#FFFFFF' },
  swapUnitText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
