import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  askFarmAdvisor,
  fetchFarmMemory,
  fetchRotationRecommendations,
  getCachedFarmMemory,
  getCachedRotationRecommendations,
  type FarmMemoryResponse,
  type RotationRecommendationsResponse,
} from '../../services/farmModulesService';
import { getCropImageSource } from '../../data/cropCatalogue';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { ChevronDownIcon } from '../../components/home/HomeIcons';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  AiFarmAdvisorModal,
  CropRotationPlannerAndRecsView,
  CultivationHistoryView,
  DiseaseMemoryView,
  SeasonalComparisonView,
  SoilMemoryView,
} from '../../components/memory/MemoryViews';
import {
  LayersSoilIcon,
  RotationCycleIcon,
  ShieldDiseaseIcon,
  SparkleAiIcon,
  SproutMemoryIcon,
  WheatHarvestIcon,
} from '../../components/memory/MemoryIcons';

const HERO_BG = require('../../assets/images/farm-memory/farm-memory-hero.webp');
const CARD_HISTORY = require('../../assets/images/farm-memory/onion.webp');
const CARD_ROTATION = require('../../assets/images/farm-memory/crop-rotation.webp');
const CARD_SOIL = require('../../assets/images/farm-memory/soil-memory.webp');
const CARD_DISEASE = require('../../assets/images/farm-memory/disease-memory.webp');
const CARD_WATER = require('../../assets/images/my-farm/management/water-irrigation.webp');
const CARD_INSIGHTS = require('../../assets/images/farm-memory/seasonal-insights.webp');

type MemoryTab = 'overview' | 'history' | 'rotation' | 'soil' | 'disease' | 'insights';

export default function FarmMemoryRotationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm, isOnline } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const userId = session?.user?.id || '';
  const farmId = targetFarm?.farmId || '';
  const token = session?.token || '';

  const {
    activeTab,
    navigateToTab: setActiveTab,
    handleBack,
  } = useModuleNavigation<MemoryTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [memory, setMemory] = useState<FarmMemoryResponse | null>(null);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [recommendations, setRecommendations] =
    useState<RotationRecommendationsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);

  const activeFarmIdRef = useRef(farmId);
  activeFarmIdRef.current = farmId;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const loadMemory = useCallback(async () => {
    const curSession = sessionRef.current;
    if (!curSession || !token || !userId || !farmId) {
      setMemory(null);
      setRecommendations(null);
      setIsLoading(false);
      return;
    }

    const [cachedMem, cachedRec] = await Promise.all([
      getCachedFarmMemory(userId, farmId),
      getCachedRotationRecommendations(userId, farmId),
    ]);
    if (activeFarmIdRef.current !== farmId) return;

    if (cachedMem) {
      setMemory(cachedMem.memory);
      setCachedAt(cachedMem.cachedAt);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    if (cachedRec) {
      setRecommendations(cachedRec);
    }

    try {
      const res = await fetchFarmMemory(curSession, farmId);
      if (activeFarmIdRef.current !== farmId) return;
      if (res.ok && res.data?.memory) {
        setMemory(res.data.memory);
        setCachedAt(null);
      }
    } finally {
      if (activeFarmIdRef.current === farmId) {
        setIsLoading(false);
      }
    }
  }, [farmId, token, userId]);

  useFocusEffect(
    useCallback(() => {
      loadMemory();
    }, [loadMemory])
  );

  const handleGenerateRecommendations = async (payload: {
    sowingMonth: number;
    intendedAreaAcres: number | null;
    waterAvailability: string;
    preferredCategory: string;
    farmingMethod: string | null;
  }) => {
    if (!session || !farmId || isGenerating || !isOnline) return;
    setIsGenerating(true);
    try {
      const res = await fetchRotationRecommendations(session, farmId, payload);
      if (activeFarmIdRef.current === farmId && res.ok && res.data) {
        setRecommendations(res.data);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const tabs: Array<{ key: MemoryTab; en: string; ta: string }> = [
    { key: 'overview', en: 'Overview', ta: 'சுருக்கம்' },
    { key: 'history', en: 'History', ta: 'வரலாறு' },
    { key: 'rotation', en: 'Rotation', ta: 'சுழற்சி' },
    { key: 'soil', en: 'Soil', ta: 'மண்' },
    { key: 'disease', en: 'Disease', ta: 'நோய்' },
    { key: 'insights', en: 'Insights', ta: 'ஒப்பீடு' },
  ];

  const sum = memory?.summary;
  const activeCrops = memory?.currentCrops || [];
  const lastCompleted = memory?.lastCompletedCrop || null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 32 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.52)', '#FFFFFF']}
            locations={[0, 0.58, 1]}
            style={styles.heroBg}
          />

          <View style={styles.heroTopRow}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={t.common.back}
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>

            <Pressable
              onPress={() => setFarmModalOpen(true)}
              style={styles.farmPill}
            >
              <Text style={[styles.farmPillText, isTamil && styles.tamilBold]} numberOfLines={1}>
                {targetFarm?.name || (isTamil ? 'பண்ணை' : 'Select Farm')}
              </Text>
              <ChevronDownIcon size={14} color="#164521" />
            </Pressable>

            {memory?.farmAreaAcres !== null && memory?.farmAreaAcres !== undefined ? (
              <View style={styles.areaPill}>
                <Text style={styles.areaPillText}>
                  {memory.farmAreaAcres.toFixed(2)} ac
                </Text>
              </View>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>

          <View style={styles.heroHeadingBox}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பண்ணை நினைவகம் & பயிர் சுழற்சி' : 'Farm Memory & Crop Rotation'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'உங்கள் பண்ணையின் கடந்த காலம். புத்திசாலித்தனமான எதிர்காலம்.'
                : "Your farm's past. A smarter future."}
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabPillText, active && styles.tabPillTextActive, isTamil && styles.tamilBold]}>
                  {isTamil ? tab.ta : tab.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.body}>
          {!isOnline && cachedAt ? (
            <View style={styles.staleBanner}>
              <Text style={styles.staleText}>
                {isTamil
                  ? `இணைப்பு இல்லை — ${new Date(cachedAt).toLocaleString()} சேமிக்கப்பட்ட தரவு.`
                  : `Offline cached view — last updated ${new Date(cachedAt).toLocaleString()}`}
              </Text>
            </View>
          ) : null}

          {isLoading && !memory ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color="#164521" />
            </View>
          ) : !memory ? (
            <View style={styles.card}>
              <Text style={styles.muted}>
                {isTamil ? 'பண்ணை நினைவகத்தை ஏற்ற முடியவில்லை.' : 'Select a farm to view Farm Memory.'}
              </Text>
            </View>
          ) : activeTab === 'overview' ? (
            <View style={styles.stack}>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryCard}>
                  <SproutMemoryIcon size={18} color="#164521" />
                  <Text style={styles.summaryVal}>
                    {sum?.totalRecordedCycles ?? memory.totalRecordedCycles ?? 0}
                  </Text>
                  <Text style={styles.summaryLbl}>
                    {isTamil ? 'பயிர் சுழற்சிகள்' : 'Crop Cycles'}
                  </Text>
                </View>
                <View style={styles.summaryCard}>
                  <RotationCycleIcon size={18} color="#08752B" />
                  <Text style={styles.summaryVal}>
                    {sum?.diaryEntryCount ?? memory.diaryEntryCount ?? 0}
                  </Text>
                  <Text style={styles.summaryLbl}>
                    {isTamil ? 'நாட்குறிப்புகள்' : 'Diary Notes'}
                  </Text>
                </View>
                <View style={styles.summaryCard}>
                  <LayersSoilIcon size={18} color="#164521" />
                  <Text style={styles.summaryVal}>{sum?.soilTestCount ?? 0}</Text>
                  <Text style={styles.summaryLbl}>
                    {isTamil ? 'மண் பதிவுகள்' : 'Soil Records'}
                  </Text>
                </View>
                <View style={styles.summaryCard}>
                  <WheatHarvestIcon size={18} color="#B45309" />
                  <Text style={styles.summaryVal}>{sum?.harvestRecordCount ?? 0}</Text>
                  <Text style={styles.summaryLbl}>
                    {isTamil ? 'அறுவடைகள்' : 'Harvests'}
                  </Text>
                </View>
              </View>

              {activeCrops.length > 0 ? (
                <View style={styles.stack}>
                  <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                    {isTamil ? 'தற்போது வளரும் பயிர்கள்' : 'Currently Growing'}
                  </Text>
                  {activeCrops.map((c) => (
                    <Pressable
                      key={c.cycleId}
                      onPress={() =>
                        router.push(
                          `/my-farm/crop-details?farmId=${encodeURIComponent(farmId)}&cycleId=${encodeURIComponent(c.cycleId)}` as any
                        )
                      }
                      style={styles.cropTile}
                    >
                      <Image
                        source={getCropImageSource(c.cropName)}
                        style={styles.cropTileImg}
                        contentFit="cover"
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.cropTileTitle}>{c.cropName}</Text>
                        <Text style={styles.muted}>
                          {c.botanicalFamily} · {c.status} ·{' '}
                          {c.canonicalAreaAcres ? `${c.canonicalAreaAcres.toFixed(2)} ac` : '—'}
                        </Text>
                      </View>
                      <Text style={styles.chevron}>›</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {lastCompleted ? (
                <View style={styles.stack}>
                  <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                    {isTamil ? 'கடைசியாக முடிந்த பயிர்' : 'Last Completed Crop'}
                  </Text>
                  <Pressable
                    onPress={() =>
                      router.push(
                        `/my-farm/crop-details?farmId=${encodeURIComponent(farmId)}&cycleId=${encodeURIComponent(lastCompleted.cycleId)}` as any
                      )
                    }
                    style={styles.cropTile}
                  >
                    <Image
                      source={getCropImageSource(lastCompleted.cropName)}
                      style={styles.cropTileImg}
                      contentFit="cover"
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.cropTileTitle}>{lastCompleted.cropName}</Text>
                      <Text style={styles.muted}>
                        {lastCompleted.botanicalFamily} · Completed ·{' '}
                        {lastCompleted.totalYieldQty > 0 ? `${lastCompleted.totalYieldQty} kg` : '—'}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>
                </View>
              ) : null}

              <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'பண்ணை நினைவகத்தை ஆராயுங்கள்' : 'Explore Farm Memory'}
              </Text>
              <View style={styles.exploreGrid}>
                {[
                  {
                    title: isTamil ? 'சாகுபடி வரலாறு' : 'Cultivation History',
                    img: CARD_HISTORY,
                    onPress: () => setActiveTab('history'),
                  },
                  {
                    title: isTamil ? 'பயிர் சுழற்சி' : 'Crop Rotation Planner',
                    img: CARD_ROTATION,
                    onPress: () => setActiveTab('rotation'),
                  },
                  {
                    title: isTamil ? 'மண் வள வரலாறு' : 'Soil & Nutrient Memory',
                    img: CARD_SOIL,
                    onPress: () => setActiveTab('soil'),
                  },
                  {
                    title: isTamil ? 'பயிர் நோய் வரலாறு' : 'Disease Memory',
                    img: CARD_DISEASE,
                    onPress: () => setActiveTab('disease'),
                  },
                  {
                    title: isTamil ? 'நீர் & உர வரலாறு' : 'Water & Fertilizer',
                    img: CARD_WATER,
                    onPress: () =>
                      router.push(`/my-farm/water?farmId=${encodeURIComponent(farmId)}` as any),
                  },
                  {
                    title: isTamil ? 'பருவ ஒப்பீடு' : 'Seasonal Insights',
                    img: CARD_INSIGHTS,
                    onPress: () => setActiveTab('insights'),
                  },
                ].map((item) => (
                  <Pressable
                    key={item.title}
                    onPress={item.onPress}
                    style={styles.exploreCard}
                  >
                    <Image source={item.img} style={styles.exploreImg} contentFit="cover" />
                    <LinearGradient
                      colors={['rgba(0,0,0,0)', 'rgba(14,34,16,0.84)']}
                      locations={[0.42, 1]}
                      style={styles.exploreImg}
                    />
                    <Text style={[styles.exploreLabel, isTamil && styles.tamilBold]}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Pressable onPress={() => setAdvisorOpen(true)} style={styles.advisorBanner}>
                <View style={styles.advisorCircle}>
                  <SparkleAiIcon size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.advisorTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'கிருஷி AI ஆலோசகரிடம் கேளுங்கள்' : 'Ask Krishi AI Farm Advisor'}
                  </Text>
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'உங்கள் பண்ணை வரலாற்றின் அடிப்படையில் உடனடி பதில்கள்.'
                      : 'Ask about past crops, soil changes, diseases or next season.'}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </View>
          ) : activeTab === 'history' ? (
            <CultivationHistoryView
              memory={memory}
              isTamil={isTamil}
              onOpenCycle={(cid) =>
                router.push(
                  `/my-farm/crop-details?farmId=${encodeURIComponent(farmId)}&cycleId=${encodeURIComponent(cid)}` as any
                )
              }
            />
          ) : activeTab === 'rotation' ? (
            <CropRotationPlannerAndRecsView
              memory={memory}
              recommendations={recommendations}
              isGenerating={isGenerating}
              isOffline={!isOnline}
              isTamil={isTamil}
              onGenerate={handleGenerateRecommendations}
              onPlanCrop={(cropId) =>
                router.push(
                  `/my-farm/add-crop?farmId=${encodeURIComponent(farmId)}&cropId=${encodeURIComponent(cropId)}` as any
                )
              }
            />
          ) : activeTab === 'soil' ? (
            <SoilMemoryView
              memory={memory}
              isTamil={isTamil}
              onOpenSoilModule={() =>
                router.push(`/my-farm/soil?farmId=${encodeURIComponent(farmId)}` as any)
              }
            />
          ) : activeTab === 'disease' ? (
            <DiseaseMemoryView
              memory={memory}
              isTamil={isTamil}
              onOpenDiagnose={() => router.push('/(tabs)/diagnose' as any)}
            />
          ) : (
            <SeasonalComparisonView memory={memory} isTamil={isTamil} />
          )}
        </View>
      </ScrollView>

      <AiFarmAdvisorModal
        visible={advisorOpen}
        farmName={targetFarm?.name || ''}
        isTamil={isTamil}
        isOffline={!isOnline}
        onClose={() => setAdvisorOpen(false)}
        onAsk={async (q) => {
          if (!session || !farmId) return null;
          const res = await askFarmAdvisor(session, farmId, q, isTamil ? 'ta' : 'en');
          return res.ok && res.data ? res.data : null;
        }}
        onNavigateScreen={(scr) => {
          if (scr === 'rotation') setActiveTab('rotation');
          else if (scr === 'crops') setActiveTab('history');
          else if (scr === 'soil') setActiveTab('soil');
          else if (scr === 'water')
            router.push(`/my-farm/water?farmId=${encodeURIComponent(farmId)}` as any);
          else if (scr === 'finances')
            router.push(`/my-farm/finances?farmId=${encodeURIComponent(farmId)}` as any);
          else if (scr === 'diary')
            router.push(`/my-farm/diary?farmId=${encodeURIComponent(farmId)}` as any);
        }}
      />

      <FarmSelectorModal
        visible={farmModalOpen}
        farms={farms}
        activeFarmId={farmId || null}
        onSelectFarm={(nextFarmId) => {
          setFarmModalOpen(false);
          if (nextFarmId === farmId) return;
          setMemory(null);
          setRecommendations(null);
          setCachedAt(null);
          setIsLoading(true);
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
        }}
        onAddFarm={() => {
          setFarmModalOpen(false);
          router.push('/onboarding/farm-location?mode=add');
        }}
        onClose={() => setFarmModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: {
    minHeight: 196,
    paddingHorizontal: 16,
    paddingBottom: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  farmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    minHeight: 40,
    maxWidth: 160,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  farmPillText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  areaPill: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    minHeight: 36,
    borderRadius: 999,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  areaPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  heroHeadingBox: { marginTop: 18, gap: 4 },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 22, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052' },
  tabBar: { paddingHorizontal: 16, gap: 8, paddingVertical: 10 },
  tabPill: {
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: '#F3F7F0',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  tabPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  tabPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  tabPillTextActive: { color: '#FFFFFF' },
  body: { paddingHorizontal: 16, paddingTop: 4 },
  loadingWrap: { paddingVertical: 48, alignItems: 'center' },
  stack: { gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  staleBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
  },
  staleText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryCard: {
    width: '48.5%',
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 4,
  },
  summaryVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  summaryLbl: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  cropTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  cropTileImg: { width: 54, height: 54, borderRadius: 12 },
  cropTileTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  chevron: { fontSize: 22, color: '#536052', fontWeight: '600' },
  exploreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  exploreCard: {
    width: '48.3%',
    height: 118,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
  },
  exploreImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  exploreLabel: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#FFFFFF' },
  advisorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  advisorCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advisorTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
