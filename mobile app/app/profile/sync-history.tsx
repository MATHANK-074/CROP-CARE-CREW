import React, { useMemo, useState } from 'react';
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
  SyncHistoryItem,
  SyncModuleKey,
} from '../../services/syncSettingsService';

type DateRangeFilter = '7d' | '30d' | 'all';
type ResultFilter = 'all' | 'synced' | 'failed';

export default function SyncHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const { overview, loading } = useSync();
  const { formatDate, formatTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ss = t.syncSettings;

  const error = false;
  const historyAvailable = overview.historyAvailable;
  const items = overview.historyItems;
  const [rangeFilter, setRangeFilter] = useState<DateRangeFilter>('7d');
  const [moduleFilter, setModuleFilter] = useState<'all' | SyncModuleKey>('all');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');

  const moduleLabel = (key: SyncModuleKey) => {
    if (key === 'farms') return ss.moduleFarms;
    if (key === 'plots') return ss.modulePlots;
    if (key === 'dairy_finance') return ss.moduleDairyFinance;
    if (key === 'feed_inventory') return ss.moduleFeedInventory;
    return ss.moduleOther;
  };

  const filtered = useMemo(() => {
    const now = Date.now();
    const cutoff =
      rangeFilter === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : rangeFilter === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;
    return items.filter((item) => {
      if (cutoff > 0 && Date.parse(item.timestamp) < cutoff) return false;
      if (moduleFilter !== 'all' && item.moduleKey !== moduleFilter) return false;
      if (resultFilter !== 'all' && item.result !== resultFilter) return false;
      return true;
    });
  }, [items, moduleFilter, rangeFilter, resultFilter]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, SyncHistoryItem[]>();
    for (const item of filtered) {
      const dateKey = formatDate(item.timestamp);
      const list = groups.get(dateKey) || [];
      list.push(item);
      groups.set(dateKey, list);
    }
    return Array.from(groups.entries());
  }, [filtered, formatDate]);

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
          title={ss.syncHistoryTitle}
          subtitle={ss.historySubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          {/* Date Range Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                { key: '7d', label: ss.historyRange7d },
                { key: '30d', label: ss.historyRange30d },
                { key: 'all', label: ss.historyRangeAll },
              ] as Array<{ key: DateRangeFilter; label: string }>
            ).map((opt) => {
              const active = rangeFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setRangeFilter(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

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
                      {key === 'all' ? `${ss.filterModule}: ${ss.filterAll}` : moduleLabel(key)}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </ScrollView>

          {/* Status Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                { key: 'all', label: `${ss.filterStatus}: ${ss.filterAll}` },
                { key: 'synced', label: ss.historyResultSynced },
                { key: 'failed', label: ss.historyResultFailed },
              ] as Array<{ key: ResultFilter; label: string }>
            ).map((opt) => {
              const active = resultFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setResultFilter(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color="#08752B" />
            </View>
          ) : error ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {ss.historyErrorTitle}
              </Text>
            </View>
          ) : !historyAvailable ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {ss.historyPendingIntegrationTitle}
              </Text>
              <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
                {ss.historyPendingIntegrationDesc}
              </Text>
            </View>
          ) : groupedByDate.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {ss.historyEmptyTitle}
              </Text>
              <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
                {ss.historyEmptyDesc}
              </Text>
            </View>
          ) : (
            groupedByDate.map(([dateLabel, rows]) => (
              <View key={dateLabel} style={styles.groupWrap}>
                <Text style={[styles.groupTitle, isTamil && styles.tamilBold]}>{dateLabel}</Text>
                {rows.map((item) => (
                  <View key={item.id} style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <Text style={[styles.moduleTag, isTamil && styles.tamilBold]}>
                        {moduleLabel(item.moduleKey)}
                      </Text>
                      <View
                        style={[
                          styles.resultPill,
                          item.result === 'failed' ? styles.resultFail : styles.resultOk,
                        ]}
                      >
                        <Text
                          style={[
                            styles.resultText,
                            item.result === 'failed' ? styles.resultFailText : styles.resultOkText,
                          ]}
                        >
                          {item.result === 'failed' ? ss.historyResultFailed : ss.historyResultSynced}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.itemTitle, isTamil && styles.tamilBold]}>
                      {item.description}
                    </Text>
                    {item.farmName ? (
                      <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                        {`${ss.filterFarm}: ${item.farmName}`}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                      {formatTime(item.timestamp)}
                    </Text>
                  </View>
                ))}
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
  stateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E6ECE3',
    marginTop: 4,
  },
  stateTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', textAlign: 'center' },
  stateDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center', lineHeight: 18 },
  groupWrap: { gap: 8, marginTop: 4 },
  groupTitle: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10' },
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
  resultPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  resultOk: { backgroundColor: '#EDF6E5' },
  resultFail: { backgroundColor: '#FEE2E2' },
  resultText: { fontFamily: 'Manrope_700Bold', fontSize: 11 },
  resultOkText: { color: '#164521' },
  resultFailText: { color: '#991B1B' },
  itemTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
