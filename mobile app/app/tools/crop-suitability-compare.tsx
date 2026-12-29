import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { ToolEmptyState, ToolPrimaryButton } from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import {
  type CropSuitabilityResult,
  formatSowingMonths,
  getSavedSuitabilityAssessments,
} from '../../services/cropSuitabilityService';

const FARM_BG_IMG = require('../../assets/images/crop-suitability/suitability-farm-background.webp');

const UI = {
  primary: '#164521',
  deepForest: '#142A10',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  softGreen: '#EDF6E5',
  softAmber: '#FFF3DA',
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

export default function CropSuitabilityCompareScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    assessmentJson?: string;
    selectedIds?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const initialAssessment = useMemo<CropSuitabilityResult | null>(() => {
    if (!params.assessmentJson) return null;
    try {
      return JSON.parse(params.assessmentJson) as CropSuitabilityResult;
    } catch {
      return null;
    }
  }, [params.assessmentJson]);

  const [assessment, setAssessment] = useState<CropSuitabilityResult | null>(
    initialAssessment
  );
  const [pickedIds, setPickedIds] = useState<string[]>(() => {
    if (params.selectedIds) {
      return params.selectedIds.split(',').filter(Boolean).slice(0, 3);
    }
    return initialAssessment?.recommendations.slice(0, 2).map((c) => c.cropId) || [];
  });

  useEffect(() => {
    if (initialAssessment || !session?.user?.id) return;
    getSavedSuitabilityAssessments(session.user.id).then((list) => {
      if (list[0]) {
        setAssessment(list[0]);
        setPickedIds(list[0].recommendations.slice(0, 2).map((c) => c.cropId));
      }
    });
  }, [initialAssessment, session?.user?.id]);

  const comparedCrops = useMemo(() => {
    if (!assessment) return [];
    const chosen = assessment.recommendations.filter((c) => pickedIds.includes(c.cropId));
    if (chosen.length >= 2) return chosen.slice(0, 3);
    return assessment.recommendations.slice(0, 3);
  }, [assessment, pickedIds]);

  const togglePick = (cropId: string) => {
    setPickedIds((prev) => {
      if (prev.includes(cropId)) {
        return prev.length > 2 ? prev.filter((id) => id !== cropId) : prev;
      }
      if (prev.length >= 3) return [...prev.slice(1), cropId];
      return [...prev, cropId];
    });
  };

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

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="csCmpFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#csCmpFade)" />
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
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பயிர்களை ஒப்பிடு' : 'Compare Crops'}
              </Text>
              <Text style={[styles.headerSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'மதிப்பீட்டு முடிவுகளின் ஒப்பீடு'
                  : 'Side-by-side assessment comparison'}
              </Text>
            </View>
          </View>

          {!assessment || assessment.recommendations.length < 2 ? (
            <View style={styles.emptyWrap}>
              <ToolEmptyState
                title={
                  isTamil
                    ? 'ஒப்பீட்டிற்கு மதிப்பீட்டு முடிவுகள் இல்லை'
                    : 'No assessment results to compare'
                }
                body={
                  isTamil
                    ? 'பயிர்களை ஒப்பிட முதலில் பயிர் பொருத்த மதிப்பீட்டை இயக்கவும்.'
                    : 'Run a crop suitability assessment first to compare two or three recommended crops.'
                }
              />
              <View style={styles.emptyCta}>
                <ToolPrimaryButton
                  label={
                    isTamil ? 'மதிப்பீட்டைத் தொடங்கு' : 'Start Suitability Assessment'
                  }
                  onPress={() => router.push('/tools/crop-suitability-assessment' as never)}
                />
              </View>
            </View>
          ) : (
            <>
              {/* Selector Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {assessment.recommendations.map((c) => {
                  const active = comparedCrops.some((x) => x.cropId === c.cropId);
                  return (
                    <Pressable
                      key={c.cropId}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => togglePick(c.cropId)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { fontFamily: fontSemi },
                          active && styles.chipTextActive,
                        ]}
                      >
                        {isTamil ? c.tamilName : c.englishName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Comparison Cards */}
              <View style={styles.colsWrap}>
                {comparedCrops.map((crop) => (
                  <View key={crop.cropId} style={styles.cmpCard}>
                    <Image
                      source={getCropImageSource(crop.cropId)}
                      style={styles.cmpThumb}
                      contentFit="cover"
                    />
                    <Text style={[styles.cmpName, { fontFamily: fontHeading }]}>
                      {isTamil ? crop.tamilName : crop.englishName}
                    </Text>

                    <View
                      style={[
                        styles.statusBadge,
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
                            ? 'பொருத்தம்'
                            : 'Suitable'
                          : isTamil
                            ? 'நிபந்தனை'
                            : 'Conditional'}
                      </Text>
                    </View>

                    <View style={styles.metricBlock}>
                      <Text style={[styles.metricLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'நீர் தேவை' : 'Water'}
                      </Text>
                      <Text style={[styles.metricVal, { fontFamily: fontBody }]}>
                        {crop.waterNeed}
                      </Text>
                    </View>

                    <View style={styles.metricBlock}>
                      <Text style={[styles.metricLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'காலம்' : 'Duration'}
                      </Text>
                      <Text style={[styles.metricVal, { fontFamily: fontBody }]}>
                        {`${crop.durationDays} ${isTamil ? 'நாள்' : 'Days'}`}
                      </Text>
                    </View>

                    <View style={styles.metricBlock}>
                      <Text style={[styles.metricLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'விதைப்பு மாதங்கள்' : 'Sowing'}
                      </Text>
                      <Text style={[styles.metricVal, { fontFamily: fontBody }]}>
                        {formatSowingMonths(crop.sowingMonths, isTamil)}
                      </Text>
                    </View>

                    <View style={styles.metricBlock}>
                      <Text style={[styles.metricLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'மண் / காரணங்கள்' : 'Soil & Fit'}
                      </Text>
                      <Text style={[styles.metricVal, { fontFamily: fontBody }]}>
                        {crop.reasons[0] || (isTamil ? 'பதிவு இல்லை' : 'Not recorded')}
                      </Text>
                    </View>

                    <View style={styles.metricBlock}>
                      <Text style={[styles.metricLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'வரம்புகள்' : 'Limitations'}
                      </Text>
                      <Text style={[styles.metricVal, { fontFamily: fontBody }]}>
                        {crop.limitingFactors[0] ||
                          (isTamil ? 'வரம்புகள் இல்லை' : 'None flagged')}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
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
  headerTextWrap: { flex: 1 },
  headerTitle: { fontSize: 19.5, color: UI.deepForest },
  headerSub: { fontSize: 12.5, color: UI.textSecondary },
  emptyWrap: { gap: 14 },
  emptyCta: { alignItems: 'center' },
  chipRow: { gap: 8, paddingBottom: 12 },
  chip: {
    backgroundColor: UI.card,
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: UI.primary, borderColor: UI.primary },
  chipText: { fontSize: 12.5, color: UI.textPrimary },
  chipTextActive: { color: '#FFFFFF' },
  colsWrap: { flexDirection: 'row', gap: 10 },
  cmpCard: {
    flex: 1,
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 10,
    gap: 8,
  },
  cmpThumb: { width: '100%', height: 78, borderRadius: 10, backgroundColor: UI.softGreen },
  cmpName: { fontSize: 14, color: UI.textPrimary },
  statusBadge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11 },
  metricBlock: { borderTopWidth: 1, borderTopColor: '#EFF3EF', paddingTop: 6, gap: 2 },
  metricLabel: { fontSize: 11, color: UI.textSecondary },
  metricVal: { fontSize: 12, color: UI.textPrimary, lineHeight: 16 },
});
