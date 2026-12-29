import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  archiveOrRestorePlotOfflineAware,
  computeAllocationSummary,
  fetchFarmPlotsApi,
} from '../../services/plotService';
import type { PhysicalPlotRecord } from '../../types/plot';

export default function MyPlotsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(() => {
    if (params.farmId) {
      return farms.find((f) => f.farmId === params.farmId) || activeFarm;
    }
    return activeFarm;
  }, [activeFarm, farms, params.farmId]);

  const [plots, setPlots] = useState<PhysicalPlotRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');
  const [fromCache, setFromCache] = useState(false);

  const loadPlots = useCallback(async () => {
    if (!session || !targetFarm) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const res = await fetchFarmPlotsApi(session, targetFarm.farmId, {
      includeArchived: true,
    });
    if (res.ok && res.data) {
      setPlots(res.data);
      setFromCache(Boolean(res.fromCache));
    }
    setIsLoading(false);
  }, [session, targetFarm]);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
      return;
    }
    loadPlots();
  }, [isHydrating, isAuthenticated, loadPlots, router]);

  const allocation = useMemo(
    () => computeAllocationSummary(targetFarm, plots),
    [targetFarm, plots]
  );

  const visiblePlots = useMemo(
    () => plots.filter((p) => p.status === activeTab),
    [plots, activeTab]
  );

  const formatAcres = (val: number | null) => {
    if (val === null) return t.myFarm.notRecorded;
    return `${val.toFixed(2)} ${t.myFarm.unitAcres}`;
  };

  const handleArchive = (plot: PhysicalPlotRecord) => {
    const run = async () => {
      if (!session || !targetFarm) return;
      const res = await archiveOrRestorePlotOfflineAware({
        session,
        farmId: targetFarm.farmId,
        plotId: plot.plotId,
        action: 'archive',
      });
      if (!res.ok) {
        Alert.alert(t.plots.title, res.message || t.myFarms.apiErrorNotice);
        return;
      }
      Alert.alert(
        t.plots.title,
        res.pendingSync ? t.home.syncPending : t.plots.archiveSuccess
      );
      await loadPlots();
    };

    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(t.plots.archiveConfirmTitle, t.plots.archiveConfirmMessage, [
      { text: t.profile.editProfileCancel, style: 'cancel' },
      { text: t.plots.archivePlot, style: 'destructive', onPress: run },
    ]);
  };

  const handleRestore = async (plot: PhysicalPlotRecord) => {
    if (!session || !targetFarm) return;
    const res = await archiveOrRestorePlotOfflineAware({
      session,
      farmId: targetFarm.farmId,
      plotId: plot.plotId,
      action: 'restore',
    });
    if (!res.ok) {
      Alert.alert(
        t.plots.title,
        res.errorCode === 'exceeds_farm_area'
          ? t.plots.exceedsFarmAreaError
          : res.message || t.myFarms.apiErrorNotice
      );
      return;
    }
    Alert.alert(
      t.plots.title,
      res.pendingSync ? t.home.syncPending : t.plots.restoreSuccess
    );
    await loadPlots();
  };

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const ratio =
    allocation.farmAreaAcres && allocation.farmAreaAcres > 0
      ? Math.min(1, allocation.allocatedAcres / allocation.farmAreaAcres)
      : 0;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
          >
            <Text style={[styles.backBtnText, isTamil && styles.tamilBold]}>
              ← {t.common.back}
            </Text>
          </Pressable>
          {targetFarm ? (
            <Pressable
              onPress={() =>
                router.push(
                  `/my-farm/plot-map?farmId=${encodeURIComponent(targetFarm.farmId)}`
                )
              }
              style={styles.mapBtn}
            >
              <Text style={[styles.mapBtnText, isTamil && styles.tamilBold]}>
                {t.plots.viewMap}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={[styles.title, isTamil && styles.tamilBold]}>
          {t.plots.title}
        </Text>
        <Text style={[styles.subtitle, isTamil && styles.tamilBody]}>
          {targetFarm ? `${targetFarm.name} — ${t.plots.subtitle}` : t.plots.subtitle}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {fromCache ? (
          <View style={styles.cacheBanner}>
            <Text style={[styles.cacheText, isTamil && styles.tamilBody]}>
              {t.myFarms.cachedBanner}
            </Text>
          </View>
        ) : null}

        {/* Land Allocation Intelligence Card (Phase 7.3.5) */}
        <View style={styles.allocationCard}>
          <View style={styles.allocationRow}>
            <View>
              <Text style={[styles.allocLabel, isTamil && styles.tamilBody]}>
                {t.plots.allocatedLabel}
              </Text>
              <Text style={[styles.allocValue, isTamil && styles.tamilBold]}>
                {formatAcres(allocation.allocatedAcres)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.allocLabel, isTamil && styles.tamilBody]}>
                {t.plots.availableLabel}
              </Text>
              <Text style={[styles.allocValue, isTamil && styles.tamilBold]}>
                {formatAcres(allocation.availableAcres)}
              </Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%` }]} />
          </View>
          {allocation.farmAreaAcres === null ? (
            <Text style={[styles.missingAreaNote, isTamil && styles.tamilBody]}>
              {t.plots.farmAreaMissing}
            </Text>
          ) : null}
        </View>

        {/* Active / Archived Tabs + Add Plot */}
        <View style={styles.controlsRow}>
          <View style={styles.tabGroup}>
            {(['active', 'archived'] as const).map((tab) => {
              const selected = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={[styles.tabPill, selected && styles.tabPillSelected]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      selected && styles.tabTextSelected,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {tab === 'active' ? t.plots.activeTab : t.plots.archivedTab}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {targetFarm && allocation.farmAreaAcres !== null ? (
            <Pressable
              style={styles.addBtn}
              onPress={() =>
                router.push(
                  `/my-farm/plot-form?farmId=${encodeURIComponent(targetFarm.farmId)}`
                )
              }
            >
              <Text style={[styles.addBtnText, isTamil && styles.tamilBold]}>
                + {t.plots.addPlot}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#164521" />
          </View>
        ) : visiblePlots.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
              {activeTab === 'active'
                ? t.plots.emptyTitle
                : t.plots.emptyArchivedTitle}
            </Text>
            <Text style={[styles.emptySubtitle, isTamil && styles.tamilBody]}>
              {activeTab === 'active'
                ? t.plots.emptySubtitle
                : t.plots.emptyArchivedSubtitle}
            </Text>
          </View>
        ) : (
          visiblePlots.map((plot) => (
            <View key={plot.plotId} style={styles.plotCard}>
              <View style={styles.plotHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.plotName, isTamil && styles.tamilBold]}>
                    {plot.name}
                  </Text>
                  <Text style={[styles.plotArea, isTamil && styles.tamilBody]}>
                    {`${plot.area} ${
                      plot.areaUnit === 'cents'
                        ? t.myFarm.unitCents
                        : plot.areaUnit === 'hectares'
                        ? t.myFarm.unitHectares
                        : t.myFarm.unitAcres
                    } (${plot.canonicalAreaAcres.toFixed(2)} ${t.myFarm.unitAcres})`}
                  </Text>
                </View>
                <View
                  style={[
                    styles.boundaryBadge,
                    plot.boundary ? styles.boundaryBadgeYes : styles.boundaryBadgeNo,
                  ]}
                >
                  <Text
                    style={[
                      styles.boundaryBadgeText,
                      isTamil && styles.tamilBody,
                    ]}
                  >
                    {plot.boundary ? t.plots.boundaryTagged : t.plots.noBoundary}
                  </Text>
                </View>
              </View>

              {(plot.soilType || plot.irrigationConfig?.method) ? (
                <View style={styles.metaRow}>
                  {plot.soilType ? (
                    <Text style={[styles.metaChip, isTamil && styles.tamilBody]}>
                      {`${t.plots.soilLabel}: ${plot.soilType}`}
                    </Text>
                  ) : null}
                  {plot.irrigationConfig?.method ? (
                    <Text style={[styles.metaChip, isTamil && styles.tamilBody]}>
                      {`${t.plots.irrigationLabel}: ${plot.irrigationConfig.method}`}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {plot.notes ? (
                <Text style={[styles.notesText, isTamil && styles.tamilBody]}>
                  {plot.notes}
                </Text>
              ) : null}

              <View style={styles.cardActions}>
                {plot.status === 'active' && targetFarm ? (
                  <>
                    <Pressable
                      style={styles.secondaryBtn}
                      onPress={() =>
                        router.push(
                          `/my-farm/plot-form?farmId=${encodeURIComponent(
                            targetFarm.farmId
                          )}&plotId=${encodeURIComponent(plot.plotId)}`
                        )
                      }
                    >
                      <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                        {t.plots.editPlot}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.dangerBtn}
                      onPress={() => handleArchive(plot)}
                    >
                      <Text style={[styles.dangerBtnText, isTamil && styles.tamilBold]}>
                        {t.plots.archivePlot}
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => handleRestore(plot)}
                  >
                    <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                      {t.plots.restorePlot}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  header: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#D8E4D2',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  backBtnText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  mapBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  mapBtnText: { fontSize: 13, color: '#FFFFFF', fontFamily: 'Manrope_600SemiBold' },
  title: { fontSize: 24, color: '#142A10', fontFamily: 'Sora_700Bold' },
  subtitle: { fontSize: 13, color: '#536052', marginTop: 4, fontFamily: 'Manrope_500Medium' },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 40, gap: 14 },
  cacheBanner: {
    backgroundColor: '#FEF4DC',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F3DDA4',
  },
  cacheText: { fontSize: 12, color: '#825B0C', fontFamily: 'Manrope_500Medium' },
  allocationCard: {
    backgroundColor: '#F7FAF4',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 10,
  },
  allocationRow: { flexDirection: 'row', justifyContent: 'space-between' },
  allocLabel: { fontSize: 12, color: '#536052', fontFamily: 'Manrope_500Medium' },
  allocValue: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold', marginTop: 2 },
  progressTrack: {
    height: 8,
    backgroundColor: '#E1ECE0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#164521', borderRadius: 999 },
  missingAreaNote: { fontSize: 12, color: '#825B0C', fontFamily: 'Manrope_500Medium' },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  tabGroup: { flexDirection: 'row', gap: 8 },
  tabPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
  },
  tabPillSelected: { backgroundColor: '#164521', borderColor: '#164521' },
  tabText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  tabTextSelected: { color: '#FFFFFF' },
  addBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#08752B',
  },
  addBtnText: { fontSize: 13, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  centerBox: { paddingVertical: 32, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#F7FAF4',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold', textAlign: 'center' },
  emptySubtitle: { fontSize: 13, color: '#536052', fontFamily: 'Manrope_500Medium', textAlign: 'center' },
  plotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 10,
  },
  plotHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  plotName: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold' },
  plotArea: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_600SemiBold', marginTop: 2 },
  boundaryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  boundaryBadgeYes: { backgroundColor: '#EDF6E5' },
  boundaryBadgeNo: { backgroundColor: '#F3F5F2' },
  boundaryBadgeText: { fontSize: 11, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    fontSize: 12,
    color: '#536052',
    backgroundColor: '#F7FAF4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontFamily: 'Manrope_500Medium',
  },
  notesText: { fontSize: 12, color: '#536052', fontFamily: 'Manrope_400Regular' },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
  },
  secondaryBtnText: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  dangerBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FDECEA',
  },
  dangerBtnText: { fontSize: 13, color: '#9B2C2C', fontFamily: 'Manrope_600SemiBold' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
