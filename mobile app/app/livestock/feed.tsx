import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  FeedScreenHeader,
  FeedSummaryGrid,
} from '../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../context/FarmContext';
import { useFeedPlanFlow } from '../../context/FeedPlanFlowContext';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import { getFeedProfileLabel } from '../../services/cattleClassificationLabels';
import { getPlanStatusLabel } from '../../services/feedPlanLabels';
import {
  fetchFarmFeedPlanSummary,
  type FarmFeedPlanSummary,
} from '../../services/cattleFeedPlanService';

const HERO_IMG = require('../../assets/images/livestock/feed/feed-dashboard.webp');
const COW_PLACEHOLDER = require('../../assets/images/livestock/cow-placeholder-01.webp');
const IMG_SELECT_CATTLE = require('../../assets/images/livestock/feed/select-cattle.webp');
const IMG_RECOMMEND = require('../../assets/images/livestock/feed/feed-recommendation.webp');
const IMG_REVIEW = require('../../assets/images/livestock/feed/review-feed-plan.webp');
const IMG_FARM_REQ = require('../../assets/images/livestock/feed/farm-requirements.webp');

export default function FeedNutritionDashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const { handleBack } = useModuleNavigation({ initialTab: 'main', fallbackRoute: '/livestock' });
  const { resetFlow, setSelectedCow } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [summary, setSummary] = useState<FarmFeedPlanSummary | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarm?.farmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cowRes, sumRes] = await Promise.all([
      fetchCowDashboardSummary(s, activeFarm.farmId),
      fetchFarmFeedPlanSummary(s, activeFarm.farmId),
    ]);
    setCows(cowRes.cows);
    setSummary(sumRes.summary);
    setFromCache(sumRes.fromCache);
    setLastSyncedAt(sumRes.lastSyncedAt);
    setLoading(false);
  }, [activeFarm?.farmId]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const dailyCostDisplay =
    summary?.combinedDailyEstimatedCostINR !== null &&
    summary?.combinedDailyEstimatedCostINR !== undefined
      ? summary.partialCost
        ? `₹${summary.combinedDailyEstimatedCostINR}*`
        : `₹${summary.combinedDailyEstimatedCostINR}`
      : summary?.partialCost
      ? isTamil
        ? 'பகுதி'
        : 'Partial'
      : '—';

  const summaryItems = [
    {
      key: 'total',
      label: isTamil ? 'மொத்த கால்நடைகள்' : 'Total Cattle',
      value: String(summary?.totalCattle ?? cows.length),
    },
    {
      key: 'active',
      label: isTamil ? 'செயலில் திட்டங்கள்' : 'Active Plans',
      value: String(summary?.cattleWithActivePlans ?? 0),
      accent: '#08752B',
    },
    {
      key: 'needs',
      label: isTamil ? 'திட்டம் தேவை' : 'Needs Plan',
      value: String(summary?.cattleWithoutPlans ?? cows.length),
      accent: (summary?.cattleWithoutPlans ?? cows.length) > 0 ? '#B45309' : '#142A10',
    },
    {
      key: 'cost',
      label: isTamil ? 'தினசரி மதிப்பீடு' : 'Est. Daily Cost',
      value: dailyCostDisplay,
    },
  ];

  const handleStartCreatePlan = (cow?: CowRecord) => {
    resetFlow(cow || null);
    if (cow) {
      router.push('/livestock/feed/select-feed' as any);
    } else {
      router.push('/livestock/feed/select-cattle' as any);
    }
  };

  const quickActions = [
    {
      key: 'create',
      label: isTamil ? 'திட்டம் உருவாக்கு' : 'Create Plan',
      image: IMG_SELECT_CATTLE,
      onPress: () => handleStartCreatePlan(),
    },
    {
      key: 'recommend',
      label: isTamil ? 'பரிந்துரைகள்' : 'Recommendations',
      image: IMG_RECOMMEND,
      onPress: () => {
        resetFlow(cows[0] || null);
        router.push(
          (cows.length > 0 ? '/livestock/feed/recommendations' : '/livestock/feed/select-cattle') as any
        );
      },
    },
    {
      key: 'history',
      label: isTamil ? 'திட்ட வரலாறு' : 'Plan History',
      image: IMG_REVIEW,
      onPress: () => {
        if (cows.length > 0) {
          setSelectedCow(cows[0]);
          router.push({
            pathname: '/livestock/feed/details' as any,
            params: { animalId: cows[0]._id, tab: 'history' },
          });
        } else {
          router.push('/livestock/feed/select-cattle' as any);
        }
      },
    },
    {
      key: 'requirements',
      label: isTamil ? 'பண்ணை தேவை' : 'Farm Requirements',
      image: IMG_FARM_REQ,
      onPress: () => router.push('/livestock/feed/requirements' as any),
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'தீவனம் & ஊட்டச்சத்து' : 'Feed & Nutrition'}
        subtitle={activeFarm?.name || (isTamil ? 'பண்ணை தேர்ந்தெடுக்கப்பட்டது' : 'Active Farm')}
        onBack={handleBack}
        onBell={() => router.push('/tasks' as any)}
        isTamil={isTamil}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 84 }}
      >
        {/* Hero */}
        <View style={styles.heroWrap}>
          <Image source={HERO_IMG} style={styles.heroImg} contentFit="cover" contentPosition="top" />
          <LinearGradient
            colors={['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.35)', '#FFFFFF']}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroContent}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'தீவனம் & ஊட்டச்சத்து' : 'Feed & Nutrition'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'உங்கள் கால்நடைகளுக்கான தனிப்பயனாக்கப்பட்ட தீவனத் திட்டங்கள்.'
                : 'Personalized feeding plans for your cattle.'}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          {fromCache ? (
            <View style={styles.warnBanner}>
              <Text style={styles.warnText}>
                {isTamil ? 'ஆஃப்லைன் சேமித்த தரவு' : 'Offline cached summary'}
                {lastSyncedAt ? ` · ${lastSyncedAt.slice(0, 16).replace('T', ' ')}` : ''}
              </Text>
            </View>
          ) : null}

          <FeedSummaryGrid items={summaryItems} isTamil={isTamil} />

          {/* Quick Actions */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விரைவு செயல்கள்' : 'Quick Actions'}
          </Text>
          <View style={styles.quickGrid}>
            {quickActions.map((qa) => (
              <Pressable
                key={qa.key}
                onPress={qa.onPress}
                style={styles.quickCard}
                accessibilityRole="button"
              >
                <View style={styles.quickImgWrap}>
                  <Image
                    source={qa.image}
                    style={styles.quickImg}
                    contentFit="cover"
                    contentPosition={
                      qa.key === 'farm'
                        ? { top: '52%', left: '58%' }
                        : { top: '56%', left: '50%' }
                    }
                  />
                </View>
                <View style={styles.quickLabelBox}>
                  <Text style={[styles.quickLabel, isTamil && styles.tamilBold]} numberOfLines={2}>
                    {qa.label}
                  </Text>
                  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M5 12H19M13 6L19 12L13 18"
                      stroke="#164521"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
              </Pressable>
            ))}
          </View>

          {/* Individual Feed Plans */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'தனிப்பட்ட தீவனத் திட்டங்கள்' : 'Individual Feed Plans'}
            </Text>
            <Pressable onPress={() => handleStartCreatePlan()} hitSlop={8}>
              <Text style={styles.linkText}>
                + {isTamil ? 'புதிய திட்டம்' : 'Create Plan'}
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator size="small" color="#08752B" style={{ marginVertical: 16 }} />
          ) : cows.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'கால்நடைகள் பதிவு செய்யப்படவில்லை' : 'No cattle registered yet'}
              </Text>
              <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'தீவனத் திட்டத்தை உருவாக்க முதலில் ஒரு மாடு அல்லது கன்றைச் சேர்க்கவும்.'
                  : 'Register a cow or calf first to build individualized feeding plans.'}
              </Text>
              <Pressable
                onPress={() => router.push('/livestock/add-cow' as any)}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>
                  {isTamil ? 'கால்நடை சேர்க்கவும்' : 'Add Cattle'}
                </Text>
              </Pressable>
            </View>
          ) : (
            cows.map((cow) => {
              const activePlan = summary?.activePlanByAnimalId?.[cow._id] || null;
              const photo = cow.profile_img
                ? { uri: resolveProfileImageUrl(cow.profile_img) || cow.profile_img }
                : COW_PLACEHOLDER;
              const profilesText =
                cow.classification?.feedProfiles
                  ?.map((p) => getFeedProfileLabel(p, lang))
                  .join(' · ') || (isTamil ? 'வகைப்பாடு இல்லை' : 'Not classified');
              const costVal = activePlan?.costSummarySnapshot?.dailyEstimatedCostINR;

              return (
                <View key={cow._id} style={styles.cowPlanCard}>
                  <Pressable
                    onPress={() => {
                      setSelectedCow(cow);
                      router.push({
                        pathname: '/livestock/feed/details' as any,
                        params: { animalId: cow._id },
                      });
                    }}
                    style={styles.cowPlanRow}
                  >
                    <View style={styles.cowThumbWrap}>
                      <Image source={photo} style={styles.cowThumb} contentFit="cover" />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.cowName} numberOfLines={1}>
                        {cow.name || cow.tagId}
                      </Text>
                      <Text style={styles.metaText} numberOfLines={1}>
                        {profilesText}
                      </Text>
                      <View style={styles.badgeRow}>
                        <Text
                          style={[
                            styles.statusPill,
                            !activePlan && { backgroundColor: '#FFF4D6', color: '#92400E' },
                          ]}
                        >
                          {activePlan
                            ? getPlanStatusLabel(activePlan.status, lang)
                            : isTamil
                            ? 'திட்டம் இல்லை'
                            : 'Needs Plan'}
                        </Text>
                        {activePlan?.requiresReview ? (
                          <Text style={styles.reviewPill}>
                            {isTamil ? 'மதிப்பாய்வு தேவை' : 'Review Required'}
                          </Text>
                        ) : null}
                        {costVal !== null && costVal !== undefined ? (
                          <Text style={styles.costText}>
                            ₹{costVal}/{isTamil ? 'நாள்' : 'day'}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>

                  {!activePlan ? (
                    <Pressable
                      onPress={() => handleStartCreatePlan(cow)}
                      style={styles.createPlanBtn}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.createPlanBtnText, isTamil && styles.tamilBold]}>
                        + {isTamil ? 'தீவனத் திட்டம் உருவாக்கு' : 'Create Feed Plan'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="livestock" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  heroWrap: { height: 158, position: 'relative', justifyContent: 'flex-end', overflow: 'hidden' },
  heroImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroContent: { paddingHorizontal: 16, paddingBottom: 14, gap: 3 },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 22, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  body: { paddingHorizontal: 16, gap: 14 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  linkText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#08752B' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  quickImgWrap: { width: '100%', height: 90, overflow: 'hidden' },
  quickImg: { width: '100%', height: '100%' },
  quickLabelBox: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  quickLabel: { flex: 1, fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10' },
  cowPlanCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 10,
  },
  cowPlanRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cowThumbWrap: { width: 58, height: 58, borderRadius: 12, overflow: 'hidden' },
  cowThumb: { width: '100%', height: '100%' },
  cowName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 },
  statusPill: {
    backgroundColor: '#EDF6E5',
    color: '#08752B',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  reviewPill: {
    backgroundColor: '#FFF4D6',
    color: '#92400E',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  costText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  createPlanBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#C5DFBA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPlanBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#08752B' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 18,
    gap: 8,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  emptyBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  warnBanner: {
    backgroundColor: '#FFF4D6',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
