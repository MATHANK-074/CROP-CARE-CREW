import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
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
  ToolLoadingState,
  ToolPrimaryButton,
} from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import {
  type FarmingMethodMode,
  type SavedFertilizerPlan,
  fetchBackendFertilizerHistory,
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
};

type HistoryTab = 'saved' | 'applied';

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

function ChevronRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CalendarIcon({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={5} width={18} height={16} rx={2.5} stroke={color} strokeWidth={1.8} />
      <Path d="M8 3v4M16 3v4M3 10h18" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function BookmarkIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 4h12a1 1 0 011 1v15l-7-4-7 4V5a1 1 0 011-1z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckCircleIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
      <Path
        d="M8.5 12.5l2.5 2.5 4.5-5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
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

function getModeLabel(mode: FarmingMethodMode, isTamil: boolean): string {
  if (mode === 'ORGANIC') return isTamil ? 'இயற்கை' : 'Organic';
  if (mode === 'CHEMICAL') return isTamil ? 'ரசாயன' : 'Chemical';
  return isTamil ? 'ஒருங்கிணைந்த' : 'Integrated';
}

function getModeColors(mode: FarmingMethodMode) {
  if (mode === 'ORGANIC') return { bg: UI_COLORS.softGreen, text: '#1F5C2E' };
  if (mode === 'CHEMICAL') return { bg: UI_COLORS.softAmber, text: '#8C5A00' };
  return { bg: UI_COLORS.softBlue, text: '#155470' };
}

function getStatusLabel(plan: SavedFertilizerPlan, isTamil: boolean): string {
  if (plan.status === 'GENERAL_GUIDANCE_ONLY') {
    return isTamil ? 'பொது வழிகாட்டல்' : 'General Guidance';
  }
  if (plan.status === 'INSUFFICIENT_SOIL_DATA' || plan.status === 'UNVERIFIED_EQUATION') {
    return isTamil ? 'கணக்கீடு இல்லை' : 'Calc. Unavailable';
  }
  return isTamil ? 'சேமித்த திட்டம்' : 'Saved Plan';
}

export default function FertilizerHistoryScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [activeTab, setActiveTab] = useState<HistoryTab>('saved');
  const [plans, setPlans] = useState<SavedFertilizerPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCrop, setSelectedCrop] = useState<string>('ALL');
  const [selectedFarm, setSelectedFarm] = useState<string>('ALL');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchBackendFertilizerHistory(
        session?.token || null,
        session?.user?.id || ''
      );
      setPlans(items);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.user?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const cropFilters = useMemo(() => {
    const unique = new Map<string, string>();
    plans.forEach((p) => {
      if (p.cropName) {
        unique.set(p.cropName.toLowerCase(), p.cropName);
      }
    });
    return Array.from(unique.entries()).map(([key, label]) => ({ key, label }));
  }, [plans]);

  const farmFilters = useMemo(() => {
    const unique = new Map<string, string>();
    plans.forEach((p) => {
      if (p.farmName) {
        unique.set(p.farmName.toLowerCase(), p.farmName);
      }
    });
    return Array.from(unique.entries()).map(([key, label]) => ({ key, label }));
  }, [plans]);

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      if (selectedCrop !== 'ALL' && p.cropName.toLowerCase() !== selectedCrop) {
        return false;
      }
      if (selectedFarm !== 'ALL' && (p.farmName || '').toLowerCase() !== selectedFarm) {
        return false;
      }
      return true;
    });
  }, [plans, selectedCrop, selectedFarm]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/fertilizer-recommendation' as never);
    }
  };

  const handleOpenPlan = (plan: SavedFertilizerPlan) => {
    router.push({
      pathname: '/tools/fertilizer-result' as never,
      params: { payload: JSON.stringify(plan.result) },
    });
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
              <LinearGradient id="fertHistFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#fertHistFade)" />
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
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'பின் செல்ல' : 'Go back'}
            >
              <BackArrowIcon color={UI_COLORS.deepGreen} />
            </Pressable>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'உர வரலாறு' : 'Fertilizer History'}
              </Text>
              <Text style={[styles.headerSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'சேமித்த பரிந்துரைகள் மற்றும் பயன்பாடுகள்'
                  : 'Saved recommendations & applications'}
              </Text>
            </View>
          </View>

          {/* Segmented Tabs: Saved Recommendations vs Confirmed Applications */}
          <View style={styles.segmentWrap}>
            <Pressable
              style={[styles.segmentBtn, activeTab === 'saved' && styles.segmentBtnActive]}
              onPress={() => setActiveTab('saved')}
            >
              <BookmarkIcon
                color={activeTab === 'saved' ? '#FFFFFF' : UI_COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  { fontFamily: fontSemi },
                  activeTab === 'saved' && styles.segmentTextActive,
                ]}
              >
                {isTamil
                  ? `சேமித்த திட்டங்கள் (${plans.length})`
                  : `Saved Plans (${plans.length})`}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.segmentBtn, activeTab === 'applied' && styles.segmentBtnActive]}
              onPress={() => setActiveTab('applied')}
            >
              <CheckCircleIcon
                color={activeTab === 'applied' ? '#FFFFFF' : UI_COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  { fontFamily: fontSemi },
                  activeTab === 'applied' && styles.segmentTextActive,
                ]}
              >
                {isTamil ? 'பயன்படுத்தியவை (0)' : 'Applied Records (0)'}
              </Text>
            </Pressable>
          </View>

          {activeTab === 'saved' ? (
            <>
              {/* Crop Filters */}
              {cropFilters.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  <Pressable
                    style={[
                      styles.filterChip,
                      selectedCrop === 'ALL' && styles.filterChipActive,
                    ]}
                    onPress={() => setSelectedCrop('ALL')}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { fontFamily: fontSemi },
                        selectedCrop === 'ALL' && styles.filterChipTextActive,
                      ]}
                    >
                      {isTamil ? 'அனைத்து பயிர்கள்' : 'All Crops'}
                    </Text>
                  </Pressable>
                  {cropFilters.map((c) => {
                    const active = selectedCrop === c.key;
                    return (
                      <Pressable
                        key={c.key}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                        onPress={() => setSelectedCrop(c.key)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            { fontFamily: fontSemi },
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              {/* Farm Filters */}
              {farmFilters.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  <Pressable
                    style={[
                      styles.filterChip,
                      selectedFarm === 'ALL' && styles.filterChipActive,
                    ]}
                    onPress={() => setSelectedFarm('ALL')}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { fontFamily: fontSemi },
                        selectedFarm === 'ALL' && styles.filterChipTextActive,
                      ]}
                    >
                      {isTamil ? 'அனைத்து பண்ணைகள்' : 'All Farms'}
                    </Text>
                  </Pressable>
                  {farmFilters.map((f) => {
                    const active = selectedFarm === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                        onPress={() => setSelectedFarm(f.key)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            { fontFamily: fontSemi },
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              {loading ? (
                <ToolLoadingState
                  message={
                    isTamil
                      ? 'உர வரலாறு ஏற்றப்படுகிறது...'
                      : 'Loading fertilizer history...'
                  }
                />
              ) : filteredPlans.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <ToolEmptyState
                    title={
                      isTamil
                        ? 'சேமித்த உரப் பரிந்துரைகள் இல்லை'
                        : 'No saved fertilizer recommendations'
                    }
                    body={
                      isTamil
                        ? 'உரப் பரிந்துரை உருவாக்கி சேமித்தவுடன் இங்கே காணலாம்.'
                        : 'Generate a fertilizer recommendation and tap Save Plan to view it here.'
                    }
                  />
                  <View style={styles.emptyAction}>
                    <ToolPrimaryButton
                      label={
                        isTamil ? 'உரத் திட்டத்தை உருவாக்கு' : 'Generate Fertilizer Plan'
                      }
                      onPress={() => router.push('/tools/fertilizer-assessment' as never)}
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.listWrap}>
                  {filteredPlans.map((plan) => {
                    const modeColors = getModeColors(plan.mode);
                    return (
                      <Pressable
                        key={plan.planId}
                        style={styles.planCard}
                        onPress={() => handleOpenPlan(plan)}
                      >
                        <Image
                          source={getCropImageSource(plan.cropId)}
                          style={styles.cropThumb}
                          contentFit="cover"
                        />
                        <View style={styles.planBody}>
                          <View style={styles.planTopRow}>
                            <Text
                              style={[styles.planTitle, { fontFamily: fontHeading }]}
                              numberOfLines={1}
                            >
                              {plan.cropName}
                              {plan.farmName ? ` — ${plan.farmName}` : ''}
                            </Text>
                            <ChevronRightIcon color={UI_COLORS.textSecondary} />
                          </View>

                          <View style={styles.badgeRow}>
                            <View
                              style={[
                                styles.badge,
                                { backgroundColor: modeColors.bg },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.badgeText,
                                  { color: modeColors.text, fontFamily: fontSemi },
                                ]}
                              >
                                {getModeLabel(plan.mode, isTamil)}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.badge,
                                { backgroundColor: '#F1F5F1' },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.badgeText,
                                  { color: UI_COLORS.textSecondary, fontFamily: fontSemi },
                                ]}
                              >
                                {getStatusLabel(plan, isTamil)}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.metaRow}>
                            <CalendarIcon color={UI_COLORS.textSecondary} />
                            <Text style={[styles.metaText, { fontFamily: fontBody }]}>
                              {formatDateLabel(plan.createdAt, isTamil)}
                              {plan.growthStage ? ` • ${plan.growthStage}` : ''}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </>
          ) : (
            <View style={styles.emptyWrap}>
              <ToolEmptyState
                title={
                  isTamil
                    ? 'உறுதிப்படுத்தப்பட்ட உரப் பயன்பாடுகள் இல்லை'
                    : 'No confirmed fertilizer applications'
                }
                body={
                  isTamil
                    ? 'சேமித்த பரிந்துரைகள் பயன்படுத்தப்பட்ட உரமாக கணக்கிடப்படாது. உறுதிப்படுத்தப்பட்ட உரப் பயன்பாடுகள் மற்றும் செலவு பதிவுகள் இங்கே தனித்தனியாக காட்டப்படும்.'
                    : 'Saved recommendations are kept separate from applied fertilizer records. Confirmed fertilizer applications and farm expense entries will appear here separately.'
                }
              />
              <View style={styles.emptyAction}>
                <ToolPrimaryButton
                  label={
                    isTamil ? 'புதிய மதிப்பீட்டைத் தொடங்கு' : 'Start New Assessment'
                  }
                  onPress={() => router.push('/tools/fertilizer-assessment' as never)}
                />
              </View>
            </View>
          )}

          <View style={styles.disclaimerWrap}>
            <ToolDisclaimer
              text={
                isTamil
                  ? 'குறிப்பு: சேமிக்கப்பட்ட உரப் பரிந்துரைகள் குறிப்புக்கானவை மட்டுமே. மண் பரிசோதனை மற்றும் TNAU வழிகாட்டுதல் அடிப்படையில் உறுதிப்படுத்தப்பட்ட பயன்பாட்டைப் பதிவு செய்யவும்.'
                  : 'Note: Saved recommendations are advisory references and are not counted as confirmed field applications.'
              }
            />
          </View>
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI_COLORS.bg,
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
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 680,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: UI_COLORS.card,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 21,
    color: UI_COLORS.deepGreen,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
    marginTop: 2,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#EAF0EA',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 11,
  },
  segmentBtnActive: {
    backgroundColor: UI_COLORS.primary,
  },
  segmentText: {
    fontSize: 12.5,
    color: UI_COLORS.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterChip: {
    backgroundColor: UI_COLORS.card,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: UI_COLORS.primary,
    borderColor: UI_COLORS.primary,
  },
  filterChipText: {
    fontSize: 12.5,
    color: UI_COLORS.textPrimary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  listWrap: {
    gap: 10,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 12,
  },
  cropThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: UI_COLORS.softGreen,
  },
  planBody: {
    flex: 1,
    gap: 5,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  planTitle: {
    flex: 1,
    fontSize: 15,
    color: UI_COLORS.textPrimary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: UI_COLORS.textSecondary,
  },
  emptyWrap: {
    marginTop: 8,
    gap: 14,
  },
  emptyAction: {
    alignItems: 'center',
  },
  disclaimerWrap: {
    marginTop: 18,
  },
});
