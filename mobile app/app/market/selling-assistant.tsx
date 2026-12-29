import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { ChevronDownIcon, LocationPinIcon } from '../../components/home/HomeIcons';
import { ChevronRightIcon } from '../../components/my-farm/MyFarmIcons';
import { useFarm } from '../../context/FarmContext';
import {
  filterSupportedCommodities,
  getMarketCommodityImage,
  getMarketCommodityMeta,
  isSupportedMarketCommodity,
} from '../../data/marketCommodityRegistry';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useMarketSync } from '../../hooks/useMarketSync';
import { fetchCultivations, type CultivationCycle } from '../../services/farmModulesService';
import {
  getLocalMarketCommodities,
  queryLocalMarketPrices,
} from '../../services/market/marketDb';
import {
  computeComparisonSummary,
  computeMarketProceeds,
  computeQuantityInKg,
  filterCompatibleObservations,
  type QuantityInputUnit,
} from '../../utils/marketComparisonEngine';
import {
  formatMarketPriceWithUnit,
  formatRupeeAmount,
  getUnitLabel,
  getUnitSuffix,
  isVerifiedKgUnit,
} from '../../utils/marketPriceFormat';
import type { MarketCommoditySummary, MarketPriceRecord } from '../../types/market';

const HERO_SELLING_BG = require('../../assets/images/market/compare-prices.webp');
const IMG_MARKET_THUMB = require('../../assets/images/market/selling/market-thumbnail.webp');
const IMG_SELLING_INCOME = require('../../assets/images/market/selling/selling-income.webp');

const QUICK_QUANTITIES_KG = [50, 100, 250, 500] as const;

function TruckIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M1 3h15v13H1V3Zm15 5h4l3 4v4h-7V8Z"
        stroke="#08752B"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={5.5} cy={18.5} r={2.2} stroke="#08752B" strokeWidth={1.8} />
      <Circle cx={18.5} cy={18.5} r={2.2} stroke="#08752B" strokeWidth={1.8} />
    </Svg>
  );
}

function CoinsIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={6} width={18} height={12} rx={2} stroke="#08752B" strokeWidth={1.8} />
      <Circle cx={12} cy={12} r={2.5} stroke="#08752B" strokeWidth={1.8} />
    </Svg>
  );
}

function CompareBarsIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20V10M10 20V4M16 20v-7M22 20v-4"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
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

export default function SellingAssistantScreen() {
  const router = useRouter();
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

  // Catalog & active crops
  const [commodities, setCommodities] = useState<MarketCommoditySummary[]>([]);
  const [activeCrops, setActiveCrops] = useState<CultivationCycle[]>([]);
  const [totalCachedRecords, setTotalCachedRecords] = useState(0);
  const [cropDefaultApplied, setCropDefaultApplied] = useState(false);

  // Selected crop & market observations
  const [selectedCommodity, setSelectedCommodity] = useState('');
  const [records, setRecords] = useState<MarketPriceRecord[]>([]);
  const [selectedRecordKey, setSelectedRecordKey] = useState<string>('');
  const [browseAllDistricts, setBrowseAllDistricts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [priceChangedNotice, setPriceChangedNotice] = useState<string | null>(null);
  const lastSelectedPriceRef = useRef<{ key: string; modalPrice: number } | null>(null);

  // Quantity & Expenses
  const [quantity, setQuantity] = useState('');
  const [quantityUnit, setQuantityUnit] = useState<QuantityInputUnit>('kg');
  const [transportCost, setTransportCost] = useState('');
  const [otherExpenses, setOtherExpenses] = useState('');
  const [showDetailedExpenses, setShowDetailedExpenses] = useState(false);
  const [loadingCost, setLoadingCost] = useState('');
  const [unloadingCost, setUnloadingCost] = useState('');
  const [labourCost, setLabourCost] = useState('');
  const [commissionCost, setCommissionCost] = useState('');
  const [noExpensesConfirmed, setNoExpensesConfirmed] = useState(false);

  // Modals
  const [cropModalVisible, setCropModalVisible] = useState(false);
  const [marketModalVisible, setMarketModalVisible] = useState(false);
  const [marketSearch, setMarketSearch] = useState('');
  const [expenseInfoVisible, setExpenseInfoVisible] = useState(false);

  const loadCatalogAndCrops = useCallback(async () => {
    const [summaryRes, commList] = await Promise.all([
      queryLocalMarketPrices({ limit: 1 }),
      getLocalMarketCommodities(),
    ]);
    setTotalCachedRecords(summaryRes.total);
    const supported = filterSupportedCommodities(commList);
    setCommodities(supported);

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

    if (!cropDefaultApplied && supported.length > 0) {
      if (active.length > 0) {
        const activeName = active[0].cropName.toLowerCase();
        const match = supported.find(
          (c) =>
            c.commodityKey === activeName ||
            c.cropId === activeName ||
            c.commodity.toLowerCase() === activeName
        );
        if (match) setSelectedCommodity(match.commodity);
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

  const loadRecordsForCrop = useCallback(async () => {
    if (!selectedCommodity) {
      setRecords([]);
      setSelectedRecordKey('');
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

      if (res.records.length === 0) {
        setSelectedRecordKey('');
        return;
      }

      // Preserve existing selectedRecordKey if still valid after sync; otherwise pick farm district first (not highest price!)
      const existing = res.records.find((r) => r.recordKey === selectedRecordKey);
      if (existing) {
        if (
          lastSelectedPriceRef.current &&
          lastSelectedPriceRef.current.key === existing.recordKey &&
          lastSelectedPriceRef.current.modalPrice !== existing.modalPrice
        ) {
          setPriceChangedNotice(
            isTamil
              ? `ஒத்திசைவிற்குப் பிறகு சந்தை விலை ₹${existing.modalPrice}/கிலோ எனப் புதுப்பிக்கப்பட்டது.`
              : `Market price updated to ₹${existing.modalPrice}/kg after sync.`
          );
        }
        lastSelectedPriceRef.current = {
          key: existing.recordKey,
          modalPrice: existing.modalPrice,
        };
      } else {
        const inFarmDistrict = farmDistrict
          ? res.records.filter((r) => r.district.toLowerCase() === farmDistrict.toLowerCase())
          : [];
        const sortedPool = [...(inFarmDistrict.length > 0 ? inFarmDistrict : res.records)].sort(
          (a, b) => a.market.localeCompare(b.market)
        );
        const initial = sortedPool[0];
        setSelectedRecordKey(initial.recordKey);
        setBrowseAllDistricts(inFarmDistrict.length === 0);
        lastSelectedPriceRef.current = {
          key: initial.recordKey,
          modalPrice: initial.modalPrice,
        };
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCommodity, farmDistrict, selectedRecordKey, isTamil]);

  useEffect(() => {
    loadRecordsForCrop();
  }, [loadRecordsForCrop]);

  useEffect(() => {
    if (syncSnapshot.lastSuccessfulSync) {
      loadRecordsForCrop();
    }
  }, [syncSnapshot.lastSuccessfulSync, loadRecordsForCrop]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.recordKey === selectedRecordKey) || null,
    [records, selectedRecordKey]
  );

  // Compatible observations for Price Overview Cards (same variety, grade, date, unit)
  const compatibleObservations = useMemo(() => {
    if (!selectedRecord) return [];
    return filterCompatibleObservations({
      records,
      variety: selectedRecord.variety,
      grade: selectedRecord.grade,
      arrivalDate: selectedRecord.arrivalDate,
      districtScope: browseAllDistricts || !farmDistrict ? 'all_tn' : 'my_district',
      myDistrict: farmDistrict,
    });
  }, [records, selectedRecord, browseAllDistricts, farmDistrict]);

  const priceSummary = useMemo(
    () => computeComparisonSummary(compatibleObservations),
    [compatibleObservations]
  );

  const marketSheetRecords = useMemo(() => {
    const scope =
      !browseAllDistricts && farmDistrict
        ? records.filter((r) => r.district.toLowerCase() === farmDistrict.toLowerCase())
        : records;
    const q = marketSearch.trim().toLowerCase();
    const filtered = q
      ? scope.filter(
          (r) =>
            r.market.toLowerCase().includes(q) ||
            r.district.toLowerCase().includes(q) ||
            r.variety.toLowerCase().includes(q)
        )
      : scope;
    return [...filtered].sort((a, b) => a.market.localeCompare(b.market));
  }, [records, browseAllDistricts, farmDistrict, marketSearch]);

  const isUnitVerified = isVerifiedKgUnit(selectedRecord);
  const quantityInKg = useMemo(
    () => computeQuantityInKg(quantity, quantityUnit),
    [quantity, quantityUnit]
  );

  const proceeds = useMemo(
    () =>
      computeMarketProceeds({
        record: selectedRecord,
        quantityInKg,
        noExpensesConfirmed,
        expenses: {
          transportCost,
          loadingCost: showDetailedExpenses ? loadingCost : '',
          unloadingCost: showDetailedExpenses ? unloadingCost : '',
          labourCost: showDetailedExpenses ? labourCost : '',
          commissionCost: showDetailedExpenses ? commissionCost : '',
          otherCost: otherExpenses,
        },
      }),
    [
      selectedRecord,
      quantityInKg,
      noExpensesConfirmed,
      transportCost,
      showDetailedExpenses,
      loadingCost,
      unloadingCost,
      labourCost,
      commissionCost,
      otherExpenses,
    ]
  );

  const isSelectedCropActive = useMemo(
    () =>
      activeCrops.some(
        (c) =>
          c.cropName.toLowerCase() === selectedCommodity.toLowerCase() ||
          getMarketCommodityMeta(selectedCommodity).displayNameEn.toLowerCase() ===
            c.cropName.toLowerCase()
      ),
    [activeCrops, selectedCommodity]
  );

  const selectedCropMeta = selectedCommodity
    ? getMarketCommodityMeta(selectedCommodity)
    : null;
  const selectedCropImg = selectedCommodity
    ? getMarketCommodityImage(selectedCommodity)
    : null;

  const hasInvalidQtyInput = quantity.trim().length > 0 && quantityInKg === null;

  const handleSelectCrop = (commodityName: string) => {
    setSelectedCommodity(commodityName);
    setSelectedRecordKey('');
    setPriceChangedNotice(null);
    setCropModalVisible(false);
  };

  const handleSelectNoExpenses = () => {
    const next = !noExpensesConfirmed;
    setNoExpensesConfirmed(next);
    if (next) {
      setTransportCost('');
      setOtherExpenses('');
      setLoadingCost('');
      setUnloadingCost('');
      setLabourCost('');
      setCommissionCost('');
    }
  };

  const handleOpenCompare = () => {
    const qs: string[] = [];
    if (selectedCommodity) qs.push(`commodity=${encodeURIComponent(selectedCommodity)}`);
    if (selectedRecord?.variety) qs.push(`variety=${encodeURIComponent(selectedRecord.variety)}`);
    if (selectedRecord?.grade) qs.push(`grade=${encodeURIComponent(selectedRecord.grade)}`);
    if (selectedRecord?.arrivalDate) qs.push(`date=${encodeURIComponent(selectedRecord.arrivalDate)}`);
    if (quantity.trim() && quantityInKg !== null) {
      qs.push(`quantity=${encodeURIComponent(quantity.trim())}`);
      qs.push(`unit=${encodeURIComponent(quantityUnit)}`);
    }
    router.push(`/market/compare${qs.length > 0 ? `?${qs.join('&')}` : ''}` as any);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 3. Photographic Hero */}
        <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Image source={HERO_SELLING_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.96)',
              'rgba(255,255,255,0.82)',
              'rgba(255,255,255,0.18)',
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
                {isTamil ? 'விற்பனை உதவி' : 'Selling Assistant'}
              </Text>
              <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={2}>
                {isTamil
                  ? 'விற்பனைக்கு முன் எதிர்பார்க்கும் வருவாயை அறியுங்கள்.'
                  : 'Know your expected income before selling.'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* 4. Market Information Card */}
          <View style={styles.infoStatusCard}>
            <View style={styles.infoStatusItem}>
              <Text style={[styles.infoStatusLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'சந்தை தேதி' : 'Market Date'}
              </Text>
              <Text style={styles.infoStatusVal}>
                {formatShortDate(
                  selectedRecord?.arrivalDate || syncSnapshot.latestSourceMarketDate,
                  isTamil
                )}
              </Text>
            </View>
            <View style={styles.infoStatusDivider} />
            <View style={styles.infoStatusItem}>
              <Text style={[styles.infoStatusLabel, isTamil && styles.tamilBody]}>
                {syncSnapshot.status === 'syncing' || syncSnapshot.status === 'checking'
                  ? isTamil
                    ? 'ஒத்திசைக்கிறது...'
                    : 'Syncing...'
                  : totalCachedRecords > 0
                  ? isTamil
                    ? 'ஆஃப்லைன் தயார்'
                    : 'Offline Ready'
                  : isTamil
                  ? 'சேமிப்பு இல்லை'
                  : 'No Cached Data'}
              </Text>
              <Text
                style={[
                  styles.infoStatusSub,
                  { color: totalCachedRecords > 0 ? '#08752B' : '#825B0C' },
                ]}
              >
                {totalCachedRecords > 0
                  ? isTamil
                    ? isOnline
                      ? 'சேமித்த தரவு தயார்'
                      : 'ஆஃப்லைன் தரவு'
                    : 'Using cached data'
                  : isTamil
                  ? 'இணையம் தேவை'
                  : 'Sync required'}
              </Text>
            </View>
          </View>

          {priceChangedNotice ? (
            <View style={styles.syncNoticeBanner}>
              <Text style={styles.syncNoticeText}>{priceChangedNotice}</Text>
            </View>
          ) : null}

          {/* 5. Select Crop */}
          <View style={styles.stepSection}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>1</Text>
              </View>
              <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயிரைத் தேர்வு செய்யவும்' : 'Select Crop'}
              </Text>
            </View>

            <Pressable
              onPress={() => setCropModalVisible(true)}
              style={styles.selectorCard}
              accessibilityRole="button"
            >
              <View style={styles.cropThumbWrap}>
                {selectedCropImg ? (
                  <Image source={selectedCropImg} style={styles.cropThumb} contentFit="cover" />
                ) : (
                  <View style={styles.cropThumbFallback} />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={[styles.selectorTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {selectedCropMeta
                    ? isTamil
                      ? selectedCropMeta.displayNameTa
                      : selectedCropMeta.displayNameEn
                    : isTamil
                    ? 'பயிரைத் தேர்ந்தெடுக்கவும்'
                    : 'Select a crop'}
                </Text>
                {isSelectedCropActive ? (
                  <Text style={styles.activeCropTag}>
                    {isTamil ? 'என் சாகுபடிப் பயிர்' : 'My Active Crop'}
                  </Text>
                ) : null}
              </View>
              <View style={styles.changePill}>
                <Text style={[styles.changePillText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'மாற்று' : 'Change Crop'}
                </Text>
                <ChevronDownIcon size={13} color="#08752B" />
              </View>
            </Pressable>
          </View>

          {/* 6. Choose Market */}
          {selectedCommodity ? (
            <View style={styles.stepSection}>
              <View style={styles.stepHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>2</Text>
                </View>
                <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'சந்தையைத் தேர்வு செய்யவும்' : 'Choose Market'}
                </Text>
              </View>

              {loading ? (
                <ActivityIndicator size="small" color="#164521" style={{ marginVertical: 14 }} />
              ) : !selectedRecord ? (
                <View style={styles.emptyCard}>
                  <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சந்தை பதிவுகள் இல்லை' : 'No Market Observations'}
                  </Text>
                  <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'இந்தப் பயிருக்கான சேமிக்கப்பட்ட சந்தை பதிவுகள் இல்லை.'
                      : 'No cached market observations found for this crop.'}
                  </Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => setMarketModalVisible(true)}
                  style={styles.marketCard}
                  accessibilityRole="button"
                >
                  <Image
                    source={IMG_MARKET_THUMB}
                    style={styles.marketThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={styles.marketName} numberOfLines={2}>
                      {selectedRecord.market}
                    </Text>
                    <View style={styles.marketMetaRow}>
                      <LocationPinIcon size={12} color="#08752B" />
                      <Text style={styles.marketMetaText} numberOfLines={1}>
                        {selectedRecord.district}, Tamil Nadu
                      </Text>
                    </View>
                    <Text style={styles.marketSubMeta} numberOfLines={1}>
                      {selectedRecord.variety || 'Standard'}
                      {selectedRecord.grade ? ` · ${selectedRecord.grade}` : ''} ·{' '}
                      {formatShortDate(selectedRecord.arrivalDate, isTamil)}
                    </Text>
                  </View>

                  <View style={styles.marketPriceCol}>
                    <Text style={styles.marketPriceLabel}>
                      {isTamil ? 'சந்தை விலை' : 'Market Price'}
                    </Text>
                    <Text style={styles.marketPriceVal}>
                      {formatRupeeAmount(selectedRecord.modalPrice, { isKg: isUnitVerified })}
                      {isUnitVerified ? (
                        <Text style={styles.marketPriceUnit}>
                          {getUnitSuffix(selectedRecord, isTamil)}
                        </Text>
                      ) : null}
                    </Text>
                    <View style={styles.verifiedTagPill}>
                      <Text style={styles.verifiedTagText}>
                        {isUnitVerified
                          ? isTamil
                            ? 'சரிபார்க்கப்பட்டது'
                            : 'Verified (₹/kg)'
                          : getUnitLabel(selectedRecord, isTamil)}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              )}

              {/* 7. Price Overview Cards */}
              {priceSummary ? (
                <View style={styles.overviewRow}>
                  <View style={[styles.overviewCard, styles.overviewCardGreen]}>
                    <Text style={[styles.overviewLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'அதிகபட்ச விலை' : 'Highest Price'}
                    </Text>
                    <Text style={styles.overviewValGreen}>
                      {formatMarketPriceWithUnit(
                        priceSummary.highestPrice,
                        selectedRecord,
                        isTamil
                      )}
                    </Text>
                  </View>
                  <View style={styles.overviewCard}>
                    <Text style={[styles.overviewLabel, isTamil && styles.tamilBody]}>
                      {isTamil ? 'குறைந்தபட்ச விலை' : 'Lowest Price'}
                    </Text>
                    <Text style={styles.overviewVal}>
                      {formatMarketPriceWithUnit(
                        priceSummary.lowestPrice,
                        selectedRecord,
                        isTamil
                      )}
                    </Text>
                  </View>
                  {priceSummary.marketCount >= 2 ? (
                    <View style={styles.overviewCard}>
                      <Text style={[styles.overviewLabel, isTamil && styles.tamilBody]}>
                        {isTamil ? 'வேறுபாடு' : 'Price Difference'}
                      </Text>
                      <Text style={styles.overviewVal}>
                        {formatMarketPriceWithUnit(
                          priceSummary.priceDifference,
                          selectedRecord,
                          isTamil
                        )}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          {!isUnitVerified && selectedRecord ? (
            <View style={styles.warningCard}>
              <Text style={[styles.warningTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'விலை அலகு சரிபார்க்கப்படவில்லை' : 'Price Unit Not Verified'}
              </Text>
              <Text style={[styles.warningBody, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'அதிகாரப்பூர்வ விலை அலகு சரிபார்க்கப்படும் வரை விற்பனைக் கணக்கீடு முடக்கப்பட்டுள்ளது.'
                  : 'Selling proceeds calculation is disabled until the official AGMARKNET price unit is verified.'}
              </Text>
            </View>
          ) : null}

          {/* 8. Selling Quantity */}
          <View style={styles.stepSection}>
            <View style={styles.stepHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>3</Text>
              </View>
              <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'விற்பனை அளவு' : 'Selling Quantity'}
              </Text>
            </View>

            <View style={styles.qtyRow}>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
                editable={isUnitVerified}
                placeholder="0"
                placeholderTextColor="#8B9889"
                style={[styles.qtyInput, !isUnitVerified && styles.inputDisabled]}
              />
              <View style={styles.unitToggle}>
                {(['kg', 'quintal'] as const).map((u) => {
                  const active = quantityUnit === u;
                  return (
                    <Pressable
                      key={`su:${u}`}
                      onPress={() => setQuantityUnit(u)}
                      disabled={!isUnitVerified}
                      style={[styles.unitBtn, active && styles.unitBtnActive]}
                    >
                      <Text style={[styles.unitBtnText, active && styles.unitBtnTextActive]}>
                        {u === 'kg'
                          ? isTamil
                            ? 'கிலோ (kg)'
                            : 'Kilogram (kg)'
                          : isTamil
                          ? 'குவிண்டால்'
                          : 'Quintal'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.quickQtyRow}>
              {QUICK_QUANTITIES_KG.map((kg) => {
                const displayVal = quantityUnit === 'quintal' ? String(kg / 100) : String(kg);
                const active = quantity.trim() === displayVal;
                return (
                  <Pressable
                    key={`qq:${kg}`}
                    onPress={() => setQuantity(displayVal)}
                    disabled={!isUnitVerified}
                    style={[styles.quickQtyPill, active && styles.quickQtyPillActive]}
                  >
                    <Text
                      style={[styles.quickQtyText, active && styles.quickQtyTextActive]}
                    >
                      {kg} {isTamil ? 'கிலோ' : 'kg'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {hasInvalidQtyInput ? (
              <Text style={styles.errorText}>
                {isTamil
                  ? 'சரியான நேர்மறை அளவை உள்ளிடவும்.'
                  : 'Please enter a valid positive quantity.'}
              </Text>
            ) : quantityUnit === 'quintal' && quantityInKg !== null ? (
              <Text style={styles.helperText}>
                = {quantityInKg.toLocaleString('en-IN')} {isTamil ? 'கிலோ' : 'kg'}
              </Text>
            ) : null}
          </View>

          {/* 9. Selling Expenses */}
          <View style={styles.stepSection}>
            <View style={styles.expenseHeaderRow}>
              <View style={styles.stepHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>4</Text>
                </View>
                <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'விற்பனைச் செலவுகள்' : 'Selling Expenses'}
                </Text>
                <Text style={styles.optionalTag}>
                  ({isTamil ? 'விருப்பம்' : 'Optional'})
                </Text>
              </View>
              <Pressable
                onPress={() => setExpenseInfoVisible(true)}
                style={styles.infoIconCircle}
                accessibilityRole="button"
              >
                <Text style={styles.infoIconText}>i</Text>
              </Pressable>
            </View>

            <View style={styles.expenseGrid}>
              <View style={styles.expenseCard}>
                <View style={styles.expenseTop}>
                  <TruckIcon />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.expenseTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'போக்குவரத்து செலவு' : 'Transportation Cost'}
                    </Text>
                    <Text style={styles.expenseSub} numberOfLines={1}>
                      {isTamil ? 'வாகனம் & எரிபொருள்' : 'Vehicle & fuel'}
                    </Text>
                  </View>
                </View>
                <View style={styles.expenseInputWrap}>
                  <Text style={styles.rupeePrefix}>₹</Text>
                  <TextInput
                    value={transportCost}
                    onChangeText={(v) => {
                      setNoExpensesConfirmed(false);
                      setTransportCost(v);
                    }}
                    keyboardType="decimal-pad"
                    editable={isUnitVerified}
                    placeholder="0"
                    placeholderTextColor="#9AA698"
                    style={styles.expenseInput}
                  />
                </View>
              </View>

              <View style={styles.expenseCard}>
                <View style={styles.expenseTop}>
                  <CoinsIcon />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.expenseTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'பிற விற்பனைச் செலவுகள்' : 'Other Expenses'}
                    </Text>
                    <Text style={styles.expenseSub} numberOfLines={1}>
                      {isTamil ? 'கூலி, கமிஷன் முதலியன' : 'Loading, labour, commission'}
                    </Text>
                  </View>
                </View>
                <View style={styles.expenseInputWrap}>
                  <Text style={styles.rupeePrefix}>₹</Text>
                  <TextInput
                    value={otherExpenses}
                    onChangeText={(v) => {
                      setNoExpensesConfirmed(false);
                      setOtherExpenses(v);
                    }}
                    keyboardType="decimal-pad"
                    editable={isUnitVerified}
                    placeholder="0"
                    placeholderTextColor="#9AA698"
                    style={styles.expenseInput}
                  />
                </View>
              </View>
            </View>

            <View style={styles.expenseActionsRow}>
              <Pressable
                onPress={handleSelectNoExpenses}
                style={[
                  styles.noExpenseBtn,
                  noExpensesConfirmed && styles.noExpenseBtnActive,
                ]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.noExpenseText,
                    noExpensesConfirmed && styles.noExpenseTextActive,
                  ]}
                >
                  {noExpensesConfirmed
                    ? isTamil
                      ? '✓ செலவுகள் இல்லை (₹0)'
                      : '✓ No Expenses (₹0)'
                    : isTamil
                    ? 'செலவுகள் இல்லை'
                    : 'No Expenses'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowDetailedExpenses((v) => !v)}
                style={styles.detailExpToggle}
              >
                <Text style={styles.detailExpToggleText}>
                  {showDetailedExpenses
                    ? isTamil
                      ? 'கூடுதல் விவரம் மறை ▲'
                      : 'Hide Details ▲'
                    : isTamil
                    ? '+ ஏற்று/இறக்கு, கமிஷன்'
                    : '+ Loading, Labour, Commission'}
                </Text>
              </Pressable>
            </View>

            {showDetailedExpenses ? (
              <View style={styles.detailExpGrid}>
                {(
                  [
                    {
                      val: loadingCost,
                      set: setLoadingCost,
                      en: 'Loading (₹)',
                      ta: 'ஏற்றுதல் (₹)',
                    },
                    {
                      val: unloadingCost,
                      set: setUnloadingCost,
                      en: 'Unloading (₹)',
                      ta: 'இறக்குதல் (₹)',
                    },
                    {
                      val: labourCost,
                      set: setLabourCost,
                      en: 'Labour (₹)',
                      ta: 'கூலி (₹)',
                    },
                    {
                      val: commissionCost,
                      set: setCommissionCost,
                      en: 'Commission (₹)',
                      ta: 'கமிஷன் (₹)',
                    },
                  ] as const
                ).map((item) => (
                  <View key={item.en} style={styles.detailExpField}>
                    <Text style={styles.detailExpLabel}>{isTamil ? item.ta : item.en}</Text>
                    <TextInput
                      value={item.val}
                      onChangeText={(v) => {
                        setNoExpensesConfirmed(false);
                        item.set(v);
                      }}
                      keyboardType="decimal-pad"
                      editable={isUnitVerified}
                      placeholder="0"
                      placeholderTextColor="#9AA698"
                      style={styles.detailExpInput}
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {/* 10. Estimated Selling Value — Main Result Card */}
          <LinearGradient
            colors={['#EDF6E5', '#F6FAF3', '#FFFFFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.resultCard}
          >
            <View style={styles.resultLeftCol}>
              <Image
                source={IMG_SELLING_INCOME}
                style={styles.incomeIllustration}
                contentFit="contain"
              />
            </View>

            <View style={styles.resultMidCol}>
              <Text style={[styles.resultLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'மொத்த விற்பனைத் தொகை' : 'Total Selling Value'}
              </Text>
              <Text style={styles.resultGrossVal}>
                {proceeds.grossProceeds !== null
                  ? formatRupeeAmount(proceeds.grossProceeds, { isKg: true })
                  : '—'}
              </Text>

              <Text style={[styles.resultNetLabel, isTamil && styles.tamilBody]}>
                {isTamil ? 'செலவு போக கிடைக்கும் தொகை' : 'Money After Expenses'}
              </Text>
              <View
                style={[
                  styles.netHighlightBox,
                  proceeds.netProceeds !== null && proceeds.netProceeds < 0
                    ? { backgroundColor: '#FDECEC' }
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.resultNetVal,
                    proceeds.netProceeds !== null && proceeds.netProceeds < 0
                      ? { color: '#C83D3D' }
                      : null,
                  ]}
                >
                  {proceeds.netProceeds !== null
                    ? formatRupeeAmount(proceeds.netProceeds, { isKg: true })
                    : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.resultRightCol}>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLbl}>
                  {isTamil ? 'மொத்த மதிப்பு' : 'Total Value'}
                </Text>
                <Text style={styles.breakdownVal}>
                  {proceeds.grossProceeds !== null
                    ? formatRupeeAmount(proceeds.grossProceeds, { isKg: true })
                    : '—'}
                </Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLbl}>
                  {isTamil ? 'மொத்த செலவு' : 'Total Expenses'}
                </Text>
                <Text style={styles.breakdownExpVal}>
                  {proceeds.hasAnyCostEntered && proceeds.totalSellingCosts !== null
                    ? formatRupeeAmount(proceeds.totalSellingCosts, { isKg: true })
                    : isTamil
                    ? 'தெரியவில்லை'
                    : 'Unknown'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {proceeds.grossProceeds !== null && !proceeds.hasAnyCostEntered ? (
            <Text style={styles.unknownCostHint}>
              {isTamil
                ? 'விற்பனைச் செலவுகளை உள்ளிடவும் அல்லது "செலவுகள் இல்லை" என்பதைத் தேர்ந்தெடுக்கவும்.'
                : 'Enter selling expenses above or tap "No Expenses" to calculate money after expenses.'}
            </Text>
          ) : null}

          {/* 11. Compare With Other Markets Banner */}
          <Pressable
            onPress={handleOpenCompare}
            style={({ pressed }) => [styles.compareBanner, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
          >
            <CompareBarsIcon />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.compareTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'மற்ற சந்தைகளுடன் ஒப்பிடு' : 'Compare With Other Markets'}
              </Text>
              <Text style={[styles.compareSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                {isTamil
                  ? 'விலைகள் மற்றும் மதிப்பிடப்பட்ட வருவாயைச் சரிபார்க்கவும்'
                  : 'Check prices and estimated earnings'}
              </Text>
            </View>
            <ChevronRightIcon size={18} color="#FFFFFF" />
          </Pressable>

          <Text style={[styles.disclaimer, isTamil && styles.tamilBody]}>
            {isTamil
              ? 'இது மதிப்பிடப்பட்ட தொகை மட்டுமே. உத்தரவாதமான விற்பனை விலை அல்லது மொத்தப் பண்ணை லாபம் அல்ல.'
              : 'Estimated proceeds only. Not a guaranteed selling price or total farm profit.'}
          </Text>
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
                {isTamil ? 'பயிரைத் தேர்வு செய்யவும்' : 'Select Crop'}
              </Text>
              <Pressable onPress={() => setCropModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {commodities.map((c) => {
                const meta = getMarketCommodityMeta(c.commodityKey, c.commodityTa);
                const img = getMarketCommodityImage(c.commodityKey);
                const active = selectedCommodity === c.commodity;
                return (
                  <Pressable
                    key={`sc:${c.commodityKey}`}
                    onPress={() => handleSelectCrop(c.commodity)}
                    style={[styles.sheetOptionRow, active && styles.sheetOptionRowActive]}
                  >
                    <View style={styles.sheetThumbWrap}>
                      {img ? (
                        <Image source={img} style={styles.sheetThumb} contentFit="cover" />
                      ) : null}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.sheetOptionTitle}>
                        {isTamil ? meta.displayNameTa : meta.displayNameEn}
                      </Text>
                      <Text style={styles.sheetOptionSub}>
                        {c.marketCount} {isTamil ? 'சந்தைகள்' : 'markets'}
                      </Text>
                    </View>
                    <ChevronRightIcon size={15} color="#536052" />
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Market Selection Bottom Sheet */}
      <Modal
        visible={marketModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMarketModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMarketModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'சந்தையைத் தேர்வு செய்யவும்' : 'Choose Market'}
              </Text>
              <Pressable onPress={() => setMarketModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalSearchBox}>
              <TextInput
                value={marketSearch}
                onChangeText={setMarketSearch}
                placeholder={isTamil ? 'சந்தை அல்லது மாவட்டம் தேடு...' : 'Search market or district...'}
                placeholderTextColor="#7A8778"
                style={styles.modalSearchInput}
              />
            </View>

            {farmDistrict ? (
              <View style={styles.scopeToggleRow}>
                <Pressable
                  onPress={() => setBrowseAllDistricts(false)}
                  style={[styles.scopePill, !browseAllDistricts && styles.scopePillActive]}
                >
                  <Text
                    style={[
                      styles.scopePillText,
                      !browseAllDistricts && styles.scopePillTextActive,
                    ]}
                  >
                    {farmDistrict}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setBrowseAllDistricts(true)}
                  style={[styles.scopePill, browseAllDistricts && styles.scopePillActive]}
                >
                  <Text
                    style={[
                      styles.scopePillText,
                      browseAllDistricts && styles.scopePillTextActive,
                    ]}
                  >
                    {isTamil ? 'அனைத்து தமிழ்நாடு' : 'All Tamil Nadu'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {marketSheetRecords.length === 0 ? (
                <Text style={styles.sheetEmpty}>
                  {isTamil ? 'பொருந்தும் சந்தைகள் இல்லை.' : 'No matching markets found.'}
                </Text>
              ) : (
                marketSheetRecords.map((r) => {
                  const active = selectedRecordKey === r.recordKey;
                  return (
                    <Pressable
                      key={`sm:${r.recordKey}`}
                      onPress={() => {
                        setSelectedRecordKey(r.recordKey);
                        lastSelectedPriceRef.current = {
                          key: r.recordKey,
                          modalPrice: r.modalPrice,
                        };
                        setPriceChangedNotice(null);
                        setMarketModalVisible(false);
                      }}
                      style={[styles.sheetOptionRow, active && styles.sheetOptionRowActive]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.sheetOptionTitle}>{r.market}</Text>
                        <Text style={styles.sheetOptionSub}>
                          {r.district} · {r.variety || 'Standard'} · {r.arrivalDate}
                        </Text>
                      </View>
                      <Text style={styles.sheetMarketPrice}>
                        {formatMarketPriceWithUnit(r.modalPrice, r, isTamil)}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Expense Info Modal */}
      <Modal
        visible={expenseInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setExpenseInfoVisible(false)}
      >
        <Pressable
          style={styles.centerModalBackdrop}
          onPress={() => setExpenseInfoVisible(false)}
        >
          <Pressable style={styles.infoModalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'விற்பனைச் செலவுகள் பற்றி' : 'About Selling Expenses'}
            </Text>
            <Text style={[styles.infoModalBody, isTamil && styles.tamilBody]}>
              {isTamil
                ? '• போக்குவரத்து, ஏற்று/இறக்கு, கூலி மற்றும் சந்தை கமிஷன் செலவுகளை உள்ளிடலாம்.\n• செலவுகள் தெரியாவிட்டால் காலியாக விடலாம்; செலவே இல்லை எனில் "செலவுகள் இல்லை" என்பதைத் தேர்ந்தெடுக்கவும்.\n• தானாக நிதிப் பதிவுகள் உருவாக்கப்படாது.'
                : '• Enter your own transport, loading/unloading, labour, or commission costs.\n• Leave blank if unknown, or tap "No Expenses" to confirm ₹0.\n• No distances or charges are invented, and no finance entries are created automatically.'}
            </Text>
            <Pressable
              onPress={() => setExpenseInfoVisible(false)}
              style={styles.modalOkBtn}
            >
              <Text style={styles.modalOkBtnText}>{isTamil ? 'சரி' : 'Got it'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { flexGrow: 1 },
  heroWrap: {
    height: 146,
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: 16,
    justifyContent: 'flex-start',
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
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#3E4C3D', marginTop: 1 },
  body: { paddingHorizontal: 16, gap: 12, marginTop: -14 },
  infoStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  infoStatusItem: { flex: 1, minWidth: 0 },
  infoStatusLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#536052' },
  infoStatusVal: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#142A10', marginTop: 1 },
  infoStatusSub: { fontFamily: 'Manrope_700Bold', fontSize: 12, marginTop: 1 },
  infoStatusDivider: { width: 1, height: 26, backgroundColor: '#E1E9DD' },
  syncNoticeBanner: {
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  syncNoticeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  stepSection: { gap: 8 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { fontFamily: 'Sora_700Bold', fontSize: 11.5, color: '#FFFFFF' },
  stepTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  optionalTag: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#6E7C6D' },
  selectorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    gap: 10,
  },
  cropThumbWrap: {
    width: 68,
    height: 50,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  cropThumb: { width: '100%', height: '100%' },
  cropThumbFallback: { width: '100%', height: '100%', backgroundColor: '#EDF6E5' },
  selectorTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#142A10' },
  activeCropTag: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#08752B' },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
  },
  changePillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  marketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    gap: 10,
  },
  marketThumb: {
    width: 68,
    height: 58,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
  },
  marketName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  marketMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  marketMetaText: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  marketSubMeta: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#6E7C6D' },
  marketPriceCol: { alignItems: 'flex-end', gap: 2 },
  marketPriceLabel: { fontFamily: 'Manrope_500Medium', fontSize: 10, color: '#536052' },
  marketPriceVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 16.5, color: '#08752B' },
  marketPriceUnit: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
  verifiedTagPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  verifiedTagText: { fontFamily: 'Manrope_700Bold', fontSize: 9.5, color: '#164521' },
  overviewRow: { flexDirection: 'row', gap: 8 },
  overviewCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 9,
    gap: 2,
  },
  overviewCardGreen: { backgroundColor: '#EDF6E5', borderColor: '#C5DFBA' },
  overviewLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 10.5, color: '#536052' },
  overviewValGreen: { fontFamily: 'Sora_800ExtraBold', fontSize: 13.5, color: '#08752B' },
  overviewVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 13.5, color: '#142A10' },
  warningCard: {
    backgroundColor: '#FEF4DC',
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  warningTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#825B0C' },
  warningBody: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#825B0C' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', textAlign: 'center' },
  qtyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  qtyInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  inputDisabled: { backgroundColor: '#F3F5F2', color: '#8D988C' },
  unitToggle: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    overflow: 'hidden',
  },
  unitBtn: {
    minHeight: 48,
    paddingHorizontal: 11,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  unitBtnActive: { backgroundColor: '#164521' },
  unitBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  unitBtnTextActive: { color: '#FFFFFF' },
  quickQtyRow: { flexDirection: 'row', gap: 8 },
  quickQtyPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickQtyPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  quickQtyText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  quickQtyTextActive: { color: '#FFFFFF' },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#C83D3D' },
  helperText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#08752B' },
  expenseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoIconText: { fontFamily: 'Sora_700Bold', fontSize: 12, color: '#164521' },
  expenseGrid: { flexDirection: 'row', gap: 8 },
  expenseCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    gap: 8,
  },
  expenseTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  expenseTitle: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  expenseSub: { fontFamily: 'Manrope_500Medium', fontSize: 10, color: '#6E7C6D' },
  expenseInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 10,
    minHeight: 42,
    gap: 4,
  },
  rupeePrefix: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#536052' },
  expenseInput: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#142A10',
    paddingVertical: 4,
  },
  expenseActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noExpenseBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  noExpenseBtnActive: { backgroundColor: '#EDF6E5', borderColor: '#08752B' },
  noExpenseText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#536052' },
  noExpenseTextActive: { color: '#08752B' },
  detailExpToggle: { paddingVertical: 6 },
  detailExpToggleText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  detailExpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detailExpField: { width: '48%', gap: 3 },
  detailExpLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  detailExpInput: {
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
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D6E8CE',
    padding: 12,
    gap: 10,
  },
  resultLeftCol: { width: 70, height: 86, justifyContent: 'center', alignItems: 'center' },
  incomeIllustration: { width: 68, height: 82 },
  resultMidCol: { flex: 1.2, minWidth: 0, gap: 2 },
  resultLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#536052' },
  resultGrossVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 18, color: '#142A10' },
  resultNetLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#536052',
    marginTop: 4,
  },
  netHighlightBox: {
    backgroundColor: '#E0F1D3',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  resultNetVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#08752B' },
  resultRightCol: {
    flex: 0.9,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 12,
    padding: 8,
    gap: 6,
  },
  breakdownRow: { gap: 1 },
  breakdownLbl: { fontFamily: 'Manrope_500Medium', fontSize: 10, color: '#536052' },
  breakdownVal: { fontFamily: 'Sora_700Bold', fontSize: 12, color: '#142A10' },
  breakdownExpVal: { fontFamily: 'Sora_700Bold', fontSize: 12, color: '#825B0C' },
  unknownCostHint: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    color: '#536052',
    textAlign: 'center',
  },
  compareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#164521',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
    minHeight: 58,
  },
  compareTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  compareSub: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#D7EAD0', marginTop: 1 },
  disclaimer: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#6E7C6D',
    textAlign: 'center',
    marginTop: 2,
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
    maxHeight: '80%',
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
  scopeToggleRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  scopePill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  scopePillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  scopePillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  scopePillTextActive: { color: '#FFFFFF' },
  modalList: { maxHeight: 350 },
  sheetEmpty: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#6E7C6D',
    textAlign: 'center',
    paddingVertical: 20,
  },
  sheetOptionRow: {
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
  sheetOptionRowActive: { backgroundColor: '#EDF6E5', borderColor: '#08752B' },
  sheetThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  sheetThumb: { width: '100%', height: '100%' },
  sheetOptionTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  sheetOptionSub: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  sheetMarketPrice: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#08752B' },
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
  modalOkBtn: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOkBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
