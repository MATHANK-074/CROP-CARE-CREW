import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ActiveFarmCropSelector } from '../../components/tools/ActiveFarmCropSelector';
import {
  ToolErrorState,
  ToolInputField,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  type FarmSoilSummary,
  type FarmingMethodMode,
  getLatestFarmSoilSummary,
  requestFertilizerRecommendation,
} from '../../services/fertilizerRecommendationService';

const FARM_BG_IMG = require('../../assets/images/fertilizer/fertilizer-farm-background.webp');

const UI_COLORS = {
  primary: '#164521',
  actionGreen: '#08752B',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  border: '#E1E8E1',
  softGreen: '#E8F5DD',
  softBlue: '#E1F2F8',
  softAmber: '#FFF1D5',
  softRose: '#FDEAEA',
  softPurple: '#F3ECFA',
};

function BackArrowIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function computeCropAgeDays(plantingDate?: string): number | null {
  if (!plantingDate) return null;
  const planted = new Date(plantingDate);
  if (Number.isNaN(planted.getTime())) return null;
  const diffDays = Math.floor((Date.now() - planted.getTime()) / 86400000);
  return diffDays >= 0 ? diffDays : null;
}

export default function FertilizerAssessmentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    farmId?: string;
    cultivationId?: string;
    cropId?: string;
    cropName?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    activeCrops,
    selectedCycleId,
    setSelectedCycleId,
    selectedCrop,
    isLoading: cropsLoading,
    error: cropsError,
    refresh: refreshCrops,
  } = useActiveFarmCrops();

  const initialMode: FarmingMethodMode =
    params.mode === 'ORGANIC' || params.mode === 'CHEMICAL' || params.mode === 'INTEGRATED'
      ? params.mode
      : 'INTEGRATED';

  const [mode, setMode] = useState<FarmingMethodMode>(initialMode);
  const [cultivationArea, setCultivationArea] = useState('');
  const [targetYield, setTargetYield] = useState('');
  const [soilSummary, setSoilSummary] = useState<FarmSoilSummary | null>(null);
  const [loadingSoil, setLoadingSoil] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (params.farmId && params.farmId !== activeFarmId) {
      selectFarm(params.farmId);
    }
  }, [activeFarmId, params.farmId, selectFarm]);

  useEffect(() => {
    if (params.cultivationId && activeCrops.some((c) => c.cycleId === params.cultivationId)) {
      setSelectedCycleId(params.cultivationId);
    }
  }, [activeCrops, params.cultivationId, setSelectedCycleId]);

  useEffect(() => {
    if (selectedCrop?.cycle?.area) {
      const unit = selectedCrop.cycle.areaUnit || 'acres';
      setCultivationArea(`${selectedCrop.cycle.area} ${unit}`);
    } else {
      setCultivationArea('');
    }
  }, [selectedCrop]);

  useEffect(() => {
    let mounted = true;
    const loadSoil = async () => {
      if (!session?.user?.id || !activeFarmId) {
        if (mounted) setSoilSummary(null);
        return;
      }
      setLoadingSoil(true);
      try {
        const summary = await getLatestFarmSoilSummary(
          session.token,
          session.user.id,
          activeFarmId
        );
        if (mounted) setSoilSummary(summary);
      } finally {
        if (mounted) setLoadingSoil(false);
      }
    };
    void loadSoil();
    return () => {
      mounted = false;
    };
  }, [activeFarmId, session?.token, session?.user?.id]);

  const handleGetRecommendation = async () => {
    if (!activeFarmId || !selectedCrop) {
      setErrMsg(
        isTamil
          ? 'முதலில் பண்ணை மற்றும் பயிரைத் தேர்வு செய்யவும்.'
          : 'Please select an active farm and cultivation crop first.'
      );
      return;
    }
    setSubmitting(true);
    setErrMsg(null);
    try {
      const parsedYield = targetYield.trim() ? Number(targetYield.trim()) : null;
      const ageDays = computeCropAgeDays(selectedCrop.plantingDate);
      const res = await requestFertilizerRecommendation({
        token: session?.token || null,
        farmId: activeFarmId,
        farmName: activeFarm?.name || '',
        cultivationId: selectedCrop.cycleId,
        cropId: selectedCrop.cropId,
        cropName: isTamil
          ? selectedCrop.cropNameTa || selectedCrop.cropName
          : selectedCrop.cropName,
        growthStage: selectedCrop.stageLabel,
        cropAgeDays: ageDays,
        areaText: cultivationArea || undefined,
        mode,
        targetYieldQHa: Number.isFinite(parsedYield) ? parsedYield : null,
        soilSummary,
      });

      router.push({
        pathname: '/tools/fertilizer-result',
        params: { payload: JSON.stringify(res) },
      } as never);
    } catch {
      setErrMsg(
        isTamil
          ? 'உரப் பரிந்துரையைப் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
          : 'Unable to fetch fertilizer recommendation. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/fertilizer-recommendation' as never);
    }
  };

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  const notRecorded = isTamil ? 'பதிவு இல்லை' : 'Not recorded';
  const soilCards = [
    {
      label: isTamil ? 'தழைச்சத்து (N)' : 'Nitrogen (N)',
      reading: soilSummary?.n,
      bg: UI_COLORS.softRose,
    },
    {
      label: isTamil ? 'மணிச்சத்து (P)' : 'Phosphorus (P)',
      reading: soilSummary?.p,
      bg: UI_COLORS.softAmber,
    },
    {
      label: isTamil ? 'சாம்பல் சத்து (K)' : 'Potassium (K)',
      reading: soilSummary?.k,
      bg: UI_COLORS.softGreen,
    },
    {
      label: isTamil ? 'மண் pH' : 'Soil pH',
      reading: soilSummary?.ph,
      bg: UI_COLORS.softGreen,
    },
    {
      label: isTamil ? 'மின் கடத்துத்திறன் (EC)' : 'EC',
      reading: soilSummary?.ec,
      bg: UI_COLORS.softBlue,
    },
    {
      label: isTamil ? 'கரிம கார்பன் (OC)' : 'Organic Carbon (OC)',
      reading: soilSummary?.oc,
      bg: UI_COLORS.softPurple,
    },
  ];

  const ageDays = computeCropAgeDays(selectedCrop?.plantingDate);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fertAssessFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#fertAssessFade)" />
          </Svg>
        </View>
      </View>

      {/* Header */}
      <View style={styles.headerOuter}>
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            style={styles.circleBtn}
            accessibilityLabel={isTamil ? 'பின் செல்' : 'Go back'}
          >
            <BackArrowIcon color={UI_COLORS.textPrimary} />
          </Pressable>

          <Text style={[styles.headerTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
            {isTamil ? 'மண் & பயிர் ஆய்வு' : 'Soil & Crop Assessment'}
          </Text>

          <View style={{ width: 40 }} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {/* 3-Step Progress Indicator */}
          <View style={styles.stepperCard}>
            <View style={styles.stepItem}>
              <View style={[styles.stepDot, styles.stepDotDone]}>
                <Text style={styles.stepNumDone}>✓</Text>
              </View>
              <Text style={[styles.stepLabel, { fontFamily: fontSemi }]} numberOfLines={1}>
                {isTamil ? 'பண்ணை & பயிர்' : 'Farm & Crop'}
              </Text>
            </View>
            <View style={styles.stepLineActive} />
            <View style={styles.stepItem}>
              <View style={[styles.stepDot, styles.stepDotActive]}>
                <Text style={styles.stepNumActive}>2</Text>
              </View>
              <Text
                style={[styles.stepLabel, styles.stepLabelActive, { fontFamily: fontHeading }]}
                numberOfLines={1}
              >
                {isTamil ? 'மண் ஆய்வு' : 'Soil Assessment'}
              </Text>
            </View>
            <View style={styles.stepLineIdle} />
            <View style={styles.stepItem}>
              <View style={styles.stepDot}>
                <Text style={styles.stepNumIdle}>3</Text>
              </View>
              <Text style={[styles.stepLabel, { fontFamily: fontBody }]} numberOfLines={1}>
                {isTamil ? 'பரிந்துரை' : 'Recommendation'}
              </Text>
            </View>
          </View>

          {/* Farm & Crop Selection */}
          <ActiveFarmCropSelector
            farms={farms}
            activeFarmId={activeFarmId}
            onSelectFarm={selectFarm}
            activeCrops={activeCrops}
            selectedCycleId={selectedCycleId}
            onSelectCrop={setSelectedCycleId}
            isLoading={cropsLoading}
            error={cropsError}
            onRetry={refreshCrops}
            isTamil={isTamil}
          />

          {/* Soil Test Results (3x2 Grid) */}
          <View style={styles.card}>
            <View style={styles.soilHeaderRow}>
              <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'மண் பரிசோதனை முடிவுகள்' : 'Soil Test Results'}
              </Text>
              <Pressable onPress={() => router.push('/tools/soil-health' as never)}>
                <Text style={[styles.soilActionLink, { fontFamily: fontSemi }]}>
                  {soilSummary?.hasSoilTest
                    ? isTamil
                      ? 'புதுப்பி →'
                      : 'Update →'
                    : isTamil
                      ? '+ மண் சோதனை சேர்'
                      : '+ Add Soil Test'}
                </Text>
              </Pressable>
            </View>

            {soilSummary?.hasSoilTest ? (
              <Text style={[styles.soilMetaLine, { fontFamily: fontBody }]}>
                {[
                  soilSummary.sampleDate
                    ? `${isTamil ? 'சோதனை தேதி: ' : 'Tested on: '}${new Date(
                        soilSummary.sampleDate
                      ).toLocaleDateString()}`
                    : null,
                  soilSummary.sourceLabel,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : (
              <Text style={[styles.soilMetaLine, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'இந்தப் பண்ணைக்கு மண் பரிசோதனை பதிவு இல்லை.'
                  : 'No soil test record found for this farm yet.'}
              </Text>
            )}

            {loadingSoil ? (
              <ActivityIndicator size="small" color={UI_COLORS.primary} />
            ) : (
              <View style={styles.soilGrid}>
                {soilCards.map((sc, idx) => {
                  const hasVal = sc.reading?.value !== null && sc.reading?.value !== undefined;
                  return (
                    <View key={idx} style={[styles.soilTile, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.soilTileLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                        {sc.label}
                      </Text>
                      <Text style={[styles.soilTileValue, { fontFamily: fontHeading }]}>
                        {hasVal ? `${sc.reading?.value}` : notRecorded}
                      </Text>
                      {hasVal && sc.reading?.unit ? (
                        <Text style={[styles.soilTileUnit, { fontFamily: fontBody }]}>
                          {sc.reading.unit}
                        </Text>
                      ) : null}
                      {sc.reading?.rating ? (
                        <Text style={[styles.soilTileRating, { fontFamily: fontSemi }]}>
                          ({sc.reading.rating})
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Additional Details */}
          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
              {isTamil ? 'கூடுதல் விவரங்கள்' : 'Additional Details'}
            </Text>

            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { fontFamily: fontBody }]}>
                {isTamil ? 'பயிர் வளர்ச்சி நிலை' : 'Crop Growth Stage'}
              </Text>
              <Text style={[styles.detailVal, { fontFamily: fontSemi }]}>
                {[
                  selectedCrop?.stageLabel || notRecorded,
                  ageDays !== null
                    ? isTamil
                      ? `${ageDays} நாட்கள்`
                      : `${ageDays} Days`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>

            <ToolInputField
              label={isTamil ? 'சாகுபடி பரப்பளவு' : 'Cultivation Area'}
              value={cultivationArea}
              onChangeText={setCultivationArea}
              placeholder={isTamil ? 'எ.கா. 1.5 ஏக்கர்' : 'e.g. 1.5 acres'}
              isTamil={isTamil}
            />

            <ToolSelectField
              label={isTamil ? 'விவசாய முறை' : 'Farming Method'}
              options={[
                { id: 'ORGANIC', label: isTamil ? 'இயற்கை' : 'Organic' },
                { id: 'CHEMICAL', label: isTamil ? 'ரசாயன' : 'Chemical' },
                { id: 'INTEGRATED', label: isTamil ? 'ஒருங்கிணைந்த' : 'Integrated' },
              ]}
              selected={mode}
              onSelect={(v) => setMode(v as FarmingMethodMode)}
              isTamil={isTamil}
            />

            <ToolInputField
              label={
                isTamil
                  ? 'இலக்கு மகசூல் (q/ha — விருப்பம்)'
                  : 'Target Yield (q/ha — optional)'
              }
              value={targetYield}
              onChangeText={setTargetYield}
              keyboardType="decimal-pad"
              placeholder={isTamil ? 'எ.கா. 250' : 'Optional'}
              isTamil={isTamil}
            />
          </View>

          {errMsg ? <ToolErrorState title={errMsg} body="" isTamil={isTamil} /> : null}

          <Pressable
            onPress={handleGetRecommendation}
            disabled={submitting || !selectedCrop}
            style={[
              styles.submitBtn,
              (submitting || !selectedCrop) && styles.submitBtnDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text style={[styles.submitBtnText, { fontFamily: fontHeading }]}>
                  {isTamil ? 'பரிந்துரையைப் பெறு' : 'Get Recommendation'}
                </Text>
                <ArrowRightIcon color="#FFFFFF" />
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI_COLORS.bg },
  bgLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bgFarmImage: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '58%' },
  bgFadeOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  headerOuter: { alignItems: 'center' },
  header: {
    width: '100%',
    maxWidth: 680,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: UI_COLORS.card,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17.5,
    color: UI_COLORS.textPrimary,
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 120,
    alignItems: 'center',
  },
  centeredContainer: { width: '100%', maxWidth: 680, gap: 13 },

  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  stepItem: { alignItems: 'center', gap: 4, maxWidth: 96 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E5EAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: UI_COLORS.actionGreen },
  stepDotActive: { backgroundColor: UI_COLORS.primary },
  stepNumDone: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  stepNumActive: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  stepNumIdle: { color: UI_COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  stepLabel: { fontSize: 11, color: UI_COLORS.textSecondary, textAlign: 'center' },
  stepLabelActive: { color: UI_COLORS.textPrimary },
  stepLineActive: { flex: 1, height: 2, backgroundColor: UI_COLORS.actionGreen, marginBottom: 14 },
  stepLineIdle: { flex: 1, height: 2, backgroundColor: '#DCE5DC', marginBottom: 14 },

  card: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
  soilHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { fontSize: 15, color: UI_COLORS.textPrimary },
  soilActionLink: { fontSize: 12.5, color: UI_COLORS.actionGreen },
  soilMetaLine: { fontSize: 12, color: UI_COLORS.textSecondary },

  soilGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  soilTile: {
    width: '31.5%',
    flexGrow: 1,
    minHeight: 86,
    borderRadius: 14,
    padding: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  soilTileLabel: { fontSize: 11, color: UI_COLORS.textSecondary, textAlign: 'center' },
  soilTileValue: { fontSize: 15, color: UI_COLORS.textPrimary, textAlign: 'center' },
  soilTileUnit: { fontSize: 10.5, color: UI_COLORS.textSecondary },
  soilTileRating: { fontSize: 10.5, color: UI_COLORS.primary },

  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EE',
    gap: 8,
  },
  detailLabel: { fontSize: 13, color: UI_COLORS.textSecondary },
  detailVal: { fontSize: 13, color: UI_COLORS.textPrimary, textAlign: 'right', flex: 1 },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: UI_COLORS.primary,
    borderRadius: 15,
    paddingVertical: 15,
    minHeight: 52,
  },
  submitBtnDisabled: { opacity: 0.55 },
  submitBtnText: { fontSize: 15, color: '#FFFFFF' },
});
