import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ToolsHeader } from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  type CropSuitabilityResult,
  getSavedSuitabilityAssessments,
} from '../../services/cropSuitabilityService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';

const HERO_IMG = require('../../assets/images/crop-suitability/crop-suitability-hero.webp');
const FARM_CONTEXT_IMG = require('../../assets/images/crop-suitability/farm-context.webp');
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
  border: '#E1E8E1',
};

function getInitials(name?: string | null): string {
  const parts = String(name || 'F').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function SoilChipIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 18c2-2 5-3 8-3s6 1 8 3M12 15V9M12 9c0-3 2.5-5 5-5 0 3-2 5-5 5z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SeasonChipIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={2} />
      <Path
        d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function WaterChipIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0012 0c0-4.3-6-11-6-11z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HistoryChipIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={2} />
      <Path
        d="M12 7.5V12l3 1.8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TargetActionIcon({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
      <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={1.9} />
      <Circle cx={12} cy={12} r={1.6} fill={color} />
    </Svg>
  );
}

function ArrowRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SoilStepIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 18c2-2 5-3 8-3s6 1 8 3M12 15V9M12 9c0-3 2.5-5 5-5-0 3-2 5-5 5zM12 11c0-2.5-2-4-4.5-4 0 2.5 1.8 4 4.5 4z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SeasonWaterIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={9} r={4} stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 2v1.5M12 14.5V16M5 9H3.5M20.5 9H19M7 18.5c0-1.4 1.6-3.2 2.4-4 .3-.3.9-.3 1.2 0 .8.8 2.4 2.6 2.4 4a3 3 0 11-6 0z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SproutStepIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20v-9M12 11c0-3.5 3-6 6.5-6 0 3.5-2.5 6-6.5 6zM12 13c0-3-2.5-5-5.5-5 0 3 2 5 5.5 5zM7 20h10"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CompareIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4v16M6 20h12M5 9l3-4 3 4H5zM13 9l3-4 3 4h-6z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function BookIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 5.5A2.5 2.5 0 016.5 3H12v17H6.5A2.5 2.5 0 004 22V5.5zM20 5.5A2.5 2.5 0 0017.5 3H12v17h5.5A2.5 2.5 0 0120 22V5.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function formatDateLabel(iso: string, isTamil: boolean): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function CropSuitabilityDashboard() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const [farmModalVisible, setFarmModalVisible] = useState(false);
  const [savedAssessments, setSavedAssessments] = useState<CropSuitabilityResult[]>([]);

  const loadHistory = useCallback(async () => {
    const list = await getSavedSuitabilityAssessments(session?.user?.id || '');
    setSavedAssessments(list);
  }, [session?.user?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  const userInitials = getInitials(session?.user?.name);
  const profileImageUrl = resolveProfileImageUrl(session?.user?.profile_img);

  const farmLocation = activeFarm
    ? [
        activeFarm.administrativeLocation?.districtName || activeFarm.district,
        activeFarm.administrativeLocation?.stateName || activeFarm.state,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const farmAreaLabel =
    activeFarm?.area && activeFarm?.areaUnit
      ? `${activeFarm.area} ${activeFarm.areaUnit}`
      : activeFarm?.standardizedAreaAcres
        ? `${activeFarm.standardizedAreaAcres} ${isTamil ? 'ஏக்கர்' : 'Acres'}`
        : isTamil
          ? 'பரப்பளவு பதிவு இல்லை'
          : 'Area not recorded';

  const recordedSoilType = (activeFarm as { soilType?: string } | null)?.soilType;
  const farmSoilLabel = recordedSoilType
    ? recordedSoilType
    : isTamil
      ? 'மண் வகை பதிவு இல்லை'
      : 'Soil type not recorded';

  const factorChips = [
    { key: 'soil', label: isTamil ? 'மண்' : 'Soil', Icon: SoilChipIcon },
    { key: 'season', label: isTamil ? 'பருவம்' : 'Season', Icon: SeasonChipIcon },
    { key: 'water', label: isTamil ? 'நீர்' : 'Water', Icon: WaterChipIcon },
    { key: 'history', label: isTamil ? 'பண்ணை வரலாறு' : 'Farm History', Icon: HistoryChipIcon },
  ];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools' as never);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="csDashFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#csDashFade)" />
          </Svg>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ToolsHeader
          title={isTamil ? 'பயிர் பொருத்தம் கணிப்பு' : 'Crop Suitability Prediction'}
          subtitle={
            isTamil
              ? 'உங்கள் நிலத்திற்கு ஏற்ற பயிரைக் கண்டறியுங்கள்.'
              : 'Find the right crop for your farm.'
          }
          userInitials={userInitials}
          profileImageUrl={profileImageUrl}
          backgroundImage={HERO_IMG}
          onPressBack={handleBack}
          onPressNotifications={() => router.push('/notifications' as never)}
          onPressProfile={() => router.push('/profile' as never)}
          isTamil={isTamil}
        />

        <View style={styles.container}>
          {/* Assessment Factor Chips */}
          <View style={styles.factorRow}>
            {factorChips.map(({ key, label, Icon }) => (
              <View key={key} style={styles.factorChip}>
                <Icon color={UI.primary} />
                <Text style={[styles.factorChipText, { fontFamily: fontSemi }]}>
                  {label}
                </Text>
              </View>
            ))}
          </View>

          {/* Primary Overlapping Action Card */}
          <Pressable
            style={styles.primaryActionCard}
            onPress={() => router.push('/tools/crop-suitability-assessment' as never)}
          >
            <View style={styles.actionIconWrap}>
              <TargetActionIcon color={UI.primary} />
            </View>
            <View style={styles.actionTextWrap}>
              <Text style={[styles.actionTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பயிர் பரிந்துரை பெறுங்கள்' : 'Get Crop Recommendation'}
              </Text>
              <Text style={[styles.actionSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'உங்கள் பண்ணை, மண் மற்றும் பருவத்தின் அடிப்படையில்'
                  : 'Based on your farm, soil and season'}
              </Text>
            </View>
            <View style={styles.actionArrowCircle}>
              <ArrowRightIcon color="#FFFFFF" />
            </View>
          </Pressable>

          {/* Your Farm Context */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
              {isTamil ? 'உங்கள் பண்ணை விவரம்' : 'Your Farm Context'}
            </Text>
            {farms.length > 0 ? (
              <Pressable onPress={() => setFarmModalVisible(true)}>
                <Text style={[styles.changeLink, { fontFamily: fontSemi }]}>
                  {isTamil ? 'மாற்று' : 'Change'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {activeFarm ? (
            <View style={styles.farmCard}>
              <Image
                source={FARM_CONTEXT_IMG}
                style={styles.farmThumb}
                contentFit="cover"
              />
              <View style={styles.farmInfo}>
                <Text style={[styles.farmName, { fontFamily: fontHeading }]} numberOfLines={1}>
                  {activeFarm.name}
                </Text>
                <Text style={[styles.farmMeta, { fontFamily: fontBody }]} numberOfLines={1}>
                  {farmLocation || (isTamil ? 'மாவட்டம் பதிவு இல்லை' : 'District not recorded')}
                </Text>
                <View style={styles.farmTagsRow}>
                  <View style={styles.farmTag}>
                    <Text style={[styles.farmTagText, { fontFamily: fontSemi }]}>
                      {farmAreaLabel}
                    </Text>
                  </View>
                  <View style={[styles.farmTag, styles.soilTag]}>
                    <Text style={[styles.soilTagText, { fontFamily: fontSemi }]}>
                      {farmSoilLabel}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.noFarmCard}>
              <Text style={[styles.noFarmTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பண்ணை தேர்ந்தெடுக்கப்படவில்லை' : 'No Farm Selected'}
              </Text>
              <Text style={[styles.noFarmSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'மதிப்பீட்டைத் தொடங்க எனது பண்ணையில் பண்ணையைச் சேர்க்கவும் அல்லது தேர்ந்தெடுக்கவும்.'
                  : 'Select or create a farm in My Farm to load your soil and land records.'}
              </Text>
              <View style={styles.noFarmBtns}>
                <Pressable
                  style={styles.secondaryPillBtn}
                  onPress={() => router.push('/my-farms/create' as never)}
                >
                  <Text style={[styles.secondaryPillText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'பண்ணை சேர்க்க' : 'Add Farm'}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.primaryPillBtn}
                  onPress={() => router.push('/tools/crop-suitability-assessment' as never)}
                >
                  <Text style={[styles.primaryPillText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'மதிப்பீட்டிற்குச் செல்ல' : 'Open Assessment'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* How It Works */}
          <Text style={[styles.sectionTitle, styles.sectionTitleMt, { fontFamily: fontHeading }]}>
            {isTamil ? 'எப்படி செயல்படுகிறது' : 'How It Works'}
          </Text>
          <View style={styles.howCard}>
            <View style={styles.howStep}>
              <View style={styles.howIconCircle}>
                <SoilStepIcon color={UI.primary} />
              </View>
              <Text style={[styles.howLabel, { fontFamily: fontSemi }]}>
                {isTamil ? 'பண்ணை & மண் ஆய்வு' : 'Assess Farm & Soil'}
              </Text>
            </View>
            <ArrowRightIcon color={UI.textSecondary} />
            <View style={styles.howStep}>
              <View style={styles.howIconCircle}>
                <SeasonWaterIcon color={UI.primary} />
              </View>
              <Text style={[styles.howLabel, { fontFamily: fontSemi }]}>
                {isTamil ? 'பருவம் & நீர் ஆய்வு' : 'Analyse Season & Water'}
              </Text>
            </View>
            <ArrowRightIcon color={UI.textSecondary} />
            <View style={styles.howStep}>
              <View style={styles.howIconCircle}>
                <SproutStepIcon color={UI.primary} />
              </View>
              <Text style={[styles.howLabel, { fontFamily: fontSemi }]}>
                {isTamil ? 'ஏற்ற பயிர்கள்' : 'Find Suitable Crops'}
              </Text>
            </View>
          </View>

          {/* Explore */}
          <Text style={[styles.sectionTitle, styles.sectionTitleMt, { fontFamily: fontHeading }]}>
            {isTamil ? 'மேலும் ஆராய்க' : 'Explore'}
          </Text>
          <View style={styles.exploreRow}>
            <Pressable
              style={styles.exploreCard}
              onPress={() => {
                const latest = savedAssessments[0];
                router.push({
                  pathname: '/tools/crop-suitability-compare' as never,
                  params: latest ? { assessmentJson: JSON.stringify(latest) } : {},
                });
              }}
            >
              <View style={styles.exploreIconBox}>
                <CompareIcon color={UI.primary} />
              </View>
              <View style={styles.exploreTextWrap}>
                <Text style={[styles.exploreTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'பயிர்களை ஒப்பிடு' : 'Compare Crops'}
                </Text>
                <Text style={[styles.exploreSub, { fontFamily: fontBody }]}>
                  {savedAssessments.length > 0
                    ? isTamil
                      ? 'சமீபத்திய மதிப்பீடு'
                      : 'From latest assessment'
                    : isTamil
                      ? 'மதிப்பீட்டிற்குப் பிறகு'
                      : 'After assessment'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={styles.exploreCard}
              onPress={() => router.push('/my-farm/crops' as never)}
            >
              <View style={styles.exploreIconBox}>
                <BookIcon color={UI.primary} />
              </View>
              <View style={styles.exploreTextWrap}>
                <Text style={[styles.exploreTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'பயிர் வழிகாட்டி' : 'Crop Guide'}
                </Text>
                <Text style={[styles.exploreSub, { fontFamily: fontBody }]}>
                  {isTamil ? 'பயிர் அட்லஸ்' : 'Crop Atlas'}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Previous Assessments */}
          <Text style={[styles.sectionTitle, styles.sectionTitleMt, { fontFamily: fontHeading }]}>
            {isTamil ? 'முந்தைய மதிப்பீடுகள்' : 'Previous Assessments'}
          </Text>

          {savedAssessments.length === 0 ? (
            <View style={styles.emptyHistoryCard}>
              <Text style={[styles.emptyHistoryTitle, { fontFamily: fontSemi }]}>
                {isTamil
                  ? 'முந்தைய பயிர் பொருத்த மதிப்பீடுகள் இல்லை'
                  : 'No previous assessments saved'}
              </Text>
              <Text style={[styles.emptyHistorySub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'பயிர் பரிந்துரை பெறும்போது உங்கள் மதிப்பீடு இங்கே சேமிக்கப்படும்.'
                  : 'Run your first crop suitability assessment to see saved farm evaluations here.'}
              </Text>
            </View>
          ) : (
            <View style={styles.historyList}>
              {savedAssessments.slice(0, 5).map((item) => (
                <Pressable
                  key={item.assessmentId}
                  style={styles.historyCard}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/crop-suitability-result' as never,
                      params: { payload: JSON.stringify(item) },
                    })
                  }
                >
                  <View style={styles.historyLeft}>
                    <Text style={[styles.historyFarm, { fontFamily: fontHeading }]}>
                      {item.farmName || (isTamil ? 'பண்ணை' : 'Farm')}
                    </Text>
                    <Text style={[styles.historyMeta, { fontFamily: fontBody }]}>
                      {formatDateLabel(item.createdAt, isTamil)}
                      {item.input.season ? ` • ${item.input.season.toUpperCase()}` : ''}
                    </Text>
                  </View>
                  <View style={styles.historyRight}>
                    <View style={styles.countBadge}>
                      <Text style={[styles.countBadgeText, { fontFamily: fontSemi }]}>
                        {isTamil
                          ? `${item.recommendations.length} பயிர்கள்`
                          : `${item.recommendations.length} crops`}
                      </Text>
                    </View>
                    <ArrowRightIcon color={UI.textSecondary} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarm?.farmId || null}
        onSelectFarm={(farmId) => {
          selectFarm(farmId);
          setFarmModalVisible(false);
        }}
        onAddFarm={() => {
          setFarmModalVisible(false);
          router.push('/my-farms/create' as never);
        }}
        onClose={() => setFarmModalVisible(false)}
      />

      <KrishiBottomNav activeTab="tools" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  bgFarmImage: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '42%',
    opacity: 0.72,
  },
  bgFadeOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  container: {
    width: '100%',
    maxWidth: 680,
    paddingHorizontal: 16,
    paddingTop: 8,
    alignSelf: 'center',
  },
  factorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  factorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: UI.softGreen,
    borderWidth: 1,
    borderColor: '#CFE3C3',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  factorChipText: {
    fontSize: 12,
    color: UI.primary,
  },
  primaryActionCard: {
    backgroundColor: UI.softGreen,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#CFE3C3',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#142A10',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  actionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextWrap: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15.5,
    color: UI.deepForest,
  },
  actionSub: {
    fontSize: 12.5,
    color: UI.textSecondary,
    marginTop: 2,
  },
  actionArrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: UI.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    color: UI.textPrimary,
  },
  sectionTitleMt: {
    marginTop: 18,
    marginBottom: 8,
  },
  changeLink: {
    fontSize: 13.5,
    color: UI.actionGreen,
  },
  farmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 12,
  },
  farmThumb: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: UI.softGreen,
  },
  farmInfo: {
    flex: 1,
    gap: 4,
  },
  farmName: {
    fontSize: 15.5,
    color: UI.textPrimary,
  },
  farmMeta: {
    fontSize: 12.5,
    color: UI.textSecondary,
  },
  farmTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  farmTag: {
    backgroundColor: '#F1F5F1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  farmTagText: {
    fontSize: 11.5,
    color: UI.textPrimary,
  },
  soilTag: {
    backgroundColor: '#F5EFE6',
  },
  soilTagText: {
    fontSize: 11.5,
    color: '#6A4624',
  },
  noFarmCard: {
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 14,
    gap: 8,
  },
  noFarmTitle: {
    fontSize: 15,
    color: UI.textPrimary,
  },
  noFarmSub: {
    fontSize: 13,
    color: UI.textSecondary,
    lineHeight: 19,
  },
  noFarmBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryPillBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: UI.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryPillText: {
    fontSize: 13,
    color: UI.primary,
  },
  primaryPillBtn: {
    flex: 1,
    backgroundColor: UI.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryPillText: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  howCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 4,
  },
  howStep: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  howIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howLabel: {
    fontSize: 11.5,
    lineHeight: 15,
    color: UI.textPrimary,
    textAlign: 'center',
  },
  exploreRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exploreCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 12,
    minHeight: 68,
  },
  exploreIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreTextWrap: {
    flex: 1,
  },
  exploreTitle: {
    fontSize: 13.5,
    color: UI.textPrimary,
  },
  exploreSub: {
    fontSize: 11.5,
    color: UI.textSecondary,
    marginTop: 1,
  },
  emptyHistoryCard: {
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 14,
    gap: 4,
  },
  emptyHistoryTitle: {
    fontSize: 14,
    color: UI.textPrimary,
  },
  emptyHistorySub: {
    fontSize: 12.5,
    color: UI.textSecondary,
    lineHeight: 18,
  },
  historyList: {
    gap: 10,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 13,
  },
  historyLeft: {
    flex: 1,
    gap: 3,
  },
  historyFarm: {
    fontSize: 14.5,
    color: UI.textPrimary,
  },
  historyMeta: {
    fontSize: 12,
    color: UI.textSecondary,
  },
  historyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: UI.softGreen,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  countBadgeText: {
    fontSize: 11.5,
    color: UI.primary,
  },
});
