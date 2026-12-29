import React, { useMemo } from 'react';
import {
  Linking,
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
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ToolEmptyState } from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { useLanguage } from '../../hooks';
import {
  type CropRecommendationItem,
  type CropSuitabilityResult,
  formatSowingMonths,
} from '../../services/cropSuitabilityService';

const FARM_BG_IMG = require('../../assets/images/crop-suitability/suitability-farm-background.webp');

const UI = {
  primary: '#164521',
  deepForest: '#142A10',
  actionGreen: '#08752B',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  softGreen: '#EDF6E5',
  softAmber: '#FFF3DA',
  softRed: '#FDEAEA',
  neutralGrey: '#EFF2EF',
  border: '#E1E8E1',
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

export default function CropSuitabilityDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cropJson?: string;
    assessmentJson?: string;
  }>();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const crop = useMemo<CropRecommendationItem | null>(() => {
    if (!params.cropJson) return null;
    try {
      return JSON.parse(params.cropJson) as CropRecommendationItem;
    } catch {
      return null;
    }
  }, [params.cropJson]);

  const assessment = useMemo<CropSuitabilityResult | null>(() => {
    if (!params.assessmentJson) return null;
    try {
      return JSON.parse(params.assessmentJson) as CropSuitabilityResult;
    } catch {
      return null;
    }
  }, [params.assessmentJson]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/crop-suitability' as never);
    }
  };

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  const breakdown = useMemo(() => {
    if (!crop) return [];
    const hasSoilReason = crop.reasons.some(
      (r) => r.toLowerCase().includes('soil') || r.toLowerCase().includes('ph')
    );
    const hasSoilLimit = crop.limitingFactors.some((r) => r.toLowerCase().includes('ph'));
    const hasSeasonReason = crop.reasons.some((r) => r.toLowerCase().includes('sowing'));
    const hasSeasonLimit = crop.limitingFactors.some((r) =>
      r.toLowerCase().includes('sowing')
    );
    const hasZoneReason = crop.reasons.some((r) => r.toLowerCase().includes('zone'));

    const supported = isTamil ? 'பொருத்தம்' : 'Supported';
    const conditional = isTamil ? 'நிபந்தனை' : 'Conditional';
    const notAssessed = isTamil ? 'மதிப்பீடு இல்லை' : 'Not Assessed';

    return [
      {
        label: isTamil ? 'மண் பொருத்தம்' : 'Soil Compatibility',
        state: hasSoilLimit ? conditional : hasSoilReason ? supported : notAssessed,
        tone: hasSoilLimit ? 'amber' : hasSoilReason ? 'green' : 'grey',
      },
      {
        label: isTamil ? 'பருவப் பொருத்தம்' : 'Season Compatibility',
        state: hasSeasonLimit ? conditional : hasSeasonReason ? supported : notAssessed,
        tone: hasSeasonLimit ? 'amber' : hasSeasonReason ? 'green' : 'grey',
      },
      {
        label: isTamil ? 'நீர் பொருத்தம்' : 'Water Compatibility',
        state: assessment?.input?.waterAvailability ? supported : notAssessed,
        tone: assessment?.input?.waterAvailability ? 'green' : 'grey',
      },
      {
        label: isTamil ? 'மண்டல காலநிலை' : 'Agro-Climatic Zone',
        state: hasZoneReason ? supported : notAssessed,
        tone: hasZoneReason ? 'green' : 'grey',
      },
      {
        label: isTamil ? 'முந்தைய பயிர் சுழற்சி' : 'Previous Crop Rotation',
        state: notAssessed,
        tone: 'grey',
      },
    ] as const;
  }, [crop, assessment, isTamil]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="csDetFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#csDetFade)" />
          </Svg>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <Pressable onPress={handleBack} style={styles.backBtn}>
              <BackArrowIcon color={UI.deepForest} />
            </Pressable>
            <Text style={[styles.headerTitle, { fontFamily: fontHeading }]}>
              {isTamil ? 'பயிர் பொருத்த விவரங்கள்' : 'Crop Suitability Details'}
            </Text>
          </View>

          {!crop ? (
            <ToolEmptyState
              title={isTamil ? 'பயிர் விவரம் இல்லை' : 'Crop details unavailable'}
              body={
                isTamil
                  ? 'பரிந்துரை பட்டியலில் இருந்து ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.'
                  : 'Select a crop from the recommendations screen to view details.'
              }
            />
          ) : (
            <>
              {/* Overview Card */}
              <View style={styles.overviewCard}>
                <Image
                  source={getCropImageSource(crop.cropId)}
                  style={styles.cropHero}
                  contentFit="cover"
                />
                <View style={styles.overviewBody}>
                  <Text style={[styles.cropName, { fontFamily: fontHeading }]}>
                    {isTamil ? crop.tamilName : crop.englishName}
                  </Text>
                  <Text style={[styles.sciName, { fontFamily: fontBody }]}>
                    {crop.scientificName}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor:
                          crop.suitabilityCategory === 'SUITABLE'
                            ? UI.softGreen
                            : UI.softAmber,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          fontFamily: fontSemi,
                          color:
                            crop.suitabilityCategory === 'SUITABLE'
                              ? '#165B26'
                              : '#8A5600',
                        },
                      ]}
                    >
                      {crop.suitabilityCategory === 'SUITABLE'
                        ? isTamil
                          ? 'பொருத்தமானது'
                          : 'Suitable'
                        : isTamil
                          ? 'நிபந்தனையுடன் பொருத்தம்'
                          : 'Conditionally Suitable'}
                    </Text>
                  </View>
                  {crop.reasons.map((r, i) => (
                    <Text key={i} style={[styles.reasonLine, { fontFamily: fontBody }]}>
                      {`• ${r}`}
                    </Text>
                  ))}
                </View>
              </View>

              {/* Compatibility Breakdown */}
              <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பொருத்தப் பகுப்பாய்வு' : 'Compatibility Breakdown'}
              </Text>
              <View style={styles.card}>
                {breakdown.map((b) => (
                  <View key={b.label} style={styles.breakRow}>
                    <Text style={[styles.breakLabel, { fontFamily: fontSemi }]}>
                      {b.label}
                    </Text>
                    <View
                      style={[
                        styles.breakPill,
                        {
                          backgroundColor:
                            b.tone === 'green'
                              ? UI.softGreen
                              : b.tone === 'amber'
                                ? UI.softAmber
                                : UI.neutralGrey,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.breakPillText,
                          {
                            fontFamily: fontSemi,
                            color:
                              b.tone === 'green'
                                ? '#165B26'
                                : b.tone === 'amber'
                                  ? '#8A5600'
                                  : '#4B564B',
                          },
                        ]}
                      >
                        {b.state}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Cultivation Requirements */}
              <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'சாகுபடி தேவைகள்' : 'Cultivation Requirements'}
              </Text>
              <View style={styles.card}>
                <View style={styles.reqRow}>
                  <Text style={[styles.reqLabel, { fontFamily: fontSemi }]}>
                    {isTamil ? 'விதைப்புப் பருவம்' : 'Planting Window'}
                  </Text>
                  <Text style={[styles.reqValue, { fontFamily: fontBody }]}>
                    {formatSowingMonths(crop.sowingMonths, isTamil)}
                  </Text>
                </View>
                <View style={styles.reqRow}>
                  <Text style={[styles.reqLabel, { fontFamily: fontSemi }]}>
                    {isTamil ? 'நீர் தேவை' : 'Water Need'}
                  </Text>
                  <Text style={[styles.reqValue, { fontFamily: fontBody }]}>
                    {crop.waterNeed}
                  </Text>
                </View>
                <View style={styles.reqRow}>
                  <Text style={[styles.reqLabel, { fontFamily: fontSemi }]}>
                    {isTamil ? 'பயிர் காலம்' : 'Crop Duration'}
                  </Text>
                  <Text style={[styles.reqValue, { fontFamily: fontBody }]}>
                    {`${crop.durationDays} ${isTamil ? 'நாட்கள்' : 'Days'}`}
                  </Text>
                </View>
                {crop.sourceUrl ? (
                  <Pressable onPress={() => Linking.openURL(crop.sourceUrl!)}>
                    <Text style={[styles.sourceLink, { fontFamily: fontSemi }]}>
                      {isTamil ? 'TNAU Agritech ஆதாரம் →' : 'View TNAU Agritech Source →'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Risks & Considerations */}
              <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'கவனிக்க வேண்டியவை & வரம்புகள்' : 'Risks & Considerations'}
              </Text>
              <View style={styles.card}>
                {crop.limitingFactors.length > 0 ? (
                  crop.limitingFactors.map((lim, i) => (
                    <Text key={i} style={[styles.riskLine, { fontFamily: fontBody }]}>
                      {`• ${lim}`}
                    </Text>
                  ))
                ) : (
                  <Text style={[styles.reasonLine, { fontFamily: fontBody }]}>
                    {isTamil
                      ? 'பதிவு செய்யப்பட்ட அளவுகளில் கடுமையான வரம்புகள் எதுவுமில்லை.'
                      : 'No limiting constraints flagged from recorded parameters.'}
                  </Text>
                )}
                {assessment?.missingInformation?.length ? (
                  <Text style={[styles.missingLine, { fontFamily: fontBody }]}>
                    {isTamil
                      ? `விடுபட்ட தகவல்கள்: ${assessment.missingInformation.join(', ')}`
                      : `Missing assessment info: ${assessment.missingInformation.join(', ')}`}
                  </Text>
                ) : null}
              </View>

              {/* Bottom Actions */}
              <View style={styles.actionsWrap}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => router.push('/my-farm/crops' as never)}
                >
                  <Text style={[styles.secondaryBtnText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'பயிர் வழிகாட்டி' : 'View Crop Guide'}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/crop-suitability-compare' as never,
                      params: assessment
                        ? {
                            assessmentJson: JSON.stringify(assessment),
                            selectedIds: crop.cropId,
                          }
                        : {},
                    })
                  }
                >
                  <Text style={[styles.secondaryBtnText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'ஒப்பிடு' : 'Compare Crop'}
                  </Text>
                </Pressable>
              </View>
              <Pressable
                style={styles.primaryBtn}
                onPress={() =>
                  router.push({
                    pathname: '/my-farm/add-crop' as never,
                    params: {
                      farmId: assessment?.farmId || '',
                      cropId: crop.cropId,
                      area: assessment?.input?.proposedArea || '',
                      areaUnit: assessment?.input?.areaUnit || '',
                      sowingDate: assessment?.input?.sowingDate || '',
                    },
                  })
                }
              >
                <Text style={[styles.primaryBtnText, { fontFamily: fontHeading }]}>
                  {isTamil ? 'சாகுபடி திட்டமிடு' : 'Plan Cultivation'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  bgLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bgFarmImage: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%', opacity: 0.7 },
  bgFadeOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 120, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, paddingHorizontal: 16, paddingTop: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: UI.card,
    borderWidth: 1,
    borderColor: UI.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, fontSize: 19, color: UI.deepForest },
  overviewCard: {
    backgroundColor: UI.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UI.border,
    overflow: 'hidden',
    marginBottom: 14,
  },
  cropHero: { width: '100%', height: 150, backgroundColor: UI.softGreen },
  overviewBody: { padding: 14, gap: 6 },
  cropName: { fontSize: 19, color: UI.textPrimary },
  sciName: { fontSize: 12.5, color: UI.textSecondary, fontStyle: 'italic' },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginVertical: 2,
  },
  statusText: { fontSize: 12 },
  reasonLine: { fontSize: 13, color: UI.textPrimary, lineHeight: 19 },
  sectionTitle: { fontSize: 15.5, color: UI.textPrimary, marginBottom: 8, marginTop: 4 },
  card: {
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 13,
    gap: 10,
    marginBottom: 12,
  },
  breakRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  breakLabel: { fontSize: 13, color: UI.textPrimary },
  breakPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  breakPillText: { fontSize: 11.5 },
  reqRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  reqLabel: { fontSize: 13, color: UI.textSecondary },
  reqValue: { fontSize: 13, color: UI.textPrimary, flex: 1, textAlign: 'right' },
  sourceLink: { fontSize: 13, color: UI.actionGreen, marginTop: 2 },
  riskLine: { fontSize: 13, color: '#8A5600', lineHeight: 19 },
  missingLine: { fontSize: 12, color: UI.textSecondary },
  actionsWrap: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: UI.card,
    borderWidth: 1.5,
    borderColor: UI.primary,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, color: UI.primary },
  primaryBtn: {
    marginTop: 10,
    backgroundColor: UI.primary,
    borderRadius: 14,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, color: '#FFFFFF' },
});
