import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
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
import { CROP_CATALOGUE, getCropImageSource } from '../../data/cropCatalogue';
import { useLanguage } from '../../hooks';
import type {
  CropRecommendationItem,
  CropSuitabilityResult,
  SuitabilityCategory,
} from '../../services/cropSuitabilityService';

const RESULT_HERO_IMG = require('../../assets/images/crop-suitability/suitability-result-hero.webp');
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

type FilterKey = 'ALL' | SuitabilityCategory;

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
      <Path
        d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChevronRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13l4 4L19 7"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function getStatusStyle(cat: SuitabilityCategory) {
  if (cat === 'SUITABLE') {
    return {
      bg: UI.softGreen,
      border: '#B8DBB1',
      text: '#165B26',
    };
  }
  if (cat === 'CONDITIONALLY_SUITABLE') {
    return {
      bg: UI.softAmber,
      border: '#F0D395',
      text: '#8A5600',
    };
  }
  if (cat === 'NOT_SUITABLE') {
    return {
      bg: UI.softRed,
      border: '#F2B8B5',
      text: '#991B1B',
    };
  }
  return {
    bg: UI.neutralGrey,
    border: '#D5DCD5',
    text: '#4B564B',
  };
}

function getStatusLabel(cat: SuitabilityCategory, isTamil: boolean): string {
  if (cat === 'SUITABLE') return isTamil ? 'பொருத்தமானது' : 'Suitable';
  if (cat === 'CONDITIONALLY_SUITABLE') {
    return isTamil ? 'நிபந்தனையுடன் பொருத்தம்' : 'Conditionally Suitable';
  }
  if (cat === 'NOT_SUITABLE') return isTamil ? 'பொருத்தமற்றது' : 'Not Suitable';
  return isTamil ? 'போதுமான தரவு இல்லை' : 'Insufficient Data';
}

export default function CropSuitabilityResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ payload?: string }>();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const result = useMemo<CropSuitabilityResult | null>(() => {
    if (!params.payload) return null;
    try {
      return JSON.parse(params.payload) as CropSuitabilityResult;
    } catch {
      return null;
    }
  }, [params.payload]);

  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [whyOpen, setWhyOpen] = useState(false);
  const [actionHint, setActionHint] = useState<string | null>(null);

  const counts = useMemo(() => {
    const list = result?.recommendations || [];
    return {
      ALL: list.length,
      SUITABLE: list.filter((c) => c.suitabilityCategory === 'SUITABLE').length,
      CONDITIONALLY_SUITABLE: list.filter(
        (c) => c.suitabilityCategory === 'CONDITIONALLY_SUITABLE'
      ).length,
      NOT_SUITABLE: list.filter((c) => c.suitabilityCategory === 'NOT_SUITABLE').length,
      INSUFFICIENT_DATA: list.filter((c) => c.suitabilityCategory === 'INSUFFICIENT_DATA')
        .length,
    };
  }, [result]);

  const filteredCrops = useMemo(() => {
    const list = result?.recommendations || [];
    if (filter === 'ALL') return list;
    return list.filter((c) => c.suitabilityCategory === filter);
  }, [result, filter]);

  const toggleSelect = (cropId: string) => {
    setActionHint(null);
    setSelectedIds((prev) => {
      if (prev.includes(cropId)) return prev.filter((id) => id !== cropId);
      if (prev.length >= 3) return [...prev.slice(1), cropId];
      return [...prev, cropId];
    });
  };

  const handleOpenDetails = (crop: CropRecommendationItem) => {
    if (!result) return;
    router.push({
      pathname: '/tools/crop-suitability-details' as never,
      params: {
        cropJson: JSON.stringify(crop),
        assessmentJson: JSON.stringify(result),
      },
    });
  };

  const handleCompare = () => {
    if (!result) return;
    if (selectedIds.length < 2) {
      setActionHint(
        isTamil
          ? 'ஒப்பிட 2 அல்லது 3 பயிர்களைத் தேர்ந்தெடுக்கவும்.'
          : 'Select 2 or 3 crops using the checkboxes to compare.'
      );
      return;
    }
    router.push({
      pathname: '/tools/crop-suitability-compare' as never,
      params: {
        assessmentJson: JSON.stringify(result),
        selectedIds: selectedIds.join(','),
      },
    });
  };

  const handlePlanCultivation = () => {
    if (!result) return;
    if (selectedIds.length === 0) {
      setActionHint(
        isTamil
          ? 'சாகுபடித் திட்டமிட முதலில் ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.'
          : 'Select a crop first before opening cultivation planning.'
      );
      return;
    }
    const chosenId = selectedIds[0];
    const inCatalogue = CROP_CATALOGUE.some((c) => c.cropId === chosenId);
    if (!inCatalogue) {
      setActionHint(
        isTamil
          ? 'தேர்ந்தெடுத்த பயிர் சாகுபடிப் பட்டியலில் இல்லை.'
          : 'Selected crop is not currently available in the cultivation catalogue.'
      );
      return;
    }
    router.push({
      pathname: '/my-farm/add-crop' as never,
      params: {
        farmId: result.farmId,
        cropId: chosenId,
        area: result.input.proposedArea || '',
        areaUnit: result.input.areaUnit || '',
        sowingDate: result.input.sowingDate || '',
      },
    });
  };

  const handleShare = async () => {
    if (!result) return;
    const names = result.recommendations
      .map((c) => `${isTamil ? c.tamilName : c.englishName} (${c.suitabilityCategory})`)
      .join(', ');
    await Share.share({
      message: `${result.farmName} (${result.district || 'TN'}) — ${names}`,
    }).catch(() => {});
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
  const fontExtra = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_800ExtraBold';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="csResFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#csResFade)" />
          </Svg>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Pressable onPress={handleBack} style={styles.iconBtn}>
              <BackArrowIcon color={UI.deepForest} />
            </Pressable>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பரிந்துரைக்கப்படும் பயிர்கள்' : 'Recommended Crops'}
              </Text>
              <Text style={[styles.headerSub, { fontFamily: fontBody }]}>
                {result?.farmName || (isTamil ? 'பண்ணை மதிப்பீடு' : 'Farm Assessment')}
              </Text>
            </View>
            <Pressable onPress={handleShare} style={styles.iconBtn}>
              <ShareIcon color={UI.deepForest} />
            </Pressable>
          </View>

          {!result ? (
            <ToolEmptyState
              title={isTamil ? 'மதிப்பீட்டு முடிவுகள் இல்லை' : 'No assessment result found'}
              body={
                isTamil
                  ? 'பரிந்துரைகளைக் காண பயிர் பொருத்த மதிப்பீட்டை இயக்கவும்.'
                  : 'Run a crop suitability assessment to view recommended crops.'
              }
            />
          ) : (
            <>
              {/* Results Hero */}
              <View style={styles.heroCard}>
                <Image
                  source={RESULT_HERO_IMG}
                  style={styles.heroImage}
                  contentFit="cover"
                />
                <View style={styles.heroScrim}>
                  <Svg width="100%" height="100%" viewBox="0 0 400 150" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="csResHero" x1="0%" y1="0%" x2="100%" y2="0%">
                        <Stop offset="0%" stopColor="#0F2914" stopOpacity="0.9" />
                        <Stop offset="62%" stopColor="#0F2914" stopOpacity="0.58" />
                        <Stop offset="100%" stopColor="#0F2914" stopOpacity="0.14" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="400" height="150" fill="url(#csResHero)" />
                  </Svg>
                </View>

                <View style={styles.heroContent}>
                  <Text style={[styles.heroTitle, { fontFamily: fontExtra }]}>
                    {isTamil
                      ? 'உங்கள் நிலத்திற்கு ஏற்ற\nசிறந்த பயிர்கள்'
                      : 'Best Crop Options\nfor Your Farm'}
                  </Text>
                  <View style={styles.contextPill}>
                    <Text style={[styles.contextText, { fontFamily: fontSemi }]}>
                      {[
                        result.district || (isTamil ? 'மாவட்டம் இல்லை' : 'District N/A'),
                        result.input.proposedArea
                          ? `${result.input.proposedArea} ${result.input.areaUnit}`
                          : null,
                        result.input.season ? result.input.season.toUpperCase() : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Execution Mode & Freshness Status Strip */}
              <View style={styles.modeStrip}>
                <View style={styles.modeBadge}>
                  <Text style={[styles.modeBadgeText, { fontFamily: fontSemi }]}>
                    {result.executionMode === 'OFFLINE_LOCAL'
                      ? isTamil
                        ? 'ஆஃப்லைன் (சாதனக் கணக்கீடு)'
                        : 'Offline On-Device'
                      : isTamil
                        ? 'ஆன்லைன் (சேவையகம்)'
                        : 'Online Server'}
                  </Text>
                </View>
                <View style={styles.syncBadge}>
                  <Text style={[styles.syncBadgeText, { fontFamily: fontSemi }]}>
                    {result.syncStatus === 'pending_sync'
                      ? isTamil
                        ? 'ஒத்திசைவு நிலுவையில்'
                        : 'Pending Sync'
                      : result.syncStatus === 'sync_failed'
                        ? isTamil
                          ? 'ஒத்திசைவு தோல்வி'
                          : 'Sync Failed'
                        : isTamil
                          ? 'ஒத்திசைக்கப்பட்டது'
                          : 'Synced'}
                  </Text>
                </View>
                {result.weatherFreshness?.available ? (
                  <View style={styles.syncBadge}>
                    <Text style={[styles.syncBadgeText, { fontFamily: fontSemi }]}>
                      {result.weatherFreshness.stale
                        ? isTamil
                          ? 'பழைய வானிலை'
                          : 'Cached Weather (Outdated)'
                        : isTamil
                          ? 'சேமித்த வானிலை'
                          : 'Cached Weather'}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Filter Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {(
                  [
                    { key: 'ALL', en: 'All', ta: 'அனைத்தும்', count: counts.ALL },
                    { key: 'SUITABLE', en: 'Suitable', ta: 'பொருத்தம்', count: counts.SUITABLE },
                    {
                      key: 'CONDITIONALLY_SUITABLE',
                      en: 'Conditionally Suitable',
                      ta: 'நிபந்தனை பொருத்தம்',
                      count: counts.CONDITIONALLY_SUITABLE,
                    },
                    {
                      key: 'NOT_SUITABLE',
                      en: 'Not Suitable',
                      ta: 'பொருத்தமற்றது',
                      count: counts.NOT_SUITABLE,
                    },
                    {
                      key: 'INSUFFICIENT_DATA',
                      en: 'Insufficient Data',
                      ta: 'தரவு குறைவு',
                      count: counts.INSUFFICIENT_DATA,
                    },
                  ] as const
                ).map((chip) => {
                  const active = filter === chip.key;
                  return (
                    <Pressable
                      key={chip.key}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setFilter(chip.key)}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          { fontFamily: fontSemi },
                          active && styles.filterTextActive,
                        ]}
                      >
                        {`${isTamil ? chip.ta : chip.en} (${chip.count})`}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Crop Cards */}
              {result.status === 'UNSUPPORTED_REGION' ? (
                <ToolEmptyState
                  title={
                    isTamil
                      ? 'மண்டலப் பயிர் தகவல் தற்போது இல்லை'
                      : 'Regional crop coverage unavailable'
                  }
                  body={
                    result.regionalCoverage?.message ||
                    (isTamil
                      ? `${result.district || ''} (${result.zone || ''}) மண்டலத்திற்கான பயிர் பொருத்த விதிகள் இன்னும் சேர்க்கப்படவில்லை.`
                      : `Crop suitability rules are not yet available for ${
                          result.district || 'this district'
                        }${result.zone ? ` (${result.zone} zone)` : ''}.`)
                  }
                />
              ) : filteredCrops.length === 0 ? (
                <ToolEmptyState
                  title={
                    isTamil
                      ? 'இந்தப் பிரிவில் பயிர்கள் இல்லை'
                      : 'No crops in this category'
                  }
                  body={
                    isTamil
                      ? 'வேறு வடிப்பானைத் தேர்ந்தெடுக்கவும் அல்லது மதிப்பீட்டு அளவுருக்களை மாற்றவும்.'
                      : 'Try another filter or adjust your field assessment parameters.'
                  }
                />
              ) : (
                <View style={styles.listWrap}>
                  {filteredCrops.map((crop) => {
                    const st = getStatusStyle(crop.suitabilityCategory);
                    const checked = selectedIds.includes(crop.cropId);
                    return (
                      <Pressable
                        key={crop.cropId}
                        style={[styles.cropCard, { borderColor: st.border }]}
                        onPress={() => handleOpenDetails(crop)}
                      >
                        <Pressable
                          style={[styles.checkbox, checked && styles.checkboxActive]}
                          onPress={() => toggleSelect(crop.cropId)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                        >
                          {checked ? <CheckIcon color="#FFFFFF" /> : null}
                        </Pressable>

                        <Image
                          source={getCropImageSource(crop.cropId)}
                          style={styles.cropThumb}
                          contentFit="cover"
                        />

                        <View style={styles.cropBody}>
                          <View style={styles.cropTop}>
                            <Text
                              style={[styles.cropName, { fontFamily: fontHeading }]}
                              numberOfLines={1}
                            >
                              {isTamil ? crop.tamilName : crop.englishName}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                              <Text
                                style={[
                                  styles.statusText,
                                  { color: st.text, fontFamily: fontSemi },
                                ]}
                              >
                                {getStatusLabel(crop.suitabilityCategory, isTamil)}
                              </Text>
                            </View>
                          </View>

                          <Text
                            style={[styles.cropReason, { fontFamily: fontBody }]}
                            numberOfLines={1}
                          >
                            {crop.reasons[0] ||
                              crop.limitingFactors[0] ||
                              crop.scientificName}
                          </Text>

                          <View style={styles.cropMetaRow}>
                            <Text style={[styles.cropMeta, { fontFamily: fontSemi }]}>
                              {`${isTamil ? 'நீர்' : 'Water'}: ${crop.waterNeed || '—'}`}
                            </Text>
                            <Text style={[styles.cropMeta, { fontFamily: fontSemi }]}>
                              {`• ${crop.durationDays} ${isTamil ? 'நாட்கள்' : 'Days'}`}
                            </Text>
                          </View>
                        </View>

                        <ChevronRightIcon color={UI.textSecondary} />
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {/* Why These Crops? */}
              <Pressable
                style={styles.whyCard}
                onPress={() => setWhyOpen((prev) => !prev)}
              >
                <View style={styles.whyHeader}>
                  <Text style={[styles.whyTitle, { fontFamily: fontHeading }]}>
                    {isTamil ? 'ஏன் இந்த பயிர்கள்?' : 'Why These Crops?'}
                  </Text>
                  <Text style={[styles.whyToggle, { fontFamily: fontSemi }]}>
                    {whyOpen ? (isTamil ? 'சுருக்கு' : 'Hide') : isTamil ? 'காட்டு' : 'Details'}
                  </Text>
                </View>

                {whyOpen ? (
                  <View style={styles.whyBody}>
                    <Text style={[styles.whyLine, { fontFamily: fontBody }]}>
                      {isTamil
                        ? `மதிப்பீடு செய்யப்பட்ட காரணிகள்: மண் (${result.evaluatedFactors.soilCompatibility ? 'ஆம்' : 'இல்லை'}), பருவம் (${result.evaluatedFactors.seasonCompatibility ? 'ஆம்' : 'இல்லை'}), நீர் (${result.evaluatedFactors.waterAvailability ? 'ஆம்' : 'இல்லை'}), மண்டலம் (${result.zone || 'பதிவு இல்லை'}).`
                        : `Evaluated factors: Soil (${result.evaluatedFactors.soilCompatibility ? 'Yes' : 'No'}), Season (${result.evaluatedFactors.seasonCompatibility ? 'Yes' : 'No'}), Water (${result.evaluatedFactors.waterAvailability ? 'Yes' : 'No'}), Zone (${result.zone || 'Unmapped'}).`}
                    </Text>
                    <Text style={[styles.whyLine, { fontFamily: fontBody }]}>
                      {isTamil
                        ? 'குறிப்பு: முந்தைய பயிர், N/P/K அளவுகள் மற்றும் சாகுபடி முறை தற்போதைய மதிப்பெண் இயந்திரத்தில் சேர்க்கப்படவில்லை.'
                        : 'Note: Previous crop history, N/P/K values, and farming method are recorded for reference and are not scored by the current engine.'}
                    </Text>
                    {result.heuristicWeightsNote ? (
                      <Text style={[styles.whyMuted, { fontFamily: fontBody }]}>
                        {result.heuristicWeightsNote}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </Pressable>

              {actionHint ? (
                <View style={styles.hintBanner}>
                  <Text style={[styles.hintText, { fontFamily: fontSemi }]}>{actionHint}</Text>
                </View>
              ) : null}

              {/* Bottom Actions */}
              <View style={styles.bottomActions}>
                <Pressable style={styles.secondaryBtn} onPress={handleCompare}>
                  <Text style={[styles.secondaryBtnText, { fontFamily: fontHeading }]}>
                    {isTamil
                      ? `ஒப்பிடு (${selectedIds.length})`
                      : `Compare Selected (${selectedIds.length})`}
                  </Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handlePlanCultivation}>
                  <Text style={[styles.primaryBtnText, { fontFamily: fontHeading }]}>
                    {isTamil ? 'சாகுபடி திட்டமிடு' : 'Plan Cultivation'}
                  </Text>
                </Pressable>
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  iconBtn: {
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
  heroCard: {
    height: 145,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: UI.deepForest,
    position: 'relative',
    marginBottom: 12,
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroContent: { flex: 1, padding: 16, justifyContent: 'space-between' },
  heroTitle: { fontSize: 19.5, lineHeight: 24, color: '#FFFFFF', maxWidth: '78%' },
  contextPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  contextText: { fontSize: 11.5, color: UI.deepForest },
  modeStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  modeBadge: {
    backgroundColor: UI.softGreen,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modeBadgeText: { fontSize: 11, color: UI.primary },
  syncBadge: {
    backgroundColor: '#EFF3EF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  syncBadgeText: { fontSize: 11, color: UI.textSecondary },
  filterRow: { gap: 8, paddingBottom: 12 },
  filterChip: {
    backgroundColor: UI.card,
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: UI.primary, borderColor: UI.primary },
  filterText: { fontSize: 12, color: UI.textPrimary },
  filterTextActive: { color: '#FFFFFF' },
  listWrap: { gap: 10 },
  cropCard: {
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 11,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.6,
    borderColor: '#A9B6A8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: { backgroundColor: UI.primary, borderColor: UI.primary },
  cropThumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: UI.softGreen },
  cropBody: { flex: 1, gap: 4 },
  cropTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cropName: { flex: 1, fontSize: 15, color: UI.textPrimary },
  statusBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 10.5 },
  cropReason: { fontSize: 12, color: UI.textSecondary },
  cropMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cropMeta: { fontSize: 11.5, color: UI.primary },
  whyCard: {
    marginTop: 14,
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 13,
    gap: 8,
  },
  whyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  whyTitle: { fontSize: 14.5, color: UI.textPrimary },
  whyToggle: { fontSize: 12.5, color: UI.actionGreen },
  whyBody: { gap: 6, paddingTop: 4 },
  whyLine: { fontSize: 12.5, color: UI.textSecondary, lineHeight: 18 },
  whyMuted: { fontSize: 11.5, color: '#6E7A6D', fontStyle: 'italic' },
  hintBanner: {
    marginTop: 10,
    backgroundColor: UI.softAmber,
    borderRadius: 12,
    padding: 10,
  },
  hintText: { fontSize: 12.5, color: '#7A4C00' },
  bottomActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: UI.card,
    borderWidth: 1.5,
    borderColor: UI.primary,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryBtnText: { fontSize: 13.5, color: UI.primary },
  primaryBtn: {
    flex: 1,
    backgroundColor: UI.primary,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  primaryBtnText: { fontSize: 13.5, color: '#FFFFFF' },
});
