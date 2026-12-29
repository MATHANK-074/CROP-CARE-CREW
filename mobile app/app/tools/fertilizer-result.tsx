import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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
import {
  ToolDisclaimer,
  ToolEmptyState,
  ToolPrimaryButton,
} from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import {
  type FarmingMethodMode,
  type FertilizerRecommendationResult,
  requestFertilizerRecommendation,
  saveFertilizerPlan,
} from '../../services/fertilizerRecommendationService';

const FARM_BG_IMG = require('../../assets/images/fertilizer/fertilizer-farm-background.webp');

const UI_COLORS = {
  primary: '#164521',
  deepGreen: '#142A10',
  actionGreen: '#08752B',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  border: '#E1E8E1',
  softGreen: '#E8F5DD',
  softAmber: '#FFF1D5',
  softBlue: '#E1F2F8',
  softRose: '#FDEAEA',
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

function ShareIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={18} cy={5} r={3} stroke={color} strokeWidth={1.9} />
      <Circle cx={6} cy={12} r={3} stroke={color} strokeWidth={1.9} />
      <Circle cx={18} cy={19} r={3} stroke={color} strokeWidth={1.9} />
      <Path
        d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function BookmarkIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CalendarIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={5} width={18} height={16} rx={2.5} stroke={color} strokeWidth={1.8} />
      <Path d="M8 3v4M16 3v4M3 10h18" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export default function FertilizerResultScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;

  const params = useLocalSearchParams<{ payload?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const initialResult = useMemo<FertilizerRecommendationResult | null>(() => {
    if (!params.payload) return null;
    try {
      return JSON.parse(params.payload) as FertilizerRecommendationResult;
    } catch {
      return null;
    }
  }, [params.payload]);

  const [result, setResult] = useState<FertilizerRecommendationResult | null>(initialResult);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const [showSources, setShowSources] = useState(false);

  const handleModeChange = async (nextMode: FarmingMethodMode) => {
    if (!result || nextMode === result.mode || switchingMode) return;
    if (!result.farmId) {
      setResult({ ...result, mode: nextMode });
      return;
    }
    setSwitchingMode(true);
    setSavedNotice(null);
    try {
      const updated = await requestFertilizerRecommendation({
        token: session?.token || null,
        farmId: result.farmId,
        farmName: result.farmName,
        cultivationId: result.cultivationId,
        cropId: result.cropId,
        cropName: result.cropName,
        growthStage: result.growthStage,
        cropAgeDays: result.cropAgeDays,
        areaText: result.areaText,
        mode: nextMode,
        soilSummary: result.soilSummary,
      });
      setResult(updated);
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleSavePlan = async () => {
    if (!result || !session?.user?.id) return;
    await saveFertilizerPlan(session.user.id, result);
    setSavedNotice(
      isTamil
        ? 'உரத் திட்டம் வரலாற்றில் சேமிக்கப்பட்டது.'
        : 'Fertilizer plan saved to your history.'
    );
  };

  const handleShare = async () => {
    if (!result) return;
    try {
      await Share.share({
        message: `${result.cropName} — ${result.mode}\n${
          result.educationalNote || result.message || ''
        }`,
      });
    } catch {
      // Ignore cancelled share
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
  const fontExtra = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_800ExtraBold';

  const cropHeroSource = result ? getCropImageSource(result.cropId) : getCropImageSource('tomato');

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fertResFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#fertResFade)" />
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
            {isTamil ? 'உரப் பரிந்துரை முடிவு' : 'Your Fertilizer Recommendation'}
          </Text>

          {result ? (
            <Pressable
              onPress={() => void handleShare()}
              style={styles.circleBtn}
              accessibilityLabel={isTamil ? 'பகிர்' : 'Share'}
            >
              <ShareIcon color={UI_COLORS.textPrimary} />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {!result ? (
            <>
              <ToolEmptyState
                title={isTamil ? 'பரிந்துரை முடிவு இல்லை' : 'Recommendation Not Found'}
                body={
                  isTamil
                    ? 'தயவுசெய்து மண் & பயிர் ஆய்விலிருந்து மீண்டும் முயற்சிக்கவும்.'
                    : 'Please start from the Soil & Crop Assessment screen.'
                }
                isTamil={isTamil}
              />
              <ToolPrimaryButton
                label={isTamil ? 'உரப் பரிந்துரைக்கு செல்' : 'Go to Fertilizer Dashboard'}
                onPress={() => router.replace('/tools/fertilizer-recommendation' as never)}
                isTamil={isTamil}
              />
            </>
          ) : (
            <>
              {/* Crop Hero */}
              <View style={styles.heroCard}>
                <Image source={cropHeroSource} style={styles.heroImage} contentFit="cover" />
                <View style={styles.heroGradientWrap} pointerEvents="none">
                  <Svg width="100%" height="100%" viewBox="0 0 400 155" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="fertCropGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <Stop offset="0%" stopColor="#142A10" stopOpacity="0.92" />
                        <Stop offset="56%" stopColor="#164521" stopOpacity="0.62" />
                        <Stop offset="100%" stopColor="#164521" stopOpacity="0.06" />
                      </LinearGradient>
                    </Defs>
                    <Rect x={0} y={0} width={400} height={155} fill="url(#fertCropGrad)" />
                  </Svg>
                </View>

                <View style={styles.heroOverlay}>
                  <Text style={[styles.heroCropName, { fontFamily: fontExtra }]} numberOfLines={1}>
                    {result.cropName}
                  </Text>
                  <View style={styles.heroMetaRow}>
                    {result.growthStage ? (
                      <View style={styles.heroPill}>
                        <Text style={[styles.heroPillText, { fontFamily: fontSemi }]}>
                          {result.growthStage}
                        </Text>
                      </View>
                    ) : null}
                    {result.cropAgeDays !== null && result.cropAgeDays !== undefined ? (
                      <View style={styles.heroPill}>
                        <Text style={[styles.heroPillText, { fontFamily: fontSemi }]}>
                          {isTamil ? `${result.cropAgeDays} நாட்கள்` : `${result.cropAgeDays} Days`}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {result.farmName ? (
                    <Text style={[styles.heroFarmText, { fontFamily: fontBody }]}>
                      {result.farmName}
                      {result.areaText ? ` · ${result.areaText}` : ''}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Farming Method Selector */}
              <View style={styles.methodRow}>
                {(
                  [
                    { id: 'ORGANIC', label: isTamil ? 'இயற்கை' : 'Organic' },
                    { id: 'CHEMICAL', label: isTamil ? 'ரசாயன' : 'Chemical' },
                    { id: 'INTEGRATED', label: isTamil ? 'ஒருங்கிணைந்த' : 'Integrated' },
                  ] as const
                ).map((tab) => {
                  const active = result.mode === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      onPress={() => void handleModeChange(tab.id)}
                      style={[
                        styles.methodPill,
                        active ? styles.methodPillActive : styles.methodPillIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.methodPillText,
                          { fontFamily: fontSemi },
                          active ? styles.methodPillTextActive : styles.methodPillTextIdle,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {switchingMode ? (
                <ActivityIndicator size="small" color={UI_COLORS.primary} />
              ) : null}

              {/* Recommendation Summary */}
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryTitle, { fontFamily: fontHeading }]}>
                  {result.planAvailable
                    ? isTamil
                      ? 'பரிந்துரைக்கப்பட்ட திட்டம்'
                      : 'Recommendation Summary'
                    : result.mode === 'ORGANIC'
                      ? isTamil
                        ? 'பொது இயற்கை உர வழிகாட்டல்'
                        : 'General Organic Guidance'
                      : isTamil
                        ? 'கணக்கீடு வரம்பு'
                        : 'Calculation Limitation'}
                </Text>
                <Text style={[styles.summaryBody, { fontFamily: fontBody }]}>
                  {result.educationalNote || result.message}
                </Text>
                {result.warnings.length > 0 ? (
                  <Text style={[styles.summaryWarn, { fontFamily: fontBody }]}>
                    {result.warnings[0]}
                  </Text>
                ) : null}
              </View>

              {/* Nutrient Requirement Cards (N, P2O5, K2O) */}
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                  {isTamil ? 'ஊட்டச்சத்து தேவை' : 'Nutrient Requirement'}
                </Text>
                <View style={styles.nutGrid}>
                  <View style={[styles.nutCard, { backgroundColor: UI_COLORS.softRose }]}>
                    <Text style={[styles.nutLabel, { fontFamily: fontSemi }]}>
                      {isTamil ? 'தழைச்சத்து (N)' : 'N'}
                    </Text>
                    <Text style={[styles.nutValue, { fontFamily: fontHeading }]}>
                      {result.nutrientRequirements?.numericSupported
                        ? result.nutrientRequirements.nText
                        : isTamil
                          ? 'கிடைக்கவில்லை'
                          : 'Unavailable'}
                    </Text>
                  </View>
                  <View style={[styles.nutCard, { backgroundColor: UI_COLORS.softAmber }]}>
                    <Text style={[styles.nutLabel, { fontFamily: fontSemi }]}>P₂O₅</Text>
                    <Text style={[styles.nutValue, { fontFamily: fontHeading }]}>
                      {result.nutrientRequirements?.numericSupported
                        ? result.nutrientRequirements.p2o5Text
                        : isTamil
                          ? 'கிடைக்கவில்லை'
                          : 'Unavailable'}
                    </Text>
                  </View>
                  <View style={[styles.nutCard, { backgroundColor: UI_COLORS.softBlue }]}>
                    <Text style={[styles.nutLabel, { fontFamily: fontSemi }]}>K₂O</Text>
                    <Text style={[styles.nutValue, { fontFamily: fontHeading }]}>
                      {result.nutrientRequirements?.numericSupported
                        ? result.nutrientRequirements.k2oText
                        : isTamil
                          ? 'கிடைக்கவில்லை'
                          : 'Unavailable'}
                    </Text>
                  </View>
                </View>
                {!result.nutrientRequirements?.numericSupported ? (
                  <Text style={[styles.basisNote, { fontFamily: fontBody }]}>
                    {isTamil
                      ? 'சரிபார்க்கப்பட்ட STCR சமன்பாடு மற்றும் ஆய்வக மண் பரிசோதனை இல்லாமல் அளவுகள் கணக்கிடப்படாது.'
                      : 'Calculation unavailable without a verified crop-soil STCR equation and laboratory soil test.'}
                  </Text>
                ) : null}
              </View>

              {/* Fertilizer Application Plan / Organic Inputs */}
              <View style={styles.card}>
                <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                  {isTamil ? 'உர இடும் திட்டம்' : 'Fertilizer Application Plan'}
                </Text>

                {result.organicInputs && result.organicInputs.length > 0 ? (
                  <View style={{ gap: 6 }}>
                    {result.organicInputs.map((inp, idx) => (
                      <Text key={idx} style={[styles.planLine, { fontFamily: fontBody }]}>
                        • {inp}
                      </Text>
                    ))}
                  </View>
                ) : result.stages && result.stages.length > 0 ? (
                  result.stages.map((st, idx) => (
                    <View key={idx} style={styles.timelineRow}>
                      <View style={styles.timelineDot} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.timelineStage, { fontFamily: fontHeading }]}>
                          {st.stage}
                        </Text>
                        <Text style={[styles.planLine, { fontFamily: fontBody }]}>
                          {st.fertilizerName} · {st.quantityText}
                        </Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.basisNote, { fontFamily: fontBody }]}>
                    {isTamil
                      ? 'பயிர்-நிலைக்கு ஏற்ப சரிபார்க்கப்பட்ட அளவு அட்டவணைகள் FR2 கட்டத்தில் இணைக்கப்படும்.'
                      : 'Verified stage-wise fertilizer quantities and schedules are not available for this pathway yet.'}
                  </Text>
                )}
              </View>

              {savedNotice ? (
                <View style={styles.noticeBanner}>
                  <Text style={[styles.noticeText, { fontFamily: fontSemi }]}>{savedNotice}</Text>
                </View>
              ) : null}
              {taskNotice ? (
                <View style={styles.noticeBanner}>
                  <Text style={[styles.noticeText, { fontFamily: fontSemi }]}>{taskNotice}</Text>
                </View>
              ) : null}

              {/* Bottom Actions */}
              <View style={[styles.bottomBtnRow, isNarrow && { flexDirection: 'column' }]}>
                <Pressable
                  onPress={() =>
                    setTaskNotice(
                      result.planAvailable
                        ? isTamil
                          ? 'பணி உருவாக்கம் அடுத்த கட்டத்தில் சேர்க்கப்படும்.'
                          : 'Task scheduling requires confirmed stage dates.'
                        : isTamil
                          ? 'உறுதிப்படுத்தப்பட்ட அளவு திட்டம் இல்லாததால் பணியாகச் சேர்க்க இயலாது.'
                          : 'Add to Tasks is disabled until a verified stage-wise plan is available.'
                    )
                  }
                  style={[
                    styles.bottomBtn,
                    !result.planAvailable && styles.bottomBtnMuted,
                  ]}
                >
                  <CalendarIcon color={UI_COLORS.textSecondary} />
                  <Text style={[styles.bottomBtnText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'பணியில் சேர்' : 'Add to Tasks'}
                  </Text>
                </Pressable>

                <Pressable onPress={() => void handleSavePlan()} style={styles.bottomBtn}>
                  <BookmarkIcon color={UI_COLORS.primary} />
                  <Text
                    style={[
                      styles.bottomBtnText,
                      { color: UI_COLORS.primary, fontFamily: fontSemi },
                    ]}
                  >
                    {isTamil ? 'திட்டத்தைச் சேமி' : 'Save Plan'}
                  </Text>
                </Pressable>

                <Pressable onPress={() => void handleShare()} style={styles.bottomBtn}>
                  <ShareIcon color={UI_COLORS.primary} />
                  <Text
                    style={[
                      styles.bottomBtnText,
                      { color: UI_COLORS.primary, fontFamily: fontSemi },
                    ]}
                  >
                    {isTamil ? 'பகிர்' : 'Share'}
                  </Text>
                </Pressable>
              </View>

              {/* Expandable Agricultural References */}
              {result.sources && result.sources.length > 0 ? (
                <View style={styles.refsCard}>
                  <Pressable
                    onPress={() => setShowSources((p) => !p)}
                    style={styles.refsHeader}
                  >
                    <Text style={[styles.refsTitle, { fontFamily: fontSemi }]}>
                      {isTamil
                        ? `வேளாண் ஆதாரங்கள் (${result.sources.length})`
                        : `Agricultural References (${result.sources.length})`}
                    </Text>
                    <Text style={[styles.refsTitle, { fontFamily: fontSemi }]}>
                      {showSources ? '▲' : '▼'}
                    </Text>
                  </Pressable>
                  {showSources
                    ? result.sources.map((src, idx) => (
                        <Pressable
                          key={idx}
                          onPress={() => {
                            if (src.startsWith('http')) void Linking.openURL(src);
                          }}
                        >
                          <Text style={[styles.refLink, { fontFamily: fontBody }]}>{src}</Text>
                        </Pressable>
                      ))
                    : null}
                </View>
              ) : null}

              <ToolDisclaimer
                text={
                  isTamil
                    ? 'பரிந்துரைக்கப்படாத ரசாயன உர அளவுகளைத் தன்னிச்சையாகப் பயன்படுத்த வேண்டாம். வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                    : 'KrishiGuard does not invent fertilizer dosages. Verify with your local Agricultural Officer before application.'
                }
                isTamil={isTamil}
              />
            </>
          )}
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
    fontSize: 17,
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

  heroCard: {
    height: 150,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: UI_COLORS.deepGreen,
    position: 'relative',
  },
  heroImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroGradientWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroOverlay: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    maxWidth: '68%',
    gap: 6,
  },
  heroCropName: { fontSize: 22, color: '#FFFFFF' },
  heroMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroPill: {
    backgroundColor: 'rgba(232, 245, 221, 0.92)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  heroPillText: { fontSize: 11, color: UI_COLORS.primary },
  heroFarmText: { fontSize: 12, color: 'rgba(255,255,255,0.9)' },

  methodRow: {
    flexDirection: 'row',
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  methodPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
  },
  methodPillActive: { backgroundColor: UI_COLORS.primary },
  methodPillIdle: { backgroundColor: 'transparent' },
  methodPillText: { fontSize: 12.5 },
  methodPillTextActive: { color: '#FFFFFF' },
  methodPillTextIdle: { color: UI_COLORS.primary },

  summaryCard: {
    backgroundColor: UI_COLORS.softAmber,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3DFB4',
    gap: 5,
  },
  summaryTitle: { fontSize: 14, color: '#7C4A03' },
  summaryBody: { fontSize: 13, color: UI_COLORS.textPrimary, lineHeight: 19 },
  summaryWarn: { fontSize: 12, color: '#7C4A03', lineHeight: 17 },

  sectionBlock: { gap: 8 },
  sectionHeading: { fontSize: 15, color: UI_COLORS.textPrimary },
  nutGrid: { flexDirection: 'row', gap: 8 },
  nutCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  nutLabel: { fontSize: 12, color: UI_COLORS.textSecondary, textAlign: 'center' },
  nutValue: { fontSize: 13.5, color: UI_COLORS.textPrimary, textAlign: 'center' },
  basisNote: { fontSize: 12, color: UI_COLORS.textSecondary, lineHeight: 17 },

  card: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
  planLine: { fontSize: 13, color: UI_COLORS.textPrimary, lineHeight: 19 },
  timelineRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: UI_COLORS.actionGreen,
    marginTop: 5,
  },
  timelineStage: { fontSize: 13.5, color: UI_COLORS.textPrimary },

  noticeBanner: {
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#C5DFB6',
  },
  noticeText: { fontSize: 12.5, color: UI_COLORS.primary },

  bottomBtnRow: { flexDirection: 'row', gap: 8 },
  bottomBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: UI_COLORS.card,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    minHeight: 48,
  },
  bottomBtnMuted: { opacity: 0.65 },
  bottomBtnText: { fontSize: 12.5, color: UI_COLORS.textSecondary },

  refsCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 6,
  },
  refsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  refsTitle: { fontSize: 13, color: UI_COLORS.primary },
  refLink: { fontSize: 12, color: UI_COLORS.primary, textDecorationLine: 'underline' },
});
