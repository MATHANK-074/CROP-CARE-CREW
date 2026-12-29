import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image as RNImage,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BellIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  LayersIcon,
  LeafAccentIcon,
  LocationPinIcon,
  OfflineCloudIcon,
  PlusIcon,
  RefreshIcon,
} from '../components/home/HomeIcons';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { HomeWeatherCard } from '../components/home/HomeWeatherCard';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import { FloatingKrishiAI } from '../components/home/FloatingKrishiAI';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import { useAuth, useLanguage } from '../hooks';
import { useActiveFarmCrops } from '../hooks/useActiveFarmCrops';
import { useSync } from '../context/SyncContext';
import { useFarmWeather } from '../hooks/useFarmWeather';
import {
  fetchFarmTasks,
  getCachedFarmTasks,
  type FarmTaskItem,
  type FarmTasksSummary,
} from '../services/farmModulesService';
import {
  formatCropAgeLabel,
  partitionHomeTasks,
} from '../services/homeDashboardUtils';
import { getActivitySpecificImage, getTaskCatLabel } from '../components/tasks/TaskViews';
import { resolveProfileImageUrl } from '../services/profilePhotoService';
import { fetchUnreadCount } from '../services/notificationService';
import type { SyncStatus } from '../types/weather';

const HOME_HERO_IMAGE = require('../assets/images/home/home-farm-background.webp');
const SOIL_MOISTURE_IMAGE = require('../assets/images/water/irrigation-sensor.webp');
const SOIL_NUTRIENT_IMAGE = require('../assets/images/farm-memory/soil-memory.webp');
const QUICK_SCAN_IMG = require('../assets/images/home/quick-scan-plant.webp');
const QUICK_SOIL_IMG = require('../assets/images/home/quick-soil-health.webp');
const QUICK_SUITABILITY_IMG = require('../assets/images/crop-suitability/crop-suitability-hero.webp');
const QUICK_TREATMENT_IMG = require('../assets/images/home/quick-treatment-recovery.webp');

function getHomeTaskImage(task: FarmTaskItem) {
  const lowerTitle = (task.title || '').toLowerCase();
  const lowerRule = (task.ruleRef || '').toLowerCase();
  if (lowerTitle.includes('moisture') || lowerRule.includes('moisture')) {
    return SOIL_MOISTURE_IMAGE;
  }
  if (
    lowerTitle.includes('nutrient') ||
    lowerRule.includes('nutrient') ||
    lowerTitle.includes('soil') ||
    lowerRule.includes('soil')
  ) {
    return SOIL_NUTRIENT_IMAGE;
  }
  return getActivitySpecificImage(task);
}

function formatCompactTaskTitle(rawTitle: string): string {
  const trimmed = (rawTitle || '').trim();
  const primary = trimmed.split(/\s+[—–-]\s+|:\s+|\s+\(/)[0]?.trim() || trimmed;
  return primary.length >= 6 ? primary : trimmed;
}

function formatTaskScheduleLabel(dueDate?: string, isTamil?: boolean): string {
  if (!dueDate) return isTamil ? 'இன்று' : 'Today';
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return isTamil ? 'இன்று' : 'Today';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
  const dayDiff = Math.round((startOfTarget - startOfToday) / 86400000);

  if (dayDiff === 0) return isTamil ? 'இன்று' : 'Today';
  if (dayDiff === -1) return isTamil ? 'நேற்று' : 'Yesterday';
  if (dayDiff === 1) return isTamil ? 'நாளை' : 'Tomorrow';

  return parsed.toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

function getInitials(name?: string | null): string {
  const clean = (name || '').trim();
  if (!clean) return 'KG';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getSyncPillConfig(
  status: SyncStatus,
  t: ReturnType<typeof useLanguage>['t']
): {
  label: string;
  bg: string;
  text: string;
} {
  switch (status) {
    case 'syncing':
      return {
        label: t.home.syncSyncing,
        bg: 'rgba(237, 246, 229, 0.96)',
        text: '#164521',
      };
    case 'offline':
      return {
        label: t.home.syncOffline,
        bg: 'rgba(254, 244, 220, 0.96)',
        text: '#825B0C',
      };
    case 'pending_changes':
      return {
        label: t.home.syncPending,
        bg: 'rgba(254, 244, 220, 0.96)',
        text: '#825B0C',
      };
    case 'conflict':
      return {
        label: t.home.syncConflict,
        bg: 'rgba(253, 236, 234, 0.96)',
        text: '#9B2C2C',
      };
    case 'sync_failed':
      return {
        label: t.home.syncFailed,
        bg: 'rgba(253, 236, 234, 0.96)',
        text: '#9B2C2C',
      };
    case 'all_synced':
    default:
      return {
        label: t.home.syncAllSynced,
        bg: 'rgba(255, 255, 255, 0.94)',
        text: '#164521',
      };
  }
}

function renderSyncIcon(status: SyncStatus, color: string) {
  switch (status) {
    case 'syncing':
      return <RefreshIcon size={13} color={color} />;
    case 'offline':
      return <OfflineCloudIcon size={14} color={color} />;
    default:
      return <CheckCircleIcon size={14} color={color} />;
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language, t } = useLanguage();
  const { overview: syncOverview, isSyncing: isCentralSyncing } = useSync();
  const isTamil = language === 'ta';

  const [farmModalVisible, setFarmModalVisible] = useState(false);

  const {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    weather,
    syncStatus,
    isOnline,
    isLoadingFarms,
    isRefreshing,
    errorType,
    refreshWeather,
  } = useFarmWeather();

  const {
    activeCrops,
    isLoading: isLoadingCrops,
  } = useActiveFarmCrops();

  const [homeTasks, setHomeTasks] = useState<FarmTaskItem[]>([]);
  const [homeTaskSummary, setHomeTaskSummary] = useState<FarmTasksSummary | null>(null);
  const [homeTasksLoading, setHomeTasksLoading] = useState(false);
  const [homeTasksError, setHomeTasksError] = useState(false);
  const homeFarmIdRef = useRef(activeFarmId);
  homeFarmIdRef.current = activeFarmId;

  const loadHomeTasks = useCallback(async () => {
    const uid = session?.user?.id || '';
    const fid = activeFarmId || '';
    // Clear previous farm's tasks immediately so stale farm data never leaks on farm switch
    setHomeTasks([]);
    setHomeTaskSummary(null);
    setHomeTasksError(false);

    if (!session || !uid || !fid) {
      setHomeTasksLoading(false);
      return;
    }

    setHomeTasksLoading(true);
    let hadCache = false;
    try {
      const cached = await getCachedFarmTasks(uid, fid);
      if (cached && homeFarmIdRef.current === fid) {
        setHomeTasks(cached.data.tasks);
        setHomeTaskSummary(cached.data.summary);
        hadCache = true;
      }
      const res = await fetchFarmTasks(session, fid);
      if (homeFarmIdRef.current === fid) {
        if (res.ok && res.data) {
          setHomeTasks(res.data.tasks);
          setHomeTaskSummary(res.data.summary);
          setHomeTasksError(false);
        } else if (!hadCache) {
          setHomeTasksError(true);
        }
      }
    } finally {
      if (homeFarmIdRef.current === fid) {
        setHomeTasksLoading(false);
      }
    }
  }, [activeFarmId, session]);

  useFocusEffect(
    useCallback(() => {
      loadHomeTasks();
    }, [loadHomeTasks])
  );

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t.home.greetingMorning;
    if (hour < 17) return t.home.greetingAfternoon;
    return t.home.greetingEvening;
  }, [t.home.greetingAfternoon, t.home.greetingEvening, t.home.greetingMorning]);

  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!session) {
        setUnreadNotifCount(0);
        return undefined;
      }
      fetchUnreadCount(session)
        .then((count) => {
          if (active) setUnreadNotifCount(count);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [session])
  );

  const effectiveHomeSyncStatus: SyncStatus = useMemo(() => {
    if (!isOnline || syncOverview.visualStatus === 'offline') return 'offline';
    if (isCentralSyncing || syncOverview.visualStatus === 'syncing') return 'syncing';
    if (syncOverview.visualStatus === 'needs_attention') return 'conflict';
    if (syncOverview.visualStatus === 'failed') return 'sync_failed';
    if (syncOverview.visualStatus === 'pending') return 'pending_changes';
    if (syncOverview.visualStatus === 'unavailable') return syncStatus;
    return syncStatus === 'offline' || syncStatus === 'sync_failed' || syncStatus === 'pending_changes'
      ? syncStatus
      : 'all_synced';
  }, [isCentralSyncing, isOnline, syncOverview.visualStatus, syncStatus]);

  const taskPartitions = useMemo(() => partitionHomeTasks(homeTasks), [homeTasks]);

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const farmerName = (session?.user?.name || 'Farmer').trim();
  const avatarUri = resolveProfileImageUrl(session?.user?.profile_img);
  const syncPill = getSyncPillConfig(effectiveHomeSyncStatus, t);

  const farmSelectorLabel = activeFarm
    ? activeFarm.district
      ? `${activeFarm.name} · ${activeFarm.district}`
      : activeFarm.name
    : t.home.noFarmSelected;

  const farmCountLabel =
    farms.length === 1
      ? t.home.farmCountSingular
      : t.home.farmCountPlural.replace('{{count}}', String(farms.length));

  const handleOpenAddFarm = () => {
    router.push('/onboarding/farm-location?mode=add');
  };

  const handleNotificationsPress = () => {
    router.push('/notifications' as any);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroContainer, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          <Image
            source={HOME_HERO_IMAGE}
            style={styles.heroImage}
            contentFit="cover"
            contentPosition="right center"
            transition={150}
          />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.92)',
              'rgba(255,255,255,0.68)',
              'rgba(255,255,255,0.10)',
            ]}
            start={{ x: 0, y: 0.25 }}
            end={{ x: 0.92, y: 0.55 }}
            style={styles.heroOverlay}
          />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.86)',
              'rgba(255,255,255,0.0)',
              'rgba(255,255,255,0.0)',
              '#FFFFFF',
            ]}
            locations={[0, 0.28, 0.72, 1]}
            style={styles.heroOverlay}
          />

          <View style={styles.heroContent}>
            <View style={styles.topHeaderRow}>
              <View style={styles.brandWrap}>
                <KrishiGuardBrand compact variant="dark" />
              </View>

              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => router.push('/profile/sync-settings' as any)}
                  style={[styles.syncIconBtn, { backgroundColor: syncPill.bg }]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={syncPill.label}
                  accessibilityHint={
                    isTamil
                      ? 'முழு ஒத்திசைவு நிலையைப் பார்க்க தட்டவும்'
                      : 'Tap to view full sync status'
                  }
                >
                  {renderSyncIcon(effectiveHomeSyncStatus, syncPill.text)}
                </Pressable>

                <Pressable
                  onPress={handleNotificationsPress}
                  style={styles.iconCircleBtn}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={t.home.notificationsTitle}
                >
                  <BellIcon size={18} color="#142A10" />
                  {unreadNotifCount > 0 && (
                    <View style={styles.notifBadge}>
                      <Text style={styles.notifBadgeText}>
                        {unreadNotifCount > 99 ? '99+' : String(unreadNotifCount)}
                      </Text>
                    </View>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => router.push('/profile')}
                  style={styles.avatarButton}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={farmerName}
                >
                  {avatarUri ? (
                    <RNImage source={{ uri: avatarUri }} style={styles.avatarImage} />
                  ) : (
                    <Text style={styles.avatarInitials}>{getInitials(farmerName)}</Text>
                  )}
                </Pressable>
              </View>
            </View>

            <View style={styles.greetingBlock}>
              <Text style={[styles.greetingPrefix, isTamil && styles.tamilSemiBold]}>
                {greetingText}
              </Text>
              <View style={styles.farmerNameRow}>
                <Text
                  numberOfLines={1}
                  style={[styles.farmerNameText, isTamil && styles.tamilBold]}
                >
                  {`${farmerName}!`}
                </Text>
                <LeafAccentIcon size={22} />
              </View>
              <Text style={[styles.greetingSubline, isTamil && styles.tamilBody]}>
                {t.home.greetingSubline}
              </Text>
            </View>

            <View style={styles.farmRow}>
              <Pressable
                onPress={() =>
                  farms.length > 0 ? setFarmModalVisible(true) : handleOpenAddFarm()
                }
                style={styles.farmSelectorPill}
                accessibilityRole="button"
              >
                <LocationPinIcon size={15} color="#164521" />
                <Text
                  numberOfLines={1}
                  style={[styles.farmSelectorText, isTamil && styles.tamilBold]}
                >
                  {farmSelectorLabel}
                </Text>
                <ChevronDownIcon size={15} color="#164521" />
              </Pressable>

              {farms.length > 0 ? (
                <Pressable
                  onPress={() => setFarmModalVisible(true)}
                  style={styles.farmCountPill}
                  accessibilityRole="button"
                >
                  <LayersIcon size={14} color="#164521" />
                  <Text style={[styles.farmCountText, isTamil && styles.tamilBold]}>
                    {farmCountLabel}
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleOpenAddFarm}
                  style={styles.addFarmPill}
                  accessibilityRole="button"
                >
                  <PlusIcon size={15} color="#FFFFFF" />
                  <Text style={[styles.addFarmPillText, isTamil && styles.tamilBold]}>
                    {t.home.addFarmAction}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <View style={styles.weatherSection}>
          <HomeWeatherCard
            weather={weather}
            elevationMeters={activeFarm?.elevationMeters ?? null}
            isLoading={isLoadingFarms}
            isRefreshing={isRefreshing}
            isOnline={isOnline}
            errorType={errorType}
            onRefresh={() => refreshWeather(true)}
            onAddFarmLocation={handleOpenAddFarm}
          />
        </View>

        {/* Actionable No-Farm State */}
        {!activeFarm && !isLoadingFarms ? (
          <View style={styles.sectionWrap}>
            <View style={styles.noFarmCard}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'உங்கள் முதல் பண்ணையைச் சேர்க்கவும்' : 'Register Your First Farm'}
              </Text>
              <Text style={[styles.noFarmSub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'வானிலை, இன்றைய பணிகள் மற்றும் பயிர் கண்காணிப்பைப் பெற உங்கள் பண்ணையை அமைக்கவும்.'
                  : 'Set up your farm location and area to unlock weather, daily tasks, and crop tracking.'}
              </Text>
              <Pressable onPress={handleOpenAddFarm} style={styles.primaryCtaBtn}>
                <PlusIcon size={16} color="#FFFFFF" />
                <Text style={[styles.primaryCtaText, isTamil && styles.tamilBold]}>
                  {t.home.addFarmAction}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Today's Work (Strictly Local Today + Separate Overdue Alert) */}
        {activeFarm ? (
          <View style={styles.homeTasksWrap}>
            <View style={styles.homeTasksHeader}>
              <Text style={[styles.homeTasksTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'இன்றைய பணிகள்' : "Today's Work"}
              </Text>
              <Pressable onPress={() => router.push('/tasks')} hitSlop={8}>
                <Text style={[styles.homeTasksLink, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்தும் ›' : 'View All ›'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.homeProgressBlock}>
              <View style={styles.homeProgressMetaRow}>
                <Text style={[styles.homeTasksMeta, isTamil && styles.tamilBody]}>
                  {taskPartitions.todayPending.length} {isTamil ? 'நிலுவை' : 'pending'} ·{' '}
                  {taskPartitions.todayCompleted.length} {isTamil ? 'முடிந்தன' : 'completed'}
                </Text>
                <Text style={[styles.homeProgressPct, isTamil && styles.tamilBold]}>
                  {`${taskPartitions.todayProgressPercent}%`}
                </Text>
              </View>
              <View style={styles.homeProgressTrack}>
                <View
                  style={[
                    styles.homeProgressFill,
                    { width: `${taskPartitions.todayProgressPercent}%` },
                  ]}
                />
              </View>
            </View>

            {taskPartitions.overdueTasks.length > 0 ? (
              <Pressable
                onPress={() => router.push('/tasks')}
                style={styles.prevPendingBanner}
              >
                <Text style={[styles.prevPendingText, isTamil && styles.tamilSemiBold]}>
                  {isTamil
                    ? `முந்தைய நிலுவைப் பணிகள்: ${taskPartitions.overdueTasks.length}`
                    : `${taskPartitions.overdueTasks.length} previous pending ${
                        taskPartitions.overdueTasks.length === 1 ? 'task' : 'tasks'
                      }`}
                </Text>
                <Text style={styles.prevPendingLink}>
                  {isTamil ? 'பார்க்க ›' : 'Review ›'}
                </Text>
              </Pressable>
            ) : null}

            {homeTasksLoading && homeTasks.length === 0 ? (
              <View style={styles.homeTasksEmptyCard}>
                <ActivityIndicator size="small" color="#164521" />
                <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                  {isTamil ? 'இன்றைய பணிகள் ஏற்றப்படுகின்றன...' : "Loading today's tasks..."}
                </Text>
              </View>
            ) : homeTasksError && homeTasks.length === 0 ? (
              <Pressable onPress={loadHomeTasks} style={styles.homeTasksEmptyCard}>
                <Text style={[styles.homeTasksEmptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பணிகளை ஏற்ற முடியவில்லை' : 'Unable to load farm tasks'}
                </Text>
                <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                  {isTamil ? 'மீண்டும் முயற்சிக்க தட்டவும்.' : 'Tap to retry connection.'}
                </Text>
              </Pressable>
            ) : taskPartitions.todayTotal === 0 ? (
              <Pressable onPress={() => router.push('/tasks')} style={styles.homeTasksEmptyCard}>
                <Text style={[styles.homeTasksEmptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'இன்றைக்குப் பணிகள் எதுவும் இல்லை' : 'No tasks scheduled for today'}
                </Text>
                <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? 'முழு பண்ணை அட்டவணையைப் பார்க்க தட்டவும்.'
                    : 'Tap to view full farm schedule or add a task.'}
                </Text>
              </Pressable>
            ) : taskPartitions.allTodayComplete ? (
              <Pressable onPress={() => router.push('/tasks')} style={styles.homeTasksEmptyCard}>
                <Text style={[styles.homeTasksEmptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'இன்றைய பணிகள் அனைத்தும் முடிந்தன!' : "All today's work completed!"}
                </Text>
                <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? `${taskPartitions.todayCompleted.length} பணிகள் வெற்றிகரமாக முடிந்தன.`
                    : `${taskPartitions.todayCompleted.length} ${
                        taskPartitions.todayCompleted.length === 1 ? 'task' : 'tasks'
                      } completed today.`}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.homeTasksList}>
                {taskPartitions.todayPending.slice(0, 3).map((task) => {
                  const catLabel = getTaskCatLabel(task.uiCategory, isTamil);
                  const dateLabel = formatTaskScheduleLabel(task.dueDate, isTamil);
                  const compactTitle = formatCompactTaskTitle(task.title);
                  const cropLabel = (task.cropName || activeFarm.name || '').trim();
                  const titleHasCrop =
                    cropLabel.length > 0 &&
                    compactTitle.toLowerCase().includes(cropLabel.toLowerCase());
                  const subtitleText = [
                    titleHasCrop || !cropLabel ? null : cropLabel,
                    catLabel,
                    dateLabel,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <Pressable
                      key={task.taskId}
                      onPress={() =>
                        router.push(`/tasks?taskId=${encodeURIComponent(task.taskId)}` as any)
                      }
                      style={styles.homeTaskCard}
                    >
                      <View style={styles.homeTaskInfoCol}>
                        <Text
                          style={[styles.homeTaskTitle, isTamil && styles.tamilBold]}
                          numberOfLines={2}
                        >
                          {compactTitle}
                        </Text>
                        <Text
                          style={[styles.homeTaskCropLine, isTamil && styles.tamilSemiBold]}
                          numberOfLines={1}
                        >
                          {subtitleText}
                        </Text>
                      </View>
                      <View style={styles.homeTaskImageCol}>
                        <Image
                          source={getHomeTaskImage(task)}
                          style={styles.homeTaskImage}
                          contentFit="cover"
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* Upcoming Tasks (Shown only when future tasks exist) */}
        {activeFarm && taskPartitions.upcomingTasks.length > 0 ? (
          <View style={styles.sectionWrap}>
            <View style={styles.homeTasksHeader}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'வரவிருக்கும் பணிகள்' : 'Upcoming'}
              </Text>
              <Pressable onPress={() => router.push('/tasks')} hitSlop={8}>
                <Text style={[styles.homeTasksLink, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்தும் ›' : 'View All ›'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.homeTasksList}>
              {taskPartitions.upcomingTasks.slice(0, 3).map((task) => {
                const dateLabel = formatTaskScheduleLabel(task.dueDate, isTamil);
                const subject = (task.cropName || getTaskCatLabel(task.uiCategory, isTamil)).trim();
                return (
                  <Pressable
                    key={task.taskId}
                    onPress={() =>
                      router.push(`/tasks?taskId=${encodeURIComponent(task.taskId)}` as any)
                    }
                    style={styles.upcomingCard}
                  >
                    <View style={styles.upcomingDot} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[styles.upcomingTitle, isTamil && styles.tamilBold]}
                        numberOfLines={1}
                      >
                        {formatCompactTaskTitle(task.title)}
                      </Text>
                      <Text
                        style={[styles.upcomingSub, isTamil && styles.tamilBody]}
                        numberOfLines={1}
                      >
                        {[subject, dateLabel].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <Text style={styles.prevPendingLink}>›</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* My Crops Section */}
        {activeFarm ? (
          <View style={styles.sectionWrap}>
            <View style={styles.homeTasksHeader}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'என் பயிர்கள்' : 'My Crops'}
              </Text>
              <Pressable onPress={() => router.push('/my-farm')} hitSlop={8}>
                <Text style={[styles.homeTasksLink, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பண்ணை ›' : 'My Farm ›'}
                </Text>
              </Pressable>
            </View>

            {isLoadingCrops && activeCrops.length === 0 ? (
              <View style={styles.homeTasksEmptyCard}>
                <ActivityIndicator size="small" color="#164521" />
                <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                  {isTamil ? 'பயிர் விவரங்கள் ஏற்றப்படுகின்றன...' : 'Loading active crops...'}
                </Text>
              </View>
            ) : activeCrops.length === 0 ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/my-farm/add-crop',
                    params: { farmId: activeFarm.farmId },
                  } as any)
                }
                style={styles.addFirstCropCard}
              >
                <View style={styles.addFirstCropIcon}>
                  <PlusIcon size={20} color="#164521" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.homeTasksEmptyTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'உங்கள் முதல் பயிரைச் சேர்க்கவும்' : 'Add Your First Crop'}
                  </Text>
                  <Text style={[styles.homeTasksEmptySub, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? `${activeFarm.name} பண்ணையில் பயிர் வளர்ச்சி மற்றும் பணிகளைக் கண்காணிக்கவும்.`
                      : `Track growth stages and daily tasks on ${activeFarm.name}.`}
                  </Text>
                </View>
                <Text style={styles.prevPendingLink}>›</Text>
              </Pressable>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.cropsScrollRow}
              >
                {activeCrops.map((crop) => {
                  const ageLabel = formatCropAgeLabel(crop.plantingDate, isTamil);
                  return (
                    <Pressable
                      key={crop.cycleId}
                      onPress={() =>
                        router.push({
                          pathname: '/my-farm/crop-details',
                          params: { farmId: crop.farmId, cycleId: crop.cycleId },
                        } as any)
                      }
                      style={styles.cropCard}
                    >
                      <Image
                        source={crop.imageSource}
                        style={styles.cropCardImage}
                        contentFit="cover"
                      />
                      <View style={styles.cropCardBody}>
                        <Text
                          style={[styles.cropCardName, isTamil && styles.tamilBold]}
                          numberOfLines={1}
                        >
                          {isTamil ? crop.cropNameTa : crop.cropName}
                        </Text>
                        <Text
                          style={[styles.cropCardMeta, isTamil && styles.tamilBody]}
                          numberOfLines={1}
                        >
                          {[crop.stageLabel, ageLabel].filter(Boolean).join(' · ')}
                        </Text>
                        <Text style={[styles.cropCardLink, isTamil && styles.tamilBold]}>
                          {isTamil ? 'பயிரைப் பார் ›' : 'View Crop ›'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : null}

        {/* Quick Actions 2x2 Photographic Grid */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விரைவுச் செயல்கள்' : 'Quick Actions'}
          </Text>
          <View style={styles.quickGrid}>
            {[
              {
                id: 'scan',
                title: isTamil ? 'பயிர் பரிசோதனை' : 'Scan Plant',
                image: QUICK_SCAN_IMG,
                route: '/tools/disease-prediction',
              },
              {
                id: 'soil',
                title: isTamil ? 'மண் ஆரோக்கியம்' : 'Soil Health',
                image: QUICK_SOIL_IMG,
                route: '/tools/soil-health',
              },
              {
                id: 'suitability',
                title: isTamil ? 'பயிர் பொருத்தம்' : 'Crop Suitability',
                image: QUICK_SUITABILITY_IMG,
                route: '/tools/crop-suitability',
              },
              {
                id: 'treatment',
                title: isTamil ? 'சிகிச்சை & மீட்பு' : 'Treatment & Recovery',
                image: QUICK_TREATMENT_IMG,
                route: '/tools/disease-recovery',
              },
            ].map((action) => (
              <Pressable
                key={action.id}
                onPress={() => router.push(action.route as any)}
                style={styles.quickCard}
              >
                <Image
                  source={action.image}
                  style={styles.quickCardImg}
                  contentFit="cover"
                />
                <LinearGradient
                  colors={['rgba(20,42,16,0.06)', 'rgba(20,42,16,0.72)']}
                  locations={[0.3, 1]}
                  style={styles.quickCardScrim}
                />
                <Text
                  style={[styles.quickCardTitle, isTamil && styles.tamilBold]}
                  numberOfLines={2}
                >
                  {action.title}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Farm Overview (Verified Farm Fields Only) */}
        {activeFarm ? (
          <View style={styles.sectionWrap}>
            <View style={styles.homeTasksHeader}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பண்ணை சுருக்கம்' : 'Farm Overview'}
              </Text>
              <Pressable onPress={() => router.push('/my-farm')} hitSlop={8}>
                <Text style={[styles.homeTasksLink, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பண்ணை விவரம் ›' : 'View Farm Details ›'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.farmOverviewCard}>
              <View style={styles.farmOverviewRow}>
                <Text style={[styles.farmOverviewLabel, isTamil && styles.tamilBody]}>
                  {isTamil ? 'பண்ணை' : 'Farm'}
                </Text>
                <Text style={[styles.farmOverviewVal, isTamil && styles.tamilBold]}>
                  {activeFarm.name}
                </Text>
              </View>
              {activeFarm.district || activeFarm.village ? (
                <View style={styles.farmOverviewRow}>
                  <Text style={[styles.farmOverviewLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'இடம்' : 'Location'}
                  </Text>
                  <Text style={[styles.farmOverviewVal, isTamil && styles.tamilBody]}>
                    {[activeFarm.village, activeFarm.district, activeFarm.state]
                      .filter(Boolean)
                      .join(', ')}
                  </Text>
                </View>
              ) : null}
              {activeFarm.area ? (
                <View style={styles.farmOverviewRow}>
                  <Text style={[styles.farmOverviewLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'பரப்பளவு' : 'Area'}
                  </Text>
                  <Text style={styles.farmOverviewVal}>
                    {`${activeFarm.area} ${activeFarm.areaUnit || 'acres'}`}
                  </Text>
                </View>
              ) : null}
              <View style={styles.farmOverviewRow}>
                <Text style={[styles.farmOverviewLabel, isTamil && styles.tamilBody]}>
                  {isTamil ? 'செயலில் உள்ள பயிர்கள்' : 'Active Crops'}
                </Text>
                <Text style={styles.farmOverviewVal}>{String(activeCrops.length)}</Text>
              </View>
              {activeFarm.waterResources?.irrigationMethods &&
              activeFarm.waterResources.irrigationMethods.length > 0 ? (
                <View style={styles.farmOverviewRow}>
                  <Text style={[styles.farmOverviewLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'நீர்ப்பாசனம்' : 'Irrigation'}
                  </Text>
                  <Text style={[styles.farmOverviewVal, isTamil && styles.tamilBody]}>
                    {activeFarm.waterResources.irrigationMethods.join(', ')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

      </ScrollView>

      <FloatingKrishiAI />

      <KrishiBottomNav activeTab="home" />

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={selectFarm}
        onAddFarm={handleOpenAddFarm}
        onClose={() => setFarmModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
  },
  homeTasksWrap: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 10,
  },
  homeTasksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homeTasksTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  homeTasksLink: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#164521',
  },
  homeProgressBlock: {
    gap: 6,
  },
  homeProgressMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homeTasksMeta: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#536052',
  },
  homeProgressPct: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#164521',
  },
  homeProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
    overflow: 'hidden',
  },
  homeProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  prevPendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF7EA',
    borderWidth: 1,
    borderColor: '#F1DFBA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  prevPendingText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#805212',
    flex: 1,
    minWidth: 0,
  },
  prevPendingLink: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#164521',
    marginLeft: 8,
  },
  homeTasksList: {
    gap: 6,
    paddingVertical: 2,
  },
  homeTaskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 76,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  homeTaskInfoCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 2,
  },
  homeTaskTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    lineHeight: 19,
    color: '#142A10',
  },
  homeTaskCropLine: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
    color: '#536052',
  },
  homeTaskImageCol: {
    width: 58,
    height: 58,
    flexShrink: 0,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  homeTaskImage: {
    width: '100%',
    height: '100%',
  },
  homeTasksEmptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 4,
  },
  homeTasksEmptyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  homeTasksEmptySub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  heroContainer: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingBottom: 24,
    overflow: 'hidden',
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroContent: {
    gap: 14,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    width: '100%',
  },
  brandWrap: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  syncIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleBtn: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 9.5,
    color: '#FFFFFF',
    lineHeight: 11,
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#164521',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  greetingBlock: {
    paddingRight: 84,
  },
  greetingPrefix: {
    fontFamily: 'Sora_700Bold',
    fontSize: 19,
    lineHeight: 24,
    color: '#142A10',
  },
  farmerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  farmerNameText: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 28,
    lineHeight: 33,
    color: '#08752B',
    flexShrink: 1,
  },
  greetingSubline: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    lineHeight: 18,
    color: '#536052',
    marginTop: 2,
  },
  farmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  farmSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '68%',
  },
  farmSelectorText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#142A10',
    flexShrink: 1,
  },
  farmCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(237, 246, 229, 0.96)',
    borderWidth: 1,
    borderColor: '#C5D8BC',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  farmCountText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  addFarmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addFarmPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  weatherSection: {
    paddingHorizontal: 16,
    marginTop: -12,
    backgroundColor: '#FFFFFF',
  },
  emptyContentArea: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    justifyContent: 'flex-end',
  },
  sectionWrap: {
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  noFarmCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE7D8',
    padding: 16,
    gap: 8,
  },
  noFarmSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: '#536052',
  },
  primaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#164521',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  primaryCtaText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  upcomingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4C8C3F',
  },
  upcomingTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  upcomingSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  addFirstCropCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F4F9F0',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C5D8BC',
    padding: 14,
  },
  addFirstCropIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E5F2DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cropsScrollRow: {
    gap: 12,
    paddingRight: 8,
  },
  cropCard: {
    width: 172,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  cropCardImage: {
    width: '100%',
    height: 98,
  },
  cropCardBody: {
    padding: 10,
    gap: 3,
  },
  cropCardName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  cropCardMeta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  cropCardLink: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
    marginTop: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickCard: {
    width: '48.3%',
    height: 112,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'flex-end',
    padding: 12,
    backgroundColor: '#E8F3DF',
  },
  quickCardImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  quickCardScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  quickCardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  farmOverviewCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 14,
    gap: 8,
  },
  farmOverviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  farmOverviewLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
  },
  farmOverviewVal: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#142A10',
    flexShrink: 1,
    textAlign: 'right',
  },
  bottomAccentWrap: {
    height: 120,
    width: '100%',
    position: 'relative',
    opacity: 0.72,
  },
  bottomAccentImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  bottomAccentFade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilSemiBold: {
    fontFamily: 'NotoSansTamil_600SemiBold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
