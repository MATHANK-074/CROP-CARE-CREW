import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  getDaysSincePlanting,
  getLifecycleForCrop,
  getStageDisplayLabel,
  resolveCurrentStageIndex,
} from '../../data/cropLifecycle';
import {
  fetchCultivations,
  getCachedCultivations,
  updateCultivation,
  updateCultivationStage,
  type CultivationCycle,
  type CultivationSummary,
} from '../../services/farmModulesService';
import { computeFarmLandUtilization } from '../../services/landUtilizationService';

const HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');

type FilterTab = 'all' | 'active' | 'completed' | 'failed' | 'cancelled';

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTinyDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function CropsLifecycleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const targetFarm = useMemo(() => {
    if (params.farmId) return farms.find((f) => f.farmId === params.farmId) || activeFarm;
    return activeFarm;
  }, [activeFarm, farms, params.farmId]);

  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [serverSummary, setServerSummary] = useState<CultivationSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [farmSelectorOpen, setFarmSelectorOpen] = useState(false);

  // Modals
  const [stageModalCycle, setStageModalCycle] = useState<CultivationCycle | null>(null);
  const [menuCycle, setMenuCycle] = useState<CultivationCycle | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const loadCycles = useCallback(
    async (silent = false) => {
      if (!session || !targetFarm) {
        setIsLoading(false);
        return;
      }
      if (!silent) setIsLoading(true);
      try {
        const cached = await getCachedCultivations(session.user.id, targetFarm.farmId);
        if (cached && cached.cycles.length > 0 && cycles.length === 0) {
          setCycles(cached.cycles);
          if (cached.summary) setServerSummary(cached.summary);
        }
        const res = await fetchCultivations(session, targetFarm.farmId);
        if (res.ok && res.data?.cycles) {
          setCycles(res.data.cycles);
          if (res.data.summary) setServerSummary(res.data.summary);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [session?.user.id, targetFarm?.farmId]
  );

  useFocusEffect(
    useCallback(() => {
      loadCycles();
    }, [loadCycles])
  );

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadCycles(true);
  }, [loadCycles]);

  const summary = useMemo<CultivationSummary>(() => {
    if (serverSummary && cycles.length === serverSummary.total) {
      return serverSummary;
    }
    return {
      total: cycles.length,
      active: cycles.filter((c) => c.status === 'active' || c.status === 'harvesting').length,
      completed: cycles.filter((c) => c.status === 'completed').length,
      failed: cycles.filter((c) => c.status === 'failed').length,
      cancelled: cycles.filter((c) => c.status === 'cancelled').length,
    };
  }, [cycles, serverSummary]);

  const filteredCycles = useMemo(() => {
    if (activeFilter === 'all') return cycles;
    if (activeFilter === 'active') {
      return cycles.filter((c) => c.status === 'active' || c.status === 'harvesting');
    }
    return cycles.filter((c) => c.status === activeFilter);
  }, [activeFilter, cycles]);

  const landUtil = useMemo(
    () => computeFarmLandUtilization(targetFarm, cycles),
    [targetFarm, cycles]
  );

  const handleSelectStage = async (cycle: CultivationCycle, stageKey: string) => {
    if (!session || !targetFarm || isMutating) return;
    setIsMutating(true);
    const res = await updateCultivationStage(session, targetFarm.farmId, cycle.cycleId, stageKey, true);
    setIsMutating(false);
    setStageModalCycle(null);
    if (res.ok) {
      await loadCycles(true);
    } else {
      Alert.alert(
        isTamil ? 'பயிர் நிலை' : 'Crop Stage',
        res.message || (isTamil ? 'நிலையைப் புதுப்பிக்க முடியவில்லை.' : 'Could not update crop stage.')
      );
    }
  };

  const handleCompleteCycle = (cycle: CultivationCycle) => {
    if (!session || !targetFarm) return;
    setMenuCycle(null);
    const noHarvests = !cycle.harvestRecords || cycle.harvestRecords.length === 0;
    Alert.alert(
      isTamil ? 'சாகுபடியை முடிக்கவும்' : 'Complete Cultivation',
      noHarvests
        ? isTamil
          ? `${cycle.cropName} பயிருக்கு இன்னும் அறுவடை பதிவு செய்யப்படவில்லை. அறுவடை இல்லாமல் முடிக்க விரும்புகிறீர்களா? நிலம் விடுவிக்கப்படும்.`
          : `No harvest has been recorded for ${cycle.cropName} yet. Mark this cultivation as completed and release its occupied land?`
        : isTamil
          ? `${cycle.cropName} சாகுபடியை முடித்து நிலத்தை விடுவிக்கவா?`
          : `Mark ${cycle.cropName} as completed and release its occupied land?`,
      [
        { text: isTamil ? 'ரத்து செய்' : 'Cancel', style: 'cancel' },
        {
          text: isTamil ? 'முடிக்கவும்' : 'Complete',
          onPress: async () => {
            setIsMutating(true);
            const res = await updateCultivation(session, targetFarm.farmId, cycle.cycleId, {
              status: 'completed',
              landReleased: true,
              actualHarvestDate: new Date().toISOString().slice(0, 10),
            });
            setIsMutating(false);
            if (res.ok) {
              await loadCycles(true);
            } else {
              Alert.alert('Crops', res.message || 'Could not complete cultivation.');
            }
          },
        },
      ]
    );
  };

  const handleOpenFailure = (cycle: CultivationCycle) => {
    setMenuCycle(null);
    if (!targetFarm) return;
    router.push(
      `/my-farm/crop-details?farmId=${encodeURIComponent(targetFarm.farmId)}&cycleId=${encodeURIComponent(
        cycle.cycleId
      )}&openFailure=1` as never
    );
  };

  const openDetails = (cycle: CultivationCycle) => {
    if (!targetFarm) return;
    setMenuCycle(null);
    router.push(
      `/my-farm/crop-details?farmId=${encodeURIComponent(targetFarm.farmId)}&cycleId=${encodeURIComponent(
        cycle.cycleId
      )}` as never
    );
  };

  const openRecordHarvest = (cycle: CultivationCycle) => {
    if (!targetFarm) return;
    router.push(
      `/my-farm/record-harvest?farmId=${encodeURIComponent(targetFarm.farmId)}&cycleId=${encodeURIComponent(
        cycle.cycleId
      )}` as never
    );
  };

  const openAddCrop = () => {
    if (!targetFarm) return;
    router.push(`/my-farm/add-crop?farmId=${encodeURIComponent(targetFarm.farmId)}` as never);
  };

  const openManageLand = () => {
    if (!targetFarm) return;
    router.push(`/my-farms/edit?farmId=${encodeURIComponent(targetFarm.farmId)}` as never);
  };

  if (!isAuthenticated) return null;

  const filterTabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'all', label: isTamil ? 'அனைத்தும்' : 'All Crops', count: summary.total },
    { key: 'active', label: isTamil ? 'செயலில்' : 'Active', count: summary.active },
    { key: 'completed', label: isTamil ? 'முடிந்தது' : 'Completed', count: summary.completed },
    { key: 'failed', label: isTamil ? 'தோல்வி' : 'Failed', count: summary.failed },
  ];
  if (summary.cancelled > 0) {
    filterTabs.push({
      key: 'cancelled',
      label: isTamil ? 'ரத்து' : 'Cancelled',
      count: summary.cancelled,
    });
  }

  const usedPct =
    landUtil.totalAcres && landUtil.totalAcres > 0
      ? Math.min(100, Math.round((landUtil.occupiedAcres / landUtil.totalAcres) * 100))
      : 0;
  const availPct = Math.max(0, 100 - usedPct);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 36) }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#164521" />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Cinematic Header */}
        <View style={[styles.heroContainer, { paddingTop: Math.max(insets.top + 8, 18) }]}>
          <Image source={HERO_BG} style={styles.heroBgImage} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.05)']}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.4 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', '#FFFFFF']}
            locations={[0.45, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topActionBar}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/my-farm');
              }}
              style={styles.backBtn}
            >
              <Text style={styles.iconInlineDark}>←</Text>
              <Text style={[styles.backBtnText, isTamil && styles.tamilBold]}>{t.common.back}</Text>
            </Pressable>

            <Pressable onPress={openAddCrop} style={styles.addCropBtn}>
              <Text style={styles.iconInlineLight}>+</Text>
              <Text style={[styles.addCropBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிர் சேர்க்க' : 'Add Crop'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.heroTitleRow}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeEmoji}>🌱</Text>
            </View>
            <View style={styles.heroTitleTextWrap}>
              <Text style={[styles.heroHeading, isTamil && styles.tamilBold]} numberOfLines={2}>
                {isTamil ? 'பயிர்கள் & அறுவடை சுழற்சி' : 'Crops & Harvest Lifecycle'}
              </Text>
              <Pressable
                onPress={() => setFarmSelectorOpen(true)}
                style={styles.farmSelectorPill}
              >
                <Text style={styles.farmSelectorText} numberOfLines={1}>
                  {targetFarm?.name || (isTamil ? 'பண்ணை தேர்வு' : 'Select Farm')}
                </Text>
                <Text style={styles.iconInlineGreen}>▾</Text>
              </Pressable>
              <Text style={[styles.heroSubtitle, isTamil && styles.tamilRegular]}>
                {isTamil
                  ? 'நடவு முதல் அறுவடை வரை பயிர்களைக் கண்காணிக்கவும்'
                  : 'Track your crops from planting to harvest'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.contentBody}>
          {/* Filter Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBar}
          >
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveFilter(tab.key)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  <View style={[styles.filterCountBadge, active && styles.filterCountBadgeActive]}>
                    <Text
                      style={[
                        styles.filterCountText,
                        active && styles.filterCountTextActive,
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Loading or Crop Cards */}
          {isLoading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={[styles.loadingText, isTamil && styles.tamilRegular]}>
                {isTamil ? 'பயிர் விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading cultivation cycles...'}
              </Text>
            </View>
          ) : filteredCycles.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Text style={styles.emptyEmoji}>🌱</Text>
              </View>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {cycles.length === 0
                  ? isTamil
                    ? 'இன்னும் பயிர் சாகுபடி இல்லை'
                    : 'No crops planted yet'
                  : isTamil
                    ? 'இந்த பிரிவில் பயிர்கள் இல்லை'
                    : 'No crops match this filter'}
              </Text>
              <Text style={[styles.emptySubtitle, isTamil && styles.tamilRegular]}>
                {cycles.length === 0
                  ? isTamil
                    ? 'உங்கள் முதல் பயிரைச் சேர்த்து வளர்ச்சி மற்றும் அறுவடையைக் கண்காணிக்கவும்.'
                    : 'Start your first cultivation to track growth stages, harvest yields, and land utilization.'
                  : isTamil
                    ? 'மற்ற பயிர்களைப் பார்க்க "அனைத்தும்" என்பதைத் தேர்ந்தெடுக்கவும்.'
                    : 'Switch back to All Crops or add a new crop to this farm.'}
              </Text>
              {cycles.length === 0 ? (
                <Pressable onPress={openAddCrop} style={styles.emptyPrimaryBtn}>
                  <Text style={styles.iconInlineLight}>+</Text>
                  <Text style={[styles.emptyPrimaryBtnText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'முதல் பயிரைச் சேர்க்க' : 'Add Your First Crop'}
                  </Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => setActiveFilter('all')} style={styles.emptySecondaryBtn}>
                  <Text style={[styles.emptySecondaryBtnText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'அனைத்தையும் காட்டு' : 'Show All Crops'}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            filteredCycles.map((cycle) => {
              const stages = getLifecycleForCrop(cycle.cropName);
              const stageIdx = resolveCurrentStageIndex(stages, cycle.stage);
              const stageLabel = getStageDisplayLabel(stages, cycle.stage, isTamil);
              const days = getDaysSincePlanting(cycle.plantingDate);
              const hasHarvest = Array.isArray(cycle.harvestRecords) && cycle.harvestRecords.length > 0;
              const isActionable = cycle.status === 'active' || cycle.status === 'harvesting';
              const statusLabel =
                cycle.status === 'completed'
                  ? isTamil
                    ? 'முடிந்தது'
                    : 'Completed'
                  : cycle.status === 'harvesting'
                    ? isTamil
                      ? 'அறுவடை'
                      : 'Harvesting'
                    : cycle.status === 'failed'
                      ? isTamil
                        ? 'தோல்வி'
                        : 'Failed'
                      : cycle.status === 'cancelled'
                        ? isTamil
                          ? 'ரத்து'
                          : 'Cancelled'
                        : isTamil
                          ? 'செயலில்'
                          : 'Active';

              const areaText =
                typeof cycle.area === 'number' && cycle.area > 0
                  ? `${cycle.area.toFixed(2)} ${cycle.areaUnit || 'acres'}`
                  : isTamil
                    ? 'பதிவு இல்லை'
                    : 'Not recorded';

              return (
                <View key={cycle.cycleId} style={styles.cropCard}>
                  {/* Top Row: Photo + Crop Info */}
                  <Pressable onPress={() => openDetails(cycle)} style={styles.cropTopRow}>
                    <Image
                      source={getCropImageSource(cycle.cropName)}
                      style={styles.cropThumb}
                      contentFit="cover"
                    />
                    <View style={styles.cropInfoCol}>
                      <View style={styles.cropTitleRow}>
                        <View style={styles.cropNameWrap}>
                          <Text style={styles.cropName} numberOfLines={1}>
                            {cycle.cropName}
                          </Text>
                          {cycle.variety ? (
                            <Text style={styles.cropVariety} numberOfLines={1}>
                              {cycle.variety}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.stagePill}>
                          <Text style={styles.stagePillEmoji}>🌱</Text>
                          <Text style={styles.stagePillText}>{stageLabel}</Text>
                        </View>
                      </View>

                      <View style={styles.metaLine}>
                        <Text style={styles.metaItem}>
                          {isTamil ? 'நிலை: ' : 'Status: '}
                          <Text style={styles.metaStrong}>{statusLabel}</Text>
                        </Text>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.metaItem}>
                          {isTamil ? 'நடவு: ' : 'Planted: '}
                          {formatShortDate(cycle.plantingDate)}
                        </Text>
                      </View>

                      <View style={styles.metaLine}>
                        <Text style={styles.metaItem}>
                          {isTamil ? 'பரப்பு: ' : 'Area: '}
                          {areaText}
                        </Text>
                        {cycle.cultivationPattern && cycle.cultivationPattern !== 'sole' ? (
                          <>
                            <Text style={styles.metaDot}>•</Text>
                            <Text style={styles.patternTag}>
                              {cycle.cultivationPattern === 'intercrop'
                                ? isTamil
                                  ? 'ஊடுபயிர்'
                                  : 'Intercrop'
                                : isTamil
                                  ? 'கலப்பு'
                                  : 'Mixed'}
                            </Text>
                          </>
                        ) : null}
                      </View>

                      <View style={styles.metaLine}>
                        {hasHarvest ? (
                          <>
                            <Text style={styles.metaItem}>
                              {isTamil ? 'மகசூல்: ' : 'Yield: '}
                              <Text style={styles.metaStrong}>
                                {cycle.totalYieldQty}{' '}
                                {cycle.harvestRecords[0]?.yieldUnit || 'kg'}
                              </Text>
                            </Text>
                            <Text style={styles.metaDot}>•</Text>
                            <Text style={styles.metaItem}>
                              {cycle.totalRevenueInr > 0
                                ? `₹${cycle.totalRevenueInr.toLocaleString('en-IN')}`
                                : isTamil
                                  ? 'வருமானம் பதிவு இல்லை'
                                  : 'Revenue not recorded'}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.honestMuted}>
                            {isTamil ? 'அறுவடை இன்னும் பதிவு செய்யப்படவில்லை' : 'Harvest not recorded yet'}
                          </Text>
                        )}
                      </View>
                    </View>
                    <Text style={styles.chevronMuted}>›</Text>
                  </Pressable>

                  {/* Compact Crop Lifecycle Timeline */}
                  <View style={styles.timelineBox}>
                    <View style={styles.timelineHeader}>
                      <Text style={styles.timelineTitle}>
                        {isTamil ? 'பயிர் வளர்ச்சி நிலை' : 'Crop Lifecycle'}
                      </Text>
                      <Text style={styles.timelineCurrent}>
                        {cycle.stageConfirmedByFarmer ? '✓ ' : ''}
                        {stageLabel}
                        {days !== null && isActionable ? ` (${isTamil ? `நாள் ${days}` : `Day ${days}`})` : ''}
                      </Text>
                    </View>

                    <View style={styles.timelineTrackRow}>
                      {stages.map((st, idx) => {
                        const completed = idx < stageIdx;
                        const current = idx === stageIdx;
                        const isLast = idx === stages.length - 1;
                        return (
                          <React.Fragment key={st.key}>
                            <View style={styles.timelineNodeCol}>
                              <View
                                style={[
                                  styles.timelineCircle,
                                  (completed || current) && styles.timelineCircleActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.timelineCircleText,
                                    (completed || current) && styles.timelineCircleTextActive,
                                  ]}
                                >
                                  {completed ? '✓' : idx + 1}
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.timelineStageLabel,
                                  current && styles.timelineStageLabelActive,
                                ]}
                                numberOfLines={2}
                              >
                                {isTamil ? st.labelTa : st.labelEn}
                              </Text>
                              {idx === 0 ? (
                                <Text style={styles.timelineSubText}>
                                  {formatTinyDate(cycle.plantingDate)}
                                </Text>
                              ) : current && days !== null && isActionable ? (
                                <Text style={styles.timelineSubActive}>
                                  {isTamil ? `நாள் ${days}` : `Day ${days}`}
                                </Text>
                              ) : null}
                            </View>
                            {!isLast ? (
                              <View
                                style={[
                                  styles.timelineConnector,
                                  idx < stageIdx && styles.timelineConnectorActive,
                                ]}
                              />
                            ) : null}
                          </React.Fragment>
                        );
                      })}
                    </View>
                  </View>

                  {/* Card Actions */}
                  <View style={styles.cardActionRow}>
                    <Pressable
                      onPress={() => setStageModalCycle(cycle)}
                      disabled={!isActionable}
                      style={[styles.secondaryActionBtn, !isActionable && styles.actionBtnDisabled]}
                    >
                      <Text style={styles.iconInlineGreen}>🌱</Text>
                      <Text style={[styles.secondaryActionText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'நிலை மாற்று' : 'Update Stage'}
                      </Text>
                      <Text style={styles.iconInlineGreen}>›</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => openRecordHarvest(cycle)}
                      disabled={!isActionable}
                      style={[styles.primaryActionBtn, !isActionable && styles.actionBtnDisabled]}
                    >
                      <Text style={styles.iconInlineLight}>🧺</Text>
                      <Text style={[styles.primaryActionText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'அறுவடை பதிவு' : 'Record Harvest'}
                      </Text>
                    </Pressable>

                    <Pressable onPress={() => setMenuCycle(cycle)} style={styles.moreBtn}>
                      <Text style={styles.moreDots}>•••</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          {/* 2x2 Crop Summary Grid */}
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryIconBox}>
                <Text style={styles.summaryEmoji}>🌱</Text>
              </View>
              <View>
                <Text style={styles.summaryValue}>{summary.total}</Text>
                <Text style={[styles.summaryLabel, isTamil && styles.tamilRegular]}>
                  {isTamil ? 'மொத்த பயிர்கள்' : 'Total Crops'}
                </Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.summaryIconBox}>
                <Text style={styles.summaryEmoji}>🌿</Text>
              </View>
              <View>
                <Text style={styles.summaryValue}>{summary.active}</Text>
                <Text style={[styles.summaryLabel, isTamil && styles.tamilRegular]}>
                  {isTamil ? 'செயலில் உள்ளவை' : 'Active'}
                </Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.summaryIconBox}>
                <Text style={styles.summaryEmoji}>✓</Text>
              </View>
              <View>
                <Text style={styles.summaryValue}>{summary.completed}</Text>
                <Text style={[styles.summaryLabel, isTamil && styles.tamilRegular]}>
                  {isTamil ? 'முடிந்தவை' : 'Completed'}
                </Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: '#FCECEC' }]}>
                <Text style={[styles.summaryEmoji, { color: '#B42318' }]}>✕</Text>
              </View>
              <View>
                <Text style={styles.summaryValue}>{summary.failed}</Text>
                <Text style={[styles.summaryLabel, isTamil && styles.tamilRegular]}>
                  {isTamil ? 'தோல்வியடைந்தவை' : 'Failed'}
                </Text>
              </View>
            </View>
          </View>

          {/* Farm Land Utilization Card */}
          <View style={styles.landCard}>
            <View style={styles.landHeaderRow}>
              <View style={styles.landTitleWrap}>
                <Text style={styles.summaryEmoji}>🗺️</Text>
                <Text style={[styles.landTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பண்ணை நிலப் பயன்பாடு' : 'Farm Land Utilization'}
                </Text>
              </View>
              <Pressable onPress={openManageLand} style={styles.manageLandBtn}>
                <Text style={styles.iconInlineGreen}>✎</Text>
                <Text style={[styles.manageLandText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'நிலத்தை நிர்வகி' : 'Manage Land'}
                </Text>
              </Pressable>
            </View>

            {landUtil.totalAcres !== null ? (
              <>
                <View style={styles.landStatsRow}>
                  <Text style={styles.landStatText}>
                    {isTamil ? 'மொத்த நிலம்: ' : 'Total Land: '}
                    <Text style={styles.landStatBold}>{landUtil.totalAcres.toFixed(2)} acres</Text>
                  </Text>
                  <Text style={styles.landStatText}>
                    {isTamil ? 'கிடைக்கும் நிலம்: ' : 'Available: '}
                    <Text
                      style={[
                        styles.landStatBold,
                        landUtil.isOverAllocated && { color: '#B42318' },
                      ]}
                    >
                      {landUtil.availableAcres?.toFixed(2)} acres
                    </Text>
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  {usedPct > 0 ? (
                    <View style={[styles.progressUsed, { width: `${usedPct}%` }]}>
                      {usedPct >= 22 ? (
                        <Text style={styles.progressUsedText} numberOfLines={1}>
                          {landUtil.occupiedAcres.toFixed(2)} ac ({usedPct}%)
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {availPct > 0 ? (
                    <View style={[styles.progressAvail, { width: `${availPct}%` }]}>
                      {availPct >= 25 ? (
                        <Text style={styles.progressAvailText} numberOfLines={1}>
                          {landUtil.availableAcres?.toFixed(2)} ac ({availPct}%)
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                {landUtil.isOverAllocated ? (
                  <Text style={styles.overAllocatedText}>
                    {isTamil
                      ? `கணக்கிடப்பட்ட சாகுபடி பரப்பு (${landUtil.occupiedAcres.toFixed(2)} ac) மொத்த நிலத்தை விட ${landUtil.overAllocatedAcres.toFixed(2)} ac அதிகம்.`
                      : `Occupied area (${landUtil.occupiedAcres.toFixed(2)} ac) exceeds registered farm area by ${landUtil.overAllocatedAcres.toFixed(2)} ac.`}
                  </Text>
                ) : null}

                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#164521' }]} />
                    <Text style={styles.legendLabel}>
                      {isTamil ? 'பயன்பாட்டில் உள்ள நிலம்' : 'Cultivated Land (In Use)'}
                    </Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#CDE8B5' }]} />
                    <Text style={styles.legendLabel}>
                      {isTamil ? 'கிடைக்கும் நிலம்' : 'Available Land'}
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.missingLandBox}>
                <Text style={[styles.missingLandText, isTamil && styles.tamilRegular]}>
                  {isTamil
                    ? 'இந்தப் பண்ணைக்கு மொத்த நில அளவு இன்னும் பதிவு செய்யப்படவில்லை.'
                    : 'Total farm land area is not recorded yet. Add farm land area to track available acres.'}
                </Text>
                <Pressable onPress={openManageLand} style={styles.missingLandBtn}>
                  <Text style={[styles.missingLandBtnText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'நில அளவு சேர்க்க' : 'Add Land Area'}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Farm Selector Modal */}
      <FarmSelectorModal
        visible={farmSelectorOpen}
        onClose={() => setFarmSelectorOpen(false)}
        farms={farms}
        activeFarmId={targetFarm?.farmId ?? null}
        onSelectFarm={(nextFarmId) => {
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
          setFarmSelectorOpen(false);
        }}
        onAddFarm={() => {
          setFarmSelectorOpen(false);
          router.push('/onboarding/farm-location?mode=add' as never);
        }}
      />

      {/* Update Stage Modal */}
      <Modal
        visible={!!stageModalCycle}
        transparent
        animationType="fade"
        onRequestClose={() => setStageModalCycle(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setStageModalCycle(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'வளர்ச்சி நிலையை உறுதிப்படுத்து' : 'Confirm Growth Stage'}
            </Text>
            <Text style={[styles.modalSubtitle, isTamil && styles.tamilRegular]}>
              {stageModalCycle?.cropName}
            </Text>
            {stageModalCycle
              ? getLifecycleForCrop(stageModalCycle.cropName).map((st) => {
                  const currentIdx = resolveCurrentStageIndex(
                    getLifecycleForCrop(stageModalCycle.cropName),
                    stageModalCycle.stage
                  );
                  const stIdx = getLifecycleForCrop(stageModalCycle.cropName).findIndex(
                    (x) => x.key === st.key
                  );
                  const isCurrent = stIdx === currentIdx;
                  return (
                    <Pressable
                      key={st.key}
                      disabled={isMutating}
                      onPress={() => handleSelectStage(stageModalCycle, st.key)}
                      style={[styles.stageOptionRow, isCurrent && styles.stageOptionRowActive]}
                    >
                      <View style={styles.stageOptionLeft}>
                        <Text style={styles.stageOptionDot}>●</Text>
                        <Text
                          style={[
                            styles.stageOptionLabel,
                            isCurrent && styles.stageOptionLabelActive,
                            isTamil && styles.tamilBold,
                          ]}
                        >
                          {isTamil ? st.labelTa : st.labelEn}
                        </Text>
                      </View>
                      {isCurrent ? (
                        <Text style={styles.iconInlineGreen}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })
              : null}
            <Pressable onPress={() => setStageModalCycle(null)} style={styles.modalCancelBtn}>
              <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து செய்' : 'Cancel'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Overflow Menu Modal */}
      <Modal
        visible={!!menuCycle}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuCycle(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuCycle(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {menuCycle?.cropName}
            </Text>
            <Pressable
              onPress={() => menuCycle && openDetails(menuCycle)}
              style={styles.menuOptionRow}
            >
              <Text style={styles.menuOptionIcon}>👁</Text>
              <Text style={[styles.menuOptionText, isTamil && styles.tamilBold]}>
                {isTamil ? 'முழு விவரங்களைப் பார்' : 'View Crop Details'}
              </Text>
            </Pressable>
            {menuCycle && (menuCycle.status === 'active' || menuCycle.status === 'harvesting') ? (
              <>
                <Pressable
                  onPress={() => handleCompleteCycle(menuCycle)}
                  style={styles.menuOptionRow}
                >
                  <Text style={[styles.menuOptionIcon, { color: '#164521' }]}>✓</Text>
                  <Text style={[styles.menuOptionText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சாகுபடியை முடிக்கவும்' : 'Complete Cultivation'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleOpenFailure(menuCycle)}
                  style={styles.menuOptionRow}
                >
                  <Text style={[styles.menuOptionIcon, { color: '#B42318' }]}>!</Text>
                  <Text style={[styles.menuOptionText, { color: '#B42318' }, isTamil && styles.tamilBold]}>
                    {isTamil ? 'பயிர் தோல்வியைப் பதிவு செய்' : 'Report Crop Failure'}
                  </Text>
                </Pressable>
              </>
            ) : null}
            <Pressable onPress={() => setMenuCycle(null)} style={styles.modalCancelBtn}>
              <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து செய்' : 'Cancel'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1 },
  heroContainer: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  iconInlineDark: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  iconInlineLight: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  iconInlineGreen: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#164521',
  },
  heroBadgeEmoji: { fontSize: 22 },
  emptyEmoji: { fontSize: 26 },
  stagePillEmoji: { fontSize: 11 },
  chevronMuted: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 22,
    color: '#7B8878',
  },
  timelineCircleText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#536052',
  },
  timelineCircleTextActive: {
    color: '#FFFFFF',
  },
  moreDots: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
    letterSpacing: 1,
  },
  summaryEmoji: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 16,
    color: '#164521',
  },
  stageOptionDot: {
    fontSize: 10,
    color: '#164521',
  },
  menuOptionIcon: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 16,
    width: 22,
    textAlign: 'center',
    color: '#142A10',
  },
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  backBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  addCropBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  addCropBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  heroTitleTextWrap: { flex: 1, minWidth: 0 },
  heroHeading: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 22,
    color: '#142A10',
    lineHeight: 28,
  },
  farmSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: 'rgba(237, 246, 229, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CFE0C6',
    marginTop: 6,
  },
  farmSelectorText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#164521',
    maxWidth: 200,
  },
  heroSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#465742',
    marginTop: 5,
  },
  contentBody: {
    paddingHorizontal: 16,
    gap: 14,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F7F3',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E7DD',
  },
  filterPillActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  filterPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#2B3E26',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  filterCountBadge: {
    backgroundColor: '#E6EFE0',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  filterCountText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
  },
  filterCountTextActive: {
    color: '#FFFFFF',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 32,
    backgroundColor: '#F8FAF6',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  loadingText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    color: '#536052',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#164521',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
    marginTop: 16,
  },
  emptyPrimaryBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  emptySecondaryBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 14,
  },
  emptySecondaryBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#164521',
  },
  cropCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 12,
    shadowColor: '#142A10',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cropTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cropThumb: {
    width: 82,
    height: 82,
    borderRadius: 14,
    backgroundColor: '#EDF6E5',
  },
  cropInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  cropTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cropNameWrap: {
    flex: 1,
    minWidth: 0,
  },
  cropName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  cropVariety: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  stagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D4E6C8',
  },
  stagePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  metaItem: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#465742',
  },
  metaStrong: {
    fontFamily: 'Manrope_700Bold',
    color: '#142A10',
  },
  metaDot: {
    fontSize: 11,
    color: '#95A292',
  },
  patternTag: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#08752B',
  },
  honestMuted: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#6A7866',
    fontStyle: 'italic',
  },
  timelineBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5ECE0',
    padding: 12,
    gap: 10,
  },
  timelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timelineTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12,
    color: '#142A10',
  },
  timelineCurrent: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  timelineTrackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  timelineNodeCol: {
    flex: 1,
    alignItems: 'center',
  },
  timelineCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCircleActive: {
    backgroundColor: '#2E7D32',
  },
  timelineConnector: {
    height: 2,
    flex: 0.5,
    backgroundColor: '#DCE3D8',
    marginTop: 13,
  },
  timelineConnectorActive: {
    backgroundColor: '#2E7D32',
  },
  timelineStageLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 10,
    color: '#536052',
    textAlign: 'center',
    marginTop: 5,
  },
  timelineStageLabelActive: {
    fontFamily: 'Manrope_700Bold',
    color: '#142A10',
  },
  timelineSubText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 9.5,
    color: '#738270',
    marginTop: 1,
  },
  timelineSubActive: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 9.5,
    color: '#08752B',
    marginTop: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#EDF6E5',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D6E6CA',
  },
  secondaryActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#164521',
  },
  primaryActionBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#164521',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  primaryActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  moreBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    backgroundColor: '#F8FAF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryCard: {
    width: '48.3%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 12,
  },
  summaryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  summaryLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
  },
  landCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 12,
  },
  landHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  landTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  landTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  manageLandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  manageLandText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  landStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  landStatText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#465742',
  },
  landStatBold: {
    fontFamily: 'Sora_700Bold',
    color: '#142A10',
  },
  progressTrack: {
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E7F3DC',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  progressUsed: {
    backgroundColor: '#164521',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  progressUsedText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  progressAvail: {
    backgroundColor: '#CDE8B5',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  progressAvailText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#142A10',
  },
  overAllocatedText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#B42318',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  legendLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#465742',
  },
  missingLandBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  missingLandText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
    lineHeight: 18,
  },
  missingLandBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  missingLandBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 28, 12, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 10,
  },
  modalTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  modalSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
    marginBottom: 4,
  },
  stageOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    backgroundColor: '#FFFFFF',
  },
  stageOptionRowActive: {
    backgroundColor: '#EDF6E5',
    borderColor: '#164521',
  },
  stageOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stageOptionLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
  },
  stageOptionLabelActive: {
    fontFamily: 'Manrope_700Bold',
    color: '#164521',
  },
  menuOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAF6',
  },
  menuOptionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  modalCancelBtn: {
    marginTop: 4,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#F2F5F0',
  },
  modalCancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#465742',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
