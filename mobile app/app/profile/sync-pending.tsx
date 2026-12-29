import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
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
  PendingItemStatus,
  SyncModuleKey,
} from '../../services/syncSettingsService';

export default function SyncPendingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const { overview, loading } = useSync();
  const { formatDateTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ss = t.syncSettings;

  const items = overview.pendingItems;
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'all' | SyncModuleKey>('all');
  const [farmFilter, setFarmFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PendingItemStatus>('all');

  const moduleLabel = (key: SyncModuleKey) => {
    if (key === 'farms') return ss.moduleFarms;
    if (key === 'plots') return ss.modulePlots;
    if (key === 'dairy_finance') return ss.moduleDairyFinance;
    if (key === 'feed_inventory') return ss.moduleFeedInventory;
    return ss.moduleOther;
  };

  const statusLabel = (st: PendingItemStatus) => {
    if (st === 'waiting_for_network') return ss.pendingStatusWaitingNetwork;
    if (st === 'retry_scheduled') return ss.pendingStatusRetryScheduled;
    if (st === 'processing') return ss.pendingStatusProcessing;
    if (st === 'needs_attention') return ss.pendingStatusNeedsAttention;
    return ss.pendingStatusPending;
  };

  const farmOptions = useMemo(() => {
    const unique = new Map<string, string>();
    for (const item of items) {
      if (item.farmId && item.farmName) {
        unique.set(item.farmId, item.farmName);
      }
    }
    return Array.from(unique.entries());
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (moduleFilter !== 'all' && item.moduleKey !== moduleFilter) return false;
      if (farmFilter !== 'all' && item.farmId !== farmFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${item.operationType} ${moduleLabel(item.moduleKey)} ${item.farmName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [farmFilter, items, moduleFilter, search, statusFilter]);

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
          title={ss.pendingOperationsTitle}
          subtitle={ss.pendingSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.countBanner}>
            <Text style={[styles.countLabel, isTamil && styles.tamilBold]}>
              {ss.pendingCountLabel}
            </Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{items.length}</Text>
            </View>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={ss.searchPlaceholder}
            placeholderTextColor="#64748B"
            style={[styles.searchInput, isTamil && styles.tamilBody]}
          />

          {/* Module filter */}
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

          {/* Status filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                'all',
                'pending',
                'waiting_for_network',
                'retry_scheduled',
                'processing',
                'needs_attention',
              ] as Array<'all' | PendingItemStatus>
            ).map((st) => {
              const active = statusFilter === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {st === 'all' ? `${ss.filterStatus}: ${ss.filterAll}` : statusLabel(st)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Farm filter (if applicable) */}
          {farmOptions.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                onPress={() => setFarmFilter('all')}
                style={[styles.chip, farmFilter === 'all' && styles.chipActive]}
              >
                <Text style={[styles.chipText, farmFilter === 'all' && styles.chipTextActive, isTamil && styles.tamilBody]}>
                  {`${ss.filterFarm}: ${ss.filterAll}`}
                </Text>
              </Pressable>
              {farmOptions.map(([id, name]) => {
                const active = farmFilter === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setFarmFilter(id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color="#08752B" />
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {ss.pendingEmptyTitle}
              </Text>
              <Text style={[styles.emptyDesc, isTamil && styles.tamilBody]}>
                {ss.pendingEmptyDesc}
              </Text>
            </View>
          ) : (
            filtered.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={[styles.moduleTag, isTamil && styles.tamilBold]}>
                    {moduleLabel(item.moduleKey)}
                  </Text>
                  <View style={styles.statusPill}>
                    <Text style={[styles.statusPillText, isTamil && styles.tamilBold]}>
                      {statusLabel(item.status)}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.itemTitle, isTamil && styles.tamilBold]}>
                  {item.operationType}
                </Text>

                {item.farmName ? (
                  <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                    {`${ss.filterFarm}: ${item.farmName}`}
                  </Text>
                ) : null}

                {item.createdAt ? (
                  <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                    {`${ss.createdAtLabel}: ${formatDateTime(item.createdAt)}`}
                  </Text>
                ) : null}

                {item.attempts !== null ? (
                  <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                    {`${ss.attemptsLabel}: ${item.attempts}`}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  countBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  countLabel: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  countPill: {
    backgroundColor: '#142A10',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countPillText: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  chipActive: {
    backgroundColor: '#142A10',
    borderColor: '#142A10',
  },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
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
    gap: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  moduleTag: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#08752B' },
  statusPill: { backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  statusPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#92400E' },
  itemTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 2 },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
