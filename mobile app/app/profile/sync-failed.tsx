import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../hooks';
import { useSync } from '../../context/SyncContext';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import type {
  FailureCategory,
  SyncModuleKey,
} from '../../services/syncSettingsService';

export default function SyncFailedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const { overview, loading, isSyncing, retryOperation, retryAllEligible } = useSync();
  const { formatDateTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ss = t.syncSettings;

  const items = overview.failedItems;
  const needsAttentionCount = overview.needsAttentionCount;
  const [moduleFilter, setModuleFilter] = useState<'all' | SyncModuleKey>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const moduleLabel = (key: SyncModuleKey) => {
    if (key === 'farms') return ss.moduleFarms;
    if (key === 'plots') return ss.modulePlots;
    if (key === 'dairy_finance') return ss.moduleDairyFinance;
    if (key === 'feed_inventory') return ss.moduleFeedInventory;
    return ss.moduleOther;
  };

  const categoryMeta = (cat: FailureCategory) => {
    if (cat === 'conflict') {
      return { label: ss.failureCategoryConflict, bg: '#FFEDD5', color: '#9A3412' };
    }
    if (cat === 'validation') {
      return { label: ss.failureCategoryValidation, bg: '#FEF3C7', color: '#92400E' };
    }
    return { label: ss.failureCategoryNetwork, bg: '#FEE2E2', color: '#991B1B' };
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (moduleFilter !== 'all' && item.moduleKey !== moduleFilter) return false;
      return true;
    });
  }, [items, moduleFilter]);

  const eligibleCount = useMemo(
    () => filtered.filter((item) => item.retryEligible).length,
    [filtered]
  );

  const handleRetryAll = async () => {
    if (isSyncing) return;
    const res = await retryAllEligible();
    if (res.offline) {
      setToastMessage(ss.statusOfflineDesc);
      return;
    }
    setToastMessage(
      res.failedCount === 0 && res.remainingPendingCount === 0
        ? ss.syncResultSuccess
        : `${ss.syncResultPartial}: ${res.syncedCount}`
    );
  };

  const handleRetryOne = async (operationId: string) => {
    if (isSyncing) return;
    const res = await retryOperation(operationId);
    if (res.offline) {
      setToastMessage(ss.statusOfflineDesc);
      return;
    }
    setToastMessage(
      res.failedCount === 0 ? ss.syncResultSuccess : ss.statusSyncFailedDesc
    );
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile/sync-settings');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader
          title={ss.failedOperationsTitle}
          subtitle={ss.failedSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          {/* Summary Pills */}
          <View style={styles.countsRow}>
            <View style={[styles.countCard, { backgroundColor: '#FEE2E2' }]}>
              <Text style={[styles.countLabel, { color: '#991B1B' }, isTamil && styles.tamilBold]}>
                {ss.failedCountLabel}
              </Text>
              <Text style={[styles.countVal, { color: '#7F1D1D' }]}>{items.length}</Text>
            </View>
            <View style={[styles.countCard, { backgroundColor: '#FFEDD5' }]}>
              <Text style={[styles.countLabel, { color: '#9A3412' }, isTamil && styles.tamilBold]}>
                {ss.needsAttentionCountLabel}
              </Text>
              <Text style={[styles.countVal, { color: '#7C2D12' }]}>{needsAttentionCount}</Text>
            </View>
          </View>

          {/* Module Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(['all', 'farms', 'plots', 'dairy_finance', 'feed_inventory'] as Array<'all' | SyncModuleKey>).map(
              (key) => {
                const active = moduleFilter === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setModuleFilter(key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                      {key === 'all' ? ss.filterAll : moduleLabel(key)}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </ScrollView>

          {eligibleCount > 0 && (
            <Pressable
              onPress={() => {
                void handleRetryAll();
              }}
              disabled={isSyncing}
              style={[styles.retryAllBtn, isSyncing && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={[styles.retryAllText, isTamil && styles.tamilBold]}>
                {isSyncing ? ss.statusSynchronizing : `${ss.retryAll} (${eligibleCount})`}
              </Text>
            </Pressable>
          )}

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color="#08752B" />
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {ss.failedEmptyTitle}
              </Text>
              <Text style={[styles.emptyDesc, isTamil && styles.tamilBody]}>
                {ss.failedEmptyDesc}
              </Text>
            </View>
          ) : (
            filtered.map((item) => {
              const meta = categoryMeta(item.failureCategory);
              return (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemTop}>
                    <Text style={[styles.moduleTag, isTamil && styles.tamilBold]}>
                      {moduleLabel(item.moduleKey)}
                    </Text>
                    <View style={[styles.catPill, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.catText, { color: meta.color }, isTamil && styles.tamilBold]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.itemTitle, isTamil && styles.tamilBold]}>
                    {item.operationType}
                  </Text>
                  <Text style={[styles.reasonText, isTamil && styles.tamilBody]}>
                    {item.failureReason}
                  </Text>

                  {item.farmName ? (
                    <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                      {`${ss.filterFarm}: ${item.farmName}`}
                    </Text>
                  ) : null}

                  {item.lastAttemptAt ? (
                    <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                      {`${ss.lastAttemptLabel}: ${formatDateTime(item.lastAttemptAt)}`}
                    </Text>
                  ) : null}

                  <View style={styles.actionsRow}>
                    {item.retryEligible && (
                      <Pressable
                        onPress={() => {
                          void handleRetryOne(item.id);
                        }}
                        disabled={isSyncing}
                        style={styles.retryBtn}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.retryBtnText, isTamil && styles.tamilBold]}>
                          {ss.retry}
                        </Text>
                      </Pressable>
                    )}
                    {item.routeHint ? (
                      <Pressable
                        onPress={() => router.push(item.routeHint as any)}
                        style={styles.openModuleBtn}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.openModuleText, isTamil && styles.tamilBold]}>
                          {ss.openSourceModule}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {toastMessage && (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { bottom: Math.max(insets.bottom, 16) + 12 }]}
        >
          <View style={styles.toastCard}>
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  countsRow: { flexDirection: 'row', gap: 10 },
  countCard: { flex: 1, borderRadius: 14, padding: 12, gap: 4 },
  countLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12 },
  countVal: { fontFamily: 'Sora_700Bold', fontSize: 20 },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  chipActive: { backgroundColor: '#142A10', borderColor: '#142A10' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  retryAllBtn: {
    backgroundColor: '#08752B',
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  retryAllText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  stateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E6ECE3',
    marginTop: 4,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', textAlign: 'center' },
  emptyDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center', lineHeight: 18 },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 5,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  moduleTag: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#08752B' },
  catPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  catText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5 },
  itemTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  reasonText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#7F1D1D', lineHeight: 18 },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#08752B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
    borderRadius: 10,
    justifyContent: 'center',
  },
  retryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  openModuleBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
    borderRadius: 10,
    justifyContent: 'center',
  },
  openModuleText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#334155' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
