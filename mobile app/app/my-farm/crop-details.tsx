import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  getDaysSincePlanting,
  getLifecycleForCrop,
  getStageDisplayLabel,
  resolveCurrentStageIndex,
} from '../../data/cropLifecycle';
import {
  fetchCultivationDetail,
  updateCultivation,
  updateCultivationStage,
  type CultivationCycle,
} from '../../services/farmModulesService';

const FAILURE_REASONS = [
  { key: 'pest_disease', en: 'Pest or Disease', ta: 'பூச்சி / நோய் தாக்குதல்' },
  { key: 'water_stress', en: 'Drought / Water Stress', ta: 'வறட்சி / நீர் பற்றாக்குறை' },
  { key: 'excess_rain', en: 'Flood / Excess Rain', ta: 'அதிக மழை / வெள்ளம்' },
  { key: 'poor_germination', en: 'Poor Germination', ta: 'முளைப்பு குறைபாடு' },
  { key: 'other', en: 'Other Reason', ta: 'மற்ற காரணம்' },
];

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function CropDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    farmId?: string;
    cycleId?: string;
    openFailure?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const farmId = params.farmId || activeFarm?.farmId || '';
  const cycleId = params.cycleId || '';
  const targetFarm = useMemo(
    () => farms.find((f) => f.farmId === farmId) || activeFarm,
    [activeFarm, farmId, farms]
  );

  const [cycle, setCycle] = useState<CultivationCycle | null>(null);
  const [linkedCounts, setLinkedCounts] = useState({
    soilTests: 0,
    irrigationLogs: 0,
    fertilizerLogs: 0,
    financeEntries: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);

  // Modals
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [failureModalOpen, setFailureModalOpen] = useState(params.openFailure === '1');
  const [failureReason, setFailureReason] = useState('pest_disease');
  const [failureNotes, setFailureNotes] = useState('');
  const [releaseLandOnFail, setReleaseLandOnFail] = useState(true);

  const loadDetail = useCallback(async () => {
    if (!session || !farmId || !cycleId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetchCultivationDetail(session, farmId, cycleId);
      if (res.ok && res.data?.cycle) {
        setCycle(res.data.cycle);
        setLinkedCounts({
          soilTests: res.data.linkedRecords?.soilTests?.length ?? 0,
          irrigationLogs: res.data.linkedRecords?.irrigationLogs?.length ?? 0,
          fertilizerLogs: res.data.linkedRecords?.fertilizerLogs?.length ?? 0,
          financeEntries: res.data.linkedRecords?.financeEntries?.length ?? 0,
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [cycleId, farmId, session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleConfirmStage = async (stageKey: string) => {
    if (!session || !farmId || !cycle || isMutating) return;
    if (cycle.status !== 'active' && cycle.status !== 'harvesting') return;
    setIsMutating(true);
    const res = await updateCultivationStage(session, farmId, cycle.cycleId, stageKey, true);
    setIsMutating(false);
    if (res.ok) {
      await loadDetail();
    } else {
      Alert.alert(
        isTamil ? 'பயிர் நிலை' : 'Growth Stage',
        res.message || 'Could not update growth stage.'
      );
    }
  };

  const handleCompleteCultivation = async () => {
    if (!session || !farmId || !cycle || isMutating) return;
    setIsMutating(true);
    const res = await updateCultivation(session, farmId, cycle.cycleId, {
      status: 'completed',
      landReleased: true,
      actualHarvestDate: new Date().toISOString().slice(0, 10),
    });
    setIsMutating(false);
    setCompleteModalOpen(false);
    if (res.ok) {
      await loadDetail();
    } else {
      Alert.alert('Cultivation', res.message || 'Could not complete cultivation.');
    }
  };

  const handleReportFailure = async () => {
    if (!session || !farmId || !cycle || isMutating) return;
    setIsMutating(true);
    const reasonObj = FAILURE_REASONS.find((r) => r.key === failureReason);
    const res = await updateCultivation(session, farmId, cycle.cycleId, {
      status: 'failed',
      landReleased: releaseLandOnFail,
      failureReason: reasonObj ? reasonObj.en : failureReason,
      outcomeNotes: failureNotes.trim(),
    });
    setIsMutating(false);
    setFailureModalOpen(false);
    if (res.ok) {
      await loadDetail();
    } else {
      Alert.alert('Cultivation', res.message || 'Could not record crop failure.');
    }
  };

  if (!isAuthenticated) return null;

  const stages = getLifecycleForCrop(cycle?.cropName);
  const currentStageIdx = resolveCurrentStageIndex(stages, cycle?.stage);
  const stageLabel = getStageDisplayLabel(stages, cycle?.stage, isTamil);
  const days = getDaysSincePlanting(cycle?.plantingDate);
  const isActionable = cycle?.status === 'active' || cycle?.status === 'harvesting';
  const hasHarvests = Array.isArray(cycle?.harvestRecords) && cycle.harvestRecords.length > 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 32, 40) }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top + 10, 20) }]}>
          <Image
            source={getCropImageSource(cycle?.cropName || '')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(12, 30, 10, 0.55)', 'rgba(12, 30, 10, 0.35)', 'rgba(12, 30, 10, 0.78)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroTopRow}>
            <Pressable onPress={() => router.back()} style={styles.heroBackBtn}>
              <Text style={styles.heroBackText}>← {t.common.back}</Text>
            </Pressable>
            {cycle ? (
              <View style={styles.heroStatusPill}>
                <Text style={styles.heroStatusText}>{cycle.status.toUpperCase()}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.heroBottom}>
            <Text style={styles.heroCropName}>
              {cycle?.cropName || (isTamil ? 'பயிர் விவரம்' : 'Crop Details')}
            </Text>
            {cycle?.variety ? <Text style={styles.heroVariety}>{cycle.variety}</Text> : null}
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroStageBadge}>
                <Text style={styles.heroStageText}>
                  🌱 {stageLabel}
                  {cycle?.stageConfirmedByFarmer
                    ? isTamil
                      ? ' • உறுதிப்படுத்தப்பட்டது'
                      : ' • Confirmed'
                    : isTamil
                      ? ' • கணிக்கப்பட்டது'
                      : ' • Estimated'}
                </Text>
              </View>
              {days !== null && isActionable ? (
                <View style={styles.heroDayBadge}>
                  <Text style={styles.heroDayText}>
                    {isTamil ? `நாள் ${days}` : `Day ${days}`}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color="#164521" />
            <Text style={styles.loadingText}>
              {isTamil ? 'விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading crop details...'}
            </Text>
          </View>
        ) : !cycle ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {isTamil ? 'பயிர் விவரம் கிடைக்கவில்லை' : 'Cultivation record not found'}
            </Text>
          </View>
        ) : (
          <View style={styles.body}>
            {/* Overview Card */}
            <View style={styles.card}>
              <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'சாகுபடி சுருக்கம்' : 'Cultivation Overview'}
              </Text>
              <View style={styles.kvGrid}>
                <View style={styles.kvItem}>
                  <Text style={styles.kvLabel}>{isTamil ? 'பண்ணை' : 'Farm'}</Text>
                  <Text style={styles.kvValue}>{targetFarm?.name || '—'}</Text>
                </View>
                <View style={styles.kvItem}>
                  <Text style={styles.kvLabel}>{isTamil ? 'நடவு தேதி' : 'Planted Date'}</Text>
                  <Text style={styles.kvValue}>{formatDate(cycle.plantingDate)}</Text>
                </View>
                <View style={styles.kvItem}>
                  <Text style={styles.kvLabel}>{isTamil ? 'பரப்பளவு' : 'Area'}</Text>
                  <Text style={styles.kvValue}>
                    {typeof cycle.area === 'number' && cycle.area > 0
                      ? `${cycle.area.toFixed(2)} ${cycle.areaUnit || 'acres'}`
                      : isTamil
                        ? 'பதிவு இல்லை'
                        : 'Not recorded'}
                  </Text>
                </View>
                <View style={styles.kvItem}>
                  <Text style={styles.kvLabel}>{isTamil ? 'முறை' : 'Pattern'}</Text>
                  <Text style={styles.kvValue}>
                    {cycle.cultivationPattern === 'intercrop'
                      ? isTamil
                        ? 'ஊடுபயிர்'
                        : 'Intercropping'
                      : cycle.cultivationPattern === 'mixed'
                        ? isTamil
                          ? 'கலப்புப் பயிர்'
                          : 'Mixed Cropping'
                        : isTamil
                          ? 'தனிப் பயிர்'
                          : 'Single Crop'}
                  </Text>
                </View>
                <View style={styles.kvItem}>
                  <Text style={styles.kvLabel}>{isTamil ? 'நில நிலை' : 'Land Status'}</Text>
                  <Text style={styles.kvValue}>
                    {cycle.landReleased || cycle.status === 'completed' || cycle.status === 'cancelled'
                      ? isTamil
                        ? 'விடுவிக்கப்பட்டது'
                        : 'Released'
                      : isTamil
                        ? 'பயன்பாட்டில் உள்ளது'
                        : 'In Use'}
                  </Text>
                </View>
                {cycle.actualHarvestDate ? (
                  <View style={styles.kvItem}>
                    <Text style={styles.kvLabel}>{isTamil ? 'முடிந்த தேதி' : 'Completed Date'}</Text>
                    <Text style={styles.kvValue}>{formatDate(cycle.actualHarvestDate)}</Text>
                  </View>
                ) : null}
              </View>
              {cycle.failureReason ? (
                <View style={styles.failureBanner}>
                  <Text style={styles.failureBannerText}>
                    {isTamil ? 'தோல்வி காரணம்: ' : 'Failure Reason: '}
                    {cycle.failureReason}
                    {cycle.outcomeNotes ? ` — ${cycle.outcomeNotes}` : ''}
                  </Text>
                </View>
              ) : null}
              {cycle.notes ? <Text style={styles.notesText}>{cycle.notes}</Text> : null}
            </View>

            {/* Growth Stage Timeline */}
            <View style={styles.card}>
              <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிர் வளர்ச்சி நிலைகள்' : 'Growth Stage Timeline'}
              </Text>
              {isActionable ? (
                <Text style={styles.helperText}>
                  {isTamil
                    ? 'தற்போதைய நிலையை உறுதிப்படுத்த கீழே உள்ள நிலையைத் தொடவும்.'
                    : 'Tap any stage below to confirm or update your crop progress.'}
                </Text>
              ) : null}
              <View style={styles.stageList}>
                {stages.map((st, idx) => {
                  const done = idx < currentStageIdx;
                  const active = idx === currentStageIdx;
                  return (
                    <Pressable
                      key={st.key}
                      disabled={!isActionable || isMutating}
                      onPress={() => handleConfirmStage(st.key)}
                      style={[
                        styles.stageRow,
                        active && styles.stageRowActive,
                        done && styles.stageRowDone,
                      ]}
                    >
                      <View
                        style={[
                          styles.stageIconCircle,
                          (done || active) && styles.stageIconCircleActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.stageCircleText,
                            (done || active) && styles.stageCircleTextActive,
                          ]}
                        >
                          {done ? '✓' : idx + 1}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.stageRowLabel,
                          active && styles.stageRowLabelActive,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {isTamil ? st.labelTa : st.labelEn}
                      </Text>
                      {active ? (
                        <Text style={styles.stageTag}>
                          {cycle.stageConfirmedByFarmer
                            ? isTamil
                              ? 'உறுதி'
                              : 'Confirmed'
                            : isTamil
                              ? 'தற்போது'
                              : 'Current'}
                        </Text>
                      ) : done ? (
                        <Text style={styles.stageDoneCheck}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Harvest Summary */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அறுவடை சுருக்கம்' : 'Harvest Summary'}
                </Text>
                {isActionable ? (
                  <Pressable
                    onPress={() =>
                      router.push(
                        `/my-farm/record-harvest?farmId=${encodeURIComponent(
                          farmId
                        )}&cycleId=${encodeURIComponent(cycle.cycleId)}` as never
                      )
                    }
                    style={styles.inlineActionBtn}
                  >
                    <Text style={styles.inlineActionText}>
                      + {isTamil ? 'அறுவடை சேர்க்க' : 'Record Harvest'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {!hasHarvests ? (
                <Text style={styles.emptyMuted}>
                  {isTamil
                    ? 'இந்தப் பயிருக்கு இன்னும் அறுவடை பதிவு செய்யப்படவில்லை.'
                    : 'Harvest not recorded yet.'}
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  <View style={styles.harvestTotalsRow}>
                    <View style={styles.harvestStatBox}>
                      <Text style={styles.kvLabel}>{isTamil ? 'மொத்த மகசூல்' : 'Total Yield'}</Text>
                      <Text style={styles.harvestStatVal}>
                        {cycle.totalYieldQty} {cycle.harvestRecords[0]?.yieldUnit || 'kg'}
                      </Text>
                    </View>
                    <View style={styles.harvestStatBox}>
                      <Text style={styles.kvLabel}>{isTamil ? 'மொத்த வருமானம்' : 'Total Revenue'}</Text>
                      <Text style={styles.harvestStatVal}>
                        {cycle.totalRevenueInr > 0
                          ? `₹${cycle.totalRevenueInr.toLocaleString('en-IN')}`
                          : isTamil
                            ? 'பதிவு இல்லை'
                            : 'Not recorded'}
                      </Text>
                    </View>
                  </View>

                  {cycle.harvestRecords.map((h, i) => (
                    <View key={h.harvestId || i} style={styles.harvestEventRow}>
                      <View>
                        <Text style={styles.harvestEventTitle}>
                          {h.yieldQty} {h.yieldUnit} {h.quality ? `• ${h.quality}` : ''}
                        </Text>
                        <Text style={styles.harvestEventSub}>
                          {formatDate(h.harvestDate)}
                          {typeof h.soldQty === 'number' && h.soldQty > 0
                            ? ` • Sold ${h.soldQty} ${h.yieldUnit}`
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.harvestEventRev}>
                        {h.marketValueInr > 0 ? `₹${h.marketValueInr.toLocaleString('en-IN')}` : '—'}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Linked Activity History */}
            <View style={styles.card}>
              <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிர் செயல்பாட்டு வரலாறு' : 'Activity & Farm Records'}
              </Text>
              <View style={styles.activityList}>
                <View style={styles.activityItem}>
                  <Text style={styles.activityIcon}>🌱</Text>
                  <Text style={styles.activityText}>
                    {isTamil ? 'நடவு செய்யப்பட்டது: ' : 'Planted on '}
                    {formatDate(cycle.plantingDate)}
                  </Text>
                </View>
                {Array.isArray(cycle.stageHistory) &&
                  cycle.stageHistory.slice(-4).map((sh, idx) => (
                    <View key={`${sh.stage}-${idx}`} style={styles.activityItem}>
                      <Text style={styles.activityCheck}>✓</Text>
                      <Text style={styles.activityText}>
                        {sh.stage} ({sh.confirmedByFarmer ? 'Confirmed' : 'Estimated'}) •{' '}
                        {formatDate(sh.recordedAt)}
                      </Text>
                    </View>
                  ))}
                <Text style={styles.linkedSummaryText}>
                  {isTamil
                    ? `பண்ணை இணைப்புகள்: மண் பரிசோதனை ${linkedCounts.soilTests}, நீர்ப்பாசனம் ${linkedCounts.irrigationLogs}, உரம் ${linkedCounts.fertilizerLogs}, நிதி ${linkedCounts.financeEntries}`
                    : `Farm records: ${linkedCounts.soilTests} soil tests • ${linkedCounts.irrigationLogs} irrigation logs • ${linkedCounts.fertilizerLogs} fertilizer logs • ${linkedCounts.financeEntries} finance entries`}
                </Text>
              </View>
            </View>

            {/* Lifecycle Outcome Actions */}
            {isActionable ? (
              <View style={styles.actionFooter}>
                <Pressable
                  onPress={() => setCompleteModalOpen(true)}
                  style={styles.completeBtn}
                >
                  <Text style={[styles.completeBtnText, isTamil && styles.tamilBold]}>
                    ✓ {isTamil ? 'சாகுபடியை முடிக்கவும்' : 'Complete Cultivation'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setFailureModalOpen(true)}
                  style={styles.failBtn}
                >
                  <Text style={[styles.failBtnText, isTamil && styles.tamilBold]}>
                    ! {isTamil ? 'பயிர் தோல்வியைப் பதிவு செய்' : 'Report Crop Failure'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Complete Cultivation Modal */}
      <Modal
        visible={completeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCompleteModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCompleteModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சாகுபடியை முடிக்கவா?' : 'Complete Cultivation?'}
            </Text>
            <Text style={styles.modalBody}>
              {!hasHarvests
                ? isTamil
                  ? 'இந்தப் பயிருக்கு இன்னும் அறுவடை பதிவு செய்யப்படவில்லை. அறுவடை இல்லாமல் முடித்தால் ஆக்கிரமிக்கப்பட்ட நிலம் விடுவிக்கப்படும்.'
                  : 'No harvest has been recorded for this crop yet. Completing this cycle will release its occupied land back to available farm area.'
                : isTamil
                  ? 'இந்த சாகுபடி சுழற்சியை முடித்ததாகக் குறித்து நிலத்தை விடுவிக்கவா?'
                  : 'Mark this cultivation cycle as completed and release its occupied land?'}
            </Text>
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setCompleteModalOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து செய்' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                disabled={isMutating}
                onPress={handleCompleteCultivation}
                style={styles.modalConfirmBtn}
              >
                <Text style={styles.modalConfirmText}>
                  {isMutating ? '...' : isTamil ? 'முடிக்கவும்' : 'Confirm Complete'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Report Failure Modal */}
      <Modal
        visible={failureModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFailureModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setFailureModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பயிர் தோல்வியைப் பதிவு செய்' : 'Report Crop Failure'}
            </Text>
            <View style={{ gap: 6 }}>
              {FAILURE_REASONS.map((r) => {
                const selected = failureReason === r.key;
                return (
                  <Pressable
                    key={r.key}
                    onPress={() => setFailureReason(r.key)}
                    style={[styles.reasonPill, selected && styles.reasonPillActive]}
                  >
                    <Text
                      style={[
                        styles.reasonText,
                        selected && styles.reasonTextActive,
                        isTamil && styles.tamilBold,
                      ]}
                    >
                      {isTamil ? r.ta : r.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={failureNotes}
              onChangeText={setFailureNotes}
              placeholder={isTamil ? 'கூடுதல் குறிப்பு (விருப்பம்)' : 'Additional notes (optional)'}
              placeholderTextColor="#7E8C7B"
              style={styles.modalInput}
            />

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                {isTamil
                  ? 'பயன்பாட்டில் உள்ள நிலத்தை விடுவிக்கவும்'
                  : 'Release occupied land back to available farm area'}
              </Text>
              <Switch
                value={releaseLandOnFail}
                onValueChange={setReleaseLandOnFail}
                trackColor={{ false: '#D0D7CE', true: '#164521' }}
              />
            </View>

            <View style={styles.modalBtnRow}>
              <Pressable onPress={() => setFailureModalOpen(false)} style={styles.modalCancelBtn}>
                <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து செய்' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                disabled={isMutating}
                onPress={handleReportFailure}
                style={[styles.modalConfirmBtn, { backgroundColor: '#B42318' }]}
              >
                <Text style={styles.modalConfirmText}>
                  {isMutating ? '...' : isTamil ? 'பதிவு செய்' : 'Submit Failure'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1 },
  hero: {
    height: 240,
    paddingHorizontal: 16,
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  heroBackText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  heroStatusPill: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroStatusText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
  },
  heroBottom: { gap: 4 },
  heroCropName: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 26,
    color: '#FFFFFF',
  },
  heroVariety: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#E6F4DF',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  heroStageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroStageText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  heroDayBadge: {
    backgroundColor: 'rgba(22, 69, 33, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroDayText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  loadingWrap: {
    padding: 36,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
  },
  body: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 15,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  helperText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  kvGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kvItem: {
    width: '47%',
    gap: 2,
  },
  kvLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#6A7866',
  },
  kvValue: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  notesText: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    color: '#465742',
    marginTop: 4,
  },
  failureBanner: {
    backgroundColor: '#FCECEC',
    borderRadius: 10,
    padding: 10,
  },
  failureBannerText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#B42318',
  },
  stageList: { gap: 8 },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5ECE0',
    backgroundColor: '#FAFBF9',
  },
  stageRowDone: {
    backgroundColor: '#F3F8EF',
    borderColor: '#D6E6CA',
  },
  stageRowActive: {
    backgroundColor: '#EDF6E5',
    borderColor: '#164521',
  },
  stageIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E1E8DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageIconCircleActive: {
    backgroundColor: '#164521',
  },
  stageRowLabel: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#344430',
  },
  stageRowLabelActive: {
    fontFamily: 'Manrope_700Bold',
    color: '#142A10',
  },
  stageTag: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
    backgroundColor: '#DDF0C8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  inlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#164521',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  inlineActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  emptyMuted: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#6A7866',
    fontStyle: 'italic',
  },
  harvestTotalsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  harvestStatBox: {
    flex: 1,
    backgroundColor: '#F5F9F1',
    borderRadius: 12,
    padding: 11,
    gap: 2,
  },
  harvestStatVal: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  harvestEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  harvestEventTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  harvestEventSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  harvestEventRev: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#164521',
  },
  activityList: { gap: 8 },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#2B3E26',
    flex: 1,
  },
  linkedSummaryText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#6A7866',
    marginTop: 4,
  },
  actionFooter: {
    gap: 10,
    marginTop: 4,
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#164521',
    paddingVertical: 14,
    borderRadius: 14,
  },
  completeBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  failBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FCECEC',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  failBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#B42318',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 28, 12, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  modalBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#465742',
    lineHeight: 20,
  },
  reasonPill: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    backgroundColor: '#FAFBF9',
  },
  reasonPillActive: {
    backgroundColor: '#EDF6E5',
    borderColor: '#164521',
  },
  reasonText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: '#2B3E26',
  },
  reasonTextActive: {
    color: '#164521',
    fontFamily: 'Manrope_700Bold',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#D8E2D2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#142A10',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F2F5F0',
    alignItems: 'center',
  },
  modalCancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#465742',
  },
  modalConfirmBtn: {
    flex: 1.2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
  },
  modalConfirmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  stageCircleText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#536052',
  },
  stageCircleTextActive: {
    color: '#FFFFFF',
  },
  stageDoneCheck: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#164521',
  },
  activityIcon: { fontSize: 14 },
  activityCheck: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#08752B',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
