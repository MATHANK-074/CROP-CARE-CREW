import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ActiveFarmCropSelector } from '../../components/tools/ActiveFarmCropSelector';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolDisclaimer,
  ToolEmptyState,
  ToolErrorState,
  ToolInputField,
  ToolLoadingState,
  ToolOfflineNotice,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  analyzeSoilHealth,
  listFarmSoilTests,
  syncPendingSoilMutations,
} from '../../services/soilHealthService';
import type { SoilInputMode, SoilTestInput } from '../../types/soilHealth';

const parseOpt = (val: string): number | null => {
  const t = val.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

export default function SoilHealthScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const token = session?.token || null;
  const userId = session?.user?.id || 'guest';

  const {
    farms,
    activeFarmId,
    selectFarm,
    activeCrops,
    selectedCycleId,
    setSelectedCycleId,
    selectedCrop,
    isLoading: cropsLoading,
    error: cropsError,
    isFromCache,
    refresh: refreshCrops,
  } = useActiveFarmCrops();

  const [mode, setMode] = useState<SoilInputMode>('manual_entry');
  const [existingTests, setExistingTests] = useState<SoilTestInput[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [loadingTests, setLoadingTests] = useState(false);

  // Manual entry 12 SHC parameters + metadata
  const [sampleLocation, setSampleLocation] = useState('');
  const [sampleDepthCm, setSampleDepthCm] = useState('15');
  const [soilTexture, setSoilTexture] = useState('red');
  const [ecUnit, setEcUnit] = useState<'dS/m' | 'mS/cm'>('dS/m');
  const [npkUnit, setNpkUnit] = useState<'kg/ha' | 'ppm' | 'mg/kg'>('kg/ha');

  const [ph, setPh] = useState('');
  const [ec, setEc] = useState('');
  const [oc, setOc] = useState('');
  const [nVal, setNVal] = useState('');
  const [pVal, setPVal] = useState('');
  const [kVal, setKVal] = useState('');

  const [showMicro, setShowMicro] = useState(false);
  const [sVal, setSVal] = useState('');
  const [znVal, setZnVal] = useState('');
  const [bVal, setBVal] = useState('');
  const [feVal, setFeVal] = useState('');
  const [mnVal, setMnVal] = useState('');
  const [cuVal, setCuVal] = useState('');

  const [labName, setLabName] = useState('');
  const [shcNumber, setShcNumber] = useState('');
  const [labRx, setLabRx] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const farmId = activeFarmId || farms[0]?.farmId || '';

  useEffect(() => {
    if (token && userId) {
      syncPendingSoilMutations(token, userId).catch(() => {});
    }
  }, [token, userId]);

  useEffect(() => {
    if (!farmId) return;
    let active = true;
    setLoadingTests(true);
    listFarmSoilTests(token, userId, farmId)
      .then(({ tests }) => {
        if (!active) return;
        setExistingTests(tests);
        if (tests.length > 0 && !selectedTestId) {
          setSelectedTestId(tests[0].testId || '');
        }
      })
      .finally(() => {
        if (active) setLoadingTests(false);
      });
    return () => {
      active = false;
    };
  }, [farmId, token, userId, selectedTestId]);

  const handleAnalyze = async () => {
    if (!farmId) {
      setErrorMsg(isTamil ? 'முதலில் ஒரு பண்ணையைத் தேர்ந்தெடுக்கவும்.' : 'Please select a farm first.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const cropName = selectedCrop?.cropName || '';
      let input: SoilTestInput & { existingTestId?: string };

      if (mode === 'existing_test') {
        if (!selectedTestId) {
          setErrorMsg(isTamil ? 'பரிசோதனை அறிக்கையைத் தேர்ந்தெடுக்கவும்.' : 'Please select an existing soil test.');
          setSubmitting(false);
          return;
        }
        input = {
          farmId,
          existingTestId: selectedTestId,
          cropName,
          mode: 'soil_test',
        };
      } else if (mode === 'no_soil_test') {
        input = {
          farmId,
          cropName,
          mode: 'no_soil_test',
        };
      } else {
        const parsedValues = [ph, ec, oc, nVal, pVal, kVal, sVal, znVal, bVal, feVal, mnVal, cuVal].map(parseOpt);
        if (parsedValues.some((v) => v !== null && Number.isNaN(v))) {
          setErrorMsg(
            isTamil
              ? 'தயவுசெய்து அனைத்து உள்ளீடுகளிலும் சரியான எண்களை மட்டுமே உள்ளிடவும்.'
              : 'Please enter valid numbers for soil measurements.'
          );
          setSubmitting(false);
          return;
        }
        if (parsedValues.every((v) => v === null)) {
          setErrorMsg(
            isTamil
              ? 'குறைந்தது ஒரு மண் பரிசோதனை அளவையாவது உள்ளிடவும், அல்லது "மண் பரிசோதனை இல்லை" என்பதைத் தேர்ந்தெடுக்கவும்.'
              : 'Enter at least one soil parameter (partial reports are supported), or choose "No Soil Test".'
          );
          setSubmitting(false);
          return;
        }

        input = {
          farmId,
          cycleId: selectedCycleId || null,
          cropName,
          sampleLocation: sampleLocation.trim(),
          sampleDepthCm: parseOpt(sampleDepthCm),
          soilTexture,
          ecUnit,
          npkUnit,
          ph: parsedValues[0],
          ec: parsedValues[1],
          oc: parsedValues[2],
          n: parsedValues[3],
          p: parsedValues[4],
          k: parsedValues[5],
          s: parsedValues[6],
          zn: parsedValues[7],
          b: parsedValues[8],
          fe: parsedValues[9],
          mn: parsedValues[10],
          cu: parsedValues[11],
          labName: labName.trim(),
          soilHealthCardNumber: shcNumber.trim(),
          labFertilizerPrescription: labRx.trim(),
          notes: notes.trim(),
          mode: 'soil_test',
        };
      }

      const result = await analyzeSoilHealth({
        token,
        userId,
        input,
        language: isTamil ? 'ta' : 'en',
      });

      if (!result.ok || !result.advisory) {
        setErrorMsg(result.errorMessage || (isTamil ? 'மண் பகுப்பாய்வு தோல்வியடைந்தது.' : 'Soil analysis failed.'));
        setSubmitting(false);
        return;
      }

      router.push({
        pathname: '/tools/soil-health-result',
        params: {
          advisoryId: result.advisory.advisoryId,
          farmId,
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மண் வள ஆலோசனை' : 'Soil Health Advisory'}
        subtitle={
          isTamil
            ? 'அறிவியல் மண் பகுப்பாய்வு & மேம்பாட்டுத் திட்டம்'
            : 'Scientific soil interpretation & improvement engine'
        }
        fallbackRoute="/tools"
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {isFromCache ? (
          <ToolOfflineNotice
            title={isTamil ? 'ஆஃப்லைன் நிலை' : 'Offline Mode'}
            body={isTamil ? 'சேமிக்கப்பட்ட தரவு பயன்படுத்தப்படுகிறது.' : 'Using cached farm data. Changes will sync automatically when online.'}
            isTamil={isTamil}
          />
        ) : null}

        <View style={styles.quickNavRow}>
          <Pressable
            style={styles.quickNavChip}
            onPress={() => router.push({ pathname: '/tools/soil-health-history', params: { farmId } })}
          >
            <Text style={styles.quickNavText}>
              {isTamil ? 'வரலாறு & ஒப்பீடு' : 'History & Compare'}
            </Text>
          </Pressable>
          <Pressable
            style={styles.quickNavChip}
            onPress={() => router.push({ pathname: '/tools/soil-improvement-plan', params: { farmId } })}
          >
            <Text style={styles.quickNavText}>
              {isTamil ? 'மேம்பாட்டுத் திட்டங்கள்' : 'Improvement Plans'}
            </Text>
          </Pressable>
        </View>

        <ToolSectionCard
          title={isTamil ? 'பண்ணை & பயிர் தேர்வு' : 'Farm & Active Crop'}
          isTamil={isTamil}
        >
          <ActiveFarmCropSelector
            farms={farms}
            activeFarmId={activeFarmId}
            onSelectFarm={(id) => selectFarm(id)}
            activeCrops={activeCrops}
            selectedCycleId={selectedCycleId}
            onSelectCrop={(id) => setSelectedCycleId(id)}
            isLoading={cropsLoading}
            error={cropsError}
            onRetry={refreshCrops}
            isTamil={isTamil}
          />
        </ToolSectionCard>

        <ToolSectionCard
          title={isTamil ? 'உள்ளீட்டு முறையைத் தேர்ந்தெடுக்கவும்' : 'Choose Input Mode'}
          isTamil={isTamil}
        >
          <View style={styles.modeRow}>
            {[
              { id: 'manual_entry' as const, en: 'Enter Lab Values', ta: 'ஆய்வக அளவுகள்' },
              { id: 'existing_test' as const, en: 'Saved Lab Tests', ta: 'சேமித்த அறிக்கை' },
              { id: 'no_soil_test' as const, en: 'No Soil Test', ta: 'பரிசோதனை இல்லை' },
            ].map((item) => {
              const active = mode === item.id;
              return (
                <Pressable
                  key={item.id}
                  style={[styles.modePill, active && styles.modePillActive]}
                  onPress={() => {
                    setMode(item.id);
                    setErrorMsg(null);
                  }}
                >
                  <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                    {isTamil ? item.ta : item.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ToolSectionCard>

        {mode === 'existing_test' ? (
          <ToolSectionCard
            title={isTamil ? 'சேமிக்கப்பட்ட மண் பரிசோதனைகள்' : 'Existing Farm Soil Tests'}
            isTamil={isTamil}
          >
            {loadingTests ? (
              <ToolLoadingState message={isTamil ? 'ஏற்றுகிறது...' : 'Loading soil tests...'} />
            ) : existingTests.length === 0 ? (
              <ToolEmptyState
                title={isTamil ? 'சேமித்த பரிசோதனை இல்லை' : 'No Saved Soil Tests Yet'}
                body={
                  isTamil
                    ? 'இந்தப் பண்ணைக்கு முந்தைய மண் பரிசோதனை இல்லை. "ஆய்வக அளவுகள்" மூலம் புதியதைச் சேர்க்கலாம்.'
                    : 'No saved lab reports found for this farm. Switch to "Enter Lab Values" to record one.'
                }
                isTamil={isTamil}
              />
            ) : (
              existingTests.map((t) => {
                const tid = t.testId || '';
                const selected = selectedTestId === tid;
                return (
                  <Pressable
                    key={tid}
                    style={[styles.testOptionCard, selected && styles.testOptionCardActive]}
                    onPress={() => setSelectedTestId(tid)}
                  >
                    <Text style={styles.testOptionTitle}>
                      {t.sampleLocation || (isTamil ? 'பண்ணை மண் மாதிரி' : 'Farm Soil Sample')} •{' '}
                      {t.sampleDate ? String(t.sampleDate).slice(0, 10) : ''}
                    </Text>
                    <Text style={styles.testOptionMeta}>
                      pH: {t.ph ?? '—'} | EC: {t.ec ?? '—'} | N: {(t as unknown as { nitrogenKgHa?: number }).nitrogenKgHa ?? t.n ?? '—'} | P: {(t as unknown as { phosphorusKgHa?: number }).phosphorusKgHa ?? t.p ?? '—'} | K: {(t as unknown as { potassiumKgHa?: number }).potassiumKgHa ?? t.k ?? '—'}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </ToolSectionCard>
        ) : null}

        {mode === 'manual_entry' ? (
          <ToolSectionCard
            title={isTamil ? 'மண் வள அட்டை (12 அளவுருக்கள்)' : 'Soil Health Card Inputs (Partial Allowed)'}
            isTamil={isTamil}
          >
            <ToolInputField
              label={isTamil ? 'வயல் / பகுதி பெயர்' : 'Plot / Sample Location (optional)'}
              value={sampleLocation}
              onChangeText={setSampleLocation}
              placeholder={isTamil ? 'எ.கா. கிழக்கு வயல்' : 'e.g. East Plot'}
              isTamil={isTamil}
            />
            <ToolSelectField
              label={isTamil ? 'மண் வகை' : 'Soil Texture / Type'}
              options={[
                { id: 'red', label: isTamil ? 'செம்மண்' : 'Red Loam' },
                { id: 'black', label: isTamil ? 'கரிசல் மண்' : 'Black Clay' },
                { id: 'alluvial', label: isTamil ? 'வண்டல் மண்' : 'Alluvial' },
                { id: 'sandy', label: isTamil ? 'மணல் மண்' : 'Sandy' },
                { id: 'clay', label: isTamil ? 'களிமண்' : 'Clay' },
              ]}
              selected={soilTexture}
              onSelect={setSoilTexture}
              isTamil={isTamil}
            />
            <ToolSelectField
              label={isTamil ? 'NPK ஆய்வக அலகு' : 'NPK Lab Unit'}
              options={[
                { id: 'kg/ha', label: 'kg/ha' },
                { id: 'ppm', label: 'ppm' },
                { id: 'mg/kg', label: 'mg/kg' },
              ]}
              selected={npkUnit}
              onSelect={setNpkUnit}
              isTamil={isTamil}
            />

            <View style={styles.gridRow}>
              <View style={styles.gridCol}>
                <ToolInputField label="Soil pH (0–14)" value={ph} onChangeText={setPh} keyboardType="decimal-pad" placeholder="e.g. 6.8" isTamil={isTamil} />
              </View>
              <View style={styles.gridCol}>
                <ToolInputField label={`EC (${ecUnit})`} value={ec} onChangeText={setEc} keyboardType="decimal-pad" placeholder="e.g. 0.45" isTamil={isTamil} />
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={styles.gridCol}>
                <ToolInputField label={isTamil ? 'அங்கக கரிமம் (%)' : 'Organic Carbon (%)'} value={oc} onChangeText={setOc} keyboardType="decimal-pad" placeholder="e.g. 0.55" isTamil={isTamil} />
              </View>
              <View style={styles.gridCol}>
                <ToolInputField label={isTamil ? 'மாதிரி ஆழம் (cm)' : 'Depth (cm)'} value={sampleDepthCm} onChangeText={setSampleDepthCm} keyboardType="decimal-pad" placeholder="15" isTamil={isTamil} />
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={styles.gridCol}>
                <ToolInputField label={`N (${npkUnit})`} value={nVal} onChangeText={setNVal} keyboardType="decimal-pad" placeholder="e.g. 220" isTamil={isTamil} />
              </View>
              <View style={styles.gridCol}>
                <ToolInputField label={`P (${npkUnit})`} value={pVal} onChangeText={setPVal} keyboardType="decimal-pad" placeholder="e.g. 9.5" isTamil={isTamil} />
              </View>
              <View style={styles.gridCol}>
                <ToolInputField label={`K (${npkUnit})`} value={kVal} onChangeText={setKVal} keyboardType="decimal-pad" placeholder="e.g. 140" isTamil={isTamil} />
              </View>
            </View>

            <ToolSecondaryButton
              label={
                showMicro
                  ? isTamil ? 'நுண்ணூட்டங்களை மறை' : 'Hide Secondary & Micronutrients'
                  : isTamil ? '+ நுண்ணூட்டங்கள் (S, Zn, B, Fe, Mn, Cu)' : '+ Add Secondary & Micronutrients (S, Zn, B, Fe, Mn, Cu)'
              }
              onPress={() => setShowMicro((s) => !s)}
              isTamil={isTamil}
            />

            {showMicro ? (
              <View style={styles.microWrap}>
                <View style={styles.gridRow}>
                  <View style={styles.gridCol}>
                    <ToolInputField label="S (ppm)" value={sVal} onChangeText={setSVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                  <View style={styles.gridCol}>
                    <ToolInputField label="Zn (ppm)" value={znVal} onChangeText={setZnVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                  <View style={styles.gridCol}>
                    <ToolInputField label="B (ppm)" value={bVal} onChangeText={setBVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                </View>
                <View style={styles.gridRow}>
                  <View style={styles.gridCol}>
                    <ToolInputField label="Fe (ppm)" value={feVal} onChangeText={setFeVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                  <View style={styles.gridCol}>
                    <ToolInputField label="Mn (ppm)" value={mnVal} onChangeText={setMnVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                  <View style={styles.gridCol}>
                    <ToolInputField label="Cu (ppm)" value={cuVal} onChangeText={setCuVal} keyboardType="decimal-pad" placeholder="Optional" isTamil={isTamil} />
                  </View>
                </View>
              </View>
            ) : null}

            <ToolInputField
              label={isTamil ? 'ஆய்வக உரப் பரிந்துரை (விருப்பம்)' : 'Lab Soil Card Prescription (optional, preserved as-is)'}
              value={labRx}
              onChangeText={setLabRx}
              placeholder={isTamil ? 'ஆய்வக அட்டையில் உள்ள உர அளவு...' : 'Copy exact fertilizer note from your lab card...'}
              multiline
              isTamil={isTamil}
            />
            <ToolInputField
              label={isTamil ? 'ஆய்வகம் / SHC எண் (விருப்பம்)' : 'Lab Name / SHC Number (optional)'}
              value={labName}
              onChangeText={setLabName}
              placeholder="e.g. Erode Soil Testing Lab"
              isTamil={isTamil}
            />
          </ToolSectionCard>
        ) : null}

        {mode === 'no_soil_test' ? (
          <ToolSectionCard
            title={isTamil ? 'மண் பரிசோதனை இல்லாத வழிகாட்டி' : 'Soil Sampling & Official Testing Links'}
            isTamil={isTamil}
          >
            <ToolAvailabilityNotice
              title={isTamil ? 'மண் பரிசோதனை அவசியம்' : 'Lab Soil Test Recommended'}
              body={
                isTamil
                  ? 'மண் மாதிரி இல்லாமல் ஊட்டச்சத்து அளவுகளைக் கணிக்க முடியாது. கீழே உள்ள வழிகாட்டியைப் பெற்று அரசு மண் பரிசோதனை நிலையத்தில் பரிசோதிக்கவும்.'
                  : 'We never guess or fabricate NPK values without a soil test. Generate a step-by-step soil sampling guide and official Tamil Nadu / Govt of India portal links below.'
              }
              isTamil={isTamil}
            />
            <View style={styles.linkRow}>
              <Pressable style={styles.portalBtn} onPress={() => Linking.openURL('https://soilhealth.dac.gov.in/')}>
                <Text style={styles.portalBtnText}>Soil Health Card Portal</Text>
              </Pressable>
              <Pressable style={styles.portalBtn} onPress={() => Linking.openURL('https://tnagriculture.in/')}>
                <Text style={styles.portalBtnText}>Tamil Mannvalam (TN)</Text>
              </Pressable>
            </View>
          </ToolSectionCard>
        ) : null}

        {errorMsg ? <ToolErrorState title={errorMsg} body="" isTamil={isTamil} /> : null}

        <ToolPrimaryButton
          label={
            submitting
              ? isTamil ? 'பகுப்பாய்வு செய்கிறது...' : 'Analyzing Soil...'
              : mode === 'no_soil_test'
              ? isTamil ? 'மண் மாதிரி வழிகாட்டியைப் பெறுக' : 'Get Sampling & Soil Health Guide'
              : isTamil ? 'மண் வளத்தை பகுப்பாய்வு செய்க' : 'Analyze Soil & Get Advisory'
          }
          onPress={handleAnalyze}
          disabled={submitting}
          isTamil={isTamil}
        />

        <ToolDisclaimer
          text={
            isTamil
              ? 'இந்த ஆலோசனை TNAU, ICAR-STCR மற்றும் இந்திய அரசு மண் வள அட்டை (SHC) வழிகாட்டுதல்களின் அடிப்படையில் செயல்படுகிறது. அளவுகள் கணிக்கப்படாது.'
              : 'Powered by deterministic TNAU & Soil Health Card (SHC) rules. Missing parameters are never fabricated or zero-filled.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  quickNavRow: { flexDirection: 'row', gap: 10 },
  quickNavChip: {
    flex: 1,
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  quickNavText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: TOOLS_COLORS.dark,
  },
  modeRow: { flexDirection: 'row', gap: 8 },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: TOOLS_COLORS.dark,
    borderColor: TOOLS_COLORS.dark,
  },
  modePillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.textPrimary,
    textAlign: 'center',
  },
  modePillTextActive: { color: '#FFFFFF' },
  gridRow: { flexDirection: 'row', gap: 8 },
  gridCol: { flex: 1 },
  microWrap: { marginTop: 6, gap: 4 },
  testOptionCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  testOptionCardActive: {
    borderColor: TOOLS_COLORS.primary,
    backgroundColor: TOOLS_COLORS.lightGreen,
  },
  testOptionTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: TOOLS_COLORS.dark },
  testOptionMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary, marginTop: 4 },
  linkRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  portalBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.primary,
    alignItems: 'center',
  },
  portalBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: TOOLS_COLORS.primary },
});
