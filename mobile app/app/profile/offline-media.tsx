import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import {
  formatStorageBytes,
  loadReadOnlyOfflineMedia,
  type OfflineMediaCategory,
  type OfflineMediaItem,
} from '../../services/offlineStorageService';

export default function OfflineMediaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { farms } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const os = t.offlineStorage;
  const ss = t.syncSettings;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [items, setItems] = useState<OfflineMediaItem[]>([]);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'all' | OfflineMediaItem['moduleKey']>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | OfflineMediaCategory>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    loadReadOnlyOfflineMedia({ userId: session?.user?.id, farms })
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [farms, session?.user?.id]);

  const categoryLabel = (cat: OfflineMediaCategory) => {
    if (cat === 'removable_cache') return os.mediaCatRemovable;
    if (cat === 'essential_offline') return os.mediaCatEssential;
    if (cat === 'pending_upload') return os.mediaCatPending;
    return os.mediaCatReferenced;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (moduleFilter !== 'all' && item.moduleKey !== moduleFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q);
    });
  }, [categoryFilter, items, moduleFilter, search]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile/offline-storage');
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
        <ProfileHeader title={os.mediaTitle} subtitle={os.mediaSubtitle} onBack={handleBack} />

        <View style={styles.body}>
          <View style={styles.totalCard}>
            <Text style={[styles.totalLabel, isTamil && styles.tamilBold]}>
              {os.mediaTotalLabel}
            </Text>
            <Text style={styles.totalVal}>{formatStorageBytes(null, os.notAvailable)}</Text>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={os.mediaSearchPlaceholder}
            placeholderTextColor="#64748B"
            style={[styles.searchInput, isTamil && styles.tamilBody]}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(['all', 'farms', 'crops', 'livestock'] as Array<'all' | OfflineMediaItem['moduleKey']>).map(
              (key) => {
                const active = moduleFilter === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setModuleFilter(key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                      {key === 'all' ? os.mediaAll : key}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                'all',
                'removable_cache',
                'essential_offline',
                'pending_upload',
                'referenced_unsynced',
              ] as Array<'all' | OfflineMediaCategory>
            ).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategoryFilter(cat)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {cat === 'all' ? os.mediaAll : categoryLabel(cat)}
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
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {os.notAvailable}
              </Text>
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {os.mediaEmptyTitle}
              </Text>
              <Text style={[styles.emptyDesc, isTamil && styles.tamilBody]}>
                {os.mediaEmptyDesc}
              </Text>
            </View>
          ) : (
            filtered.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={[styles.catTag, isTamil && styles.tamilBold]}>
                    {categoryLabel(item.category)}
                  </Text>
                  {item.protected && (
                    <View style={styles.protectedPill}>
                      <Text style={[styles.protectedText, isTamil && styles.tamilBold]}>
                        {os.mediaProtectedBadge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.itemTitle, isTamil && styles.tamilBold]}>{item.title}</Text>
                <Text style={[styles.itemMeta, isTamil && styles.tamilBody]}>
                  {`${ss.filterModule}: ${item.moduleKey} · ${formatStorageBytes(item.sizeBytes, os.notAvailable)}`}
                </Text>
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
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  totalLabel: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  totalVal: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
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
  chipActive: { backgroundColor: '#142A10', borderColor: '#142A10' },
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
  catTag: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#08752B' },
  protectedPill: { backgroundColor: '#EDF6E5', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  protectedText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#164521' },
  itemTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
