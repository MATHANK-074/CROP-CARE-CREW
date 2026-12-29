import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  FEED_CATALOGUE_IMAGES,
  FeedIngredientPhoto,
  FeedScreenHeader,
  FeedStepProgress,
  FeedStickyActionBar,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import {
  getFeedProfileLabel,
  getLifeStageLabel,
} from '../../../services/cattleClassificationLabels';
import { getCategoryLabel } from '../../../services/feedRecommendationLabels';
import {
  fetchFeedCatalogue,
  type FeedCatalogueItem,
} from '../../../services/feedRecommendationService';
import { resolveProfileImageUrl } from '../../../services/profilePhotoService';

const ADULT_COW_PLACEHOLDER = require('../../../assets/images/livestock/cow-placeholder-01.webp');

const CATEGORIES = [
  'all',
  'green_fodder',
  'dry_fodder',
  'protein_feed',
  'energy_feed',
  'calf_feed',
  'silage',
  'supplement',
  'commercial_feed',
];

const NEWBORN_EXCLUDED_CATEGORIES = new Set([
  'green_fodder',
  'dry_fodder',
  'protein_feed',
  'energy_feed',
  'silage',
  'commercial_feed',
]);

export default function SelectAvailableFeedScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const {
    selectedCow,
    selectedFeedIds,
    setSelectedFeedIds,
    customFeeds,
    setCustomFeeds,
  } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [catalogue, setCatalogue] = useState<FeedCatalogueItem[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [customModalVisible, setCustomModalVisible] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('commercial_feed');
  const [customUnit, setCustomUnit] = useState<'kg' | 'L'>('kg');

  useEffect(() => {
    let active = true;
    async function load() {
      const s = sessionRef.current;
      if (!s) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await fetchFeedCatalogue(s);
      if (!active) return;
      setCatalogue(res.feeds);
      if (selectedFeedIds.length === 0) {
        const invAvail = res.feeds.filter((f) => f.availability === 'available').map((f) => f.id);
        if (invAvail.length > 0) setSelectedFeedIds(invAvail);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const isNewbornCalf = selectedCow?.classification?.lifeStage === 'newborn_calf' || selectedCow?.cattleStage === 'newborn_calf';
  const isGrowingCalf = selectedCow?.classification?.lifeStage === 'growing_calf' || selectedCow?.cattleStage === 'growing_calf';

  const getEligibilityState = (item: FeedCatalogueItem): 'eligible' | 'restricted' | 'unestablished' => {
    if (isNewbornCalf && NEWBORN_EXCLUDED_CATEGORIES.has(item.category)) {
      return 'restricted';
    }
    if (isGrowingCalf && item.category === 'silage') {
      return 'restricted';
    }
    if (!selectedCow?.classification || selectedCow.classification.classificationStatus === 'insufficient_data') {
      return 'unestablished';
    }
    if (item.isCustom) return 'unestablished';
    return 'eligible';
  };

  const allItems = useMemo(() => [...catalogue, ...customFeeds], [catalogue, customFeeds]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allItems.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const en = item.name.en.toLowerCase();
        const ta = item.name.ta.toLowerCase();
        const cat = getCategoryLabel(item.category, lang).toLowerCase();
        if (!en.includes(q) && !ta.includes(q) && !cat.includes(q)) return false;
      }
      return true;
    });

    // Profile-aware ordering: prioritize calf_feed for calves, adult feeds for adults
    return [...list].sort((a, b) => {
      if (isNewbornCalf || isGrowingCalf) {
        const aCalf = a.category === 'calf_feed' ? 0 : 1;
        const bCalf = b.category === 'calf_feed' ? 0 : 1;
        if (aCalf !== bCalf) return aCalf - bCalf;
      } else {
        const aAdult = a.category === 'calf_feed' ? 1 : 0;
        const bAdult = b.category === 'calf_feed' ? 1 : 0;
        if (aAdult !== bAdult) return aAdult - bAdult;
      }
      return 0;
    });
  }, [allItems, search, categoryFilter, lang, isNewbornCalf, isGrowingCalf]);

  const toggleFeed = (item: FeedCatalogueItem) => {
    if (getEligibilityState(item) === 'restricted') return;
    setSelectedFeedIds((prev) =>
      prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
    );
  };

  const handleAddCustomFeed = () => {
    const clean = customName.trim();
    if (!clean) return;
    const id = `custom_${Date.now()}`;
    const newItem: FeedCatalogueItem = {
      id,
      name: { en: clean, ta: clean },
      category: customCategory,
      recordingUnit: customUnit,
      availability: 'available',
      availableQuantity: null,
      purchasePricePerUnit: null,
      status: 'farmer_custom_feed',
      isCustom: true,
    };
    setCustomFeeds((prev) => [...prev, newItem]);
    setSelectedFeedIds((prev) => [...prev, id]);
    setCustomName('');
    setCustomModalVisible(false);
  };

  const getAvailabilityText = (item: FeedCatalogueItem, isSelected: boolean) => {
    if (isSelected) {
      return { text: isTamil ? 'உள்ளது (தேர்வு)' : 'Available', color: '#08752B' };
    }
    if (item.availability === 'available') {
      return { text: isTamil ? 'இருப்பில் உள்ளது' : 'Available', color: '#08752B' };
    }
    if (item.availability === 'out_of_stock') {
      return { text: isTamil ? 'இருப்பு இல்லை' : 'Out of stock', color: '#B45309' };
    }
    if (item.availability === 'unavailable') {
      return { text: isTamil ? 'கிடைக்காது' : 'Not available', color: '#536052' };
    }
    return {
      text: isTamil ? 'இருப்பு பதிவு இல்லை' : 'Availability not recorded',
      color: '#536052',
    };
  };

  const cowPhoto = selectedCow?.profile_img
    ? { uri: resolveProfileImageUrl(selectedCow.profile_img) || selectedCow.profile_img }
    : isNewbornCalf
    ? FEED_CATALOGUE_IMAGES.newbornCalf
    : ADULT_COW_PLACEHOLDER;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'கிடைக்கும் தீவனத்தைத் தேர்ந்தெடுக்கவும்' : 'Select Available Feed'}
        subtitle={isTamil ? 'படி 2 / 5' : 'Step 2 of 5'}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <FeedStepProgress
        currentStep={2}
        totalSteps={5}
        labels={
          isTamil
            ? ['கால்நடை', 'தீவனம்', 'பரிந்துரை', 'திட்டம்', 'உறுதிப்படுத்தல்']
            : ['Select Cattle', 'Available Feed', 'Recommendations', 'Create Plan', 'Review']
        }
        isTamil={isTamil}
      />

      {/* Selected cattle summary */}
      {selectedCow ? (
        <View style={styles.cattleSummaryWrap}>
          <View style={styles.cattleSummaryCard}>
            <View style={styles.cattleThumbWrap}>
              <Image source={cowPhoto} style={styles.cattleThumb} contentFit="cover" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.cattleName} numberOfLines={1}>
                {selectedCow.name || selectedCow.tagId}
              </Text>
              <Text style={styles.cattleStage} numberOfLines={1}>
                {getLifeStageLabel(selectedCow.classification?.lifeStage || selectedCow.cattleStage, lang)}
              </Text>
              {selectedCow.classification?.feedProfiles?.length ? (
                <Text style={styles.cattleProfiles} numberOfLines={1}>
                  {selectedCow.classification.feedProfiles
                    .map((p) => getFeedProfileLabel(p, lang))
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}

      {/* Search & scrollable category filters */}
      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={isTamil ? 'தீவனங்களைத் தேடவும்' : 'Search feed ingredients'}
          placeholderTextColor="#7A8678"
          style={styles.searchInput}
        />
      </View>
      <View style={{ height: 46 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategoryFilter(cat)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat === 'all' ? (isTamil ? 'அனைத்து தீவனங்கள்' : 'All Feeds') : getCategoryLabel(cat, lang)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.gridContent}>
        {loading ? (
          <ActivityIndicator size="large" color="#08752B" style={{ marginTop: 24 }} />
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.feedName}>
              {isTamil ? 'பொருந்தும் தீவனங்கள் இல்லை' : 'No matching feed ingredients'}
            </Text>
            <Text style={styles.metaText}>
              {isTamil ? 'தேடலை மாற்றவும் அல்லது தனிப்பயன் தீவனம் சேர்க்கவும்.' : 'Try clearing the search or add a custom feed.'}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredItems.map((item) => {
              const eligibility = getEligibilityState(item);
              const isRestricted = eligibility === 'restricted';
              const selected = !isRestricted && selectedFeedIds.includes(item.id);
              const avail = getAvailabilityText(item, selected);

              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleFeed(item)}
                  style={[
                    styles.feedCard,
                    selected && styles.feedCardSelected,
                    isRestricted && styles.feedCardRestricted,
                  ]}
                  accessibilityRole="button"
                >
                  <View style={styles.photoWrap}>
                    <FeedIngredientPhoto feedId={item.id} category={item.category} height={80} />
                    <View
                      style={[
                        styles.checkBadge,
                        selected && styles.checkBadgeSelected,
                        isRestricted && styles.checkBadgeRestricted,
                      ]}
                    >
                      {selected ? (
                        <Text style={styles.checkMark}>✓</Text>
                      ) : isRestricted ? (
                        <Text style={styles.restrictX}>!</Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={[styles.cardBody, selected && styles.cardBodySelected]}>
                    <Text style={styles.feedName} numberOfLines={1}>
                      {item.name[lang]}
                    </Text>
                    <Text style={styles.metaText} numberOfLines={1}>
                      {getCategoryLabel(item.category, lang)}
                    </Text>
                    {isRestricted ? (
                      <Text style={styles.restrictedText} numberOfLines={1}>
                        {isTamil ? 'தடைசெய்யப்பட்டது' : 'Restricted'}
                      </Text>
                    ) : (
                      <Text style={[styles.availText, { color: avail.color }]} numberOfLines={1}>
                        {avail.text}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={() => setCustomModalVisible(true)}
          style={styles.customBtn}
          accessibilityRole="button"
        >
          <Text style={styles.customBtnText}>
            + {isTamil ? 'தனிப்பயன் தீவனம் சேர்' : 'Add Custom Feed'}
          </Text>
        </Pressable>
      </ScrollView>

      <FeedStickyActionBar
        secondaryLabel={isTamil ? 'பின்செல்' : 'Back'}
        onSecondary={() => router.back()}
        primaryLabel={
          isTamil
            ? `தொடரவும் (${selectedFeedIds.length})`
            : `Continue (${selectedFeedIds.length} Selected)`
        }
        onPrimary={() => router.push('/livestock/feed/recommendations' as any)}
        isTamil={isTamil}
      />

      <Modal
        visible={customModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {isTamil ? 'தனிப்பயன் தீவனம் சேர்க்கவும்' : 'Add Custom Feed'}
            </Text>
            <TextInput
              value={customName}
              onChangeText={setCustomName}
              placeholder={isTamil ? 'தீவனப் பெயர்' : 'Feed name (e.g., Farm Mix)'}
              style={styles.searchInput}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {CATEGORIES.filter((c) => c !== 'all').map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCustomCategory(cat)}
                  style={[styles.chip, customCategory === cat && styles.chipActive]}
                >
                  <Text style={[styles.chipText, customCategory === cat && styles.chipTextActive]}>
                    {getCategoryLabel(cat, lang)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['kg', 'L'] as const).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setCustomUnit(u)}
                  style={[styles.chip, customUnit === u && styles.chipActive]}
                >
                  <Text style={[styles.chipText, customUnit === u && styles.chipTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => setCustomModalVisible(false)}
                style={[styles.customBtn, { flex: 1 }]}
              >
                <Text style={styles.customBtnText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={handleAddCustomFeed}
                style={[styles.addConfirmBtn, { flex: 1 }]}
              >
                <Text style={styles.addConfirmText}>{isTamil ? 'சேர்' : 'Add'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  cattleSummaryWrap: { paddingHorizontal: 16, paddingTop: 8 },
  cattleSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 8,
  },
  cattleThumbWrap: { width: 46, height: 46, borderRadius: 10, overflow: 'hidden' },
  cattleThumb: { width: '100%', height: '100%' },
  cattleName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  cattleStage: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#08752B' },
  cattleProfiles: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  searchWrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  searchInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#142A10',
  },
  filterScrollContent: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  gridContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 18, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  feedCard: {
    width: '48%',
    minHeight: 142,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  feedCardSelected: { borderColor: '#08752B', borderWidth: 2 },
  feedCardRestricted: { borderColor: '#F59E0B', backgroundColor: '#FFFDF7' },
  photoWrap: { width: '100%', height: 80, position: 'relative', overflow: 'hidden' },
  checkBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#B8C7B4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeSelected: { backgroundColor: '#08752B', borderColor: '#08752B' },
  checkBadgeRestricted: { backgroundColor: '#FFF4D6', borderColor: '#D97706' },
  checkMark: { color: '#FFFFFF', fontSize: 12, fontFamily: 'Sora_700Bold' },
  restrictX: { color: '#B45309', fontSize: 12, fontFamily: 'Sora_800ExtraBold' },
  cardBody: { padding: 9, backgroundColor: '#FFFFFF', gap: 2 },
  cardBodySelected: { backgroundColor: '#F3FAF0' },
  feedName: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  availText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11 },
  restrictedText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#B45309' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 16,
    gap: 4,
  },
  customBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 12 },
  modalTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  addConfirmBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addConfirmText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#FFFFFF' },
});
