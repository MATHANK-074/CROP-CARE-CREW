import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  getAgeAppropriateCattlePhoto,
  V1_COLORS,
  V1Header,
} from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import { getLifeStageLabel } from '../../services/cattleClassificationLabels';

type HerdFilter = 'all' | 'cows' | 'calves' | 'heifers' | 'bulls';

export default function HerdInventoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [filter, setFilter] = useState<HerdFilter>('all');
  const [search, setSearch] = useState('');
  const [eventModalOpen, setEventModalOpen] = useState(false);

  const loadHerd = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarm?.farmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchCowDashboardSummary(s, activeFarm.farmId);
    setCows(res.cows);
    setLoading(false);
  }, [activeFarm?.farmId]);

  useEffect(() => {
    loadHerd();
  }, [loadHerd]);

  const counts = useMemo(() => {
    return {
      all: cows.length,
      cows: cows.filter((c) => c.cattleStage === 'adult_cow' && c.sex !== 'male' && c.lactationStatus !== 'heifer').length,
      calves: cows.filter((c) => c.cattleStage === 'newborn_calf' || c.cattleStage === 'growing_calf').length,
      heifers: cows.filter((c) => c.classification?.lifeStage === 'heifer' || c.lactationStatus === 'heifer').length,
      bulls: cows.filter((c) => c.sex === 'male' && c.cattleStage === 'adult_cow').length,
    };
  }, [cows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cows.filter((c) => {
      if (q) {
        const name = String(c.name || '').toLowerCase();
        const tag = String(c.earTag || c.tagId || '').toLowerCase();
        if (!name.includes(q) && !tag.includes(q)) return false;
      }
      if (filter === 'cows') return c.cattleStage === 'adult_cow' && c.sex !== 'male' && c.lactationStatus !== 'heifer';
      if (filter === 'calves') return c.cattleStage === 'newborn_calf' || c.cattleStage === 'growing_calf';
      if (filter === 'heifers') return c.classification?.lifeStage === 'heifer' || c.lactationStatus === 'heifer';
      if (filter === 'bulls') return c.sex === 'male' && c.cattleStage === 'adult_cow';
      return true;
    });
  }, [cows, search, filter]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'மந்தை பட்டியல்' : 'Herd Inventory'}
        subtitle={`${cows.length} ${isTamil ? 'செயலில் உள்ள கால்நடைகள்' : 'Active Cattle'}`}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <View style={styles.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(
            [
              { key: 'all', en: `All (${counts.all})`, ta: `அனைத்தும் (${counts.all})` },
              { key: 'cows', en: `Cows (${counts.cows})`, ta: `பசுக்கள் (${counts.cows})` },
              { key: 'calves', en: `Calves (${counts.calves})`, ta: `கன்றுகள் (${counts.calves})` },
              { key: 'heifers', en: `Heifers (${counts.heifers})`, ta: `இளம்பசு (${counts.heifers})` },
              { key: 'bulls', en: `Bulls (${counts.bulls})`, ta: `காளை (${counts.bulls})` },
            ] as const
          ).map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, filter === f.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
                {isTamil ? f.ta : f.en}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.searchRow}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={isTamil ? 'பெயர் அல்லது எண் மூலம் தேடவும்' : 'Search by name or ID'}
            placeholderTextColor={V1_COLORS.secondaryText}
            style={styles.searchInput}
          />
          <Pressable onPress={() => setEventModalOpen(true)} style={styles.eventBtn} accessibilityRole="button">
            <Text style={styles.eventBtnText}>{isTamil ? 'நிகழ்வு' : 'Events'}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Math.max(insets.bottom, 16) + 86 }}
      >
        {loading ? (
          <ActivityIndicator size="large" color={V1_COLORS.primaryForest} style={{ marginTop: 24 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {isTamil ? 'கால்நடைகள் இல்லை' : 'No cattle found'}
            </Text>
            <Text style={styles.metaText}>
              {isTamil ? 'புதிய கால்நடையைச் சேர்க்கவும் அல்லது தேடலை மாற்றவும்.' : 'Register new cattle or adjust your search filter.'}
            </Text>
          </View>
        ) : (
          filtered.map((cow, idx) => {
            const photo = getAgeAppropriateCattlePhoto(cow, idx);
            const stageLabel = getLifeStageLabel(cow.classification?.lifeStage || cow.cattleStage, lang);
            const sexLabel =
              cow.sex === 'male'
                ? isTamil
                  ? 'ஆண்'
                  : 'Male'
                : cow.sex === 'female'
                ? isTamil
                  ? 'பெண்'
                  : 'Female'
                : '';

            return (
              <Pressable
                key={cow._id}
                onPress={() =>
                  router.push({
                    pathname: '/livestock/cattle-profile' as any,
                    params: { animalId: cow._id },
                  })
                }
                style={styles.cattleCard}
                accessibilityRole="button"
              >
                <View style={styles.thumbWrap}>
                  <Image source={photo} style={styles.thumb} contentFit="cover" />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.cowName} numberOfLines={1}>
                      {cow.name || cow.tagId}
                    </Text>
                    <Text style={styles.stageTag}>{stageLabel}</Text>
                  </View>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {cow.breed || cow.breedOption || (isTamil ? 'இனம் அறியப்படவில்லை' : 'Breed unset')}
                    {sexLabel ? ` · ${sexLabel}` : ''}
                    {cow.earTag ? ` · ${cow.earTag}` : ''}
                  </Text>
                  {cow.cattleStage === 'adult_cow' && cow.sex !== 'male' && cow.todayMilkLiters !== null && cow.todayMilkLiters !== undefined ? (
                    <Text style={styles.milkText}>
                      {cow.todayMilkLiters} L/{isTamil ? 'நாள்' : 'day'}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })
        )}

        <Pressable
          onPress={() => router.push('/livestock/add-cow' as any)}
          style={styles.addBtn}
          accessibilityRole="button"
        >
          <Text style={styles.addBtnText}>
            + {isTamil ? 'கால்நடை சேர்க்கவும்' : 'Add Cattle'}
          </Text>
        </Pressable>
      </ScrollView>

      <KrishiBottomNav activeTab="livestock" />

      <Modal visible={eventModalOpen} transparent animationType="fade" onRequestClose={() => setEventModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.emptyTitle}>
              {isTamil ? 'மந்தை நிகழ்வுகள் & வரலாறு' : 'Herd Events & History'}
            </Text>
            <Text style={styles.metaText}>
              {isTamil
                ? 'புதிய பிறப்பு அல்லது வாங்குதல் பதிவுக்கு கால்நடைப் பதிவைப் பயன்படுத்தவும். விற்பனை/காப்பகப்படுத்தல் தனிப்பட்ட கால்நடை சுயவிவரத்தில் உள்ளது.'
                : 'Use Add Cattle to record farm births or purchases. Archiving and lifecycle history are available inside each cattle profile.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => {
                  setEventModalOpen(false);
                  router.push('/livestock/add-cow' as any);
                }}
                style={[styles.addBtn, { flex: 1 }]}
              >
                <Text style={styles.addBtnText}>{isTamil ? 'பிறப்பு / வாங்குதல்' : 'Birth / Purchase'}</Text>
              </Pressable>
              <Pressable onPress={() => setEventModalOpen(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>{isTamil ? 'மூடு' : 'Close'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V1_COLORS.pageBg },
  filterWrap: {
    backgroundColor: V1_COLORS.cardBg,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: V1_COLORS.border,
  },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  chipText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12.5, color: V1_COLORS.primaryText },
  chipTextActive: { color: '#FFFFFF' },
  searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  searchInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.pageBg,
    paddingHorizontal: 12,
    fontFamily: 'Figtree_400Regular',
    fontSize: 13.5,
    color: V1_COLORS.primaryText,
  },
  eventBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventBtnText: { fontFamily: 'Figtree_700Bold', fontSize: 12.5, color: V1_COLORS.primaryForest },
  cattleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 88,
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 10,
  },
  thumbWrap: { width: 68, height: 68, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  cowName: { fontFamily: 'Outfit_700Bold', fontSize: 15.5, color: V1_COLORS.primaryText },
  stageTag: {
    backgroundColor: V1_COLORS.softGreen,
    color: V1_COLORS.primaryForest,
    fontFamily: 'Figtree_600SemiBold',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  metaText: { fontFamily: 'Figtree_400Regular', fontSize: 12.5, color: V1_COLORS.secondaryText },
  milkText: { fontFamily: 'Figtree_700Bold', fontSize: 12, color: V1_COLORS.secondaryGreen },
  chevron: { fontFamily: 'Outfit_700Bold', fontSize: 20, color: V1_COLORS.secondaryText, paddingHorizontal: 4 },
  addBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: V1_COLORS.primaryForest,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  addBtnText: { fontFamily: 'Outfit_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 18,
    gap: 4,
  },
  emptyTitle: { fontFamily: 'Outfit_700Bold', fontSize: 15.5, color: V1_COLORS.primaryText },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23,37,28,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: V1_COLORS.cardBg, borderRadius: 18, padding: 18, gap: 12 },
  closeBtn: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { fontFamily: 'Figtree_700Bold', fontSize: 13.5, color: V1_COLORS.primaryText },
});
