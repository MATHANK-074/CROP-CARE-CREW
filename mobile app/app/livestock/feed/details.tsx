import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  FeedCategoryThumb,
  FeedScreenHeader,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../../context/FarmContext';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../../services/livestockService';
import { resolveProfileImageUrl } from '../../../services/profilePhotoService';
import { getFeedProfileLabel } from '../../../services/cattleClassificationLabels';
import {
  getPlanSessionLabel,
  getPlanStatusLabel,
  getReviewReasonLabel,
  type PlanSession,
} from '../../../services/feedPlanLabels';
import { previewFeedRecommendation, type FeedRecommendationResult } from '../../../services/feedRecommendationService';
import { getCategoryLabel } from '../../../services/feedRecommendationLabels';
import {
  activateExistingFeedPlan,
  copyExistingFeedPlan,
  fetchAnimalFeedPlanHistory,
  pauseExistingFeedPlan,
  resumeExistingFeedPlan,
  type CattleFeedPlan,
} from '../../../services/cattleFeedPlanService';

const COW_PLACEHOLDER = require('../../../assets/images/livestock/cow-placeholder-01.webp');
const SESSIONS: PlanSession[] = ['morning', 'afternoon', 'evening', 'custom'];

export default function FeedPlanDetailsScreen() {
  const router = useRouter();
  const { animalId, tab } = useLocalSearchParams<{ animalId?: string; tab?: string }>();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const { selectedCow, setSelectedCow, resetFlow, startEditFromPlan } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const targetAnimalId = String(animalId || selectedCow?._id || '');
  const [activeTab, setActiveTab] = useState<'plan' | 'history' | 'review'>(
    tab === 'history' ? 'history' : tab === 'review' ? 'review' : 'plan'
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [history, setHistory] = useState<CattleFeedPlan[]>([]);
  const [copyModalVisible, setCopyModalVisible] = useState(false);
  const [updatedF3, setUpdatedF3] = useState<FeedRecommendationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const cow = useMemo(
    () => cows.find((c) => c._id === targetAnimalId) || selectedCow,
    [cows, targetAnimalId, selectedCow]
  );

  const currentPlan = useMemo(
    () =>
      history.find((p) => p.status === 'active') ||
      history.find((p) => p.status === 'scheduled') ||
      history.find((p) => p.status === 'paused') ||
      history.find((p) => p.status === 'draft') ||
      history[0] ||
      null,
    [history]
  );

  const loadData = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarm?.farmId || !targetAnimalId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cowRes, hist] = await Promise.all([
      fetchCowDashboardSummary(s, activeFarm.farmId),
      fetchAnimalFeedPlanHistory(s, targetAnimalId),
    ]);
    setCows(cowRes.cows);
    setHistory(hist);
    const found = cowRes.cows.find((c) => c._id === targetAnimalId);
    if (found) setSelectedCow(found);
    setLoading(false);
  }, [activeFarm?.farmId, targetAnimalId, setSelectedCow]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAction = async (action: 'activate' | 'pause' | 'resume') => {
    const s = sessionRef.current;
    if (!s || !cow || !currentPlan) return;
    setBusy(true);
    setErrorMsg(null);
    const res =
      action === 'activate'
        ? await activateExistingFeedPlan(s, cow._id, currentPlan.planId, currentPlan.planVersion)
        : action === 'pause'
        ? await pauseExistingFeedPlan(s, cow._id, currentPlan.planId)
        : await resumeExistingFeedPlan(s, cow._id, currentPlan.planId);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'செயல் தோல்வியடைந்தது.' : 'Action failed.'));
      return;
    }
    await loadData();
  };

  const handleCopyTo = async (destCowId: string) => {
    const s = sessionRef.current;
    if (!s || !cow || !currentPlan) return;
    setBusy(true);
    setCopyModalVisible(false);
    const res = await copyExistingFeedPlan(s, cow._id, currentPlan.planId, destCowId);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'நகலெடுக்க முடியவில்லை.' : 'Failed to copy plan.'));
      return;
    }
    setInfoMsg(
      isTamil
        ? 'திட்டம் வரைவாக நகலெடுக்கப்பட்டது.'
        : 'Plan copied as draft to the selected animal.'
    );
    router.push({
      pathname: '/livestock/feed/details' as any,
      params: { animalId: destCowId },
    });
  };

  const handleFetchUpdatedF3 = async () => {
    const s = sessionRef.current;
    if (!s || !cow) return;
    setBusy(true);
    const res = await previewFeedRecommendation(s, cow._id, activeFarm?.farmId || null, {
      mode: 'balanced_guidance',
      availableFeeds: [],
      farmerQuantities: [],
    });
    setBusy(false);
    if (res.recommendation) setUpdatedF3(res.recommendation);
  };

  const photo = cow?.profile_img
    ? { uri: resolveProfileImageUrl(cow.profile_img) || cow.profile_img }
    : COW_PLACEHOLDER;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'தீவனத் திட்ட விவரம்' : 'Feed Plan Details'}
        subtitle={cow ? cow.name || cow.tagId : ''}
        onBack={() => router.replace('/livestock/feed' as any)}
        isTamil={isTamil}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#08752B" />
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
          {/* Animal Header */}
          {cow ? (
            <View style={styles.animalCard}>
              <View style={styles.thumbWrap}>
                <Image source={photo} style={styles.thumb} contentFit="cover" />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.cowTitle}>{cow.name || cow.tagId}</Text>
                <Text style={styles.metaText}>
                  {cow.classification?.feedProfiles
                    ?.map((p) => getFeedProfileLabel(p, lang))
                    .join(' · ') || ''}
                </Text>
                {currentPlan ? (
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 2 }}>
                    <Text style={styles.statusPill}>
                      {getPlanStatusLabel(currentPlan.status, lang)} (v{currentPlan.planVersion})
                    </Text>
                    <Text style={styles.metaText}>{currentPlan.effectiveStartDate}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {currentPlan?.requiresReview ? (
            <View style={styles.warnBanner}>
              <Text style={styles.warnText}>
                {isTamil ? 'மதிப்பாய்வு தேவை: ' : 'Review Required: '}
                {currentPlan.reviewReasonCodes.map((r) => getReviewReasonLabel(r, lang)).join(' · ')}
              </Text>
            </View>
          ) : null}

          {infoMsg ? (
            <View style={styles.okBanner}>
              <Text style={styles.okText}>{infoMsg}</Text>
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* 3 Tabs */}
          <View style={styles.tabRow}>
            {(
              [
                { id: 'plan', en: 'Plan', ta: 'திட்டம்' },
                { id: 'history', en: `History (${history.length})`, ta: `வரலாறு (${history.length})` },
                { id: 'review', en: 'Review', ta: 'மதிப்பாய்வு' },
              ] as const
            ).map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, activeTab === t.id && styles.tabTextActive]}>
                  {t[lang]}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* TAB 1: PLAN */}
          {activeTab === 'plan' ? (
            currentPlan ? (
              <View style={styles.card}>
                {SESSIONS.map((ses) => {
                  const list = currentPlan.entries.filter((e) => e.session === ses);
                  if (list.length === 0) return null;
                  return (
                    <View key={ses} style={{ gap: 6 }}>
                      <Text style={styles.sessionTitle}>{getPlanSessionLabel(ses, lang)}</Text>
                      {list.map((e) => (
                        <View key={e.entryId} style={styles.entryRow}>
                          <FeedCategoryThumb category={e.category} size={34} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.entryName}>{e.feedName[lang]}</Text>
                            <Text style={styles.metaText}>
                              {e.quantity} {e.unit}
                              {e.pricePerUnit !== null && e.pricePerUnit !== undefined
                                ? ` · ₹${e.pricePerUnit}/${e.priceUnit || e.unit}`
                                : ''}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  );
                })}

                {currentPlan.costSummarySnapshot?.dailyEstimatedCostINR !== null &&
                currentPlan.costSummarySnapshot?.dailyEstimatedCostINR !== undefined ? (
                  <View style={styles.costBox}>
                    <Text style={styles.costText}>
                      {isTamil ? 'தினசரி மதிப்பீடு: ' : 'Daily Estimate: '}₹
                      {currentPlan.costSummarySnapshot.dailyEstimatedCostINR}
                      {' · '}
                      {isTamil ? 'மாதாந்திரம்: ' : 'Monthly: '}₹
                      {currentPlan.costSummarySnapshot.monthlyEstimatedCostINR}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.actionGrid}>
                  <Pressable
                    onPress={() => {
                      if (cow) {
                        startEditFromPlan(cow, currentPlan);
                        router.push('/livestock/feed/create-plan' as any);
                      }
                    }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>{isTamil ? 'திருத்து' : 'Edit Plan'}</Text>
                  </Pressable>

                  {currentPlan.status === 'active' ? (
                    <Pressable
                      onPress={() => handleAction('pause')}
                      disabled={busy}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>{isTamil ? 'இடைநிறுத்து' : 'Pause'}</Text>
                    </Pressable>
                  ) : currentPlan.status === 'paused' ? (
                    <Pressable
                      onPress={() => handleAction('resume')}
                      disabled={busy}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>{isTamil ? 'தொடரவும்' : 'Resume'}</Text>
                    </Pressable>
                  ) : currentPlan.status === 'draft' ? (
                    <Pressable
                      onPress={() => handleAction('activate')}
                      disabled={busy}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>{isTamil ? 'செயல்படுத்து' : 'Activate'}</Text>
                    </Pressable>
                  ) : null}

                  {cows.length > 1 ? (
                    <Pressable
                      onPress={() => setCopyModalVisible(true)}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>{isTamil ? 'நகலெடு' : 'Copy Plan'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.metaText}>
                  {isTamil
                    ? 'இந்த கால்நடைக்கு இன்னும் தீவனத் திட்டம் இல்லை.'
                    : 'No feed plan created for this animal yet.'}
                </Text>
                <Pressable
                  onPress={() => {
                    resetFlow(cow || null);
                    router.push('/livestock/feed/select-feed' as any);
                  }}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>
                    + {isTamil ? 'திட்டம் உருவாக்கு' : 'Create Feed Plan'}
                  </Text>
                </Pressable>
              </View>
            )
          ) : null}

          {/* TAB 2: HISTORY (read-only) */}
          {activeTab === 'history' ? (
            history.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.metaText}>
                  {isTamil ? 'முந்தைய பதிப்புகள் இல்லை.' : 'No version history yet.'}
                </Text>
              </View>
            ) : (
              history.map((h) => (
                <View key={h.planId} style={styles.card}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={styles.cowTitle}>
                      v{h.planVersion} · {getPlanStatusLabel(h.status, lang)}
                    </Text>
                    <Text style={styles.metaText}>{h.effectiveStartDate}</Text>
                  </View>
                  {h.entries.map((e) => (
                    <Text key={e.entryId} style={styles.metaText}>
                      • {e.feedName[lang]} ({getPlanSessionLabel(e.session, lang)}): {e.quantity} {e.unit}
                    </Text>
                  ))}
                  {h.costSummarySnapshot?.dailyEstimatedCostINR !== null &&
                  h.costSummarySnapshot?.dailyEstimatedCostINR !== undefined ? (
                    <Text style={styles.costText}>
                      {isTamil ? 'வரலாற்று தினசரி மதிப்பீடு: ' : 'Historical Daily Estimate: '}₹
                      {h.costSummarySnapshot.dailyEstimatedCostINR}
                    </Text>
                  ) : null}
                </View>
              ))
            )
          ) : null}

          {/* TAB 3: REVIEW */}
          {activeTab === 'review' ? (
            <View style={styles.card}>
              <Text style={styles.cowTitle}>
                {isTamil ? 'திட்ட மதிப்பாய்வு' : 'Plan Review & F3 Check'}
              </Text>
              {currentPlan?.reviewReasonCodes?.length ? (
                currentPlan.reviewReasonCodes.map((r) => (
                  <Text key={r} style={styles.warnText}>
                    • {getReviewReasonLabel(r, lang)}
                  </Text>
                ))
              ) : (
                <Text style={styles.metaText}>
                  {isTamil
                    ? 'தற்போது அவசர மதிப்பாய்வு எச்சரிக்கைகள் இல்லை.'
                    : 'No pending review warnings.'}
                </Text>
              )}

              <Pressable onPress={handleFetchUpdatedF3} disabled={busy} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>
                  {isTamil ? 'புதிய F3 பரிந்துரைகளைப் பெறு' : 'Check Updated F3 Suggestions'}
                </Text>
              </Pressable>

              {updatedF3 ? (
                <View style={{ gap: 6 }}>
                  {updatedF3.suggestedFeeds.slice(0, 6).map((sf) => (
                    <Text key={sf.feedId} style={styles.metaText}>
                      • {sf.name[lang]} ({getCategoryLabel(sf.category, lang)})
                    </Text>
                  ))}
                  {currentPlan && cow ? (
                    <Pressable
                      onPress={() => {
                        startEditFromPlan(cow, currentPlan);
                        router.push('/livestock/feed/create-plan' as any);
                      }}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>
                        {isTamil ? 'புதிய பதிப்பைத் தயாரிக்கவும்' : 'Prepare Revised Version'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      )}

      <Modal visible={copyModalVisible} transparent animationType="fade" onRequestClose={() => setCopyModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cowTitle}>
              {isTamil ? 'நகலெடுக்க வேண்டிய கால்நடை' : 'Copy Plan To Animal'}
            </Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {cows
                .filter((c) => c._id !== cow?._id)
                .map((c) => (
                  <Pressable key={c._id} onPress={() => handleCopyTo(c._id)} style={styles.modalRow}>
                    <Text style={styles.entryName}>{c.name || c.tagId}</Text>
                    <Text style={styles.metaText}>
                      {c.classification?.feedProfiles?.map((p) => getFeedProfileLabel(p, lang)).join(' · ')}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
            <Pressable onPress={() => setCopyModalVisible(false)} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12 },
  animalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
  },
  thumbWrap: { width: 58, height: 58, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  cowTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  statusPill: {
    backgroundColor: '#EDF6E5',
    color: '#08752B',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: '#164521', borderColor: '#164521' },
  tabText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  tabTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 10,
  },
  sessionTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#08752B' },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
  },
  entryName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  costBox: { backgroundColor: '#EDF6E5', borderRadius: 12, padding: 10 },
  costText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#164521' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  primaryBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#FFFFFF' },
  secondaryBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  warnBanner: { backgroundColor: '#FFF4D6', borderRadius: 12, padding: 12 },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  okBanner: { backgroundColor: '#EDF6E5', borderRadius: 12, padding: 12 },
  okText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#08752B' },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 12 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#991B1B' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  modalRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4EA',
    gap: 2,
  },
});
