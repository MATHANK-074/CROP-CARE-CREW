import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import {
  BellIcon,
  ChevronDownIcon,
  LocationPinIcon,
} from '../components/home/HomeIcons';
import {
  DASHBOARD_ASSETS,
  V1_ASSETS,
  V2_ASSETS,
  getAgeAppropriateCattlePhoto,
} from '../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../theme/typography';
import { useFarm } from '../context/FarmContext';
import { useAuth, useLanguage } from '../hooks';
import {
  fetchCowDashboardSummary,
  type LivestockDashboardSummary,
} from '../services/livestockService';
import {
  confirmTaskActivity,
  fetchFarmTasks,
  type FarmTaskItem,
} from '../services/farmModulesService';
import { resolveProfileImageUrl } from '../services/profilePhotoService';

const DASH_COLORS = {
  bg: '#FFFFFF',
  primaryGreen: '#164521',
  actionGreen: '#08752B',
  mainText: '#142A10',
  secondaryText: '#536052',
  border: '#DCE6D8',
};

function ArrowRightIcon({ color = '#164521', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6L15 12L9 18"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CalendarHeaderIcon({ color = '#164521', size = 17 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="16" rx="3" stroke={color} strokeWidth="2" />
      <Path d="M8 3V7M16 3V7M3 10H21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function QuickOutlineIcon({
  kind,
  size = 15,
}: {
  kind: 'milk' | 'feed' | 'health' | 'add' | 'herd' | 'stock';
  size?: number;
}) {
  if (kind === 'milk') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M8 4H16M9 4V7L6.5 10.5V19A2 2 0 0 0 8.5 21H15.5A2 2 0 0 0 17.5 19V10.5L15 7V4"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (kind === 'feed' || kind === 'stock') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M7 7C7 4.8 9.2 3 12 3C14.8 3 17 4.8 17 7V19C17 20.1 16.1 21 15 21H9C7.9 21 7 20.1 7 19V7Z"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <Path d="M7 9H17" stroke="#FFFFFF" strokeWidth="1.8" />
      </Svg>
    );
  }
  if (kind === 'health') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 20.5S4 15.2 4 9.5A4.5 4.5 0 0 1 12 6.8A4.5 4.5 0 0 1 20 9.5C20 15.2 12 20.5 12 20.5Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (kind === 'herd') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="6.5" stroke="#FFFFFF" strokeWidth="2" />
        <Path d="M6 7L8.5 9.5M18 7L15.5 9.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="2" />
      <Path d="M12 8.5V15.5M8.5 12H15.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export default function LivestockDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const router = useRouter();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const useTwoByTwoStats = screenWidth < 355 || fontScale > 1.2;
  const scrollSecondaryRow = screenWidth < 385 || fontScale > 1.15;

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [farmModalVisible, setFarmModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<LivestockDashboardSummary>({
    cows: [],
    totalCows: 0,
    lactatingCowsCount: 0,
    milkTodayLiters: null,
    careTasksCount: null,
    healthAlertsCount: null,
    farmScopedSupported: true,
  });
  const [cattleTasks, setCattleTasks] = useState<FarmTaskItem[]>([]);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const loadDashboard = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cowRes, taskRes] = await Promise.all([
      fetchCowDashboardSummary(s, activeFarmId),
      fetchFarmTasks(s, activeFarmId),
    ]);
    setSummary(cowRes);
    if (taskRes.ok && Array.isArray(taskRes.data?.tasks)) {
      const onlyCattle = taskRes.data.tasks.filter(
        (t) =>
          (t.taskDomain === 'cattle_care' || t.taskDomain === 'cattle_feeding') &&
          t.status !== 'cancelled' &&
          t.status !== 'skipped'
      );
      setCattleTasks(onlyCattle);
    }
    setLoading(false);
  }, [activeFarmId]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const pendingCattleTasks = useMemo(
    () => cattleTasks.filter((t) => t.status !== 'done'),
    [cattleTasks]
  );

  const handleCompleteTask = async (task: FarmTaskItem) => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || completingTaskId) return;
    if (task.linkedRecordType && !task.linkedRecordId) {
      router.push('/livestock/care-activities' as any);
      return;
    }
    setCompletingTaskId(task.taskId);
    await confirmTaskActivity(s, activeFarmId, task.taskId, {
      idempotencyKey: `livestock_dash_${task.taskId}_${Date.now()}`,
    });
    setCompletingTaskId(null);
    await loadDashboard();
  };

  const userInitials = useMemo(() => {
    const name = String(session?.user?.name || 'F').trim();
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [session?.user?.name]);

  const avatarUri = resolveProfileImageUrl(session?.user?.profile_img);

  const cowById = useMemo(() => {
    const map = new Map<string, (typeof summary.cows)[number]>();
    for (const c of summary.cows) {
      if (c._id) map.set(c._id, c);
      if (c.cowId) map.set(c.cowId, c);
    }
    return map;
  }, [summary.cows]);

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={DASH_COLORS.primaryGreen} />
      </View>
    );
  }

  const topSafe = Math.max(insets.top, 8);

  const secondaryItems = [
    {
      en: 'Milk\nProduction',
      ta: 'பால்\nஉற்பத்தி',
      route: '/livestock/milk-production',
      asset: DASHBOARD_ASSETS.milkProduction,
    },
    {
      en: 'Reproduction',
      ta: 'இனப்பெருக்கம்',
      route: '/livestock/reproduction',
      asset: DASHBOARD_ASSETS.reproduction,
    },
    {
      en: 'Care\nHistory',
      ta: 'பராமரிப்பு\nவரலாறு',
      route: '/livestock/care-activities',
      asset: DASHBOARD_ASSETS.careHistory,
    },
    {
      en: 'Feed\nPlans',
      ta: 'தீவனத்\nதிட்டம்',
      route: '/livestock/feed',
      asset: DASHBOARD_ASSETS.feedPlans,
    },
    {
      en: 'Income &\nExpenses',
      ta: 'வரவு &\nசெலவு',
      route: '/livestock/finances',
      asset: DASHBOARD_ASSETS.incomeExpenses,
    },
  ] as const;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Compact Natural Farm Hero (165-185dp excluding system status bar) */}
        <View style={[styles.heroWrap, { paddingTop: topSafe, minHeight: topSafe + 174 }]}>
          <Image
            source={V2_ASSETS.livestockHeroV2}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="right center"
          />
          {/* Subtle top scrim for header readability */}
          <LinearGradient
            colors={['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']}
            locations={[0, 0.3, 0.58]}
            style={StyleSheet.absoluteFill}
          />
          {/* Localized left scrim only behind text so cow & calf on right stay crisp */}
          <LinearGradient
            colors={['rgba(255,255,255,0.86)', 'rgba(255,255,255,0.52)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            locations={[0, 0.38, 0.62]}
            style={StyleSheet.absoluteFill}
          />
          {/* Smooth bottom fade into white content background */}
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', '#FFFFFF']}
            locations={[0.72, 0.91, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topBar}>
            <KrishiGuardBrand compact variant="dark" />
            <View style={styles.topActions}>
              <Pressable
                onPress={() => router.push('/livestock/notifications' as any)}
                style={styles.iconCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <BellIcon size={19} color={DASH_COLORS.mainText} />
                {pendingCattleTasks.length > 0 ? <View style={styles.bellDot} /> : null}
              </Pressable>
              <Pressable
                onPress={() => router.push('/profile' as any)}
                style={styles.avatarBtn}
                accessibilityRole="button"
                accessibilityLabel="Profile"
              >
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
                ) : (
                  <Text style={styles.avatarText}>{userInitials}</Text>
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.heroTextCol}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'கால்நடை' : 'Livestock'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={2}>
              {isTamil
                ? 'உங்கள் மந்தை, தீவனம் மற்றும் இனப்பெருக்கத்தை ஒரே இடத்தில் நிர்வகிக்கவும்.'
                : 'Manage your herd, feed and reproduction in one place.'}
            </Text>
            <Pressable
              onPress={() => setFarmModalVisible(true)}
              style={styles.farmPill}
              accessibilityRole="button"
            >
              <LocationPinIcon size={13} color={DASH_COLORS.primaryGreen} />
              <Text style={[styles.farmPillText, isTamil && styles.tamilBody]} numberOfLines={1}>
                {activeFarm?.name || (isTamil ? 'பண்ணை தேர்வு' : 'Select Farm')}
                {activeFarm?.district ? `, ${activeFarm.district}` : ''}
              </Text>
              <ChevronDownIcon size={13} color={DASH_COLORS.primaryGreen} />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          {/* 2. Compact 4-Column Summary Metrics Row (2x2 fallback on narrow/large-font) */}
          <View style={[styles.statsRow, useTwoByTwoStats && styles.statsRowWrap]}>
            <View style={[styles.statCard, styles.statGreen, useTwoByTwoStats && styles.statHalf]}>
              <View style={styles.statTop}>
                <Image source={V2_ASSETS.cattleStat} style={styles.statIcon} contentFit="contain" />
                <Text style={[styles.statLabel, isTamil && styles.tamilBody]} numberOfLines={2}>
                  {isTamil ? 'கால்நடை' : 'Total Cattle'}
                </Text>
              </View>
              <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {summary.totalCows}
              </Text>
            </View>

            <View style={[styles.statCard, styles.statBlue, useTwoByTwoStats && styles.statHalf]}>
              <View style={styles.statTop}>
                <Image source={V2_ASSETS.milkCan3d} style={styles.statIcon} contentFit="contain" />
                <Text style={[styles.statLabel, isTamil && styles.tamilBody]} numberOfLines={2}>
                  {isTamil ? 'பால்' : 'Milk Today'}
                </Text>
              </View>
              <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {summary.lactatingCowsCount > 0 && summary.milkTodayLiters !== null
                  ? `${summary.milkTodayLiters} L`
                  : '—'}
              </Text>
            </View>

            <View style={[styles.statCard, styles.statLavender, useTwoByTwoStats && styles.statHalf]}>
              <View style={styles.statTop}>
                <Image
                  source={V2_ASSETS.reproductionCalendar3d}
                  style={styles.statIcon}
                  contentFit="contain"
                />
                <Text style={[styles.statLabel, isTamil && styles.tamilBody]} numberOfLines={2}>
                  {isTamil ? 'இனப்பெருக்கம்' : 'Reproductive'}
                </Text>
              </View>
              <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {summary.careTasksCount !== null ? `${summary.careTasksCount}` : '—'}
              </Text>
            </View>
          </View>

          {/* 4. Quick Actions — 4 Full Photographic Cards in 1 Row (72-88dp) */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விரைவுச் செயல்கள்' : 'Quick Actions'}
          </Text>
          <View style={styles.quickRow}>
            {(
              [
                {
                  key: 'milk',
                  kind: 'milk',
                  en: 'Record\nMilk',
                  ta: 'பால்\nபதிவு',
                  route: '/livestock/milk',
                  asset: DASHBOARD_ASSETS.recordMilk,
                },
                {
                  key: 'feed',
                  kind: 'feed',
                  en: 'Record\nFeed',
                  ta: 'தீவனம்\nபதிவு',
                  route: '/livestock/feed',
                  asset: DASHBOARD_ASSETS.recordFeed,
                },
                {
                  key: 'health',
                  kind: 'health',
                  en: 'Record\nHealth',
                  ta: 'உடல்நலம்\nபதிவு',
                  route: '/livestock/health',
                  asset: DASHBOARD_ASSETS.recordHealth,
                },
                {
                  key: 'add',
                  kind: 'add',
                  en: 'Add\nCattle',
                  ta: 'கால்நடை\nசேர்',
                  route: '/livestock/add-cow',
                  asset: DASHBOARD_ASSETS.addCattle,
                },
              ] as const
            ).map((qa) => (
              <Pressable
                key={qa.key}
                onPress={() => router.push(qa.route as any)}
                style={styles.quickPhotoCard}
                accessibilityRole="button"
              >
                <Image source={qa.asset} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient
                  colors={['rgba(16,38,22,0.06)', 'rgba(16,38,22,0.84)']}
                  locations={[0.22, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.quickPhotoBottom}>
                  <QuickOutlineIcon kind={qa.kind} size={15} />
                  <Text style={[styles.quickPhotoText, isTamil && styles.tamilBold]} numberOfLines={2}>
                    {isTamil ? qa.ta : qa.en}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>

          {/* 5. Livestock Management — 2 Primary Photographic Cards (85-100dp) */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'கால்நடை மேலாண்மை' : 'Livestock Management'}
          </Text>
          <View style={styles.mgmtRow}>
            <Pressable
              onPress={() => router.push('/livestock/herd' as any)}
              style={styles.mgmtCard}
              accessibilityRole="button"
            >
              <Image
                source={DASHBOARD_ASSETS.herdInventory}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition="right center"
              />
              <LinearGradient
                colors={['rgba(16,38,22,0.12)', 'rgba(16,38,22,0.88)']}
                locations={[0.15, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.mgmtContentRow}>
                <View style={styles.mgmtTextCol}>
                  <View style={styles.mgmtIconTitleRow}>
                    <QuickOutlineIcon kind="herd" size={14} />
                    <Text style={[styles.mgmtTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                      {isTamil ? 'மந்தை பட்டியல்' : 'Herd Inventory'}
                    </Text>
                  </View>
                  <Text style={[styles.mgmtSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                    {summary.totalCows} {isTamil ? 'செயலில் உள்ள கால்நடை' : 'Active Cattle'}
                  </Text>
                </View>
                <View style={styles.mgmtArrowCircle}>
                  <ArrowRightIcon color={DASH_COLORS.primaryGreen} size={13} />
                </View>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/livestock/feed-inventory' as any)}
              style={styles.mgmtCard}
              accessibilityRole="button"
            >
              <Image
                source={DASHBOARD_ASSETS.feedInventory}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <LinearGradient
                colors={['rgba(16,38,22,0.12)', 'rgba(16,38,22,0.88)']}
                locations={[0.15, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.mgmtContentRow}>
                <View style={styles.mgmtTextCol}>
                  <View style={styles.mgmtIconTitleRow}>
                    <QuickOutlineIcon kind="stock" size={14} />
                    <Text style={[styles.mgmtTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                      {isTamil ? 'தீவன இருப்பு' : 'Feed Inventory'}
                    </Text>
                  </View>
                  <Text style={[styles.mgmtSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                    {isTamil ? 'தீவன இருப்பு முன்னோட்டம்' : 'Fodder & Stock Preview'}
                  </Text>
                </View>
                <View style={styles.mgmtArrowCircle}>
                  <ArrowRightIcon color={DASH_COLORS.primaryGreen} size={13} />
                </View>
              </View>
            </Pressable>
          </View>

          {/* 6. Secondary Management — 5 Compact Photographic Cards in 1 Row (75-90dp) */}
          {scrollSecondaryRow ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.secondaryScrollContent}
            >
              {secondaryItems.map((item) => (
                <Pressable
                  key={item.route}
                  onPress={() => router.push(item.route as any)}
                  style={[styles.secondaryPhotoCard, styles.secondaryPhotoFixed]}
                  accessibilityRole="button"
                >
                  <Image source={item.asset} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <LinearGradient
                    colors={['rgba(16,38,22,0.06)', 'rgba(16,38,22,0.86)']}
                    locations={[0.25, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <Text style={[styles.secondaryPhotoLabel, isTamil && styles.tamilBold]} numberOfLines={2}>
                    {isTamil ? item.ta : item.en}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.secondaryRow}>
              {secondaryItems.map((item) => (
                <Pressable
                  key={item.route}
                  onPress={() => router.push(item.route as any)}
                  style={[styles.secondaryPhotoCard, { flex: 1 }]}
                  accessibilityRole="button"
                >
                  <Image source={item.asset} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <LinearGradient
                    colors={['rgba(16,38,22,0.06)', 'rgba(16,38,22,0.86)']}
                    locations={[0.25, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <Text style={[styles.secondaryPhotoLabel, isTamil && styles.tamilBold]} numberOfLines={2}>
                    {isTamil ? item.ta : item.en}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="livestock" />

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={selectFarm}
        onAddFarm={() => {
          setFarmModalVisible(false);
          router.push('/onboarding/farm-location?mode=add');
        }}
        onClose={() => setFarmModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: DASH_COLORS.bg },
  center: {
    flex: 1,
    backgroundColor: DASH_COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },

  heroWrap: {
    position: 'relative',
    paddingBottom: 10,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 4,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: DASH_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: DASH_COLORS.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarImg: { width: 44, height: 44 },
  avatarText: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: '#FFFFFF' },

  heroTextCol: {
    paddingHorizontal: 14,
    paddingTop: 2,
    gap: 4,
    maxWidth: '64%',
  },
  heroTitle: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 26,
    lineHeight: 30,
    color: DASH_COLORS.mainText,
    letterSpacing: -0.5,
  },
  heroSub: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16.5,
    color: '#344736',
  },
  farmPill: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: DASH_COLORS.border,
  },
  farmPillText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    color: DASH_COLORS.primaryGreen,
    maxWidth: 160,
  },

  body: { paddingHorizontal: 14, paddingTop: 4, gap: 12 },

  statsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  statsRowWrap: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  statCard: {
    flex: 1,
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
    justifyContent: 'space-between',
  },
  statHalf: {
    flex: undefined,
    width: '48.5%',
  },
  statGreen: { backgroundColor: '#EDF7EA', borderColor: '#D3EAD0' },
  statBlue: { backgroundColor: '#EAF4FB', borderColor: '#CFE4F5' },
  statAmber: { backgroundColor: '#FEF5E6', borderColor: '#F8DFB4' },
  statLavender: { backgroundColor: '#F3EEFD', borderColor: '#E0D4F8' },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statIcon: { width: 18, height: 18 },
  statLabel: {
    flex: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 10,
    lineHeight: 12,
    color: DASH_COLORS.primaryGreen,
  },
  statVal: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 15.5,
    color: DASH_COLORS.actionGreen,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  sectionTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 16.5,
    color: DASH_COLORS.mainText,
    flexShrink: 1,
  },
  viewAllBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  linkText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    color: DASH_COLORS.actionGreen,
  },

  activityList: { gap: 7 },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DASH_COLORS.border,
    overflow: 'hidden',
    paddingRight: 4,
  },
  activityLeftAccent: {
    width: 3.5,
    alignSelf: 'stretch',
    backgroundColor: DASH_COLORS.actionGreen,
  },
  activityMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingLeft: 8,
    paddingVertical: 6,
  },
  activityThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#F3F7F0',
  },
  activityInfo: { flex: 1, gap: 3 },
  taskTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
    color: DASH_COLORS.mainText,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  categoryBadge: {
    backgroundColor: '#E8F5E5',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  categoryBadgeText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 10,
    color: DASH_COLORS.primaryGreen,
  },
  sessionText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 10.5,
    color: DASH_COLORS.secondaryText,
  },
  completeCircleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeCircleInner: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: DASH_COLORS.actionGreen,
    backgroundColor: '#F7FBF5',
  },

  emptyCard: {
    backgroundColor: '#F8FBF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DASH_COLORS.border,
    padding: 12,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 13.5,
    color: DASH_COLORS.mainText,
  },
  emptySub: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 11.5,
    color: DASH_COLORS.secondaryText,
  },

  quickRow: {
    flexDirection: 'row',
    gap: 7,
  },
  quickPhotoCard: {
    flex: 1,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 7,
  },
  quickPhotoBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  quickPhotoText: {
    flex: 1,
    fontFamily: fontFamilies.displayBold,
    fontSize: 11,
    lineHeight: 13.5,
    color: '#FFFFFF',
  },

  mgmtRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mgmtCard: {
    flex: 1,
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
  },
  mgmtContentRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  mgmtTextCol: { flex: 1, gap: 2 },
  mgmtIconTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mgmtTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  mgmtSub: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 10.5,
    color: '#E6F2E4',
  },
  mgmtArrowCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryRow: {
    flexDirection: 'row',
    gap: 6,
  },
  secondaryScrollContent: {
    gap: 8,
    paddingRight: 4,
  },
  secondaryPhotoCard: {
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 6,
  },
  secondaryPhotoFixed: {
    width: 82,
  },
  secondaryPhotoLabel: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 10.5,
    lineHeight: 13,
    color: '#FFFFFF',
    textAlign: 'center',
  },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilMedium },
});
