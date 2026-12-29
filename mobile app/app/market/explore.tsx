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
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { ChevronDownIcon, LocationPinIcon, RefreshIcon } from '../../components/home/HomeIcons';
import { ChevronRightIcon } from '../../components/my-farm/MyFarmIcons';
import { useFarm } from '../../context/FarmContext';
import {
  MARKET_CATEGORIES,
  filterSupportedCommodities,
  getMarketCommodityImage,
  getMarketCommodityMeta,
  isSupportedMarketCommodity,
  matchesCommoditySearch,
  type MarketCategoryId,
} from '../../data/marketCommodityRegistry';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useMarketSync } from '../../hooks/useMarketSync';
import { fetchCultivations, type CultivationCycle } from '../../services/farmModulesService';
import {
  getLocalMarketCommodities,
  getLocalMarketDirectory,
  queryLocalMarketPrices,
} from '../../services/market/marketDb';
import { getOfflinePersonalizedCropPrices } from '../../services/market/marketSyncClient';
import {
  formatRupeeAmount,
  getUnitSuffix,
  isVerifiedKgUnit,
} from '../../utils/marketPriceFormat';
import type {
  MarketCommoditySummary,
  MarketDirectoryDistrict,
  PersonalizedCropPriceGroup,
} from '../../types/market';

const HERO_MARKET_BG = require('../../assets/images/market/explore-markets.webp');
const COMPARE_BANNER_BG = require('../../assets/images/market/compare-prices.webp');

const PRIORITY_COMMODITY_KEYS = [
  'onion',
  'tomato',
  'potato',
  'bhindi(ladies finger)',
  'snakeguard',
  'guava',
  'groundnut',
  'carrot',
  'garlic',
  'turmeric',
  'paddy(common)',
  'brinjal',
];

function formatShortDate(isoOrDate: string | null, isTamil: boolean): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate.includes('T') ? isoOrDate : `${isoOrDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function CategoryOutlineIcon({ id, active }: { id: MarketCategoryId; active: boolean }) {
  const color = active ? '#FFFFFF' : '#164521';
  switch (id) {
    case 'all':
      return (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Rect x={3} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} />
          <Rect x={14} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} />
          <Rect x={3} y={14} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} />
          <Rect x={14} y={14} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} />
        </Svg>
      );
    case 'fruits':
      return (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={14} r={7} stroke={color} strokeWidth={2} />
          <Path d="M12 7c0-2.5 2-4 4-4" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'grains':
      return (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path d="M12 21V3M12 7l4-3M12 7L8 4M12 12l4-3M12 12l-4-3M12 17l4-3M12 17l-4-3" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    default:
      return (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path d="M12 21c5 0 8-4 8-10 0-4-3-8-8-8S4 7 4 11c0 6 3 10 8 10Z" stroke={color} strokeWidth={2} />
          <Path d="M12 21v-9" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
  }
}

function NeutralProduceIcon() {
  return (
    <View style={styles.neutralIconWrap}>
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 20c4.5 0 7.5-3.5 7.5-8.5 0-3.5-2.5-6.5-7.5-6.5S4.5 8 4.5 11.5C4.5 16.5 7.5 20 12 20Z"
          stroke="#164521"
          strokeWidth={1.8}
        />
        <Path d="M12 5V2.5M12 5c2-2 4.5-2 5-2" stroke="#08752B" strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export default function ExploreMarketsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { handleBack } = useModuleNavigation({ initialTab: 'main', fallbackRoute: '/market' });

  const { session } = useAuth();
  const { activeFarm, isOnline } = useFarm();
  const { syncSnapshot, isManualRefreshing, refreshMarket } = useMarketSync();

  const farmDistrict =
    activeFarm?.administrativeLocation?.districtName || activeFarm?.district || '';
  const userId = session?.user?.id || '';
  const token = session?.token || '';
  const farmId = activeFarm?.farmId || '';

  const [browsingDistrict, setBrowsingDistrict] = useState<string>(farmDistrict);
  const [districtInitialized, setDistrictInitialized] = useState(false);
  const [districtModalVisible, setDistrictModalVisible] = useState(false);
  const [districtSearch, setDistrictSearch] = useState('');

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MarketCategoryId>('all');
  const [showAllCrops, setShowAllCrops] = useState(false);

  const [loading, setLoading] = useState(true);
  const [totalCachedRecords, setTotalCachedRecords] = useState(0);
  const [districts, setDistricts] = useState<MarketDirectoryDistrict[]>([]);
  const [commodities, setCommodities] = useState<MarketCommoditySummary[]>([]);
  const [marketMatchedKeys, setMarketMatchedKeys] = useState<Set<string> | null>(null);
  const [myCropGroups, setMyCropGroups] = useState<PersonalizedCropPriceGroup[]>([]);

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const activeFarmRef = useRef(activeFarm);
  activeFarmRef.current = activeFarm;
  const cyclesCacheRef = useRef<Record<string, CultivationCycle[]>>({});

  useEffect(() => {
    if (!districtInitialized && farmDistrict) {
      setBrowsingDistrict(farmDistrict);
      setDistrictInitialized(true);
    }
  }, [districtInitialized, farmDistrict]);

  const loadExploreData = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, dirRes, commRes] = await Promise.all([
        queryLocalMarketPrices({ limit: 1 }),
        getLocalMarketDirectory(),
        getLocalMarketCommodities(undefined, {
          district: browsingDistrict || undefined,
        }),
      ]);

      setTotalCachedRecords(summaryRes.total);
      setDistricts(dirRes);
      setCommodities(filterSupportedCommodities(commRes));

      const currentFarm = activeFarmRef.current;
      const currentSession = sessionRef.current;
      if (userId && currentFarm && farmId) {
        let cycles = cyclesCacheRef.current[farmId];
        if (!cycles && token && currentSession) {
          const cyRes = await fetchCultivations(currentSession, farmId);
          if (cyRes.ok && cyRes.data?.cycles) {
            cycles = cyRes.data.cycles;
            cyclesCacheRef.current[farmId] = cycles;
          } else {
            cycles = [];
          }
        }
        const personalized = await getOfflinePersonalizedCropPrices({
          userId,
          activeFarm: currentFarm,
          activeCycles: cycles || [],
        });
        setMyCropGroups(
          personalized.crops.filter((g) => isSupportedMarketCommodity(g.cropName, g.cropId))
        );
      } else {
        setMyCropGroups([]);
      }
    } finally {
      setLoading(false);
    }
  }, [browsingDistrict, userId, token, farmId]);

  useFocusEffect(
    useCallback(() => {
      loadExploreData();
    }, [loadExploreData])
  );

  useEffect(() => {
    if (syncSnapshot.lastSuccessfulSync) {
      loadExploreData();
    }
  }, [syncSnapshot.lastSuccessfulSync, loadExploreData]);

  // Also match market/district names from local cache when search query is typed
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setMarketMatchedKeys(null);
      return;
    }
    let cancelled = false;
    queryLocalMarketPrices({
      district: browsingDistrict || undefined,
      search: q,
      limit: 100,
    })
      .then((res) => {
        if (!cancelled) {
          setMarketMatchedKeys(new Set(res.records.map((r) => r.commodityKey)));
        }
      })
      .catch(() => {
        if (!cancelled) setMarketMatchedKeys(null);
      });
    return () => {
      cancelled = true;
    };
  }, [search, browsingDistrict]);

  const availableCategories = useMemo(() => {
    const present = new Set<MarketCategoryId>(['all']);
    for (const c of commodities) {
      present.add(getMarketCommodityMeta(c.commodityKey, c.commodityTa).category);
    }
    return MARKET_CATEGORIES.filter((cat) => present.has(cat.id));
  }, [commodities]);

  const sortedCommodities = useMemo(() => {
    const rankMap = new Map(PRIORITY_COMMODITY_KEYS.map((k, idx) => [k, idx]));
    return [...commodities].sort((a, b) => {
      const ra = rankMap.get(a.commodityKey);
      const rb = rankMap.get(b.commodityKey);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return getMarketCommodityMeta(a.commodityKey, a.commodityTa).displayNameEn.localeCompare(
        getMarketCommodityMeta(b.commodityKey, b.commodityTa).displayNameEn
      );
    });
  }, [commodities]);

  const filteredCommodities = useMemo(() => {
    const q = search.trim();
    return sortedCommodities.filter((c) => {
      const meta = getMarketCommodityMeta(c.commodityKey, c.commodityTa);
      if (selectedCategory !== 'all' && meta.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        matchesCommoditySearch(c.commodityKey, q, c.commodityTa) ||
        Boolean(marketMatchedKeys && marketMatchedKeys.has(c.commodityKey))
      );
    });
  }, [sortedCommodities, selectedCategory, search, marketMatchedKeys]);

  const numColumns = screenWidth >= 680 ? 4 : screenWidth < 340 ? 2 : 3;
  const gridPadding = 16;
  const gridGap = 10;
  const cardWidth = Math.floor(
    (Math.min(screenWidth, 820) - gridPadding * 2 - gridGap * (numColumns - 1)) / numColumns
  );

  const previewLimit = numColumns === 4 ? 11 : numColumns === 2 ? 7 : 8;
  const isFiltering = Boolean(search.trim()) || selectedCategory !== 'all';
  const visibleCommodities =
    showAllCrops || isFiltering
      ? filteredCommodities
      : filteredCommodities.slice(0, previewLimit);
  const hasMoreTile = !showAllCrops && !isFiltering && filteredCommodities.length > previewLimit;

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter((d) => d.district.toLowerCase().includes(q));
  }, [districts, districtSearch]);

  const syncStatusLabel = useMemo(() => {
    if (syncSnapshot.status === 'syncing' || syncSnapshot.status === 'checking' || isManualRefreshing) {
      return isTamil ? 'ஒத்திசைக்கிறது...' : 'Syncing...';
    }
    if (!isOnline) {
      return totalCachedRecords > 0
        ? isTamil
          ? 'ஆஃப்லைன் தயார்'
          : 'Offline Ready'
        : isTamil
        ? 'ஆஃப்லைன்'
        : 'Offline';
    }
    return isTamil ? 'ஒத்திசைக்கப்பட்டது' : 'Synced';
  }, [syncSnapshot.status, isManualRefreshing, isOnline, totalCachedRecords, isTamil]);

  const openCommodityDetails = useCallback(
    (commodityName: string, extra?: { district?: string; market?: string; variety?: string }) => {
      const targetDistrict = extra?.district ?? browsingDistrict;
      router.push(
        `/market/details?commodity=${encodeURIComponent(commodityName)}${
          targetDistrict ? `&district=${encodeURIComponent(targetDistrict)}` : ''
        }${extra?.market ? `&market=${encodeURIComponent(extra.market)}` : ''}${
          extra?.variety ? `&variety=${encodeURIComponent(extra.variety)}` : ''
        }` as any
      );
    },
    [browsingDistrict, router]
  );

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
        {/* 3. Compact Photographic Market Hero */}
        <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Image source={HERO_MARKET_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.94)',
              'rgba(255,255,255,0.72)',
              'rgba(255,255,255,0.12)',
            ]}
            start={{ x: 0, y: 0.35 }}
            end={{ x: 1, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', '#FFFFFF']}
            locations={[0.45, 0.85, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.heroTopRow}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'பின்செல்' : 'Back'}
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>

            <View style={styles.heroTitleCol}>
              <Text style={[styles.heroTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                {isTamil ? 'சந்தைகளை ஆராயுங்கள்' : 'Explore Markets'}
              </Text>
              <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                {isTamil ? 'அனைத்துப் பயிர் சந்தை விலைகளும்' : 'Find market prices for all crops'}
              </Text>
            </View>

            <Pressable
              onPress={() => setDistrictModalVisible(true)}
              style={styles.districtPill}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'மாவட்டத்தைத் தேர்ந்தெடுக்கவும்' : 'Select district'}
            >
              <LocationPinIcon size={13} color="#08752B" />
              <Text style={[styles.districtPillText, isTamil && styles.tamilBold]} numberOfLines={1}>
                {browsingDistrict
                  ? `${browsingDistrict}`
                  : isTamil
                  ? 'தமிழ்நாடு'
                  : 'All TN'}
              </Text>
              <ChevronDownIcon size={13} color="#142A10" />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          {/* 4. Market Synchronization Card */}
          <View style={styles.syncCard}>
            <View style={styles.syncItem}>
              <Text style={[styles.syncLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'சந்தை தேதி' : 'Market Date'}
              </Text>
              <Text style={[styles.syncValue, isTamil && styles.tamilBold]} numberOfLines={1}>
                {formatShortDate(syncSnapshot.latestSourceMarketDate, isTamil)}
              </Text>
            </View>
            <View style={styles.syncDivider} />
            <View style={styles.syncItem}>
              <Text style={[styles.syncLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'மொத்த பதிவுகள்' : 'Total Records'}
              </Text>
              <Text style={styles.syncValue} numberOfLines={1}>
                {totalCachedRecords.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.syncDivider} />
            <View style={styles.syncItem}>
              <Text style={[styles.syncLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'ஆஃப்லைன் நிலை' : 'Offline Ready'}
              </Text>
              <Text style={[styles.syncStatusValue, isTamil && styles.tamilBold]} numberOfLines={1}>
                {syncStatusLabel}
              </Text>
            </View>
            <Pressable
              onPress={() => refreshMarket(true)}
              disabled={!isOnline || isManualRefreshing}
              style={({ pressed }) => [
                styles.refreshBtn,
                (!isOnline || isManualRefreshing) && styles.refreshBtnDisabled,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'புதுப்பி' : 'Refresh market data'}
            >
              {isManualRefreshing ? (
                <ActivityIndicator size="small" color="#164521" />
              ) : (
                <RefreshIcon size={17} color="#164521" />
              )}
            </Pressable>
          </View>

          {/* 5. Prominent Search Bar */}
          <View style={styles.searchBar}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Circle cx={11} cy={11} r={7} stroke="#536052" strokeWidth={2} />
              <Path d="M20 20l-3.5-3.5" stroke="#536052" strokeWidth={2} strokeLinecap="round" />
            </Svg>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={isTamil ? 'உங்கள் பயிரைத் தேடுங்கள்...' : 'Search your crop...'}
              placeholderTextColor="#6E7C6D"
              style={[styles.searchInput, isTamil && styles.tamilBody]}
              returnKeyType="search"
            />
            {search.length > 0 ? (
              <Pressable
                onPress={() => setSearch('')}
                style={styles.clearSearchBtn}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.clearSearchText}>✕</Text>
              </Pressable>
            ) : null}
          </View>

          {/* 6. Farmer-Friendly Categories */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {availableCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <Pressable
                  key={`cat:${cat.id}`}
                  onPress={() => setSelectedCategory(cat.id)}
                  style={[styles.categoryChip, active && styles.categoryChipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <CategoryOutlineIcon id={cat.id} active={active} />
                  <Text
                    style={[
                      styles.categoryChipText,
                      active && styles.categoryChipTextActive,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {isTamil ? cat.ta : cat.en}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 7. My Crops Section (Active & Harvesting Cultivations) */}
          {myCropGroups.length > 0 ? (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'என் பயிர்கள்' : 'My Crops'}
                  </Text>
                  <Text style={[styles.sectionSub, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'உங்கள் சாகுபடி பயிர்களின் சமீபத்திய சந்தை விலைகள்'
                      : 'Your active crops with latest market prices'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push('/market' as any)}
                  style={styles.viewAllPill}
                  accessibilityRole="button"
                >
                  <Text style={[styles.viewAllText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'அனைத்தும் →' : 'View All →'}
                  </Text>
                </Pressable>
              </View>

              {myCropGroups.map((group) => {
                const obs = group.observations[0] || null;
                const displayMeta = getMarketCommodityMeta(
                  obs?.commodityKey || group.cropName,
                  obs?.commodityTa
                );
                const imgSource = getMarketCommodityImage(obs?.commodityKey || group.cropName);
                const verifiedKg = isVerifiedKgUnit(obs);

                return (
                  <Pressable
                    key={`mycrop:${group.cycleId}`}
                    onPress={() =>
                      openCommodityDetails(obs?.commodity || group.cropName, {
                        district: obs?.district || farmDistrict,
                        market: obs?.market,
                        variety: obs?.variety,
                      })
                    }
                    style={styles.myCropCard}
                    accessibilityRole="button"
                  >
                    <View style={styles.myCropThumbWrap}>
                      {imgSource ? (
                        <Image source={imgSource} style={styles.myCropThumb} contentFit="cover" />
                      ) : (
                        <NeutralProduceIcon />
                      )}
                    </View>

                    <View style={styles.myCropMid}>
                      <Text style={[styles.myCropName, isTamil && styles.tamilBold]} numberOfLines={1}>
                        {isTamil ? displayMeta.displayNameTa : displayMeta.displayNameEn}
                      </Text>
                      {obs ? (
                        <>
                          <Text style={styles.myCropMeta} numberOfLines={1}>
                            {obs.market}
                          </Text>
                          <Text style={styles.myCropDate} numberOfLines={1}>
                            {formatShortDate(obs.arrivalDate, isTamil)}
                          </Text>
                        </>
                      ) : (
                        <Text style={[styles.myCropUnavailable, isTamil && styles.tamilBody]} numberOfLines={2}>
                          {isTamil ? 'இந்த மாவட்டத்தில் விலை இல்லை' : 'No price in district'}
                        </Text>
                      )}
                    </View>

                    <View style={styles.myCropRight}>
                      {obs ? (
                        <>
                          <Text style={styles.myCropPrice}>
                            {formatRupeeAmount(obs.modalPrice, { isKg: verifiedKg })}
                            {verifiedKg ? (
                              <Text style={styles.myCropPriceUnit}>
                                {getUnitSuffix(obs, isTamil)}
                              </Text>
                            ) : null}
                          </Text>
                          {verifiedKg ? (
                            <View style={styles.verifiedBadge}>
                              <Text style={styles.verifiedBadgeText}>
                                {isTamil ? 'சரிபார்க்கப்பட்டது' : 'Verified (₹/Qtl → ₹/kg)'}
                              </Text>
                            </View>
                          ) : (
                            <Text style={styles.unverifiedLabel}>
                              {isTamil ? 'அலகு சரிபார்க்கப்படவில்லை' : 'Unit unverified'}
                            </Text>
                          )}
                        </>
                      ) : null}
                    </View>

                    <ChevronRightIcon size={16} color="#536052" />
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* 8. Explore All Crops — Photographic Grid */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்துப் பயிர்களும்' : 'Explore All Crops'}
                </Text>
                <Text style={[styles.sectionSub, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? `${filteredCommodities.length} பயிர்கள் · சந்தை விலைகள்`
                    : `Browse market prices by crop (${filteredCommodities.length})`}
                </Text>
              </View>
              {filteredCommodities.length > previewLimit && !isFiltering ? (
                <Pressable
                  onPress={() => setShowAllCrops((v) => !v)}
                  style={styles.viewAllPill}
                  accessibilityRole="button"
                >
                  <Text style={[styles.viewAllText, isTamil && styles.tamilBold]}>
                    {showAllCrops
                      ? isTamil
                        ? 'சுருக்கு'
                        : 'Show Less'
                      : isTamil
                      ? 'அனைத்தும் →'
                      : 'View All →'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {loading && commodities.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#164521" />
              </View>
            ) : filteredCommodities.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பொருந்தும் பயிர்கள் இல்லை' : 'No Matching Crops'}
                </Text>
                <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? 'தேடல் அல்லது மாவட்ட வடிப்பானை மாற்றி முயற்சிக்கவும்.'
                    : 'Try another crop name or switch to All Tamil Nadu districts.'}
                </Text>
              </View>
            ) : (
              <View style={[styles.cropGrid, { gap: gridGap }]}>
                {visibleCommodities.map((c) => {
                  const meta = getMarketCommodityMeta(c.commodityKey, c.commodityTa);
                  const img = getMarketCommodityImage(c.commodityKey);
                  return (
                    <Pressable
                      key={`crop:${c.commodityKey}`}
                      onPress={() => openCommodityDetails(c.commodity)}
                      style={({ pressed }) => [
                        styles.gridCard,
                        { width: cardWidth },
                        pressed && { opacity: 0.88 },
                      ]}
                      accessibilityRole="button"
                    >
                      <View style={styles.gridImgWrap}>
                        {img ? (
                          <Image source={img} style={styles.gridImg} contentFit="cover" />
                        ) : (
                          <NeutralProduceIcon />
                        )}
                      </View>
                      <View style={styles.gridLabelWrap}>
                        <Text
                          style={[styles.gridTitle, isTamil && styles.tamilBold]}
                          numberOfLines={1}
                        >
                          {isTamil ? meta.displayNameTa : meta.displayNameEn}
                        </Text>
                        <Text style={styles.gridCount} numberOfLines={1}>
                          {isTamil
                            ? `${c.marketCount} சந்தைகள்`
                            : `${c.marketCount} ${c.marketCount === 1 ? 'market' : 'markets'}`}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}

                {hasMoreTile ? (
                  <Pressable
                    onPress={() => setShowAllCrops(true)}
                    style={[styles.moreCropsCard, { width: cardWidth }]}
                    accessibilityRole="button"
                  >
                    <View style={styles.moreCropsIconCircle}>
                      <CategoryOutlineIcon id="all" active={false} />
                    </View>
                    <Text style={[styles.moreCropsTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'மேலும் பயிர்கள்' : 'More Crops'}
                    </Text>
                    <Text style={styles.moreCropsSub}>
                      {isTamil
                        ? `(${filteredCommodities.length} பயிர்கள்)`
                        : `(${filteredCommodities.length} Commodities)`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </View>

          {/* 12. Compare Market Prices Photographic Banner */}
          <Pressable
            onPress={() => router.push('/market/compare' as any)}
            style={({ pressed }) => [styles.compareBanner, pressed && { opacity: 0.92 }]}
            accessibilityRole="button"
          >
            <Image source={COMPARE_BANNER_BG} style={styles.compareBannerBg} contentFit="cover" />
            <LinearGradient
              colors={['rgba(20,42,16,0.90)', 'rgba(22,69,33,0.75)', 'rgba(22,69,33,0.35)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.compareBannerContent}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.compareTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'சந்தை விலைகளை ஒப்பிடு' : 'Compare Market Prices'}
                </Text>
                <Text style={[styles.compareSub, isTamil && styles.tamilBody]} numberOfLines={2}>
                  {isTamil
                    ? 'பல்வேறு சந்தைகளில் உள்ள விலைகளை ஒப்பிடுங்கள்'
                    : 'Check prices across markets'}
                </Text>
              </View>
              <View style={styles.compareActionPill}>
                <Text style={[styles.compareActionText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'ஒப்பிடு →' : 'Compare Now →'}
                </Text>
              </View>
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Searchable District Selection Bottom Sheet */}
      <Modal
        visible={districtModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDistrictModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDistrictModalVisible(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'மாவட்டத்தைத் தேர்ந்தெடுக்கவும்' : 'Select Browsing District'}
              </Text>
              <Pressable
                onPress={() => setDistrictModalVisible(false)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalSearchBox}>
              <TextInput
                value={districtSearch}
                onChangeText={setDistrictSearch}
                placeholder={isTamil ? 'மாவட்டத்தைத் தேடு...' : 'Search district...'}
                placeholderTextColor="#7A8778"
                style={[styles.modalSearchInput, isTamil && styles.tamilBody]}
              />
            </View>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  setBrowsingDistrict('');
                  setDistrictModalVisible(false);
                }}
                style={[
                  styles.districtOption,
                  !browsingDistrict && styles.districtOptionActive,
                ]}
              >
                <Text
                  style={[
                    styles.districtOptionText,
                    !browsingDistrict && styles.districtOptionTextActive,
                    isTamil && styles.tamilBold,
                  ]}
                >
                  {isTamil ? 'அனைத்து தமிழ்நாடு மாவட்டங்களும்' : 'All Tamil Nadu Districts'}
                </Text>
                <Text style={styles.districtMeta}>
                  {districts.length} {isTamil ? 'மாவட்டங்கள்' : 'districts'}
                </Text>
              </Pressable>

              {filteredDistricts.map((d) => {
                const active = browsingDistrict.toLowerCase() === d.district.toLowerCase();
                const isFarmDist =
                  farmDistrict && farmDistrict.toLowerCase() === d.district.toLowerCase();
                return (
                  <Pressable
                    key={`dist:${d.districtKey}`}
                    onPress={() => {
                      setBrowsingDistrict(d.district);
                      setDistrictModalVisible(false);
                    }}
                    style={[styles.districtOption, active && styles.districtOptionActive]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={[
                          styles.districtOptionText,
                          active && styles.districtOptionTextActive,
                        ]}
                      >
                        {d.district}
                      </Text>
                      {isFarmDist ? (
                        <Text style={styles.farmBadgeText}>
                          {isTamil ? 'உங்கள் பண்ணை மாவட்டம்' : 'Your Farm District'}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.districtMeta}>
                      {d.marketCount} {isTamil ? 'சந்தைகள்' : 'markets'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { flexGrow: 1 },
  heroWrap: {
    height: 162,
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: 16,
    justifyContent: 'flex-start',
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitleCol: { flex: 1, minWidth: 0 },
  heroTitle: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 20,
    color: '#142A10',
  },
  heroSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#3E4C3D',
    marginTop: 1,
  },
  districtPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    maxWidth: 132,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: '#D6E4CF',
  },
  districtPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#142A10',
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: 16,
    gap: 14,
    marginTop: -18,
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    paddingVertical: 10,
    paddingHorizontal: 12,
    shadowColor: '#142A10',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    gap: 8,
  },
  syncItem: { flex: 1, minWidth: 0 },
  syncLabel: { fontFamily: 'Manrope_500Medium', fontSize: 10.5, color: '#536052' },
  syncValue: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#142A10', marginTop: 1 },
  syncStatusValue: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B', marginTop: 1 },
  syncDivider: { width: 1, height: 26, backgroundColor: '#E4ECE0' },
  refreshBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtnDisabled: { opacity: 0.45 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    paddingHorizontal: 14,
    minHeight: 48,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
    paddingVertical: 8,
  },
  clearSearchBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: { fontSize: 14, color: '#536052' },
  categoryRow: { gap: 8, paddingVertical: 2 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
  },
  categoryChipActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  categoryChipText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#142A10',
  },
  categoryChipTextActive: { color: '#FFFFFF' },
  sectionBlock: { gap: 10 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 16.5, color: '#142A10' },
  sectionSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 1 },
  viewAllPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
    justifyContent: 'center',
  },
  viewAllText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  myCropCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    minHeight: 104,
    gap: 10,
    shadowColor: '#142A10',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  myCropThumbWrap: {
    width: 82,
    height: 82,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  myCropThumb: { width: '100%', height: '100%' },
  myCropMid: { flex: 1, minWidth: 0, gap: 2 },
  myCropName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  myCropMeta: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#3E4C3D' },
  myCropDate: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#6E7C6D' },
  myCropUnavailable: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#6E7C6D' },
  myCropRight: { alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  myCropPrice: { fontFamily: 'Sora_800ExtraBold', fontSize: 17, color: '#08752B' },
  myCropPriceUnit: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  verifiedBadge: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  verifiedBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 10, color: '#164521' },
  unverifiedLabel: { fontFamily: 'Manrope_500Medium', fontSize: 10.5, color: '#6E7C6D' },
  cropGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridCard: {
    height: 118,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    overflow: 'hidden',
    shadowColor: '#142A10',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  gridImgWrap: {
    height: 76,
    width: '100%',
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridImg: { width: '100%', height: '100%' },
  gridLabelWrap: {
    flex: 1,
    paddingHorizontal: 7,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13,
    color: '#142A10',
    textAlign: 'center',
  },
  gridCount: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 10.5,
    color: '#6E7C6D',
    marginTop: 1,
  },
  moreCropsCard: {
    height: 118,
    backgroundColor: '#EDF6E5',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#C9DFBF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    gap: 4,
  },
  moreCropsIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreCropsTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13,
    color: '#142A10',
    textAlign: 'center',
  },
  moreCropsSub: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 10.5,
    color: '#3E4C3D',
    textAlign: 'center',
  },
  neutralIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareBanner: {
    height: 108,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    marginTop: 4,
  },
  compareBannerBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  compareBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  compareTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 16, color: '#FFFFFF' },
  compareSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#E2F0DC', marginTop: 2 },
  compareActionPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    minHeight: 40,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  compareActionText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  loadingBox: { paddingVertical: 36, alignItems: 'center' },
  emptyBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,42,16,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '78%',
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingTop: 10,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D6E0D2',
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  modalCloseBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  modalCloseText: { fontSize: 17, color: '#536052' },
  modalSearchBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    paddingHorizontal: 12,
    minHeight: 46,
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalSearchInput: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#142A10' },
  modalList: { maxHeight: 380 },
  districtOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E8EFE5',
    backgroundColor: '#FFFFFF',
  },
  districtOptionActive: {
    backgroundColor: '#EDF6E5',
    borderColor: '#08752B',
  },
  districtOptionText: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#142A10' },
  districtOptionTextActive: { fontFamily: 'Manrope_700Bold', color: '#08752B' },
  farmBadgeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#08752B', marginTop: 1 },
  districtMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
