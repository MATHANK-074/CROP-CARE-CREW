import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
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
  createDiaryEntry,
  deleteDiaryEntry,
  fetchCultivations,
  fetchDiaryEntries,
  getCachedDiaryTimeline,
  invalidateDiaryCache,
  setCachedDiaryTimeline,
  updateDiaryEntry,
  uploadDiaryPhoto,
  type CultivationCycle,
  type DiaryCategory,
  type DiarySummary,
  type DiaryTimelineResponse,
  type UnifiedDiaryEvent,
} from '../../services/farmModulesService';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { ChevronDownIcon } from '../../components/home/HomeIcons';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DiaryEntryModal,
  VoiceDiaryModal,
  type DiaryDraftSavePayload,
} from '../../components/diary/DiaryEntryModal';
import {
  CropDiaryView,
  DIARY_CATEGORY_IMAGES,
  DiaryCalendarView,
  DiaryEmptyState,
  DiaryInsightsView,
  DiaryTimelineView,
  FarmMemoriesView,
  SeasonalJournalView,
  TimelineEventRow,
} from '../../components/diary/DiaryViews';
import {
  CalendarIcon,
  DiaryBookIcon,
  InsightsBarIcon,
  IssueAlertIcon,
  MicIcon,
  ObservationLeafIcon,
  PhotoGalleryIcon,
  PlusOutlineIcon,
} from '../../components/diary/DiaryIcons';

const HERO_BG = require('../../assets/images/farm-diary/diary-hero.webp');

type DiaryMainTab =
  | 'overview'
  | 'timeline'
  | 'calendar'
  | 'crops'
  | 'memories'
  | 'insights'
  | 'seasons';

function makeLocalDiaryId(): string {
  return `diary-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function FarmDiaryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm, syncSummary } = useFarm();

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
  } = useModuleNavigation<DiaryMainTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [timeline, setTimeline] = useState<UnifiedDiaryEvent[]>([]);
  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [summary, setSummary] = useState<DiarySummary>({
    totalEntries: 0,
    entriesThisMonth: 0,
    cropsTracked: 0,
    savedPhotos: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [farmModalOpen, setFarmModalOpen] = useState(false);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [entryInitialCategory, setEntryInitialCategory] = useState<DiaryCategory>('observation');
  const [entryInitialDate, setEntryInitialDate] = useState<string | undefined>(undefined);
  const [editingEntry, setEditingEntry] = useState<UnifiedDiaryEvent | null>(null);
  const [selectedCropCycleId, setSelectedCropCycleId] = useState<string | null>(null);

  const activeFarmIdRef = useRef(farmId);
  activeFarmIdRef.current = farmId;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const loadDiary = useCallback(async () => {
    const curSession = sessionRef.current;
    if (!curSession || !token || !userId || !farmId) {
      setTimeline([]);
      setCycles([]);
      setIsLoading(false);
      return;
    }

    const cached = await getCachedDiaryTimeline(userId, farmId);
    if (cached && activeFarmIdRef.current === farmId) {
      setTimeline(cached.timeline || []);
      if (cached.summary) setSummary(cached.summary);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      const [diaryRes, cyclesRes] = await Promise.all([
        fetchDiaryEntries(curSession, farmId),
        fetchCultivations(curSession, farmId),
      ]);
      if (activeFarmIdRef.current !== farmId) return;

      if (diaryRes.ok && diaryRes.data) {
        setTimeline(diaryRes.data.timeline || []);
        if (diaryRes.data.summary) setSummary(diaryRes.data.summary);
      }
      if (cyclesRes.ok && cyclesRes.data?.cycles) {
        setCycles(cyclesRes.data.cycles);
        if (!selectedCropCycleId && cyclesRes.data.cycles.length > 0) {
          setSelectedCropCycleId(cyclesRes.data.cycles[0].cycleId);
        }
      }
    } finally {
      if (activeFarmIdRef.current === farmId) {
        setIsLoading(false);
      }
    }
  }, [farmId, selectedCropCycleId, token, userId]);

  useFocusEffect(
    useCallback(() => {
      loadDiary();
    }, [loadDiary])
  );

  const openNewEntry = (category: DiaryCategory = 'observation', dateIso?: string) => {
    setEditingEntry(null);
    setEntryInitialCategory(category);
    setEntryInitialDate(dateIso);
    setEntryModalOpen(true);
  };

  const openEditEntry = (ev: UnifiedDiaryEvent) => {
    if (ev.isAutomatic || !ev.diaryId) return;
    setEditingEntry(ev);
    setEntryModalOpen(true);
  };

  const handleSaveDiary = async (payload: DiaryDraftSavePayload) => {
    if (!session || !farmId || isSaving) return;
    setIsSaving(true);
    try {
      const isEdit = Boolean(payload.diaryId);
      const clientDiaryId = payload.diaryId || makeLocalDiaryId();
      const idemKey = `diary-${clientDiaryId}-${Date.now()}`;

      let savedEntryId = clientDiaryId;
      let pendingSync = false;

      if (isEdit && payload.diaryId) {
        const res = await updateDiaryEntry(session, farmId, payload.diaryId, {
          category: payload.category,
          customCategory: payload.customCategory,
          cycleId: payload.cycleId,
          cropName: payload.cropName,
          title: payload.title,
          observation: payload.observation,
          date: payload.date,
          photos: payload.existingPhotos,
          expectedVersion: payload.expectedVersion,
        });
        if (!res.ok && !res.pendingSync) {
          Alert.alert(
            isTamil ? 'பிழை' : 'Could Not Save',
            res.message || (isTamil ? 'மீண்டும் முயற்சிக்கவும்.' : 'Please try again.')
          );
          return;
        }
        pendingSync = Boolean(res.pendingSync);
      } else {
        const res = await createDiaryEntry(session, farmId, {
          diaryId: clientDiaryId,
          idempotencyKey: idemKey,
          category: payload.category,
          customCategory: payload.customCategory,
          cycleId: payload.cycleId,
          cropName: payload.cropName,
          title: payload.title,
          observation: payload.observation,
          date: payload.date,
          sourceType: payload.sourceType,
          voiceLanguage: payload.voiceLanguage,
        });
        if (!res.ok && !res.pendingSync) {
          Alert.alert(
            isTamil ? 'பிழை' : 'Could Not Save',
            res.message || (isTamil ? 'மீண்டும் முயற்சிக்கவும்.' : 'Please try again.')
          );
          return;
        }
        if (res.data?.entry?.diaryId) {
          savedEntryId = res.data.entry.diaryId;
        }
        pendingSync = Boolean(res.pendingSync);
      }

      const uploadedPhotos: string[] = [...payload.existingPhotos];
      for (const uri of payload.newPhotoUris) {
        const pRes = await uploadDiaryPhoto(session, farmId, savedEntryId, uri);
        if (pRes.ok && pRes.photoUrl) {
          uploadedPhotos.push(pRes.photoUrl);
        }
        if (pRes.pendingSync) pendingSync = true;
      }

      const optimisticEvent: UnifiedDiaryEvent = {
        eventId: `manual:${savedEntryId}`,
        diaryId: savedEntryId,
        isAutomatic: false,
        sourceModule: 'diary',
        sourceRecordId: savedEntryId,
        farmId,
        cycleId: payload.cycleId,
        cropName: payload.cropName,
        category: payload.category,
        customCategory: payload.customCategory,
        title: payload.title,
        description: payload.observation,
        date: payload.date,
        photos: uploadedPhotos,
        sourceType: payload.sourceType,
        voiceLanguage: payload.voiceLanguage,
        version: (payload.expectedVersion || 0) + 1,
        pendingSync,
      };

      const nextTimeline = isEdit
        ? timeline.map((ev) => (ev.diaryId === savedEntryId ? optimisticEvent : ev))
        : [optimisticEvent, ...timeline];

      setTimeline(nextTimeline);
      const cachedPayload: DiaryTimelineResponse = {
        success: true,
        entries: [],
        timeline: nextTimeline,
        summary: {
          ...summary,
          totalEntries: nextTimeline.length,
          savedPhotos: nextTimeline.reduce((s, e) => s + (e.photos?.length || 0), 0),
        },
      };
      setSummary(cachedPayload.summary);
      await setCachedDiaryTimeline(userId, farmId, cachedPayload);

      setEntryModalOpen(false);
      setVoiceModalOpen(false);
      setEditingEntry(null);

      if (!pendingSync) {
        await invalidateDiaryCache(userId, farmId);
        await loadDiary();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDiary = async (diaryId: string) => {
    if (!session || !farmId || isSaving) return;
    const executeDelete = async () => {
      setIsSaving(true);
      try {
        const res = await deleteDiaryEntry(session, farmId, diaryId);
        if (!res.ok && !res.pendingSync) {
          Alert.alert(
            isTamil ? 'பிழை' : 'Delete Failed',
            res.message || 'Could not delete entry'
          );
          return;
        }
        const nextTimeline = timeline.filter((e) => e.diaryId !== diaryId);
        setTimeline(nextTimeline);
        setEntryModalOpen(false);
        setEditingEntry(null);
        await invalidateDiaryCache(userId, farmId);
        if (!res.pendingSync) {
          await loadDiary();
        }
      } finally {
        setIsSaving(false);
      }
    };

    if (Platform.OS === 'web') {
      await executeDelete();
      return;
    }

    Alert.alert(
      isTamil ? 'பதிவை நீக்கவா?' : 'Delete Diary Entry?',
      isTamil
        ? 'இந்த நாட்குறிப்புப் பதிவு நீக்கப்படும். அசல் பண்ணைப் பதிவுகள் பாதுகாக்கப்படும்.'
        : 'This diary note will be removed. Source farm records will remain intact.',
      [
        { text: isTamil ? 'ரத்து' : 'Cancel', style: 'cancel' },
        { text: isTamil ? 'நீக்கு' : 'Delete', style: 'destructive', onPress: executeDelete },
      ]
    );
  };

  const tabs: Array<{ key: DiaryMainTab; en: string; ta: string }> = [
    { key: 'overview', en: 'Overview', ta: 'சுருக்கம்' },
    { key: 'timeline', en: 'Timeline', ta: 'காலவரிசை' },
    { key: 'calendar', en: 'Calendar', ta: 'நாட்காட்டி' },
    { key: 'crops', en: 'Crop Diary', ta: 'பயிர் நாட்குறிப்பு' },
    { key: 'memories', en: 'Memories', ta: 'நினைவுகள்' },
    { key: 'insights', en: 'Insights', ta: 'தகவல்கள்' },
    { key: 'seasons', en: 'Seasons', ta: 'பருவங்கள்' },
  ];

  const quickCards: Array<{
    category: DiaryCategory;
    en: string;
    ta: string;
    icon: React.ReactNode;
  }> = [
    {
      category: 'observation',
      en: 'Crop Observation',
      ta: 'பயிர் கண்காணிப்பு',
      icon: <ObservationLeafIcon size={16} color="#FFFFFF" />,
    },
    {
      category: 'activity',
      en: 'Farm Activity',
      ta: 'பண்ணைப் பணிகள்',
      icon: <DiaryBookIcon size={16} color="#FFFFFF" />,
    },
    {
      category: 'issue',
      en: 'Problems & Issues',
      ta: 'பிரச்சனைகள்',
      icon: <IssueAlertIcon size={16} color="#FFFFFF" />,
    },
    {
      category: 'memory',
      en: 'Farm Memories',
      ta: 'பண்ணை நினைவுகள்',
      icon: <PhotoGalleryIcon size={16} color="#FFFFFF" />,
    },
  ];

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
            colors={['rgba(255,255,255,0.90)', 'rgba(255,255,255,0.52)', '#FFFFFF']}
            locations={[0, 0.56, 1]}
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
              accessibilityRole="button"
            >
              <Text style={[styles.farmPillText, isTamil && styles.tamilBold]} numberOfLines={1}>
                {targetFarm?.name || (isTamil ? 'பண்ணை' : 'Select Farm')}
              </Text>
              <ChevronDownIcon size={14} color="#164521" />
            </Pressable>

            <Pressable onPress={() => openNewEntry('observation')} style={styles.addTopBtn}>
              <PlusOutlineIcon size={16} color="#FFFFFF" />
              <Text style={[styles.addTopBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'பதிவு சேர்க்க' : 'Add Entry'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.heroHeadingBox}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பண்ணை நாட்குறிப்பு' : 'Farm Diary'}
            </Text>
            <Text style={[styles.heroSubtitle, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'ஒவ்வொரு நாளும், ஒவ்வொரு பயிரும், ஒவ்வொரு நினைவும்.'
                : 'Every day, every crop, every memory.'}
            </Text>
            {syncSummary.pendingCount > 0 ? (
              <View style={styles.syncPill}>
                <Text style={styles.syncPillText}>
                  {isTamil
                    ? `${syncSummary.pendingCount} ஒத்திசைக்கப்படாதவை`
                    : `${syncSummary.pendingCount} pending sync`}
                </Text>
              </View>
            ) : null}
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
          {isLoading && timeline.length === 0 ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color="#164521" />
            </View>
          ) : activeTab === 'overview' ? (
            timeline.length === 0 ? (
              <DiaryEmptyState
                isTamil={isTamil}
                onAddEntry={() => openNewEntry('observation')}
                onVoiceEntry={() => setVoiceModalOpen(true)}
              />
            ) : (
              <View style={styles.sectionStack}>
                <View style={styles.metricGrid}>
                  <View style={styles.metricCard}>
                    <Text style={styles.metricValue}>{summary.totalEntries}</Text>
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'மொத்த பதிவுகள்' : 'Total Entries'}
                    </Text>
                  </View>
                  <View style={styles.metricCard}>
                    <Text style={styles.metricValue}>{summary.entriesThisMonth}</Text>
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'இந்த மாதம்' : 'This Month'}
                    </Text>
                  </View>
                  <View style={styles.metricCard}>
                    <Text style={styles.metricValue}>{summary.cropsTracked}</Text>
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'பயிர்கள்' : 'Crops Tracked'}
                    </Text>
                  </View>
                  <View style={styles.metricCard}>
                    <Text style={styles.metricValue}>{summary.savedPhotos}</Text>
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'புகைப்படங்கள்' : 'Saved Photos'}
                    </Text>
                  </View>
                </View>

                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                    {isTamil ? 'இன்றைய நாளைப் பதிவு செய்யுங்கள்' : 'Record Your Day'}
                  </Text>
                  <Pressable onPress={() => setActiveTab('timeline')}>
                    <Text style={styles.linkText}>
                      {isTamil ? 'அனைத்தும் ›' : 'View All ›'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.photoGrid}>
                  {quickCards.map((card) => (
                    <Pressable
                      key={card.category}
                      onPress={() => openNewEntry(card.category)}
                      style={styles.photoCard}
                    >
                      <Image
                        source={DIARY_CATEGORY_IMAGES[card.category]}
                        style={styles.photoCardImg}
                        contentFit="cover"
                      />
                      <LinearGradient
                        colors={['rgba(0,0,0,0)', 'rgba(14,34,16,0.82)']}
                        locations={[0.42, 1]}
                        style={styles.photoCardOverlay}
                      />
                      <View style={styles.photoCardLabelRow}>
                        {card.icon}
                        <Text
                          style={[styles.photoCardTitle, isTamil && styles.tamilBold]}
                          numberOfLines={2}
                        >
                          {isTamil ? card.ta : card.en}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={() => setVoiceModalOpen(true)}
                  style={styles.voiceCard}
                >
                  <View style={styles.voiceIconCircle}>
                    <MicIcon size={22} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.voiceTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'தமிழ் / ஆங்கில குரல் பதிவு' : 'Voice Entry (Tamil & English)'}
                    </Text>
                    <Text style={[styles.voiceSub, isTamil && styles.tamilBody]}>
                      {isTamil
                        ? 'பேசிப் பதிவு செய்யுங்கள் — தானாக வகைப்படுத்தப்படும்.'
                        : 'Speak your farm note and confirm suggested crop & category.'}
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.shortcutRow}>
                  <Pressable
                    style={styles.shortcutCard}
                    onPress={() => setActiveTab('calendar')}
                  >
                    <CalendarIcon size={18} color="#164521" />
                    <Text style={styles.shortcutText}>
                      {isTamil ? 'நாட்காட்டி' : 'Calendar'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.shortcutCard}
                    onPress={() => setActiveTab('insights')}
                  >
                    <InsightsBarIcon size={18} color="#164521" />
                    <Text style={styles.shortcutText}>
                      {isTamil ? 'தகவல்கள்' : 'Insights'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சமீபத்திய செயல்பாடுகள்' : 'Recent Journal Activities'}
                  </Text>
                </View>

                {timeline.slice(0, 5).map((ev) => (
                  <TimelineEventRow
                    key={ev.eventId}
                    event={ev}
                    isTamil={isTamil}
                    onEdit={openEditEntry}
                  />
                ))}
              </View>
            )
          ) : null}

          {activeTab === 'timeline' ? (
            <DiaryTimelineView events={timeline} isTamil={isTamil} onEdit={openEditEntry} />
          ) : null}

          {activeTab === 'calendar' ? (
            <DiaryCalendarView
              events={timeline}
              isTamil={isTamil}
              onAddForDate={(dateIso) => openNewEntry('observation', dateIso)}
              onEdit={openEditEntry}
            />
          ) : null}

          {activeTab === 'crops' ? (
            <CropDiaryView
              cycles={cycles}
              events={timeline}
              selectedCycleId={selectedCropCycleId}
              onSelectCycle={setSelectedCropCycleId}
              isTamil={isTamil}
              onEdit={openEditEntry}
            />
          ) : null}

          {activeTab === 'memories' ? (
            <FarmMemoriesView
              events={timeline}
              isTamil={isTamil}
              onAddMemory={() => openNewEntry('memory')}
            />
          ) : null}

          {activeTab === 'insights' ? (
            <DiaryInsightsView events={timeline} isTamil={isTamil} />
          ) : null}

          {activeTab === 'seasons' ? (
            <SeasonalJournalView
              cycles={cycles}
              events={timeline}
              isTamil={isTamil}
              onOpenCycle={(cid) => {
                setSelectedCropCycleId(cid);
                setActiveTab('crops');
              }}
              onStartNewSeason={() =>
                router.push(`/my-farm/add-crop?farmId=${encodeURIComponent(farmId)}` as any)
              }
            />
          ) : null}
        </View>
      </ScrollView>

      <DiaryEntryModal
        visible={entryModalOpen}
        isTamil={isTamil}
        cycles={cycles}
        initialCategory={entryInitialCategory}
        initialDateIso={entryInitialDate}
        editingEntry={editingEntry}
        isSaving={isSaving}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveDiary}
        onDelete={handleDeleteDiary}
      />

      <VoiceDiaryModal
        visible={voiceModalOpen}
        isTamil={isTamil}
        cycles={cycles}
        isSaving={isSaving}
        onClose={() => setVoiceModalOpen(false)}
        onConfirmSave={handleSaveDiary}
      />

      <FarmSelectorModal
        visible={farmModalOpen}
        farms={farms}
        activeFarmId={farmId || null}
        onSelectFarm={(nextFarmId) => {
          setFarmModalOpen(false);
          if (nextFarmId === farmId) return;
          setTimeline([]);
          setCycles([]);
          setSelectedCropCycleId(null);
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
  heroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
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
    maxWidth: 150,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  farmPillText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  addTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#164521',
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: 999,
  },
  addTopBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  heroHeadingBox: { marginTop: 18, gap: 4 },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 25, color: '#142A10' },
  heroSubtitle: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052' },
  syncPill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  syncPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#92400E' },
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
  sectionStack: { gap: 14 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricCard: {
    width: '48.5%',
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 2,
  },
  metricValue: { fontFamily: 'Sora_800ExtraBold', fontSize: 21, color: '#164521' },
  metricLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  linkText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoCard: {
    width: '48.3%',
    height: 124,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  photoCardImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  photoCardOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  photoCardLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
  },
  photoCardTitle: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  voiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  voiceIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  voiceSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  shortcutRow: { flexDirection: 'row', gap: 10 },
  shortcutCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: '#FAFDF9',
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  shortcutText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
