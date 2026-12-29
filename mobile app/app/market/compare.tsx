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
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { ChevronDownIcon, LocationPinIcon } from '../../components/home/HomeIcons';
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
import {
  computeComparisonSummary,
  computeMarketProceeds,
  computeProceedsDifference,
  computeQuantityInKg,
  filterCompatibleObservations,
  isVerifiedComparableUnit,
  sortComparisonRecords,
  type ComparisonSortMode,
  type DistrictScopeMode,
  type MarketExpenseInputs,
  type QuantityInputUnit,
} from '../../utils/marketComparisonEngine';
import {
  formatMarketPriceWithUnit,
  formatRupeeAmount,
  getUnitLabel,
  getUnitSuffix,
  isVerifiedKgUnit,
} from '../../utils/marketPriceFormat';
import type {
  MarketCommoditySummary,
  MarketDirectoryDistrict,
  MarketPriceRecord,
} from '../../types/market';

const HERO_COMPARE_BG = require('../../assets/images/market/compare-prices.webp');

type CropSheetTab = 'my_crops' | Exclude<MarketCategoryId, 'all'> | 'all';

function MarketBuildingIcon() {
  return (
    <View style={styles.marketIconWrap}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 9l2-5h14l2 5M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9M9 20v-6h6v6"
          stroke="#164521"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

function NeutralProduceThumb() {
  return (
    <View style={styles.neutralThumb}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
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

export default function ComparePricesScreen() {
  const router = useRouter();
  const routeParams = useLocalSearchParams<{
    commodity?: string;
    variety?: string;
    grade?: string;
    date?: string;
    quantity?: string;
    unit?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { handleBack } = useModuleNavigation({ initialTab: 'main', fallbackRoute: '/market' });

  const { session } = useAuth();
  const { activeFarm, isOnline } = useFarm();
  const { syncSnapshot } = useMarketSync();

  const farmDistrict =
    activeFarm?.administrativeLocation?.districtName || activeFarm?.district || '';
  const userId = session?.user?.id || '';
  const token = session?.token || '';
  const farmId = activeFarm?.farmId || '';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const cyclesCacheRef = useRef<Record<string, CultivationCycle[]>>({});

  // Cached catalog & districts
  const [commodities, setCommodities] = useState<MarketCommoditySummary[]>([]);
  const [districts, setDistricts] = useState<MarketDirectoryDistrict[]>([]);
  const [activeCrops, setActiveCrops] = useState<CultivationCycle[]>([]);
  const [cropDefaultApplied, setCropDefaultApplied] = useState(false);

  // Selected crop & observations
  const [selectedCommodity, setSelectedCommodity] = useState<string>('');
  const [records, setRecords] = useState<MarketPriceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // District & Market selection
  const [districtScope, setDistrictScope] = useState<DistrictScopeMode>(
    farmDistrict ? 'my_district' : 'all_tn'
  );
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>(
    farmDistrict ? [farmDistrict] : []
  );
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>([]);

  // Compatible Filters & Sort
  const [selectedVariety, setSelectedVariety] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [sortMode, setSortMode] = useState<ComparisonSortMode>('high');

  // Modals
  const [cropModalVisible, setCropModalVisible] = useState(false);
  const [cropSearch, setCropSearch] = useState('');
  const [cropTab, setCropTab] = useState<CropSheetTab>('my_crops');

  const [districtModalVisible, setDistrictModalVisible] = useState(false);
  const [districtSearch, setDistrictSearch] = useState('');

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  // Expandable market rows & selling calculator
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [quantityInput, setQuantityInput] = useState(routeParams.quantity || '');
  const [quantityUnit, setQuantityUnit] = useState<QuantityInputUnit>(
    routeParams.unit === 'quintal' ? 'quintal' : 'kg'
  );
  const [expenseExpandedKey, setExpenseExpandedKey] = useState<string | null>(null);
  const [expensesByKey, setExpensesByKey] = useState<Record<string, MarketExpenseInputs>>({});

  // Load offline commodity catalog, districts, and active farm crops
  const loadCatalogAndCrops = useCallback(async () => {
    const [commList, dirList] = await Promise.all([
      getLocalMarketCommodities(),
      getLocalMarketDirectory(),
    ]);
    const supportedCommList = filterSupportedCommodities(commList);
    setCommodities(supportedCommList);
    setDistricts(dirList);

    let cycles: CultivationCycle[] = [];
    if (userId && farmId) {
      const cached = cyclesCacheRef.current[farmId];
      if (cached) {
        cycles = cached;
      } else if (token && sessionRef.current) {
        const cyRes = await fetchCultivations(sessionRef.current, farmId);
        if (cyRes.ok && cyRes.data?.cycles) {
          cycles = cyRes.data.cycles;
          cyclesCacheRef.current[farmId] = cycles;
        }
      }
    }
    const active = cycles.filter(
      (c) =>
        (c.status === 'active' || c.status === 'harvesting') &&
        isSupportedMarketCommodity(c.cropName)
    );
    setActiveCrops(active);

    if (!cropDefaultApplied && supportedCommList.length > 0) {
      if (routeParams.commodity && isSupportedMarketCommodity(routeParams.commodity)) {
        const paramMatch = supportedCommList.find(
          (c) =>
            c.commodityKey === routeParams.commodity!.toLowerCase() ||
            c.commodity.toLowerCase() === routeParams.commodity!.toLowerCase()
        );
        if (paramMatch) {
          setSelectedCommodity(paramMatch.commodity);
        }
      } else if (active.length > 0) {
        const firstCropName = active[0].cropName.toLowerCase();
        const matched = supportedCommList.find(
          (c) =>
            c.commodityKey === firstCropName ||
            c.cropId === firstCropName ||
            c.commodity.toLowerCase() === firstCropName
        );
        if (matched) {
          setSelectedCommodity(matched.commodity);
        }
      }
      setCropDefaultApplied(true);
    } else if (!cropDefaultApplied) {
      setCropDefaultApplied(true);
    }
  }, [userId, farmId, token, cropDefaultApplied]);

  useFocusEffect(
    useCallback(() => {
      loadCatalogAndCrops();
    }, [loadCatalogAndCrops])
  );

  useEffect(() => {
    if (farmDistrict && districtScope === 'my_district' && selectedDistricts.length === 0) {
      setSelectedDistricts([farmDistrict]);
    }
  }, [farmDistrict, districtScope, selectedDistricts.length]);

  // Load bounded local observations when selectedCommodity changes
  const loadObservations = useCallback(async () => {
    if (!selectedCommodity) {
      setRecords([]);
      setSelectedVariety('');
      setSelectedGrade('');
      setSelectedDate('');
      setSelectedMarkets([]);
      setExpandedKey(null);
      setExpenseExpandedKey(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await queryLocalMarketPrices({
        commodity: selectedCommodity,
        limit: 150,
      });
      setRecords(res.records);
      setExpandedKey(null);
      setExpenseExpandedKey(null);
    } finally {
      setLoading(false);
    }
  }, [selectedCommodity]);

  useEffect(() => {
    loadObservations();
  }, [loadObservations]);

  const districtScopedRecords = useMemo(() => {
    return records.filter((r) => {
      if (districtScope === 'my_district' && farmDistrict) {
        return r.district.toLowerCase() === farmDistrict.toLowerCase();
      }
      if (districtScope === 'selected_districts' && selectedDistricts.length > 0) {
        const set = new Set(selectedDistricts.map((d) => d.toLowerCase()));
        return set.has(r.district.toLowerCase());
      }
      return true;
    });
  }, [records, districtScope, farmDistrict, selectedDistricts]);

  // Reset incompatible variety/grade/date/market filters whenever crop or district scope changes
  useEffect(() => {
    if (districtScopedRecords.length === 0) {
      setSelectedVariety('');
      setSelectedGrade('');
      setSelectedDate('');
      setSelectedMarkets([]);
      return;
    }
    const anchor = districtScopedRecords[0];
    setSelectedVariety(anchor.variety);
    setSelectedGrade(anchor.grade);
    setSelectedDate(anchor.arrivalDate);
    setSelectedMarkets([]);
  }, [selectedCommodity, districtScopedRecords]);

  const varieties = useMemo(
    () => Array.from(new Set(districtScopedRecords.map((r) => r.variety))).sort(),
    [districtScopedRecords]
  );

  const grades = useMemo(
    () =>
      Array.from(
        new Set(
          districtScopedRecords
            .filter((r) => r.variety === selectedVariety)
            .map((r) => r.grade)
        )
      ).sort(),
    [districtScopedRecords, selectedVariety]
  );

  const dates = useMemo(
    () => Array.from(new Set(districtScopedRecords.map((r) => r.arrivalDate))).sort().reverse(),
    [districtScopedRecords]
  );

  const availableMarketsInScope = useMemo(
    () => Array.from(new Set(districtScopedRecords.map((r) => r.market))).sort(),
    [districtScopedRecords]
  );

  const compatibleRecords = useMemo(() => {
    const filtered = filterCompatibleObservations({
      records,
      variety: selectedVariety,
      grade: selectedGrade,
      arrivalDate: selectedDate,
      districtScope,
      myDistrict: farmDistrict,
      selectedDistricts,
      selectedMarkets,
    });
    return sortComparisonRecords(filtered, sortMode);
  }, [
    records,
    selectedVariety,
    selectedGrade,
    selectedDate,
    districtScope,
    farmDistrict,
    selectedDistricts,
    selectedMarkets,
    sortMode,
  ]);

  const summary = useMemo(
    () => computeComparisonSummary(compatibleRecords),
    [compatibleRecords]
  );

  const quantityInKg = useMemo(
    () => computeQuantityInKg(quantityInput, quantityUnit),
    [quantityInput, quantityUnit]
  );

  const proceedsByKey = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeMarketProceeds>> = {};
    for (const r of compatibleRecords) {
      map[r.recordKey] = computeMarketProceeds({
        record: r,
        quantityInKg,
        expenses: expensesByKey[r.recordKey],
      });
    }
    return map;
  }, [compatibleRecords, quantityInKg, expensesByKey]);

  const proceedsDifference = useMemo(
    () => computeProceedsDifference(Object.values(proceedsByKey)),
    [proceedsByKey]
  );

  const selectedCropMeta = selectedCommodity
    ? getMarketCommodityMeta(selectedCommodity)
    : null;
  const selectedCropImg = selectedCommodity
    ? getMarketCommodityImage(selectedCommodity)
    : null;

  const activeCropNamesSet = useMemo(
    () => new Set(activeCrops.map((c) => c.cropName.toLowerCase())),
    [activeCrops]
  );

  const sheetCommodities = useMemo(() => {
    const q = cropSearch.trim();
    return commodities.filter((c) => {
      if (cropTab === 'my_crops') {
        const isMine =
          activeCropNamesSet.has(c.commodityKey) ||
          (c.cropId ? activeCropNamesSet.has(c.cropId.toLowerCase()) : false);
        if (!isMine) return false;
      } else if (cropTab !== 'all') {
        if (getMarketCommodityMeta(c.commodityKey, c.commodityTa).category !== cropTab) {
          return false;
        }
      }
      if (!q) return true;
      return matchesCommoditySearch(c.commodityKey, q, c.commodityTa);
    });
  }, [commodities, cropTab, cropSearch, activeCropNamesSet]);

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter((d) => d.district.toLowerCase().includes(q));
  }, [districts, districtSearch]);

  const districtScopeLabel = useMemo(() => {
    if (districtScope === 'my_district' && farmDistrict) {
      return isTamil ? `என் மாவட்டம்: ${farmDistrict}` : `My District: ${farmDistrict}`;
    }
    if (districtScope === 'selected_districts' && selectedDistricts.length > 0) {
      return selectedDistricts.length === 1
        ? selectedDistricts[0]
        : isTamil
        ? `${selectedDistricts.length} மாவட்டங்கள்`
        : `${selectedDistricts.length} Districts`;
    }
    return isTamil ? 'அனைத்து தமிழ்நாடு' : 'All Tamil Nadu';
  }, [districtScope, farmDistrict, selectedDistricts, isTamil]);

  const updateExpenseField = (
    recordKey: string,
    field: keyof MarketExpenseInputs,
    value: string
  ) => {
    setExpensesByKey((prev) => ({
      ...prev,
      [recordKey]: {
        transportCost: prev[recordKey]?.transportCost ?? '',
        loadingCost: prev[recordKey]?.loadingCost ?? '',
        commissionCost: prev[recordKey]?.commissionCost ?? '',
        otherCost: prev[recordKey]?.otherCost ?? '',
        [field]: value,
      },
    }));
  };

  const unitVerifiedForAll = compatibleRecords.length > 0 && isVerifiedComparableUnit(compatibleRecords[0]);
  const maxChartPrice = summary ? Math.max(summary.highestPrice, 1) : 1;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 3. Header and Photographic Hero */}
        <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Image source={HERO_COMPARE_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.95)',
              'rgba(255,255,255,0.78)',
              'rgba(255,255,255,0.16)',
            ]}
            start={{ x: 0, y: 0.3 }}
            end={{ x: 1, y: 0.65 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.90)', '#FFFFFF']}
            locations={[0.45, 0.85, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.heroTopRow}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>
            <View style={styles.heroTitleCol}>
              <Text style={[styles.heroTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                {isTamil ? 'ஸ்மார்ட் சந்தை ஒப்பீடு' : 'Smart Market Comparison'}
              </Text>
              <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                {isTamil
                  ? 'விலைகளை ஒப்பிட்டு சிறந்த விற்பனை முடிவு எடுங்கள்.'
                  : 'Compare prices. Make better selling decisions.'}
              </Text>
            </View>
          </View>

          <View style={styles.heroStatusRow}>
            <Text style={styles.heroStatusText}>
              {isTamil ? 'சந்தை தேதி' : 'Market Date'}:{' '}
              {formatShortDate(syncSnapshot.latestSourceMarketDate, isTamil)}
            </Text>
            <Text style={styles.heroStatusDot}>•</Text>
            <Text style={[styles.heroStatusText, { color: isOnline ? '#08752B' : '#825B0C' }]}>
              {isOnline
                ? isTamil
                  ? 'ஆஃப்லைன் தயார்'
                  : 'Offline Ready'
                : isTamil
                ? 'ஆஃப்லைன் சேமிப்பு'
                : 'Offline Mode'}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* 4. Full-Width Photographic Crop Selector */}
          <Pressable
            onPress={() => {
              setCropTab(activeCrops.length > 0 ? 'my_crops' : 'all');
              setCropModalVisible(true);
            }}
            style={styles.cropSelectorCard}
            accessibilityRole="button"
          >
            <View style={styles.cropSelectorThumbWrap}>
              {selectedCropImg ? (
                <Image source={selectedCropImg} style={styles.cropSelectorThumb} contentFit="cover" />
              ) : (
                <NeutralProduceThumb />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.cropSelectorLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'தேர்ந்தெடுத்த பயிர்' : 'Selected Crop'}
              </Text>
              <Text style={[styles.cropSelectorName, isTamil && styles.tamilBold]} numberOfLines={1}>
                {selectedCropMeta
                  ? isTamil
                    ? selectedCropMeta.displayNameTa
                    : selectedCropMeta.displayNameEn
                  : isTamil
                  ? 'ஒப்பிட ஒரு பயிரைத் தேர்ந்தெடுக்கவும்'
                  : 'Select a crop to compare'}
              </Text>
            </View>
            <View style={styles.changeCropPill}>
              <Text style={[styles.changeCropText, isTamil && styles.tamilBold]}>
                {isTamil ? 'மாற்று' : 'Change Crop'}
              </Text>
              <ChevronDownIcon size={14} color="#08752B" />
            </View>
          </Pressable>

          {/* 5. District & Market Selector + 6. Compact Filter Row */}
          {selectedCommodity ? (
            <>
              <View style={styles.controlsRow}>
                <Pressable
                  onPress={() => setDistrictModalVisible(true)}
                  style={styles.districtBtn}
                  accessibilityRole="button"
                >
                  <LocationPinIcon size={14} color="#08752B" />
                  <Text style={[styles.districtBtnText, isTamil && styles.tamilBold]} numberOfLines={1}>
                    {districtScopeLabel}
                    {selectedMarkets.length > 0 ? ` (${selectedMarkets.length})` : ''}
                  </Text>
                  <ChevronDownIcon size={13} color="#142A10" />
                </Pressable>

                <Pressable
                  onPress={() => setFilterModalVisible(true)}
                  style={styles.filterTriggerBtn}
                  accessibilityRole="button"
                >
                  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M4 6h16M7 12h10M10 18h4"
                      stroke="#164521"
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  </Svg>
                  <Text style={[styles.filterTriggerText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'வடிப்பான்' : 'Filters'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.compactFilterSummary}>
                <Text style={styles.compactFilterText} numberOfLines={1}>
                  {selectedVariety || 'Standard'} · {selectedGrade || 'Standard'} ·{' '}
                  {selectedDate ? formatShortDate(selectedDate, isTamil) : '—'}
                </Text>
              </View>
            </>
          ) : null}

          {/* 12. Compact Info Row */}
          <View style={styles.infoRow}>
            <Text style={[styles.infoRowText, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'ஒரே ரகம், தரம் மற்றும் தேதியில் உள்ள விலைகள் ஒப்பிடப்படுகின்றன.'
                : 'Comparing matching crop prices.'}
            </Text>
            <Pressable
              onPress={() => setInfoModalVisible(true)}
              style={styles.infoIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Comparison rules info"
            >
              <Text style={styles.infoIconText}>i</Text>
            </Pressable>
          </View>

          {!selectedCommodity ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிரைத் தேர்ந்தெடுக்கவும்' : 'Choose a Crop to Compare'}
              </Text>
              <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'உங்கள் பண்ணையில் செயலில் உள்ள பயிர்கள் இல்லை. சந்தை விலைகளை ஒப்பிட மேலே உள்ள பொத்தானை அழுத்தவும்.'
                  : 'No active crop was found on the selected farm. Tap Select a crop above to compare markets.'}
              </Text>
            </View>
          ) : loading ? (
            <ActivityIndicator size="large" color="#164521" style={{ marginTop: 28 }} />
          ) : compatibleRecords.length === 0 || !summary ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பொருந்தும் சந்தை பதிவுகள் இல்லை' : 'No Compatible Observations'}
              </Text>
              <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                {districtScopedRecords.length === 0 && districtScope !== 'all_tn'
                  ? isTamil
                    ? `${districtScopeLabel} பகுதியில் இந்தப் பயிருக்கான சந்தை பதிவுகள் இல்லை. பிற மாவட்டங்களில் தேடலாம்.`
                    : `No observations found for this crop in ${districtScopeLabel}. Try searching other Tamil Nadu districts.`
                  : isTamil
                  ? 'தேர்ந்தெடுத்த மாவட்டம், ரகம், தரம் அல்லது தேதியில் பதிவுகள் இல்லை. வடிப்பானை மாற்றி முயற்சிக்கவும்.'
                  : 'No matching observations found for the selected district, variety, grade, or date.'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                {districtScope !== 'all_tn' ? (
                  <Pressable
                    onPress={() => {
                      setDistrictScope('all_tn');
                      setSelectedMarkets([]);
                    }}
                    style={styles.changeFiltersBtn}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.changeFiltersBtnText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'பிற மாவட்டங்களில் தேடு' : 'Search Other Districts'}
                    </Text>
                  </Pressable>
                ) : null}
                {districtScopedRecords.length > 0 ? (
                  <Pressable
                    onPress={() => setFilterModalVisible(true)}
                    style={styles.changeFiltersBtn}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.changeFiltersBtnText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'வடிப்பான்களை மாற்று' : 'Change Filters'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : (
            <>
              {/* 7. Price Summary Cards */}
              <View style={styles.summaryRow}>
                <View style={[styles.summaryCard, styles.summaryCardHighlight]}>
                  <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'அதிகபட்ச விலை' : 'Highest'}
                  </Text>
                  <Text style={styles.summaryValueGreen}>
                    {formatMarketPriceWithUnit(summary.highestPrice, compatibleRecords[0], isTamil)}
                  </Text>
                </View>

                <View style={styles.summaryCard}>
                  <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'குறைந்தபட்ச விலை' : 'Lowest'}
                  </Text>
                  <Text style={styles.summaryValue}>
                    {formatMarketPriceWithUnit(summary.lowestPrice, compatibleRecords[0], isTamil)}
                  </Text>
                </View>

                <View style={styles.summaryCard}>
                  <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
                    {isTamil ? 'வேறுபாடு' : 'Difference'}
                  </Text>
                  <Text style={styles.summaryValue}>
                    {formatMarketPriceWithUnit(summary.priceDifference, compatibleRecords[0], isTamil)}
                  </Text>
                </View>
              </View>

              <Text style={styles.marketCountNote}>
                {isTamil
                  ? `${summary.marketCount} சந்தைகள் ஒப்பிடப்படுகின்றன · ${formatShortDate(
                      summary.arrivalDate,
                      isTamil
                    )}`
                  : `${summary.marketCount} ${
                      summary.marketCount === 1 ? 'market' : 'markets'
                    } compared · ${formatShortDate(summary.arrivalDate, isTamil)}`}
              </Text>

              {/* 8. Visual Price Comparison (Horizontal Bar Chart) */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சந்தை விலை ஒப்பீடு' : 'Visual Price Comparison'}
                  </Text>
                  <View style={styles.sortRow}>
                    {(
                      [
                        { id: 'high', en: 'High', ta: 'அதிகம்' },
                        { id: 'low', en: 'Low', ta: 'குறைவு' },
                        { id: 'market', en: 'A–Z', ta: 'பெயர்' },
                      ] as const
                    ).map((s) => (
                      <Pressable
                        key={`sort:${s.id}`}
                        onPress={() => setSortMode(s.id)}
                        style={[styles.sortPill, sortMode === s.id && styles.sortPillActive]}
                      >
                        <Text
                          style={[
                            styles.sortPillText,
                            sortMode === s.id && styles.sortPillTextActive,
                          ]}
                        >
                          {isTamil ? s.ta : s.en}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {compatibleRecords.map((r, idx) => {
                  const pct = Math.max(8, Math.round((r.modalPrice / maxChartPrice) * 100));
                  const barColor = idx === 0 && sortMode === 'high' ? '#08752B' : '#3C8A4E';
                  return (
                    <View key={`bar:${r.recordKey}`} style={styles.barRow}>
                      <View style={styles.barLabelRow}>
                        <Text style={styles.barMarketName} numberOfLines={1}>
                          {r.market} ({r.district})
                        </Text>
                        <Text style={styles.barPriceText}>
                          {formatMarketPriceWithUnit(r.modalPrice, r, isTamil)}
                        </Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${pct}%`, backgroundColor: barColor },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* 10. Estimate Your Selling Value */}
              <View style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'விற்பனை மதிப்பு மதிப்பீடு' : 'Estimate Your Selling Value'}
                </Text>

                {!unitVerifiedForAll ? (
                  <View style={styles.unverifiedNotice}>
                    <Text style={[styles.unverifiedNoticeText, isTamil && styles.tamilBody]}>
                      {isTamil
                        ? 'இந்தப் பயிரின் விலை அலகு சரிபார்க்கப்படாததால், விற்பனை மதிப்பு கணக்கீடு முடக்கப்பட்டுள்ளது.'
                        : 'Selling value calculation is disabled because source price units for this commodity are not yet verified.'}
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.calcInputRow}>
                      <TextInput
                        value={quantityInput}
                        onChangeText={setQuantityInput}
                        keyboardType="decimal-pad"
                        placeholder={isTamil ? 'அளவை உள்ளிடவும்' : 'Enter quantity'}
                        placeholderTextColor="#7A8778"
                        style={styles.calcInput}
                      />
                      <View style={styles.unitToggleGroup}>
                        {(['kg', 'quintal'] as const).map((u) => {
                          const active = quantityUnit === u;
                          return (
                            <Pressable
                              key={`qu:${u}`}
                              onPress={() => setQuantityUnit(u)}
                              style={[styles.unitToggleBtn, active && styles.unitToggleBtnActive]}
                            >
                              <Text
                                style={[
                                  styles.unitToggleText,
                                  active && styles.unitToggleTextActive,
                                ]}
                              >
                                {u === 'kg'
                                  ? isTamil
                                    ? 'கிலோ'
                                    : 'kg'
                                  : isTamil
                                  ? 'குவிண்டால்'
                                  : 'Quintal'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {quantityInKg !== null ? (
                      <View style={styles.calcSummaryStrip}>
                        <Text style={styles.calcSummaryText}>
                          {isTamil ? 'மொத்த அளவு' : 'Quantity'}: {quantityInKg.toLocaleString('en-IN')}{' '}
                          {isTamil ? 'கிலோ' : 'kg'}
                          {proceedsDifference !== null
                            ? `  ·  ${
                                isTamil ? 'சந்தை வேறுபாடு' : 'Est. Difference'
                              }: ${formatRupeeAmount(proceedsDifference)}`
                            : ''}
                        </Text>
                      </View>
                    ) : null}
                  </>
                )}

                <Text style={[styles.estimateDisclaimer, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? 'இது மதிப்பீடு மட்டுமே; உத்தரவாதமான விற்பனை விலை அல்ல.'
                    : 'Estimates only, based on reported modal prices. Not guaranteed selling prices.'}
                </Text>
              </View>

              {/* 9. Market Comparison Cards + 11. Optional Selling Costs */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சந்தை வாரியான விவரம்' : 'Market Breakdown'}
                  </Text>
                  <Pressable
                    onPress={() => router.push('/market/selling-assistant' as any)}
                    style={styles.assistantLinkBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.assistantLinkText}>
                      {isTamil ? 'விற்பனை உதவி →' : 'Open Selling Assistant →'}
                    </Text>
                  </Pressable>
                </View>

                {compatibleRecords.map((r) => {
                  const isHighest =
                    !summary.allEqual && r.modalPrice === summary.highestPrice;
                  const isExpanded = expandedKey === r.recordKey;
                  const isCostExpanded = expenseExpandedKey === r.recordKey;
                  const proceeds = proceedsByKey[r.recordKey];
                  const exp = expensesByKey[r.recordKey] || {
                    transportCost: '',
                    loadingCost: '',
                    commissionCost: '',
                    otherCost: '',
                  };

                  return (
                    <View key={`card:${r.recordKey}`} style={styles.marketCard}>
                      <Pressable
                        onPress={() => setExpandedKey(isExpanded ? null : r.recordKey)}
                        style={styles.marketCardTop}
                        accessibilityRole="button"
                      >
                        <MarketBuildingIcon />
                        <View style={styles.marketCardMid}>
                          <View style={styles.marketNameRow}>
                            <Text style={styles.marketCardName}>{r.market}</Text>
                            {isHighest ? (
                              <View style={styles.highestPill}>
                                <Text style={styles.highestPillText}>
                                  {isTamil ? 'அதிகபட்சம்' : 'Highest Reported'}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.marketCardMeta}>
                            {r.district} · {r.variety || 'Standard'} ·{' '}
                            {formatShortDate(r.arrivalDate, isTamil)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.marketCardPrice}>
                            {formatRupeeAmount(r.modalPrice, { isKg: isVerifiedKgUnit(r) })}
                            {isVerifiedKgUnit(r) ? (
                              <Text style={styles.marketCardPriceUnit}>
                                {getUnitSuffix(r, isTamil)}
                              </Text>
                            ) : null}
                          </Text>
                          {!isVerifiedKgUnit(r) ? (
                            <Text style={styles.unverifiedTag}>{getUnitLabel(r, isTamil)}</Text>
                          ) : null}
                        </View>
                      </Pressable>

                      {isExpanded ? (
                        <View style={styles.minMaxExpanded}>
                          <Text style={styles.minMaxExpandedText}>
                            {isTamil ? 'குறைந்தபட்சம்' : 'Min'}:{' '}
                            {formatMarketPriceWithUnit(r.minPrice, r, isTamil)}
                            {'  ·  '}
                            {isTamil ? 'அதிகபட்சம்' : 'Max'}:{' '}
                            {formatMarketPriceWithUnit(r.maxPrice, r, isTamil)}
                          </Text>
                        </View>
                      ) : null}

                      {/* Proceeds & Optional Selling Costs */}
                      {proceeds?.enabled && proceeds.grossProceeds !== null ? (
                        <View style={styles.proceedsBox}>
                          <View style={styles.proceedsRow}>
                            <Text style={styles.proceedsLabel}>
                              {isTamil ? 'மதிப்பிடப்பட்ட மொத்த வருவாய்' : 'Est. Gross Proceeds'}
                            </Text>
                            <Text style={styles.proceedsVal}>
                              {formatRupeeAmount(proceeds.grossProceeds)}
                            </Text>
                          </View>

                          {proceeds.hasAnyCostEntered && proceeds.netProceeds !== null ? (
                            <View style={styles.proceedsRow}>
                              <Text style={styles.proceedsLabel}>
                                {isTamil ? 'மதிப்பிடப்பட்ட நிகர வருவாய்' : 'Est. Net Proceeds'}
                              </Text>
                              <Text style={styles.netProceedsVal}>
                                {formatRupeeAmount(proceeds.netProceeds)}
                              </Text>
                            </View>
                          ) : null}

                          <Pressable
                            onPress={() =>
                              setExpenseExpandedKey(isCostExpanded ? null : r.recordKey)
                            }
                            style={styles.costToggleBtn}
                          >
                            <Text style={styles.costToggleText}>
                              {isCostExpanded
                                ? isTamil
                                  ? 'விற்பனை செலவுகளை மறை ▲'
                                  : 'Hide Selling Costs ▲'
                                : isTamil
                                ? '+ விற்பனை செலவுகளைக் கணக்கிடு'
                                : '+ Estimate Selling Costs'}
                            </Text>
                          </Pressable>

                          {isCostExpanded ? (
                            <View style={styles.costGrid}>
                              {(
                                [
                                  {
                                    key: 'transportCost',
                                    en: 'Transport (₹)',
                                    ta: 'போக்குவரத்து (₹)',
                                  },
                                  {
                                    key: 'loadingCost',
                                    en: 'Loading/Unloading (₹)',
                                    ta: 'ஏற்று/இறக்கு (₹)',
                                  },
                                  {
                                    key: 'commissionCost',
                                    en: 'Commission (₹)',
                                    ta: 'கமிஷன் (₹)',
                                  },
                                  { key: 'otherCost', en: 'Other (₹)', ta: 'பிற செலவு (₹)' },
                                ] as const
                              ).map((f) => (
                                <View key={f.key} style={styles.costField}>
                                  <Text style={styles.costLabel}>{isTamil ? f.ta : f.en}</Text>
                                  <TextInput
                                    value={exp[f.key]}
                                    onChangeText={(val) =>
                                      updateExpenseField(r.recordKey, f.key, val)
                                    }
                                    keyboardType="decimal-pad"
                                    placeholder="0"
                                    placeholderTextColor="#9AA698"
                                    style={styles.costInput}
                                  />
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Crop Selection Bottom Sheet */}
      <Modal
        visible={cropModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCropModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCropModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிரைத் தேர்ந்தெடுக்கவும்' : 'Select Crop'}
              </Text>
              <Pressable onPress={() => setCropModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalSearchBox}>
              <TextInput
                value={cropSearch}
                onChangeText={setCropSearch}
                placeholder={isTamil ? 'பயிரைத் தேடுங்கள்...' : 'Search crop...'}
                placeholderTextColor="#7A8778"
                style={styles.modalSearchInput}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sheetTabRow}
            >
              {[
                { id: 'my_crops' as const, en: 'My Crops', ta: 'என் பயிர்கள்' },
                ...MARKET_CATEGORIES.filter((c) => c.id !== 'all'),
                { id: 'all' as const, en: 'All Crops', ta: 'அனைத்தும்' },
              ].map((t) => {
                const active = cropTab === t.id;
                return (
                  <Pressable
                    key={`ctab:${t.id}`}
                    onPress={() => setCropTab(t.id)}
                    style={[styles.fChip, active && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, active && styles.fChipTextActive]}>
                      {isTamil ? t.ta : t.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {sheetCommodities.length === 0 ? (
                <Text style={styles.sheetEmpty}>
                  {isTamil ? 'பொருந்தும் பயிர்கள் இல்லை.' : 'No matching crops in this category.'}
                </Text>
              ) : (
                sheetCommodities.map((c) => {
                  const meta = getMarketCommodityMeta(c.commodityKey, c.commodityTa);
                  const img = getMarketCommodityImage(c.commodityKey);
                  const active = selectedCommodity === c.commodity;
                  return (
                    <Pressable
                      key={`sc:${c.commodityKey}`}
                      onPress={() => {
                        setSelectedCommodity(c.commodity);
                        setCropModalVisible(false);
                      }}
                      style={[styles.cropOptionRow, active && styles.districtOptionActive]}
                    >
                      <View style={styles.cropOptionImgWrap}>
                        {img ? (
                          <Image source={img} style={styles.cropOptionImg} contentFit="cover" />
                        ) : (
                          <NeutralProduceThumb />
                        )}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.districtOptionText}>
                          {isTamil ? meta.displayNameTa : meta.displayNameEn}
                        </Text>
                        <Text style={styles.districtMeta}>
                          {c.marketCount} {isTamil ? 'சந்தைகள்' : 'markets'}
                        </Text>
                      </View>
                      <ChevronRightIcon size={15} color="#536052" />
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* District & Market Selection Bottom Sheet */}
      <Modal
        visible={districtModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDistrictModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setDistrictModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'மாவட்டம் & சந்தைகள்' : 'Districts & Markets'}
              </Text>
              <Pressable onPress={() => setDistrictModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.chipRow}>
              {(
                [
                  ...(farmDistrict
                    ? [{ id: 'my_district' as const, en: `My District (${farmDistrict})`, ta: `என் மாவட்டம்` }]
                    : []),
                  { id: 'selected_districts' as const, en: 'Selected Districts', ta: 'தேர்ந்தெடுத்தவை' },
                  { id: 'all_tn' as const, en: 'All Tamil Nadu', ta: 'அனைத்து தமிழ்நாடு' },
                ]
              ).map((m) => (
                <Pressable
                  key={`scope:${m.id}`}
                  onPress={() => {
                    setDistrictScope(m.id);
                    setSelectedMarkets([]);
                  }}
                  style={[styles.fChip, districtScope === m.id && styles.fChipActive]}
                >
                  <Text
                    style={[styles.fChipText, districtScope === m.id && styles.fChipTextActive]}
                  >
                    {isTamil ? m.ta : m.en}
                  </Text>
                </Pressable>
              ))}
            </View>

            {districtScope === 'selected_districts' ? (
              <>
                <View style={[styles.modalSearchBox, { marginTop: 10 }]}>
                  <TextInput
                    value={districtSearch}
                    onChangeText={setDistrictSearch}
                    placeholder={isTamil ? 'மாவட்டத்தைத் தேடு...' : 'Search district...'}
                    placeholderTextColor="#7A8778"
                    style={styles.modalSearchInput}
                  />
                </View>
                <ScrollView style={{ maxHeight: 200 }} showsVerticalScrollIndicator={false}>
                  {filteredDistricts.map((d) => {
                    const checked = selectedDistricts.includes(d.district);
                    return (
                      <Pressable
                        key={`sd:${d.districtKey}`}
                        onPress={() => {
                          setSelectedDistricts((prev) =>
                            prev.includes(d.district)
                              ? prev.filter((x) => x !== d.district)
                              : [...prev, d.district]
                          );
                          setSelectedMarkets([]);
                        }}
                        style={[styles.districtOption, checked && styles.districtOptionActive]}
                      >
                        <Text style={styles.districtOptionText}>{d.district}</Text>
                        <Text style={styles.districtMeta}>{checked ? '✓' : ''}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            {availableMarketsInScope.length > 0 ? (
              <>
                <Text style={styles.filterGroupLabel}>
                  {isTamil ? 'குறிப்பிட்ட சந்தைகள் (விருப்பம்)' : 'Specific Markets (Optional)'}
                </Text>
                <ScrollView style={{ maxHeight: 160 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.chipRow}>
                    <Pressable
                      onPress={() => setSelectedMarkets([])}
                      style={[styles.fChip, selectedMarkets.length === 0 && styles.fChipActive]}
                    >
                      <Text
                        style={[
                          styles.fChipText,
                          selectedMarkets.length === 0 && styles.fChipTextActive,
                        ]}
                      >
                        {isTamil ? 'அனைத்து சந்தைகள்' : 'All Markets'}
                      </Text>
                    </Pressable>
                    {availableMarketsInScope.map((m) => {
                      const active = selectedMarkets.includes(m);
                      return (
                        <Pressable
                          key={`sm:${m}`}
                          onPress={() =>
                            setSelectedMarkets((prev) =>
                              prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                            )
                          }
                          style={[styles.fChip, active && styles.fChipActive]}
                        >
                          <Text style={[styles.fChipText, active && styles.fChipTextActive]}>
                            {m}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </>
            ) : null}

            <Pressable
              onPress={() => setDistrictModalVisible(false)}
              style={[styles.applyBtn, { marginTop: 14, flex: 0 }]}
            >
              <Text style={styles.applyBtnText}>{isTamil ? 'முடிந்தது' : 'Done'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Advanced Filters Bottom Sheet */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'ஒப்பீட்டு வடிப்பான்கள்' : 'Comparison Filters'}
              </Text>
              <Pressable onPress={() => setFilterModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.filterGroupLabel}>{isTamil ? 'ரகம்' : 'Variety'}</Text>
              <View style={styles.chipRow}>
                {varieties.map((v) => (
                  <Pressable
                    key={`cv:${v || 'std'}`}
                    onPress={() => setSelectedVariety(v)}
                    style={[styles.fChip, selectedVariety === v && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, selectedVariety === v && styles.fChipTextActive]}>
                      {v || 'Standard'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>{isTamil ? 'தரம்' : 'Grade'}</Text>
              <View style={styles.chipRow}>
                {grades.map((g) => (
                  <Pressable
                    key={`cg:${g || 'std'}`}
                    onPress={() => setSelectedGrade(g)}
                    style={[styles.fChip, selectedGrade === g && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, selectedGrade === g && styles.fChipTextActive]}>
                      {g || 'Standard'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>{isTamil ? 'சந்தை தேதி' : 'Observation Date'}</Text>
              <View style={styles.chipRow}>
                {dates.map((dt) => (
                  <Pressable
                    key={`cd:${dt}`}
                    onPress={() => setSelectedDate(dt)}
                    style={[styles.fChip, selectedDate === dt && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, selectedDate === dt && styles.fChipTextActive]}>
                      {dt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Pressable
              onPress={() => setFilterModalVisible(false)}
              style={[styles.applyBtn, { marginTop: 14, flex: 0 }]}
            >
              <Text style={styles.applyBtnText}>{isTamil ? 'பயன்படுத்து' : 'Apply Filters'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Info Modal */}
      <Modal
        visible={infoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModalVisible(false)}
      >
        <Pressable style={styles.centerModalBackdrop} onPress={() => setInfoModalVisible(false)}>
          <Pressable style={styles.infoModalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'ஒப்பீட்டு விதிகள்' : 'How Comparison Works'}
            </Text>
            <Text style={[styles.infoModalBody, isTamil && styles.tamilBody]}>
              {isTamil
                ? '• ஒரே ரகம், தரம் மற்றும் சந்தை தேதியில் உள்ள பதிவுகள் மட்டுமே ஒப்பிடப்படுகின்றன.\n• சரிபார்க்கப்பட்ட குவிண்டால் விலைகள் (₹/கிலோ) மட்டுமே வருவாய் மதிப்பீட்டிற்குப் பயன்படுத்தப்படுகின்றன.\n• வருவாய் மதிப்பீடுகள் உத்தரவாதமான விற்பனை விலைகள் அல்ல; தூரம் அல்லது எரிபொருள் செலவுகள் தானாகக் கணக்கிடப்படாது.'
                : '• Only observations with matching variety, grade, price unit, and observation date are compared.\n• Verified prices are converted from AGMARKNET ₹/Quintal to ₹/kg.\n• Proceeds are estimates based on reported modal prices, not guaranteed selling prices. No travel distances are fabricated.'}
            </Text>
            <Pressable
              onPress={() => setInfoModalVisible(false)}
              style={[styles.applyBtn, { marginTop: 10, flex: 0 }]}
            >
              <Text style={styles.applyBtnText}>{isTamil ? 'சரி' : 'Got it'}</Text>
            </Pressable>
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
    height: 152,
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    paddingBottom: 22,
  },
  heroBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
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
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#3E4C3D', marginTop: 1 },
  heroStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroStatusText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#3E4C3D' },
  heroStatusDot: { fontSize: 11, color: '#6E7C6D' },
  body: { paddingHorizontal: 16, gap: 12, marginTop: -12 },
  cropSelectorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 10,
    gap: 12,
    shadowColor: '#142A10',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cropSelectorThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cropSelectorThumb: { width: '100%', height: '100%' },
  cropSelectorLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  cropSelectorName: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#142A10' },
  changeCropPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
  },
  changeCropText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  controlsRow: { flexDirection: 'row', gap: 8 },
  districtBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
  },
  districtBtnText: { flex: 1, fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  filterTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#F6FAF3',
  },
  filterTriggerText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  compactFilterSummary: {
    backgroundColor: '#FAFDF9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E9F0E6',
  },
  compactFilterText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  infoRowText: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  infoIconBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoIconText: { fontFamily: 'Sora_700Bold', fontSize: 12, color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center' },
  changeFiltersBtn: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#164521',
    justifyContent: 'center',
    marginTop: 4,
  },
  changeFiltersBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    gap: 3,
  },
  summaryCardHighlight: {
    backgroundColor: '#EDF6E5',
    borderColor: '#C5DFBA',
  },
  summaryLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#536052' },
  summaryValueGreen: { fontFamily: 'Sora_800ExtraBold', fontSize: 14.5, color: '#08752B' },
  summaryValue: { fontFamily: 'Sora_800ExtraBold', fontSize: 14.5, color: '#142A10' },
  marketCountNote: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 14,
    gap: 10,
  },
  sectionBlock: { gap: 10 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  sortRow: { flexDirection: 'row', gap: 4 },
  sortPill: {
    minHeight: 28,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  sortPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  sortPillText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#142A10' },
  sortPillTextActive: { color: '#FFFFFF' },
  barRow: { gap: 4 },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  barMarketName: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  barPriceText: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#08752B' },
  barTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EEF4EB',
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 5 },
  unverifiedNotice: {
    backgroundColor: '#FEF4DC',
    borderRadius: 10,
    padding: 10,
  },
  unverifiedNoticeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#825B0C' },
  calcInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  calcInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  unitToggleGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    overflow: 'hidden',
  },
  unitToggleBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  unitToggleBtnActive: { backgroundColor: '#164521' },
  unitToggleText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  unitToggleTextActive: { color: '#FFFFFF' },
  calcSummaryStrip: {
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  calcSummaryText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  estimateDisclaimer: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#6E7C6D' },
  assistantLinkBtn: { paddingVertical: 4 },
  assistantLinkText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  marketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 12,
    gap: 8,
  },
  marketCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68 },
  marketIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketCardMid: { flex: 1, minWidth: 0, gap: 3 },
  marketNameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  marketCardName: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10', flexShrink: 1 },
  highestPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  highestPillText: { fontFamily: 'Manrope_700Bold', fontSize: 10, color: '#08752B' },
  marketCardMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  marketCardPrice: { fontFamily: 'Sora_800ExtraBold', fontSize: 17, color: '#08752B' },
  marketCardPriceUnit: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  unverifiedTag: { fontFamily: 'Manrope_500Medium', fontSize: 10.5, color: '#825B0C' },
  minMaxExpanded: {
    backgroundColor: '#FAFDF9',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  minMaxExpandedText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  proceedsBox: {
    borderTopWidth: 1,
    borderTopColor: '#EEF3EB',
    paddingTop: 8,
    gap: 6,
  },
  proceedsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  proceedsLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#536052' },
  proceedsVal: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  netProceedsVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 15, color: '#08752B' },
  costToggleBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  costToggleText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  costGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  costField: { width: '48%', gap: 3 },
  costLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  costInput: {
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#142A10',
  },
  neutralThumb: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF6E5',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,42,16,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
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
    marginBottom: 8,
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
    minHeight: 44,
    justifyContent: 'center',
    marginBottom: 8,
  },
  modalSearchInput: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#142A10' },
  sheetTabRow: { gap: 6, paddingBottom: 8 },
  modalList: { maxHeight: 340 },
  sheetEmpty: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#6E7C6D',
    textAlign: 'center',
    paddingVertical: 20,
  },
  cropOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EFE5',
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
  },
  cropOptionImgWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  cropOptionImg: { width: '100%', height: '100%' },
  districtOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EFE5',
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
  },
  districtOptionActive: { backgroundColor: '#EDF6E5', borderColor: '#08752B' },
  districtOptionText: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#142A10' },
  districtMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  filterGroupLabel: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12.5,
    color: '#142A10',
    marginTop: 10,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  fChipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  fChipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  fChipTextActive: { color: '#FFFFFF' },
  applyBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  applyBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,42,16,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  infoModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  infoModalBody: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 20, color: '#3E4C3D' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
