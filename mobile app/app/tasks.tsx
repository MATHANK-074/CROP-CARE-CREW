import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { resolveTaskActivityRoute } from '../services/taskActivityRouter';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import { ChevronDownIcon } from '../components/home/HomeIcons';
import { ChevronRightIcon } from '../components/my-farm/MyFarmIcons';
import { useAuth, useLanguage, useModuleNavigation } from '../hooks';
import { useFarmWeather } from '../hooks/useFarmWeather';
import {
  confirmTaskActivity,
  createCustomFarmTask,
  fetchCultivations,
  fetchFarmTasks,
  fetchSmartFarmBriefing,
  getCachedFarmTasks,
  markTaskNotCompleted,
  postponeFarmTask,
  skipFarmTask,
  type CultivationCycle,
  type FarmBriefingResponse,
  type FarmTaskItem,
  type FarmTasksSummary,
  type TaskUiCategory,
} from '../services/farmModulesService';
import {
  CalendarTaskIcon,
  ChecklistTaskIcon,
  CircularProgressRing,
  DropletTaskIcon,
  HistoryTaskIcon,
  PlusTaskIcon,
  ShieldTaskIcon,
  SparkleTaskIcon,
  SproutTaskIcon,
  ToolsTaskIcon,
  WheatTaskIcon,
} from '../components/tasks/TaskIcons';
import { WelcomeBackCard } from '../components/tasks/ConditionalTaskCards';
import {
  ReasonAndRemarksModal,
  WelcomeBackRecoveryModal,
} from '../components/tasks/MissedTaskModals';
import {
  ActivityHistoryView,
  AddCustomTaskModal,
  getActivitySpecificImage,
  getTaskCatLabel,
  RecordActivityModal,
  SmartBriefingView,
  SmartFarmCalendarView,
  TASK_CAT_IMAGES,
  TaskDetailsModal,
  TaskListCard,
  TodaysWorkView,
} from '../components/tasks/TaskViews';

const HERO_BG = require('../assets/images/farm-tasks/farm-tasks-hero.webp');
const PLANNING_IMAGES = {
  calendar: require('../assets/images/tasks/planning/farm-calendar.webp'),
  history: require('../assets/images/tasks/planning/activity-history.webp'),
  custom: require('../assets/images/tasks/planning/custom-task.webp'),
  briefing: require('../assets/images/tasks/planning/smart-briefing.webp'),
};

type TasksScreenTab = 'overview' | 'todays_work' | 'calendar' | 'history' | 'briefing';

export default function TasksScreen() {
  const router = useRouter();
  const { taskId: paramTaskId, toast: paramToast } = useLocalSearchParams<{
    taskId?: string;
    toast?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, activeFarmId, selectFarm, weather, isOnline } = useFarmWeather();

  const userId = session?.user?.id || '';
  const farmId = activeFarm?.farmId || '';
  const token = session?.token || '';
  const useThreeColCategories = width >= 390;

  const {
    activeTab,
    navigateToTab,
    handleBack,
  } = useModuleNavigation<TasksScreenTab>({
    initialTab: 'overview',
    fallbackRoute: '/home',
  });

  const [tasks, setTasks] = useState<FarmTaskItem[]>([]);
  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [summary, setSummary] = useState<FarmTasksSummary>({
    totalToday: 0,
    completedToday: 0,
    pendingToday: 0,
    overdueCount: 0,
    previousPendingCount: 0,
    completionPercent: null,
  });
  const [briefing, setBriefing] = useState<FarmBriefingResponse['briefing'] | null>(null);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<'all' | TaskUiCategory>('all');
  const [detailTask, setDetailTask] = useState<FarmTaskItem | null>(null);
  const [recordTask, setRecordTask] = useState<FarmTaskItem | null>(null);
  const [reasonTask, setReasonTask] = useState<FarmTaskItem | null>(null);
  const [reasonMode, setReasonMode] = useState<'postpone' | 'not_completed'>('postpone');
  const [prevExpanded, setPrevExpanded] = useState(false);
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);

  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!paramToast) return;
    const msg =
      paramToast === 'completed_locally'
        ? isTamil
          ? 'உள்ளூரில் பதிவு செய்யப்பட்டது (ஒத்திசைவு நிலுவையில்).'
          : 'Activity saved locally (Pending Sync).'
        : isTamil
          ? 'செயல்பாடு வெற்றிகரமாகப் பதிவு செய்யப்பட்டு பணி முடிந்தது.'
          : 'Activity saved and task marked completed.';
    setToastMsg(msg);
    const timer = setTimeout(() => setToastMsg(null), 3000);
    return () => clearTimeout(timer);
  }, [paramToast, isTamil]);

  const activeFarmIdRef = useRef(farmId);
  activeFarmIdRef.current = farmId;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const loadTasks = useCallback(async () => {
    const curSession = sessionRef.current;
    if (!curSession || !token || !userId || !farmId) {
      setTasks([]);
      setCycles([]);
      setBriefing(null);
      setIsLoading(false);
      return;
    }

    const cached = await getCachedFarmTasks(userId, farmId);
    if (cached && activeFarmIdRef.current === farmId) {
      setTasks(Array.isArray(cached.data?.tasks) ? cached.data.tasks : []);
      if (cached.data?.summary) setSummary(cached.data.summary);
      setCachedAt(cached.cachedAt);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      const [tasksRes, cyclesRes, briefRes] = await Promise.all([
        fetchFarmTasks(curSession, farmId),
        fetchCultivations(curSession, farmId),
        fetchSmartFarmBriefing(curSession, farmId, isTamil ? 'ta' : 'en'),
      ]);
      if (activeFarmIdRef.current !== farmId) return;

      if (tasksRes.ok && tasksRes.data) {
        setTasks(Array.isArray(tasksRes.data.tasks) ? tasksRes.data.tasks : Array.isArray(tasksRes.data) ? tasksRes.data : []);
        if (tasksRes.data.summary) setSummary(tasksRes.data.summary);
        setCachedAt(null);
      }
      if (cyclesRes.ok && cyclesRes.data?.cycles) {
        setCycles(cyclesRes.data.cycles);
      }
      if (briefRes.ok && briefRes.data?.briefing) {
        setBriefing(briefRes.data.briefing);
      }
    } finally {
      if (activeFarmIdRef.current === farmId) {
        setIsLoading(false);
      }
    }
  }, [farmId, isTamil, token, userId]);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  useEffect(() => {
    if (!paramTaskId || tasks.length === 0) return;
    const matched = tasks.find((t) => t.taskId === paramTaskId);
    if (matched) {
      setDetailTask(matched);
      router.setParams({ taskId: undefined } as any);
    }
  }, [paramTaskId, router, tasks]);

  const previousPendingTasks = useMemo(
    () => tasks.filter((t) => Boolean(t.isPreviousPending)),
    [tasks]
  );

  const todaysPendingTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.isPreviousPending &&
          !t.isWindowClosed &&
          (t.status === 'pending' || t.status === 'postponed' || t.status === 'in_progress')
      ),
    [tasks]
  );

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const showTempToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3000);
  }, []);

  const handleRecordEntryPoint = async (t: FarmTaskItem) => {
    const resolved = resolveTaskActivityRoute(t, farmId);
    setDetailTask(null);

    if (resolved.kind === 'route') {
      router.push({
        pathname: resolved.pathname,
        params: resolved.params,
      } as any);
      return;
    }

    if (resolved.kind === 'routine_complete') {
      if (!session || !farmId || isSaving) return;
      setIsSaving(true);
      try {
        const res = await confirmTaskActivity(session, farmId, t.taskId, {
          outcome: 'routine_completed',
          routineCheck: true,
          date: new Date().toISOString(),
          idempotencyKey: `routine-${t.taskId}-${t.scheduledLocalDate || new Date().toISOString().slice(0, 10)}`,
        });
        if (!res.ok) {
          showTempToast(
            res.message ||
              (isTamil ? 'பணியைச் சேமிக்க முடியவில்லை.' : 'Could not complete routine task.')
          );
          return;
        }

        // Immediately remove from Today's Work and update counts/progress after durable save
        setTasks((prev) =>
          prev.map((item) =>
            item.taskId === t.taskId
              ? {
                  ...item,
                  status: 'done',
                  completedDate: new Date().toISOString(),
                  completionOutcome: 'routine_completed',
                }
              : item
          )
        );
        setSummary((prev) => {
          const nextCompleted = prev.completedToday + 1;
          const nextPending = Math.max(0, prev.pendingToday - 1);
          const total = Math.max(prev.totalToday, nextCompleted + nextPending);
          return {
            ...prev,
            totalToday: total,
            completedToday: nextCompleted,
            pendingToday: nextPending,
            completionPercent: total > 0 ? Math.round((nextCompleted / total) * 100) : null,
          };
        });

        const isOfflineQueued = Boolean((res as { pendingSync?: boolean }).pendingSync);
        showTempToast(
          isOfflineQueued
            ? isTamil
              ? 'உள்ளூரில் முடிக்கப்பட்டது (ஒத்திசைவு நிலுவையில்).'
              : 'Completed locally (Pending Sync).'
            : isTamil
              ? 'வழக்கமான பணி முடிந்ததாகப் பதிவு செய்யப்பட்டது.'
              : 'Routine task marked completed.'
        );
        loadTasks();
      } finally {
        setIsSaving(false);
      }
      return;
    }

    setRecordTask(t);
  };

  const categoryCards: Array<{
    key: TaskUiCategory;
    icon: React.ReactNode;
  }> = [
    { key: 'irrigation', icon: <DropletTaskIcon size={16} color="#FFFFFF" /> },
    { key: 'nutrition', icon: <SproutTaskIcon size={16} color="#FFFFFF" /> },
    { key: 'crop_protection', icon: <ShieldTaskIcon size={16} color="#FFFFFF" /> },
    { key: 'field_work', icon: <ToolsTaskIcon size={16} color="#FFFFFF" /> },
    { key: 'harvest', icon: <WheatTaskIcon size={16} color="#FFFFFF" /> },
    { key: 'personal', icon: <ChecklistTaskIcon size={16} color="#FFFFFF" /> },
  ];

  const formattedToday = new Date().toLocaleDateString(isTamil ? 'ta-IN' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const farmAreaLabel =
    typeof activeFarm?.standardizedAreaAcres === 'number'
      ? `${activeFarm.standardizedAreaAcres.toFixed(2)} ac`
      : typeof activeFarm?.area === 'number'
      ? `${activeFarm.area} ${activeFarm.areaUnit || 'ac'}`
      : null;

  const visiblePrevTasks = prevExpanded
    ? previousPendingTasks
    : previousPendingTasks.slice(0, 2);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Cinematic Hero */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Image
            source={HERO_BG}
            style={styles.heroBg}
            contentFit="cover"
            contentPosition="right center"
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.42)', 'rgba(255,255,255,0.0)']}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 0.92, y: 0.6 }}
            style={styles.heroBg}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.0)', 'rgba(255,255,255,0.0)', '#FFFFFF']}
            locations={[0, 0.7, 1]}
            style={styles.heroBg}
          />

          <View style={styles.heroTopRow}>
            {activeTab !== 'overview' ? (
              <Pressable onPress={handleBack} style={styles.backPill} accessibilityRole="button">
                <Text style={[styles.backPillText, isTamil && styles.tamilBold]}>
                  ← {isTamil ? 'பின்' : 'Back'}
                </Text>
              </Pressable>
            ) : (
              <KrishiGuardBrand compact variant="dark" />
            )}

            <View style={styles.heroRightPills}>
              <Pressable
                onPress={() => setFarmModalOpen(true)}
                style={styles.farmPill}
                accessibilityRole="button"
              >
                <Text style={[styles.farmPillText, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {activeFarm?.name || (isTamil ? 'பண்ணை' : 'Select Farm')}
                </Text>
                <ChevronDownIcon size={14} color="#164521" />
              </Pressable>
              {farmAreaLabel ? (
                <View style={styles.areaPill}>
                  <Text style={styles.areaPillText}>{farmAreaLabel}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.heroHeadingBox}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {activeTab === 'overview'
                ? isTamil
                  ? 'பண்ணைப் பணிகள்'
                  : 'Farm Tasks'
                : activeTab === 'todays_work'
                ? isTamil
                  ? 'இன்றைய பணிகள்'
                  : "Today's Work"
                : activeTab === 'calendar'
                ? isTamil
                  ? 'பண்ணை நாட்காட்டி'
                  : 'Farm Calendar'
                : activeTab === 'history'
                ? isTamil
                  ? 'பணி வரலாறு'
                  : 'Activity History'
                : isTamil
                ? 'காலைச் சுருக்கம்'
                : 'Smart Briefing'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>
              {isTamil
                ? `உங்கள் தனிப்பட்ட தினசரி பணித் திட்டம் · ${formattedToday}`
                : `Your personalized daily work plan · ${formattedToday}`}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          {!isOnline && cachedAt ? (
            <View style={styles.staleBanner}>
              <Text style={styles.staleText}>
                {isTamil
                  ? `இணைப்பு இல்லை — ${new Date(cachedAt).toLocaleString()} சேமிக்கப்பட்ட பணிகள்.`
                  : `Offline cache — last updated ${new Date(cachedAt).toLocaleString()}`}
              </Text>
            </View>
          ) : null}

          {isLoading && tasks.length === 0 ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#164521" />
            </View>
          ) : activeTab === 'overview' ? (
            <View style={styles.stack}>
              {/* 2. Today's Progress Card (today's tasks only; historical excluded) */}
              <View style={styles.progressCard}>
                <CircularProgressRing percent={summary.completionPercent} size={80} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'இன்றைய முன்னேற்றம்' : "Today's Progress"}
                  </Text>
                  {summary.totalToday === 0 && tasks.length === 0 ? (
                    <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                      {isTamil
                        ? 'இன்று பணிகள் எதுவும் பதிவு செய்யப்படவில்லை.'
                        : 'No scheduled tasks for today yet.'}
                    </Text>
                  ) : (
                    <View style={styles.progressMetricsRow}>
                      <View style={styles.progressStat}>
                        <Text style={styles.progressStatVal}>{summary.completedToday}</Text>
                        <Text style={[styles.progressStatLbl, isTamil && styles.tamilBody]}>
                          {isTamil ? 'முடித்த பணிகள்' : 'Completed'}
                        </Text>
                      </View>
                      <View style={styles.progressStat}>
                        <Text style={styles.progressStatVal}>{summary.pendingToday}</Text>
                        <Text style={[styles.progressStatLbl, isTamil && styles.tamilBody]}>
                          {isTamil ? 'செய்ய வேண்டிய பணிகள்' : 'Pending'}
                        </Text>
                      </View>
                      <View style={styles.progressStat}>
                        <Text style={styles.progressStatVal}>{summary.totalToday}</Text>
                        <Text style={[styles.progressStatLbl, isTamil && styles.tamilBody]}>
                          {isTamil ? 'மொத்தம்' : 'Total'}
                        </Text>
                      </View>
                    </View>
                  )}
                  {previousPendingTasks.length > 0 ? (
                    <Text style={[styles.overdueText, isTamil && styles.tamilBold]}>
                      {previousPendingTasks.length}{' '}
                      {isTamil ? 'முந்தைய நிலுவைப் பணிகள்' : 'previous pending (separate)'}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* 3. Conditional Welcome Back Card */}
              {toastMsg ? (
                <View
                  style={{
                    backgroundColor: '#EDF6E5',
                    borderColor: '#CFE6BF',
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    marginBottom: 10,
                  }}
                >
                  <Text style={{ fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#08752B' }}>
                    {toastMsg}
                  </Text>
                </View>
              ) : null}
              {!welcomeDismissed && previousPendingTasks.length > 0 ? (
                <WelcomeBackCard
                  unconfirmedCount={previousPendingTasks.length}
                  isTamil={isTamil}
                  onReviewPress={() => setWelcomeModalOpen(true)}
                />
              ) : null}

              {/* 4. Previous Pending Work (compact & collapsible) */}
              {previousPendingTasks.length > 0 ? (
                <View style={styles.prevBox}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'முந்தைய நிலுவைப் பணிகள்' : 'Previous Pending Work'} (
                      {previousPendingTasks.length})
                    </Text>
                    {previousPendingTasks.length > 2 ? (
                      <Pressable onPress={() => setPrevExpanded((p) => !p)}>
                        <Text style={styles.linkText}>
                          {prevExpanded
                            ? isTamil
                              ? 'சுருக்கு'
                              : 'Collapse'
                            : isTamil
                            ? 'அனைத்தும்'
                            : 'Show all'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'முந்தைய தேதிகளில் உறுதிசெய்யப்படாத பணிகள். செய்வதற்கு முன் பயிர் நிலையைச் சரிபார்க்கவும்.'
                      : 'Unconfirmed tasks from earlier dates. Check crop condition before performing.'}
                  </Text>

                  {visiblePrevTasks.map((pt) => (
                    <View key={pt.taskId} style={styles.prevItemCard}>
                      <View style={styles.prevItemTop}>
                        <Image
                          source={getActivitySpecificImage(pt)}
                          style={styles.prevThumb}
                          contentFit="cover"
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                            {pt.title}
                          </Text>
                          <Text style={styles.muted}>
                            {pt.cropName ? `${pt.cropName} · ` : ''}
                            {isTamil ? 'அசல் தேதி:' : 'Originally scheduled'}{' '}
                            {new Date(pt.originalDueDate || pt.dueDate).toLocaleDateString()}
                            {pt.followUpDate
                              ? ` · ${isTamil ? 'நினைவூட்டல்:' : 'Reminder:'} ${new Date(
                                  pt.followUpDate
                                ).toLocaleDateString()}`
                              : ''}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.prevActionsWrap}>
                        <Pressable
                          onPress={() => handleRecordEntryPoint(pt)}
                          style={styles.prevGreenPill}
                        >
                          <Text style={styles.prevGreenText}>
                            {isTamil ? 'ஏற்கனவே செய்து முடித்துவிட்டேன்' : 'Already completed'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setReasonMode('not_completed');
                            setReasonTask(pt);
                          }}
                          style={styles.prevOutlinePill}
                        >
                          <Text style={styles.prevOutlineText}>
                            {isTamil ? 'இன்னும் செய்யவில்லை' : 'Not completed'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setReasonMode('postpone');
                            setReasonTask(pt);
                          }}
                          style={styles.prevOutlinePill}
                        >
                          <Text style={styles.prevOutlineText}>
                            {isTamil ? 'பிறகு செய்யலாம்' : 'Do it later'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setDetailTask(pt)}
                          style={styles.prevOutlinePill}
                        >
                          <Text style={styles.prevOutlineText}>
                            {isTamil ? 'விவரங்கள்' : 'View details'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* 5. Today's Work Section */}
              <View style={styles.todaysWorkHeaderBox}>
                <View style={styles.rowBetween}>
                  <View style={styles.headingWithIcon}>
                    <View style={styles.softIconCircle}>
                      <CalendarTaskIcon size={17} color="#164521" />
                    </View>
                    <View>
                      <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? 'இன்றைய பணிகள்' : "Today's Work"}
                      </Text>
                      <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                        {todaysPendingTasks.length > 0
                          ? isTamil
                            ? `${summary.pendingToday} செய்ய வேண்டிய பணிகள்`
                            : `${summary.pendingToday} task(s) scheduled for today`
                          : isTamil
                          ? 'செய்ய வேண்டிய பணிகள் இல்லை'
                          : 'Nothing pending for today'}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => {
                      setSelectedCategory('all');
                      navigateToTab('todays_work');
                    }}
                    style={styles.viewAllPill}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.linkText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'அனைத்தும் ›' : 'View All ›'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {todaysPendingTasks.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'இன்று நிலுவைப் பணிகள் இல்லை' : 'All caught up for today'}
                  </Text>
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'பயிர் சாகுபடி சேர்க்கவும் அல்லது தனிப்பயன் பணியை உருவாக்கவும்.'
                      : 'Active crop tasks appear here automatically, or add your own reminder.'}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.todaysWorkScroll}
                  contentContainerStyle={styles.todaysWorkScrollContent}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                  persistentScrollbar={false}
                >
                  {todaysPendingTasks.map((t) => (
                    <TaskListCard
                      key={t.taskId}
                      task={t}
                      isTamil={isTamil}
                      onPressDetails={() => setDetailTask(t)}
                      onPressRecord={() => handleRecordEntryPoint(t)}
                      onPressPostpone={() => {
                        setReasonMode('postpone');
                        setReasonTask(t);
                      }}
                    />
                  ))}
                </ScrollView>
              )}

              {/* 6. Photographic Task Categories */}
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பணி வகைகள்' : 'Task Categories'}
                </Text>
                <Pressable
                  onPress={() => {
                    setSelectedCategory('all');
                    navigateToTab('todays_work');
                  }}
                >
                  <Text style={[styles.linkText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'அனைத்தும் ›' : 'View All ›'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.catGrid}>
                {categoryCards.map((cat) => {
                  const count = tasks.filter(
                    (t) =>
                      t.uiCategory === cat.key &&
                      (t.status === 'pending' || t.status === 'postponed' || t.status === 'in_progress')
                  ).length;
                  return (
                    <Pressable
                      key={cat.key}
                      onPress={() => {
                        setSelectedCategory(cat.key);
                        navigateToTab('todays_work');
                      }}
                      style={[
                        styles.catCard,
                        useThreeColCategories ? styles.catCard3Col : styles.catCard2Col,
                      ]}
                      accessibilityRole="button"
                    >
                      <Image source={TASK_CAT_IMAGES[cat.key]} style={styles.catImg} contentFit="cover" />
                      <LinearGradient
                        colors={['rgba(0,0,0,0)', 'rgba(14,34,16,0.86)']}
                        locations={[0.38, 1]}
                        style={styles.catImg}
                      />
                      <View style={styles.catOverlay}>
                        <View style={styles.rowBetween}>
                          {cat.icon}
                          {count > 0 ? (
                            <View style={styles.countPill}>
                              <Text style={styles.countPillText}>{count}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.catLabel, isTamil && styles.tamilBold]}>
                          {getTaskCatLabel(cat.key, isTamil)}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* 7. Planning & History 2x2 Photographic Cards */}
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'திட்டமிடல் & வரலாறு' : 'Planning & History'}
              </Text>
              <View style={styles.quickGrid}>
                {[
                  [
                    {
                      key: 'calendar',
                      image: PLANNING_IMAGES.calendar,
                      icon: <CalendarTaskIcon size={16} color="#164521" />,
                      title: isTamil ? 'பண்ணை நாட்காட்டி' : 'Farm Calendar',
                      sub: isTamil
                        ? 'வரவிருக்கும் பணிகளைத் திட்டமிடுங்கள்.'
                        : 'Plan upcoming work.',
                      onPress: () => navigateToTab('calendar'),
                    },
                    {
                      key: 'history',
                      image: PLANNING_IMAGES.history,
                      icon: <HistoryTaskIcon size={16} color="#164521" />,
                      title: isTamil ? 'பணி வரலாறு' : 'Activity History',
                      sub: isTamil ? 'முடித்த பணிகளைப் பாருங்கள்.' : 'View completed work.',
                      onPress: () => navigateToTab('history'),
                    },
                  ],
                  [
                    {
                      key: 'custom',
                      image: PLANNING_IMAGES.custom,
                      icon: <PlusTaskIcon size={16} color="#164521" />,
                      title: isTamil ? 'புதிய பணி சேர்க்க' : 'Add Custom Task',
                      sub: isTamil ? 'நினைவூட்டலை உருவாக்குங்கள்.' : 'Create a reminder.',
                      onPress: () => setCustomModalOpen(true),
                    },
                    {
                      key: 'briefing',
                      image: PLANNING_IMAGES.briefing,
                      icon: <SparkleTaskIcon size={16} color="#164521" />,
                      title: isTamil ? 'காலைச் சுருக்கம்' : 'Smart Briefing',
                      sub: isTamil
                        ? 'இன்றைய பணிகளைப் புரிந்துகொள்ளுங்கள்.'
                        : "Understand today's work.",
                      onPress: () => navigateToTab('briefing'),
                    },
                  ],
                ].map((row, rowIdx) => (
                  <View key={rowIdx} style={styles.quickRow}>
                    {row.map((item) => (
                      <Pressable
                        key={item.key}
                        style={({ pressed }) => [styles.quickCard, pressed && { opacity: 0.94 }]}
                        onPress={item.onPress}
                        accessibilityRole="button"
                      >
                        <Image
                          source={item.image}
                          style={styles.quickBg}
                          contentFit="cover"
                        />
                        <LinearGradient
                          colors={[
                            'rgba(14, 34, 18, 0.0)',
                            'rgba(14, 34, 18, 0.52)',
                            'rgba(14, 34, 18, 0.92)',
                          ]}
                          locations={[0.25, 0.58, 1]}
                          style={styles.quickBg}
                        />
                        <View style={styles.quickOverlay}>
                          <View style={styles.quickTopRow}>
                            <View style={styles.quickIconBox}>{item.icon}</View>
                            <View style={styles.quickArrowPill}>
                              <ChevronRightIcon size={13} color="#FFFFFF" />
                            </View>
                          </View>
                          <Text
                            style={[styles.quickCardTitle, isTamil && styles.tamilBold]}
                            numberOfLines={2}
                          >
                            {item.title}
                          </Text>
                          <Text
                            style={[styles.quickCardSub, isTamil && styles.tamilBody]}
                            numberOfLines={2}
                          >
                            {item.sub}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ) : activeTab === 'todays_work' ? (
            <TodaysWorkView
              tasks={tasks}
              weather={weather}
              initialCategory={selectedCategory}
              isTamil={isTamil}
              onSelectTask={setDetailTask}
              onRecordTask={handleRecordEntryPoint}
              onPostponeTask={(t) => {
                setReasonMode('postpone');
                setReasonTask(t);
              }}
              onOpenAddCustom={() => setCustomModalOpen(true)}
            />
          ) : activeTab === 'calendar' ? (
            <SmartFarmCalendarView
              tasks={tasks}
              cycles={cycles}
              isTamil={isTamil}
              onSelectTask={setDetailTask}
            />
          ) : activeTab === 'history' ? (
            <ActivityHistoryView
              tasks={tasks}
              isTamil={isTamil}
              onSelectTask={setDetailTask}
            />
          ) : (
            <SmartBriefingView
              briefing={briefing}
              farmerName={(session?.user?.name || 'Farmer').trim()}
              isTamil={isTamil}
              onAskKrishiAi={() =>
                router.push(`/my-farm/rotation?farmId=${encodeURIComponent(farmId)}` as any)
              }
            />
          )}
        </View>
      </ScrollView>

      <TaskDetailsModal
        task={detailTask}
        weather={weather}
        isTamil={isTamil}
        onClose={() => setDetailTask(null)}
        onRecordActivity={handleRecordEntryPoint}
        onPostpone={(t) => {
          setDetailTask(null);
          setReasonMode('postpone');
          setReasonTask(t);
        }}
        onSkip={async (t) => {
          if (!session || !farmId) return;
          await skipFarmTask(session, farmId, t.taskId, 'Skipped by farmer');
          setDetailTask(null);
          await loadTasks();
        }}
      />

      <RecordActivityModal
        task={recordTask}
        isTamil={isTamil}
        isSaving={isSaving}
        onClose={() => setRecordTask(null)}
        onOpenDiagnose={() => {
          setRecordTask(null);
          router.push('/(tabs)/diagnose' as any);
        }}
        onSave={async (payload) => {
          if (!session || !farmId || !recordTask || isSaving) return;
          setIsSaving(true);
          try {
            await confirmTaskActivity(session, farmId, recordTask.taskId, payload);
            setRecordTask(null);
            await loadTasks();
          } finally {
            setIsSaving(false);
          }
        }}
      />

      <ReasonAndRemarksModal
        task={reasonTask}
        mode={reasonMode}
        isTamil={isTamil}
        onClose={() => setReasonTask(null)}
        onSubmitPostpone={async (payload) => {
          if (!session || !farmId || !reasonTask) return;
          await postponeFarmTask(session, farmId, reasonTask.taskId, payload);
          setReasonTask(null);
          await loadTasks();
        }}
        onSubmitNotCompleted={async (payload) => {
          if (!session || !farmId || !reasonTask) return;
          await markTaskNotCompleted(session, farmId, reasonTask.taskId, payload);
          setReasonTask(null);
          await loadTasks();
        }}
      />

      <WelcomeBackRecoveryModal
        visible={welcomeModalOpen}
        tasks={previousPendingTasks}
        isTamil={isTamil}
        onSkipForNow={() => {
          setWelcomeModalOpen(false);
          setWelcomeDismissed(true);
        }}
        onSelectCompleted={(t) => {
          setWelcomeModalOpen(false);
          handleRecordEntryPoint(t);
        }}
        onSelectNotCompleted={(t) => {
          setWelcomeModalOpen(false);
          setReasonMode('not_completed');
          setReasonTask(t);
        }}
        onSelectNotSure={async (t) => {
          if (!session || !farmId) return;
          await postponeFarmTask(session, farmId, t.taskId, { mode: 'not_sure_yet' });
          await loadTasks();
        }}
      />

      <AddCustomTaskModal
        visible={customModalOpen}
        cycles={cycles}
        isTamil={isTamil}
        isSaving={isSaving}
        onClose={() => setCustomModalOpen(false)}
        onSave={async (payload) => {
          if (!session || !farmId || isSaving) return;
          setIsSaving(true);
          try {
            await createCustomFarmTask(session, farmId, payload);
            setCustomModalOpen(false);
            await loadTasks();
          } finally {
            setIsSaving(false);
          }
        }}
      />

      <FarmSelectorModal
        visible={farmModalOpen}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={(nextId) => {
          setFarmModalOpen(false);
          if (nextId === farmId) return;
          setTasks([]);
          setBriefing(null);
          setWelcomeDismissed(false);
          setIsLoading(true);
          selectFarm(nextId);
        }}
        onAddFarm={() => {
          setFarmModalOpen(false);
          router.push('/onboarding/farm-location?mode=add');
        }}
        onClose={() => setFarmModalOpen(false)}
      />

      <KrishiBottomNav activeTab="tasks" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: {
    minHeight: 168,
    paddingHorizontal: 16,
    paddingBottom: 12,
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
  heroRightPills: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backPill: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: 999,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  backPillText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  farmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 12,
    minHeight: 40,
    maxWidth: 140,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  farmPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  areaPill: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 9,
    minHeight: 36,
    borderRadius: 999,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  areaPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#164521' },
  heroHeadingBox: { marginTop: 14, gap: 3 },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 25, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#394A37' },
  body: { paddingHorizontal: 16, paddingTop: 6 },
  staleBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  staleText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  stack: { gap: 14 },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F6FAF3',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  progressMetricsRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  progressStat: { gap: 1 },
  progressStatVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 17, color: '#164521' },
  progressStatLbl: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
  overdueText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#B45309' },
  prevBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  prevItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  prevItemTop: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  prevThumb: { width: 48, height: 48, borderRadius: 12 },
  prevActionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  prevGreenPill: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  prevGreenText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  prevOutlinePill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  prevOutlineText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  todaysWorkHeaderBox: {
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  todaysWorkScroll: {
    maxHeight: 360,
  },
  todaysWorkScrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  headingWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  softIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewAllPill: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  linkText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catCard: {
    height: 106,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  catCard2Col: { width: '48.6%' },
  catCard3Col: { width: '31.7%' },
  catImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  catOverlay: { padding: 10, gap: 4 },
  countPill: {
    backgroundColor: '#A3D95C',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
  },
  countPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#142A10' },
  catLabel: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 4,
  },
  quickGrid: { gap: 10 },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 118,
    borderRadius: 16,
    backgroundColor: '#164521',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  quickBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  quickOverlay: {
    padding: 11,
    gap: 2,
  },
  quickTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  quickIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickArrowPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  quickCardSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    lineHeight: 15,
    color: 'rgba(255,255,255,0.9)',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
