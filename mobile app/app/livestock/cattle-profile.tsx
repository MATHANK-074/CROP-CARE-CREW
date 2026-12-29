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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getAgeAppropriateCattlePhoto,
  V1_COLORS,
  V1Header,
} from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchCattleCareSummary,
  fetchCowDashboardSummary,
  updateCattleCareRoutines,
  type CattleCareSummaryResponse,
  type CowRecord,
} from '../../services/livestockService';
import {
  getFeedProfileLabel,
  getLifeStageLabel,
} from '../../services/cattleClassificationLabels';
import {
  getCareCategoryLabel,
  getCareProfileStatusLabel,
  getCareWarningLabel,
} from '../../services/cattleCareProfileLabels';

type ProfileTab = 'overview' | 'care' | 'health' | 'history';

export default function CattleProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { animalId } = useLocalSearchParams<{ animalId?: string }>();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [loading, setLoading] = useState(true);
  const [savingRoutine, setSavingRoutine] = useState(false);
  const [cow, setCow] = useState<CowRecord | null>(null);
  const [summary, setSummary] = useState<CattleCareSummaryResponse | null>(null);

  const loadProfile = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !animalId || !activeFarm?.farmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cowList, careSum] = await Promise.all([
      fetchCowDashboardSummary(s, activeFarm.farmId),
      fetchCattleCareSummary(s, String(animalId)),
    ]);
    setCow(cowList.cows.find((c) => c._id === String(animalId)) || null);
    setSummary(careSum);
    setLoading(false);
  }, [animalId, activeFarm?.farmId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const toggleRoutine = async (templateId: string, cur: boolean) => {
    const s = sessionRef.current;
    if (!s || !animalId || savingRoutine) return;
    setSavingRoutine(true);
    await updateCattleCareRoutines(s, String(animalId), {
      configuredRoutines: { [templateId]: !cur },
    });
    await loadProfile();
    setSavingRoutine(false);
  };

  const cls = summary?.classification;
  const isAdultFemale = cls?.lifeStage === 'adult' && cls?.sex === 'female';
  const isLactating = cls?.lactationStatus === 'lactating';
  const photo = getAgeAppropriateCattlePhoto(cow);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'கால்நடை சுயவிவரம்' : 'Cattle Profile'}
        subtitle={cow?.name || cow?.tagId || ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={V1_COLORS.primaryForest} />
        </View>
      ) : !summary ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cowTitle}>
            {isTamil ? 'கால்நடை விவரம் கிடைக்கவில்லை' : 'Cattle profile not found'}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 16 }}
        >
          {/* Photographic Cattle Header */}
          <View style={styles.photoBannerWrap}>
            <Image source={photo} style={styles.photoBanner} contentFit="cover" />
          </View>

          <View style={styles.body}>
            <View style={styles.identityCard}>
              <Text style={styles.cowTitle}>
                {summary.animal.name || summary.animal.tagId}
                {summary.animal.earTag ? ` (${summary.animal.earTag})` : ''}
              </Text>
              <Text style={styles.metaText}>
                {cow?.breed || cow?.breedOption || (isTamil ? 'இனம் அறியப்படவில்லை' : 'Breed unset')}
                {' · '}
                {getLifeStageLabel(cls?.lifeStage, lang)}
              </Text>
              <View style={styles.pillRow}>
                {cls?.feedProfiles?.map((p) => (
                  <Text key={p} style={styles.profilePill}>
                    {getFeedProfileLabel(p, lang)}
                  </Text>
                ))}
              </View>

              <View style={styles.metricRow}>
                {isAdultFemale ? (
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>{isTamil ? 'பால்' : 'Milk'}</Text>
                    <Text style={styles.metricVal}>
                      {cls?.milkYieldLPerDay !== null && cls?.milkYieldLPerDay !== undefined
                        ? `${cls.milkYieldLPerDay} L/d`
                        : '—'}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>{isTamil ? 'இன்றைய பணிகள்' : 'Tasks'}</Text>
                  <Text style={styles.metricVal}>
                    {summary.todayPendingTasks.length} {isTamil ? 'நிலுவை' : 'Pending'}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>{isTamil ? 'உடல்நலம்' : 'Health'}</Text>
                  <Text style={styles.metricVal}>
                    {cls?.healthConsideration === 'no_recorded_restrictions'
                      ? isTamil
                        ? 'சாதாரண'
                        : 'No issues'
                      : isTamil
                      ? 'மதிப்பாய்வு'
                      : 'Review'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Tabs */}
            <View style={styles.tabRow}>
              {(
                [
                  { id: 'overview', en: 'Overview', ta: 'சுருக்கம்' },
                  { id: 'care', en: 'Care', ta: 'பராமரிப்பு' },
                  { id: 'health', en: 'Health', ta: 'உடல்நலம்' },
                  { id: 'history', en: 'History', ta: 'வரலாறு' },
                ] as const
              ).map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                    {isTamil ? t.ta : t.en}
                  </Text>
                </Pressable>
              ))}
            </View>

            {tab === 'overview' ? (
              <View style={styles.card}>
                <Pressable
                  onPress={() => router.push('/livestock/care-activities' as any)}
                  style={styles.navRow}
                >
                  <Text style={styles.navLabel}>
                    {isTamil ? 'பராமரிப்பு சுயவிவரம் & பணிகள்' : 'Care Profile & Tasks'}
                  </Text>
                  <Text style={styles.navVal}>
                    {summary.todayPendingTasks.length} {isTamil ? 'நிலுவை' : 'Pending'} ›
                  </Text>
                </Pressable>

                {isAdultFemale && isLactating ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/livestock/milk' as any,
                        params: { animalId: summary.animal._id, mode: 'history' },
                      })
                    }
                    style={styles.navRow}
                  >
                    <Text style={styles.navLabel}>{isTamil ? 'பால் பதிவுகள்' : 'Milk Records'}</Text>
                    <Text style={styles.navVal}>›</Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => router.push('/livestock/feed' as any)}
                  style={styles.navRow}
                >
                  <Text style={styles.navLabel}>{isTamil ? 'தீவனம் & ஊட்டச்சத்து' : 'Feed & Nutrition'}</Text>
                  <Text style={styles.navVal}>›</Text>
                </Pressable>

                {/* Conditional Rendering: Reproduction only for adult females or heifers */}
                {(isAdultFemale || cls?.lifeStage === 'heifer') ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/livestock/reproduction' as any,
                        params: { animalId: summary.animal._id },
                      })
                    }
                    style={styles.navRow}
                  >
                    <Text style={styles.navLabel}>{isTamil ? 'இனப்பெருக்கம்' : 'Reproduction'}</Text>
                    <Text style={styles.navVal}>›</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {tab === 'care' ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {getCareProfileStatusLabel(summary.careProfile.careProfileStatus, lang)}
                </Text>
                <Text style={styles.metaText}>
                  {summary.careProfile.applicableCategories
                    .map((c) => getCareCategoryLabel(c, lang))
                    .join(' · ')}
                </Text>
                {(
                  [
                    { id: 'care_adult_feeding_routine', en: 'Daily Cattle Feeding', ta: 'தினசரி தீவனம்', show: cls?.lifeStage === 'adult' || cls?.lifeStage === 'heifer' },
                    { id: 'care_morning_milk_recording', en: 'Morning Milk Recording', ta: 'காலை பால் பதிவு', show: isLactating },
                    { id: 'care_evening_milk_recording', en: 'Evening Milk Recording', ta: 'மாலை பால் பதிவு', show: isLactating },
                  ]
                )
                  .filter((r) => r.show)
                  .map((r) => {
                    const enabled = Boolean(summary.configuredRoutines?.[r.id]);
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => toggleRoutine(r.id, enabled)}
                        disabled={savingRoutine}
                        style={styles.navRow}
                      >
                        <Text style={styles.navLabel}>{isTamil ? r.ta : r.en}</Text>
                        <Text style={enabled ? styles.enabledPill : styles.disabledPill}>
                          {enabled ? (isTamil ? 'இயக்கம்' : 'Enabled') : isTamil ? 'இயக்கு' : 'Enable'}
                        </Text>
                      </Pressable>
                    );
                  })}
              </View>
            ) : null}

            {tab === 'health' ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {isTamil ? 'உடல்நலம் & கட்டுப்பாடுகள்' : 'Health & Restrictions'}
                </Text>
                {summary.careProfile.warnings.length > 0 ? (
                  summary.careProfile.warnings.map((w) => (
                    <Text key={w} style={styles.warnText}>
                      • {getCareWarningLabel(w, lang)}
                    </Text>
                  ))
                ) : (
                  <Text style={styles.metaText}>
                    {isTamil ? 'சிறப்பு எச்சரிக்கைகள் எதுவும் இல்லை.' : 'No active health restriction alerts recorded.'}
                  </Text>
                )}
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/livestock/health' as any,
                      params: { animalId: summary.animal._id },
                    })
                  }
                  style={styles.navRow}
                >
                  <Text style={styles.navLabel}>
                    {isTamil ? '+ உடல்நலம் பதிவு செய்' : '+ Record Health Observation'}
                  </Text>
                  <Text style={styles.navVal}>›</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/livestock/health' as any,
                      params: { animalId: summary.animal._id, mode: 'history' },
                    })
                  }
                  style={styles.navRow}
                >
                  <Text style={styles.navLabel}>
                    {isTamil ? 'உடல்நல வரலாறு' : 'View Health History'}
                  </Text>
                  <Text style={styles.navVal}>›</Text>
                </Pressable>
              </View>
            ) : null}

            {tab === 'history' ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {isTamil ? 'பராமரிப்பு வரலாறு' : 'Care History'}
                </Text>
                {summary.historyTasks.length === 0 ? (
                  <Text style={styles.metaText}>
                    {isTamil ? 'வரலாற்றுப் பதிவுகள் இல்லை.' : 'No completed care history yet.'}
                  </Text>
                ) : (
                  summary.historyTasks.map((ht) => (
                    <View key={ht._id} style={styles.navRow}>
                      <Text style={styles.navLabel} numberOfLines={1}>
                        {isTamil && ht.titleTa ? ht.titleTa : ht.title}
                      </Text>
                      <Text style={styles.metaText}>{ht.scheduledLocalDate}</Text>
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V1_COLORS.pageBg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photoBannerWrap: { height: 170, width: '100%', overflow: 'hidden' },
  photoBanner: { width: '100%', height: '100%' },
  body: { padding: 16, gap: 12 },
  identityCard: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 14,
    gap: 6,
  },
  cowTitle: { fontFamily: 'Outfit_800ExtraBold', fontSize: 20, color: V1_COLORS.primaryText },
  metaText: { fontFamily: 'Figtree_400Regular', fontSize: 12.5, color: V1_COLORS.secondaryText },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  profilePill: {
    backgroundColor: V1_COLORS.softGreen,
    color: V1_COLORS.primaryForest,
    fontFamily: 'Figtree_600SemiBold',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metricRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: V1_COLORS.pageBg,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  metricLabel: { fontFamily: 'Figtree_600SemiBold', fontSize: 11, color: V1_COLORS.secondaryText },
  metricVal: { fontFamily: 'Outfit_700Bold', fontSize: 14, color: V1_COLORS.primaryText },
  tabRow: { flexDirection: 'row', gap: 6 },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  tabText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12.5, color: V1_COLORS.primaryText },
  tabTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontFamily: 'Outfit_700Bold', fontSize: 15, color: V1_COLORS.primaryText },
  navRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
    paddingVertical: 6,
  },
  navLabel: { flex: 1, fontFamily: 'Figtree_600SemiBold', fontSize: 13.5, color: V1_COLORS.primaryText },
  navVal: { fontFamily: 'Figtree_700Bold', fontSize: 13, color: V1_COLORS.secondaryGreen },
  enabledPill: {
    backgroundColor: V1_COLORS.softGreen,
    color: V1_COLORS.primaryForest,
    fontFamily: 'Figtree_700Bold',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  disabledPill: {
    backgroundColor: V1_COLORS.pageBg,
    color: V1_COLORS.secondaryText,
    fontFamily: 'Figtree_600SemiBold',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  warnText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12.5, color: V1_COLORS.warning },
  emptyCard: {
    margin: 16,
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    padding: 18,
  },
});
