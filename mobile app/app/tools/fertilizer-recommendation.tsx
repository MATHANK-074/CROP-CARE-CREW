import React, { useCallback, useEffect, useState } from 'react';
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
import { getCropImageSource } from '../../data/cropCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import {
  type FarmingMethodMode,
  type SavedFertilizerPlan,
  fetchBackendFertilizerHistory,
} from '../../services/fertilizerRecommendationService';

const HERO_IMG = require('../../assets/images/fertilizer/fertilizer-hero.webp');
const ORGANIC_IMG = require('../../assets/images/fertilizer/organic-fertilizer.webp');
const CHEMICAL_IMG = require('../../assets/images/fertilizer/chemical-fertilizer.webp');
const INTEGRATED_IMG = require('../../assets/images/fertilizer/integrated-fertilizer.webp');
const FARM_BG_IMG = require('../../assets/images/fertilizer/fertilizer-farm-background.webp');

const UI_COLORS = {
  primary: '#164521',
  deepGreen: '#142A10',
  actionGreen: '#08752B',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  organicBg: '#E8F5DD',
  chemicalBg: '#FFF1D5',
  integratedBg: '#E1F2F8',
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

function HistoryIcon({ color }: { color: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={1.9} />
      <Path
        d="M12 7.5V12l3 1.8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowRightIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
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

function SproutIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 20h10M12 20v-9M12 11c0-4 3-7 7-7 0 4-3 7-7 7zM12 13c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SoilFlaskIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 3h6M10 3v5.5L5.2 17.6A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.8-2.9L14 8.5V3"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function NutrientChartIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20V10M10 20V4M16 20v-7M22 20H2"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function getMethodLabel(mode: FarmingMethodMode, isTamil: boolean): string {
  if (mode === 'ORGANIC') return isTamil ? 'இயற்கை விவசாயம்' : 'Organic';
  if (mode === 'CHEMICAL') return isTamil ? 'ரசாயன உரங்கள்' : 'Chemical';
  return isTamil ? 'ஒருங்கிணைந்த விவசாயம்' : 'Integrated';
}

function getPlanStatusLabel(status: string, isTamil: boolean): string {
  if (status === 'GENERAL_GUIDANCE_ONLY') {
    return isTamil ? 'பொது வழிகாட்டல்' : 'Guidance Only';
  }
  if (status === 'SAVED_RECOMMENDATION') {
    return isTamil ? 'சேமிக்கப்பட்டது' : 'Saved Plan';
  }
  return isTamil ? 'ஆய்வு தேவை' : 'Review Needed';
}

export default function FertilizerRecommendationDashboard() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    farmId?: string;
    cultivationId?: string;
    cropId?: string;
    cropName?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [selectedMode, setSelectedMode] = useState<FarmingMethodMode | null>(null);
  const [recentPlans, setRecentPlans] = useState<SavedFertilizerPlan[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  const loadRecent = useCallback(async () => {
    if (!session?.user?.id) {
      setLoadingRecent(false);
      return;
    }
    setLoadingRecent(true);
    try {
      const items = await fetchBackendFertilizerHistory(session.token, session.user.id);
      setRecentPlans(items.slice(0, 4));
    } finally {
      setLoadingRecent(false);
    }
  }, [session?.token, session?.user?.id]);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools' as never);
    }
  };

  const openAssessment = (modeOverride?: FarmingMethodMode | null) => {
    const modeToPass = modeOverride ?? selectedMode ?? '';
    router.push({
      pathname: '/tools/fertilizer-assessment',
      params: {
        mode: modeToPass,
        farmId: params.farmId || '',
        cultivationId: params.cultivationId || '',
        cropId: params.cropId || '',
        cropName: params.cropName || '',
      },
    } as never);
  };

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';
  const fontExtra = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_800ExtraBold';

  const methods: Array<{
    mode: FarmingMethodMode;
    title: string;
    bg: string;
    image: number;
  }> = [
    {
      mode: 'ORGANIC',
      title: isTamil ? 'இயற்கை விவசாயம்' : 'Organic Farming',
      bg: UI_COLORS.organicBg,
      image: ORGANIC_IMG,
    },
    {
      mode: 'CHEMICAL',
      title: isTamil ? 'ரசாயன உரங்கள்' : 'Chemical Fertilizers',
      bg: UI_COLORS.chemicalBg,
      image: CHEMICAL_IMG,
    },
    {
      mode: 'INTEGRATED',
      title: isTamil ? 'ஒருங்கிணைந்த விவசாயம்' : 'Integrated Farming',
      bg: UI_COLORS.integratedBg,
      image: INTEGRATED_IMG,
    },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fertDashFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="64%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="86%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#fertDashFade)" />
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
            {isTamil ? 'உரப் பரிந்துரை' : 'Fertilizer Recommendation'}
          </Text>

          <Pressable
            onPress={() => router.push('/tools/fertilizer-history' as never)}
            style={styles.circleBtn}
            accessibilityLabel={isTamil ? 'உர வரலாறு' : 'Fertilizer history'}
          >
            <HistoryIcon color={UI_COLORS.primary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {/* Hero Section */}
          <View style={styles.heroCard}>
            <Image source={HERO_IMG} style={styles.heroImage} contentFit="cover" />
            <View style={styles.heroGradientWrap} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 400 190" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="fertHeroScrim" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#142A10" stopOpacity="0.88" />
                    <Stop offset="55%" stopColor="#164521" stopOpacity="0.55" />
                    <Stop offset="100%" stopColor="#164521" stopOpacity="0.04" />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width={400} height={190} fill="url(#fertHeroScrim)" />
              </Svg>
            </View>

            <View style={styles.heroOverlay}>
              <Text style={[styles.heroTitle, { fontFamily: fontExtra }]} numberOfLines={2}>
                {isTamil ? 'உரப் பரிந்துரை' : 'Fertilizer Recommendation'}
              </Text>
              <Text style={[styles.heroSub, { fontFamily: fontBody }]} numberOfLines={2}>
                {isTamil
                  ? 'சரியான ஊட்டச்சத்து, சரியான நேரத்தில்.'
                  : 'Right nutrients. Right stage. Healthier crops.'}
              </Text>
            </View>
          </View>

          {/* Three Farming Method Cards */}
          <View style={styles.methodGrid}>
            {methods.map((m) => {
              const isSelected = selectedMode === m.mode;
              return (
                <Pressable
                  key={m.mode}
                  onPress={() => setSelectedMode(m.mode)}
                  style={[
                    styles.methodCard,
                    { backgroundColor: m.bg },
                    isSelected && styles.methodCardSelected,
                  ]}
                >
                  <Image source={m.image} style={styles.methodThumb} contentFit="cover" />
                  <Text
                    style={[styles.methodTitle, { fontFamily: fontHeading }]}
                    numberOfLines={2}
                  >
                    {m.title}
                  </Text>
                  <View style={styles.methodArrowPill}>
                    <ArrowRightIcon
                      color={isSelected ? '#FFFFFF' : UI_COLORS.primary}
                      size={14}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Personalized Recommendation */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
              {isTamil ? 'தனிப்பயன் பரிந்துரை பெறுங்கள்' : 'Get Personalized Recommendation'}
            </Text>

            <Pressable onPress={() => openAssessment()} style={styles.ctaBanner}>
              <View style={styles.ctaIconWrap}>
                <SproutIcon color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.ctaTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'உரத் திட்டத்தை உருவாக்கு' : 'Generate Fertilizer Plan'}
                </Text>
                <Text style={[styles.ctaSub, { fontFamily: fontBody }]} numberOfLines={2}>
                  {selectedMode
                    ? isTamil
                      ? `தேர்வு: ${getMethodLabel(selectedMode, true)} · மண் & பயிர் ஆய்வு`
                      : `Selected: ${getMethodLabel(selectedMode, false)} · Soil & crop check`
                    : isTamil
                      ? 'பண்ணை, பயிர் மற்றும் மண் பரிசோதனை விவரங்களைச் சரிபார்க்கவும்'
                      : 'Check your farm, crop stage, and soil test readings'}
                </Text>
              </View>
              <ArrowRightIcon color="#FFFFFF" size={20} />
            </Pressable>
          </View>

          {/* Three Compact Quick Actions */}
          <View style={styles.quickRow}>
            <Pressable
              onPress={() => router.push('/tools/soil-health' as never)}
              style={styles.quickCard}
            >
              <View style={styles.quickIconBox}>
                <SoilFlaskIcon color={UI_COLORS.primary} />
              </View>
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'மண் ஆரோக்கியம்' : 'Soil Health'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/tools/nutrient-detection' as never)}
              style={styles.quickCard}
            >
              <View style={styles.quickIconBox}>
                <NutrientChartIcon color={UI_COLORS.primary} />
              </View>
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'சத்து மதிப்பீடு' : 'Nutrient Assessment'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/tools/fertilizer-history' as never)}
              style={styles.quickCard}
            >
              <View style={styles.quickIconBox}>
                <HistoryIcon color={UI_COLORS.primary} />
              </View>
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'உர வரலாறு' : 'Fertilizer History'}
              </Text>
            </Pressable>
          </View>

          {/* Recent Recommendations */}
          <View style={styles.sectionBlock}>
            <View style={styles.recentHeader}>
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {isTamil ? 'சமீபத்திய பரிந்துரைகள்' : 'Recent Recommendations'}
              </Text>
              <Pressable onPress={() => router.push('/tools/fertilizer-history' as never)}>
                <Text style={[styles.viewAllLink, { fontFamily: fontSemi }]}>
                  {isTamil ? 'அனைத்தும் →' : 'View All →'}
                </Text>
              </Pressable>
            </View>

            {loadingRecent ? (
              <ActivityIndicator size="small" color={UI_COLORS.primary} />
            ) : recentPlans.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={[styles.emptyTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'சேமிக்கப்பட்ட பரிந்துரைகள் இல்லை' : 'No Saved Recommendations Yet'}
                </Text>
                <Text style={[styles.emptyBody, { fontFamily: fontBody }]}>
                  {isTamil
                    ? 'உங்கள் பயிர் மற்றும் மண் தகவலைக் கொண்டு முதல் உரத் திட்டத்தை உருவாக்குங்கள்.'
                    : 'Generate a plan using your farm crop and soil test records to see it here.'}
                </Text>
              </View>
            ) : (
              recentPlans.map((plan) => (
                <Pressable
                  key={plan.planId}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/fertilizer-result',
                      params: { payload: JSON.stringify(plan.result) },
                    } as never)
                  }
                  style={styles.recentCard}
                >
                  <Image
                    source={getCropImageSource(plan.cropId)}
                    style={styles.recentThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.recentTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                      {plan.cropName}
                      {plan.farmName ? ` — ${plan.farmName}` : ''}
                    </Text>
                    <Text style={[styles.recentMeta, { fontFamily: fontBody }]} numberOfLines={1}>
                      {[
                        new Date(plan.createdAt).toLocaleDateString(),
                        getMethodLabel(plan.mode, isTamil),
                        plan.growthStage || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={[styles.statusPillText, { fontFamily: fontSemi }]}>
                      {getPlanStatusLabel(plan.status, isTamil)}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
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
  centeredContainer: { width: '100%', maxWidth: 680, gap: 14 },

  heroCard: {
    height: 186,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: UI_COLORS.deepGreen,
    position: 'relative',
  },
  heroImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroGradientWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroOverlay: {
    flex: 1,
    padding: 18,
    justifyContent: 'center',
    maxWidth: '68%',
    gap: 6,
  },
  heroTitle: { fontSize: 22, color: '#FFFFFF', lineHeight: 27 },
  heroSub: { fontSize: 12.5, color: 'rgba(255, 255, 255, 0.92)', lineHeight: 18 },

  methodGrid: { flexDirection: 'row', gap: 10 },
  methodCard: {
    flex: 1,
    minHeight: 148,
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: UI_COLORS.border,
    gap: 6,
  },
  methodCardSelected: {
    borderColor: UI_COLORS.actionGreen,
    borderWidth: 2,
  },
  methodThumb: {
    width: 66,
    height: 66,
    borderRadius: 14,
  },
  methodTitle: {
    fontSize: 12,
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 16,
  },
  methodArrowPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionBlock: { gap: 8 },
  sectionHeading: { fontSize: 15, color: UI_COLORS.textPrimary },

  ctaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI_COLORS.primary,
    borderRadius: 18,
    padding: 15,
    gap: 12,
    minHeight: 68,
  },
  ctaIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTitle: { fontSize: 15.5, color: '#FFFFFF' },
  ctaSub: { fontSize: 12, color: 'rgba(255,255,255,0.88)', lineHeight: 16 },

  quickRow: { flexDirection: 'row', gap: 10 },
  quickCard: {
    flex: 1,
    minHeight: 84,
    backgroundColor: UI_COLORS.card,
    borderRadius: 15,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  quickIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: UI_COLORS.organicBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 11.5,
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 15,
  },

  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllLink: { fontSize: 12.5, color: UI_COLORS.actionGreen },
  emptyCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 4,
  },
  emptyTitle: { fontSize: 14, color: UI_COLORS.textPrimary },
  emptyBody: { fontSize: 12.5, color: UI_COLORS.textSecondary, lineHeight: 18 },

  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 11,
  },
  recentThumb: { width: 48, height: 48, borderRadius: 12 },
  recentTitle: { fontSize: 14, color: UI_COLORS.textPrimary },
  recentMeta: { fontSize: 12, color: UI_COLORS.textSecondary },
  statusPill: {
    backgroundColor: UI_COLORS.organicBg,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusPillText: { fontSize: 11, color: UI_COLORS.primary },
});
