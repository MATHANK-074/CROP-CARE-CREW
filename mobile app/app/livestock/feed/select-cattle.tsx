import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  FeedScreenHeader,
  FeedStepProgress,
  FeedStickyActionBar,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../../context/FarmContext';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../../services/livestockService';
import { resolveProfileImageUrl } from '../../../services/profilePhotoService';
import {
  getFeedProfileLabel,
  getLifeStageLabel,
} from '../../../services/cattleClassificationLabels';
import { getPlanStatusLabel } from '../../../services/feedPlanLabels';
import {
  fetchFarmFeedPlanSummary,
  type FarmFeedPlanSummary,
} from '../../../services/cattleFeedPlanService';

const COW_PLACEHOLDER = require('../../../assets/images/livestock/cow-placeholder-01.webp');

type FilterKey = 'all' | 'lactating' | 'dry' | 'calf' | 'male';

export default function SelectCattleScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const { selectedCow, resetFlow } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [summary, setSummary] = useState<FarmFeedPlanSummary | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [chosenId, setChosenId] = useState<string>(selectedCow?._id || '');

  useEffect(() => {
    let active = true;
    async function load() {
      const s = sessionRef.current;
      if (!s || !activeFarm?.farmId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const [cowRes, sumRes] = await Promise.all([
        fetchCowDashboardSummary(s, activeFarm.farmId),
        fetchFarmFeedPlanSummary(s, activeFarm.farmId),
      ]);
      if (!active) return;
      setCows(cowRes.cows);
      setSummary(sumRes.summary);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [activeFarm?.farmId]);

  const filteredCows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cows.filter((c) => {
      const name = String(c.name || '').toLowerCase();
      const tag = String(c.earTag || c.tagId || '').toLowerCase();
      if (q && !name.includes(q) && !tag.includes(q)) return false;

      if (filter === 'lactating') {
        return c.classification?.lactationStatus === 'lactating' || c.lactationStatus === 'lactating';
      }
      if (filter === 'dry') {
        return c.classification?.lactationStatus === 'dry_period' || c.lactationStatus === 'dry';
      }
      if (filter === 'calf') {
        return c.cattleStage === 'newborn_calf' || c.cattleStage === 'growing_calf';
      }
      if (filter === 'male') {
        return c.sex === 'male';
      }
      return true;
    });
  }, [cows, search, filter]);

  const chosenCow = useMemo(
    () => cows.find((c) => c._id === chosenId) || null,
    [cows, chosenId]
  );

  const filterChips: Array<{ key: FilterKey; en: string; ta: string }> = [
    { key: 'all', en: `All (${cows.length})`, ta: `அனைத்தும் (${cows.length})` },
    { key: 'lactating', en: 'Lactating', ta: 'பால் கறக்கும்' },
    { key: 'dry', en: 'Dry', ta: 'வறண்ட நிலை' },
    { key: 'calf', en: 'Calves', ta: 'கன்றுகள்' },
    { key: 'male', en: 'Male', ta: 'ஆண்' },
  ];

  const handleContinue = () => {
    if (!chosenCow) return;
    resetFlow(chosenCow);
    router.push('/livestock/feed/select-feed' as any);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'கால்நடையைத் தேர்ந்தெடுக்கவும்' : 'Select Cattle'}
        subtitle={activeFarm?.name || ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <FeedStepProgress
        currentStep={1}
        totalSteps={5}
        labels={
          isTamil
            ? ['கால்நடை', 'தீவனம்', 'பரிந்துரை', 'திட்டம்', 'உறுதிப்படுத்தல்']
            : ['Select Cattle', 'Available Feed', 'Recommendations', 'Create Plan', 'Review']
        }
        isTamil={isTamil}
      />

      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={isTamil ? 'பெயர் அல்லது எண் மூலம் தேடவும்' : 'Search by animal name or tag ID'}
          placeholderTextColor="#7A8678"
          style={styles.searchInput}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {filterChips.map((fc) => {
            const active = filter === fc.key;
            return (
              <Pressable
                key={fc.key}
                onPress={() => setFilter(fc.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {isTamil ? fc.ta : fc.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.listContent}>
        {loading ? (
          <ActivityIndicator size="large" color="#08752B" style={{ marginTop: 24 }} />
        ) : filteredCows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {isTamil ? 'பொருந்தும் கால்நடைகள் இல்லை' : 'No matching cattle found'}
            </Text>
            <Text style={styles.metaText}>
              {isTamil
                ? 'தேடல் அல்லது வடிகட்டியை மாற்றவும்.'
                : 'Try clearing the search filter or register a new animal.'}
            </Text>
          </View>
        ) : (
          filteredCows.map((cow) => {
            const isSelected = cow._id === chosenId;
            const photo = cow.profile_img
              ? { uri: resolveProfileImageUrl(cow.profile_img) || cow.profile_img }
              : COW_PLACEHOLDER;
            const existingPlan = summary?.activePlanByAnimalId?.[cow._id] || null;
            const stageText = getLifeStageLabel(cow.classification?.lifeStage || cow.cattleStage, lang);
            const profilesText = cow.classification?.feedProfiles
              ?.map((p) => getFeedProfileLabel(p, lang))
              .join(' · ');
            const milkVal = cow.classification?.milkYieldLPerDay ?? cow.todayMilkLiters;
            const showMilk =
              cow.cattleStage === 'adult_cow' &&
              cow.sex !== 'male' &&
              typeof milkVal === 'number' &&
              milkVal > 0;

            return (
              <Pressable
                key={cow._id}
                onPress={() => setChosenId(cow._id)}
                style={[styles.cattleCard, isSelected && styles.cattleCardSelected]}
                accessibilityRole="button"
              >
                <View style={styles.thumbWrap}>
                  <Image source={photo} style={styles.thumb} contentFit="cover" />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.cowName} numberOfLines={1}>
                    {cow.name || cow.tagId}
                  </Text>
                  <Text style={styles.stageText} numberOfLines={1}>
                    {stageText}
                    {showMilk ? ` · ${milkVal} L/${isTamil ? 'நாள்' : 'day'}` : ''}
                  </Text>
                  {profilesText ? (
                    <Text style={styles.metaText} numberOfLines={1}>
                      {profilesText}
                    </Text>
                  ) : null}
                  <Text style={styles.planPill}>
                    {existingPlan
                      ? getPlanStatusLabel(existingPlan.status, lang)
                      : isTamil
                      ? 'திட்டம் இல்லை'
                      : 'No Active Plan'}
                  </Text>
                </View>
                <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                  {isSelected ? <View style={styles.radioInner} /> : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <FeedStickyActionBar
        primaryLabel={isTamil ? 'தொடரவும்' : 'Continue'}
        onPrimary={handleContinue}
        primaryDisabled={!chosenCow}
        isTamil={isTamil}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  searchWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 10 },
  searchInput: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, gap: 10 },
  cattleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
  },
  cattleCardSelected: { borderColor: '#08752B', borderWidth: 2, backgroundColor: '#F7FBF4' },
  thumbWrap: { width: 58, height: 58, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  cowName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  stageText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#08752B' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  planPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    color: '#142A10',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 2,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#B8C7B4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: { borderColor: '#08752B' },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#08752B' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 18,
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
});
