import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { LocationPinIcon } from '../../components/home/HomeIcons';
import {
  getMarketCommodityImage,
  getMarketCommodityMeta,
} from '../../data/marketCommodityRegistry';
import { useLanguage, useModuleNavigation } from '../../hooks';
import { queryLocalMarketPrices } from '../../services/market/marketDb';
import {
  formatMarketPriceWithUnit,
  formatRupeeAmount,
  getUnitLabel,
  getUnitSuffix,
  isVerifiedKgUnit,
} from '../../utils/marketPriceFormat';
import type { MarketPriceRecord } from '../../types/market';

type DetailTab = 'overview' | 'markets' | 'history' | 'compare';
type PriceSortOrder = 'default' | 'high' | 'low';

export default function MarketDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const params = useLocalSearchParams<{
    commodity?: string;
    district?: string;
    market?: string;
    variety?: string;
  }>();

  const commodity = params.commodity || '';
  const initialDistrict = params.district || '';
  const initialMarket = params.market || '';
  const initialVariety = params.variety || '';

  const { activeTab, navigateToTab, handleBack } = useModuleNavigation<DetailTab>({
    initialTab: 'overview',
    fallbackRoute: '/market/explore',
  });

  const [loading, setLoading] = useState(true);
  const [allRecords, setAllRecords] = useState<MarketPriceRecord[]>([]);

  // Active applied filters
  const [filterDistrict, setFilterDistrict] = useState(initialDistrict);
  const [filterMarket, setFilterMarket] = useState(initialMarket);
  const [filterVariety, setFilterVariety] = useState(initialVariety);
  const [filterGrade, setFilterGrade] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [sortOrder, setSortOrder] = useState<PriceSortOrder>('default');

  // Draft filters inside bottom sheet
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [draftDistrict, setDraftDistrict] = useState(initialDistrict);
  const [draftMarket, setDraftMarket] = useState(initialMarket);
  const [draftVariety, setDraftVariety] = useState(initialVariety);
  const [draftGrade, setDraftGrade] = useState('');
  const [draftDate, setDraftDate] = useState('');
  const [draftSort, setDraftSort] = useState<PriceSortOrder>('default');

  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      // Load bounded set of local records for this commodity across TN so district/variety filters work offline
      const res = await queryLocalMarketPrices({
        commodity: commodity || undefined,
        limit: 100,
      });
      setAllRecords(res.records);
    } finally {
      setLoading(false);
    }
  }, [commodity]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // Available filter options from actual records
  const availableDistricts = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.district))).sort(),
    [allRecords]
  );

  const availableMarkets = useMemo(() => {
    const scope = draftDistrict
      ? allRecords.filter((r) => r.district === draftDistrict)
      : allRecords;
    return Array.from(new Set(scope.map((r) => r.market))).sort();
  }, [allRecords, draftDistrict]);

  const availableVarieties = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.variety).filter(Boolean))).sort(),
    [allRecords]
  );

  const availableGrades = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.grade).filter(Boolean))).sort(),
    [allRecords]
  );

  const availableDates = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.arrivalDate))).sort().reverse(),
    [allRecords]
  );

  // Apply filters
  const filteredRecords = useMemo(() => {
    let list = allRecords.filter((r) => {
      if (filterDistrict && r.district !== filterDistrict) return false;
      if (filterMarket && r.market !== filterMarket) return false;
      if (filterVariety && r.variety !== filterVariety) return false;
      if (filterGrade && r.grade !== filterGrade) return false;
      if (filterDate && r.arrivalDate !== filterDate) return false;
      return true;
    });

    // If user entered from a farm district with 0 observations for this crop, fallback gracefully
    if (
      list.length === 0 &&
      filterDistrict === initialDistrict &&
      !filterMarket &&
      !filterVariety &&
      !filterGrade &&
      !filterDate
    ) {
      list = allRecords;
    }

    if (sortOrder !== 'default') {
      const units = new Set(list.map((r) => r.priceUnit));
      if (units.size === 1) {
        list = [...list].sort((a, b) =>
          sortOrder === 'high' ? b.modalPrice - a.modalPrice : a.modalPrice - b.modalPrice
        );
      }
    }
    return list;
  }, [
    allRecords,
    filterDistrict,
    filterMarket,
    filterVariety,
    filterGrade,
    filterDate,
    sortOrder,
    initialDistrict,
  ]);

  const primaryRecord = filteredRecords[0] || allRecords[0] || null;

  const compatibleRecords = useMemo(() => {
    if (!primaryRecord) return [];
    return filteredRecords.filter(
      (r) =>
        r.varietyKey === primaryRecord.varietyKey &&
        r.grade === primaryRecord.grade &&
        r.priceUnit === primaryRecord.priceUnit
    );
  }, [filteredRecords, primaryRecord]);

  const uniqueDates = Array.from(new Set(filteredRecords.map((r) => r.arrivalDate)));
  const uniqueMarketCount = new Set(filteredRecords.map((r) => r.marketKey)).size;

  const commodityMeta = getMarketCommodityMeta(
    primaryRecord?.commodityKey || commodity,
    primaryRecord?.commodityTa
  );
  const heroImage = getMarketCommodityImage(primaryRecord?.commodityKey || commodity);

  const activeFilterCount = [
    filterDistrict,
    filterMarket,
    filterVariety,
    filterGrade,
    filterDate,
    sortOrder !== 'default' ? sortOrder : '',
  ].filter(Boolean).length;

  const openFilterSheet = () => {
    setDraftDistrict(filterDistrict);
    setDraftMarket(filterMarket);
    setDraftVariety(filterVariety);
    setDraftGrade(filterGrade);
    setDraftDate(filterDate);
    setDraftSort(sortOrder);
    setFilterModalVisible(true);
  };

  const applyFilters = () => {
    setFilterDistrict(draftDistrict);
    setFilterMarket(draftMarket);
    setFilterVariety(draftVariety);
    setFilterGrade(draftGrade);
    setFilterDate(draftDate);
    setSortOrder(draftSort);
    setFilterModalVisible(false);
  };

  const clearFilters = () => {
    setDraftDistrict('');
    setDraftMarket('');
    setDraftVariety('');
    setDraftGrade('');
    setDraftDate('');
    setDraftSort('default');
    setFilterDistrict('');
    setFilterMarket('');
    setFilterVariety('');
    setFilterGrade('');
    setFilterDate('');
    setSortOrder('default');
    setFilterModalVisible(false);
  };

  const renderObservationRow = (r: MarketPriceRecord, showDate = true) => {
    const isExpanded = expandedKey === r.recordKey;
    return (
      <Pressable
        key={r.recordKey}
        onPress={() => setExpandedKey(isExpanded ? null : r.recordKey)}
        style={styles.obsCardRow}
        accessibilityRole="button"
      >
        <View style={styles.obsTop}>
          <View style={styles.obsLeft}>
            <Text style={styles.obsMarket}>{r.market}</Text>
            <Text style={styles.obsSub}>
              {r.district}
              {r.variety ? ` · ${r.variety}` : ''}
              {r.grade ? ` · ${r.grade}` : ''}
              {showDate ? ` · ${r.arrivalDate}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.obsPrice}>
              {formatMarketPriceWithUnit(r.modalPrice, r, isTamil)}
            </Text>
            <Text style={styles.expandHint}>
              {isExpanded
                ? isTamil
                  ? 'குறை ▲'
                  : 'Less ▲'
                : isTamil
                ? 'விவரம் ▼'
                : 'Min / Max ▼'}
            </Text>
          </View>
        </View>
        {isExpanded ? (
          <View style={styles.expandedBox}>
            <Text style={styles.expandedText}>
              {isTamil ? 'குறைந்தபட்சம்' : 'Min'}: {formatMarketPriceWithUnit(r.minPrice, r, isTamil)}
              {'  ·  '}
              {isTamil ? 'அதிகபட்சம்' : 'Max'}: {formatMarketPriceWithUnit(r.maxPrice, r, isTamil)}
            </Text>
            {isVerifiedKgUnit(r) && r.originalModalPrice ? (
              <Text style={styles.expandedSub}>
                {isTamil ? 'அசல் விலை' : 'Original'}: {formatRupeeAmount(r.originalModalPrice)} / Quintal
              </Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={[styles.headerRow, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
          <Pressable
            onPress={handleBack}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <BackArrowIcon size={20} color="#142A10" />
          </Pressable>
          <View style={styles.headerTitles}>
            <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
              {isTamil ? commodityMeta.displayNameTa : commodityMeta.displayNameEn}
            </Text>
            <Text style={[styles.headerSub, isTamil && styles.tamilBody]}>
              {filterDistrict
                ? `${filterDistrict} · ${uniqueMarketCount} ${isTamil ? 'சந்தைகள்' : 'markets'}`
                : `${isTamil ? 'தமிழ்நாடு' : 'Tamil Nadu'} · ${uniqueMarketCount} ${
                    isTamil ? 'சந்தைகள்' : 'markets'
                  }`}
            </Text>
          </View>
          <Pressable
            onPress={openFilterSheet}
            style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
            accessibilityRole="button"
          >
            <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
              <Path
                d="M4 6h16M7 12h10M10 18h4"
                stroke={activeFilterCount > 0 ? '#FFFFFF' : '#164521'}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <Text
              style={[
                styles.filterBtnText,
                activeFilterCount > 0 && { color: '#FFFFFF' },
              ]}
            >
              {isTamil ? 'வடிப்பான்' : 'Filters'}
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </Pressable>
        </View>

        {/* Photographic Hero (only crop image or clean soft-green produce icon) */}
        <View style={styles.heroBanner}>
          {heroImage ? (
            <Image source={heroImage} style={styles.heroImg} contentFit="cover" />
          ) : (
            <View style={[styles.heroImg, { backgroundColor: '#EDF6E5' }]} />
          )}
          <LinearGradient
            colors={['rgba(255,255,255,0)', '#FFFFFF']}
            locations={[0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        {/* Quick Variety Selector */}
        {availableVarieties.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.varietyRow}
          >
            <Pressable
              onPress={() => setFilterVariety('')}
              style={[styles.varietyChip, !filterVariety && styles.varietyChipActive]}
            >
              <Text
                style={[
                  styles.varietyText,
                  !filterVariety && styles.varietyTextActive,
                  isTamil && styles.tamilBold,
                ]}
              >
                {isTamil ? 'அனைத்து ரகங்கள்' : 'All Varieties'}
              </Text>
            </Pressable>
            {availableVarieties.map((v) => (
              <Pressable
                key={`var:${v}`}
                onPress={() => setFilterVariety(v)}
                style={[styles.varietyChip, filterVariety === v && styles.varietyChipActive]}
              >
                <Text
                  style={[
                    styles.varietyText,
                    filterVariety === v && styles.varietyTextActive,
                  ]}
                >
                  {v}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {/* Tabs */}
        <View style={styles.tabsRow}>
          {(
            [
              { key: 'overview', en: 'Overview', ta: 'சுருக்கம்' },
              { key: 'markets', en: 'Markets', ta: 'சந்தைகள்' },
              { key: 'history', en: 'History', ta: 'வரலாறு' },
              { key: 'compare', en: 'Compare', ta: 'ஒப்பீடு' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => navigateToTab(t.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive, isTamil && styles.tamilBold]}>
                  {isTamil ? t.ta : t.en}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#164521" />
          </View>
        ) : !primaryRecord ? (
          <View style={[styles.card, { marginHorizontal: 16 }]}>
            <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சந்தை தரவு கிடைக்கவில்லை' : 'No Market Observations Available'}
            </Text>
            <Text style={[styles.muted, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'தேர்ந்தெடுத்த வடிப்பான்களுக்கு சந்தை தரவு இல்லை.'
                : 'No cached market observations match the selected filters.'}
            </Text>
          </View>
        ) : (
          <View style={styles.body}>
            {activeTab === 'overview' ? (
              <>
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardLabel, isTamil && styles.tamilBold]}>
                      {isTamil ? 'அறிவிக்கப்பட்ட சந்தை விலை' : 'Reported Market Price'}
                    </Text>
                    <View
                      style={[
                        styles.unitBadge,
                        isVerifiedKgUnit(primaryRecord) && { backgroundColor: '#EDF6E5' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitBadgeText,
                          isVerifiedKgUnit(primaryRecord) && { color: '#164521' },
                        ]}
                      >
                        {isVerifiedKgUnit(primaryRecord)
                          ? isTamil
                            ? 'சரிபார்க்கப்பட்டது'
                            : 'Verified (₹/Qtl → ₹/kg)'
                          : getUnitLabel(primaryRecord, isTamil)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.bigModalPrice}>
                    {formatRupeeAmount(primaryRecord.modalPrice, {
                      isKg: isVerifiedKgUnit(primaryRecord),
                    })}
                    {isVerifiedKgUnit(primaryRecord) ? (
                      <Text style={styles.bigModalUnit}>
                        {getUnitSuffix(primaryRecord, isTamil)}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {primaryRecord.market} · {primaryRecord.district}
                    {primaryRecord.variety ? ` · ${primaryRecord.variety}` : ''}
                    {primaryRecord.grade ? ` (${primaryRecord.grade})` : ''}
                  </Text>
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {isTamil ? 'சந்தை தேதி:' : 'Arrival Date:'} {primaryRecord.arrivalDate}
                  </Text>

                  <View style={styles.minMaxRow}>
                    <View style={styles.minMaxBox}>
                      <Text style={styles.minMaxVal}>
                        {formatMarketPriceWithUnit(primaryRecord.minPrice, primaryRecord, isTamil)}
                      </Text>
                      <Text style={styles.minMaxLbl}>{isTamil ? 'குறைந்தபட்சம்' : 'Min Price'}</Text>
                    </View>
                    <View style={styles.minMaxBox}>
                      <Text style={styles.minMaxVal}>
                        {formatMarketPriceWithUnit(primaryRecord.modalPrice, primaryRecord, isTamil)}
                      </Text>
                      <Text style={styles.minMaxLbl}>{isTamil ? 'மாதிரி விலை' : 'Modal Price'}</Text>
                    </View>
                    <View style={styles.minMaxBox}>
                      <Text style={styles.minMaxVal}>
                        {formatMarketPriceWithUnit(primaryRecord.maxPrice, primaryRecord, isTamil)}
                      </Text>
                      <Text style={styles.minMaxLbl}>{isTamil ? 'அதிகபட்சம்' : 'Max Price'}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={styles.locHeading}>
                      <LocationPinIcon size={15} color="#164521" />
                      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? 'சந்தை பதிவுகள்' : 'Market Observations'} ({filteredRecords.length})
                      </Text>
                    </View>
                    <Pressable onPress={() => navigateToTab('markets')}>
                      <Text style={styles.linkText}>{isTamil ? 'அனைத்தும் →' : 'View All →'}</Text>
                    </Pressable>
                  </View>
                  {filteredRecords.slice(0, 5).map((r) => renderObservationRow(r, true))}
                </View>

                <Pressable
                  onPress={() => router.push('/market/compare' as any)}
                  style={styles.compareCta}
                  accessibilityRole="button"
                >
                  <Text style={[styles.compareCtaText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சந்தை விலைகளை ஒப்பிடு →' : 'Compare Market Prices →'}
                  </Text>
                </Pressable>
              </>
            ) : activeTab === 'markets' ? (
              <View style={styles.card}>
                <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்து சந்தை பதிவுகள்' : 'All Market Observations'} ({filteredRecords.length})
                </Text>
                {filteredRecords.map((r) => renderObservationRow(r, true))}
              </View>
            ) : activeTab === 'history' ? (
              <View style={styles.card}>
                <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'வரலாற்றுப் பதிவுகள்' : 'Historical Observations'}
                </Text>
                {uniqueDates.length <= 1 ? (
                  <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                    {isTamil
                      ? 'தற்போது ஒரே ஒரு சந்தை தேதி மட்டுமே உள்ளது. தினசரி தரவு சேரும்போது வரலாற்றுப் போக்குகள் இங்கே காட்டப்படும்.'
                      : 'Only one source observation date is currently available. More history will appear here as daily observations accumulate.'}
                  </Text>
                ) : null}
                {filteredRecords.slice(0, 15).map((r) => (
                  <View key={r.recordKey} style={styles.obsCardRow}>
                    <View style={styles.obsTop}>
                      <View style={styles.obsLeft}>
                        <Text style={styles.obsMarket}>{r.arrivalDate}</Text>
                        <Text style={styles.obsSub}>
                          {r.market} · {r.variety || '—'}
                        </Text>
                      </View>
                      <Text style={styles.obsPrice}>
                        {formatMarketPriceWithUnit(r.modalPrice, r, isTamil)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'ஒத்த சந்தை ஒப்பீடு' : 'Compatible Market Observations'}
                </Text>
                <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                  {isVerifiedKgUnit(primaryRecord)
                    ? isTamil
                      ? 'ஒரே ரகம், தரம் மற்றும் கிலோ அலகில் உள்ள சந்தை பதிவுகள் மட்டுமே காட்டப்படுகின்றன.'
                      : 'Only compatible variety, grade, and kg-unit observations are listed without ranking.'
                    : isTamil
                    ? 'விலை அலகு சரிபார்க்கப்படாததால், அசல் மதிப்புகள் மட்டுமே காட்டப்படுகின்றன.'
                    : 'Only compatible variety, grade, and unit observations are listed. Raw modal values are shown without ranking.'}
                </Text>
                {compatibleRecords.map((r) => renderObservationRow(r, true))}
              </View>
            )}

            <View style={styles.aboutCard}>
              <Text style={[styles.cardLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'தரவு தகவல்' : 'About the Data'}
              </Text>
              <Text style={[styles.muted, isTamil && styles.tamilBody]}>
                {isVerifiedKgUnit(primaryRecord)
                  ? isTamil
                    ? `AGMARKNET (data.gov.in) மூலம் பெறப்பட்ட அசல் விலை: ${formatRupeeAmount(
                        primaryRecord.originalModalPrice ?? primaryRecord.modalPrice
                      )} / குவிண்டால் (குறைந்தபட்சம்: ${formatRupeeAmount(
                        primaryRecord.originalMinPrice
                      )} · அதிகபட்சம்: ${formatRupeeAmount(
                        primaryRecord.originalMaxPrice
                      )}). 1 குவிண்டால் = 100 கிலோ என கிலோ விலையாக மாற்றப்பட்டது. சந்தை தேதி: ${
                        primaryRecord.arrivalDate
                      }.`
                    : `Reported by ${primaryRecord.sourceAttribution}. Original source price: ${formatRupeeAmount(
                        primaryRecord.originalModalPrice ?? primaryRecord.modalPrice
                      )} / Quintal (Min: ${formatRupeeAmount(
                        primaryRecord.originalMinPrice
                      )} · Max: ${formatRupeeAmount(
                        primaryRecord.originalMaxPrice
                      )}), converted to ₹/kg (÷ 100). Actual market arrival date: ${
                        primaryRecord.arrivalDate
                      }.`
                  : isTamil
                  ? `AGMARKNET (data.gov.in) மூலம் பெறப்பட்ட அசல் விலை. சந்தை தேதி: ${primaryRecord.arrivalDate}. அலகு சரிபார்க்கப்படவில்லை (மாற்றப்படாமல் காட்டப்படுகிறது).`
                  : `Reported by ${primaryRecord.sourceAttribution}. Actual market arrival date: ${primaryRecord.arrivalDate}. Price unit not yet verified (shown unconverted).`}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Advanced Filters Bottom Sheet */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setFilterModalVisible(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'மேம்பட்ட வடிப்பான்கள்' : 'Advanced Filters'}
              </Text>
              <Pressable
                onPress={() => setFilterModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* District */}
              <Text style={styles.filterGroupLabel}>{isTamil ? 'மாவட்டம்' : 'District'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <Pressable
                  onPress={() => {
                    setDraftDistrict('');
                    setDraftMarket('');
                  }}
                  style={[styles.fChip, !draftDistrict && styles.fChipActive]}
                >
                  <Text style={[styles.fChipText, !draftDistrict && styles.fChipTextActive]}>
                    {isTamil ? 'அனைத்தும்' : 'All'}
                  </Text>
                </Pressable>
                {availableDistricts.map((d) => (
                  <Pressable
                    key={`fd:${d}`}
                    onPress={() => {
                      setDraftDistrict(d);
                      setDraftMarket('');
                    }}
                    style={[styles.fChip, draftDistrict === d && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, draftDistrict === d && styles.fChipTextActive]}>
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Market */}
              <Text style={styles.filterGroupLabel}>{isTamil ? 'சந்தை' : 'Market'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <Pressable
                  onPress={() => setDraftMarket('')}
                  style={[styles.fChip, !draftMarket && styles.fChipActive]}
                >
                  <Text style={[styles.fChipText, !draftMarket && styles.fChipTextActive]}>
                    {isTamil ? 'அனைத்தும்' : 'All'}
                  </Text>
                </Pressable>
                {availableMarkets.map((m) => (
                  <Pressable
                    key={`fm:${m}`}
                    onPress={() => setDraftMarket(m)}
                    style={[styles.fChip, draftMarket === m && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, draftMarket === m && styles.fChipTextActive]}>
                      {m}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Variety */}
              {availableVarieties.length > 0 ? (
                <>
                  <Text style={styles.filterGroupLabel}>{isTamil ? 'ரகம்' : 'Variety'}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                    <Pressable
                      onPress={() => setDraftVariety('')}
                      style={[styles.fChip, !draftVariety && styles.fChipActive]}
                    >
                      <Text style={[styles.fChipText, !draftVariety && styles.fChipTextActive]}>
                        {isTamil ? 'அனைத்தும்' : 'All'}
                      </Text>
                    </Pressable>
                    {availableVarieties.map((v) => (
                      <Pressable
                        key={`fv:${v}`}
                        onPress={() => setDraftVariety(v)}
                        style={[styles.fChip, draftVariety === v && styles.fChipActive]}
                      >
                        <Text style={[styles.fChipText, draftVariety === v && styles.fChipTextActive]}>
                          {v}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {/* Grade */}
              {availableGrades.length > 0 ? (
                <>
                  <Text style={styles.filterGroupLabel}>{isTamil ? 'தரம்' : 'Grade'}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                    <Pressable
                      onPress={() => setDraftGrade('')}
                      style={[styles.fChip, !draftGrade && styles.fChipActive]}
                    >
                      <Text style={[styles.fChipText, !draftGrade && styles.fChipTextActive]}>
                        {isTamil ? 'அனைத்தும்' : 'All'}
                      </Text>
                    </Pressable>
                    {availableGrades.map((g) => (
                      <Pressable
                        key={`fg:${g}`}
                        onPress={() => setDraftGrade(g)}
                        style={[styles.fChip, draftGrade === g && styles.fChipActive]}
                      >
                        <Text style={[styles.fChipText, draftGrade === g && styles.fChipTextActive]}>
                          {g}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {/* Observation Date */}
              {availableDates.length > 0 ? (
                <>
                  <Text style={styles.filterGroupLabel}>{isTamil ? 'சந்தை தேதி' : 'Observation Date'}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                    <Pressable
                      onPress={() => setDraftDate('')}
                      style={[styles.fChip, !draftDate && styles.fChipActive]}
                    >
                      <Text style={[styles.fChipText, !draftDate && styles.fChipTextActive]}>
                        {isTamil ? 'அனைத்தும்' : 'All'}
                      </Text>
                    </Pressable>
                    {availableDates.map((dt) => (
                      <Pressable
                        key={`fdt:${dt}`}
                        onPress={() => setDraftDate(dt)}
                        style={[styles.fChip, draftDate === dt && styles.fChipActive]}
                      >
                        <Text style={[styles.fChipText, draftDate === dt && styles.fChipTextActive]}>
                          {dt}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {/* Compatible Price Sorting */}
              <Text style={styles.filterGroupLabel}>{isTamil ? 'விலை வரிசை' : 'Sort by Price'}</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    { id: 'default', en: 'Default', ta: 'இயல்புநிலை' },
                    { id: 'high', en: 'High → Low', ta: 'அதிகம் → குறைவு' },
                    { id: 'low', en: 'Low → High', ta: 'குறைவு → அதிகம்' },
                  ] as const
                ).map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => setDraftSort(s.id)}
                    style={[styles.fChip, draftSort === s.id && styles.fChipActive]}
                  >
                    <Text style={[styles.fChipText, draftSort === s.id && styles.fChipTextActive]}>
                      {isTamil ? s.ta : s.en}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable onPress={clearFilters} style={styles.clearBtn} accessibilityRole="button">
                <Text style={[styles.clearBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அழி' : 'Clear Filters'}
                </Text>
              </Pressable>
              <Pressable onPress={applyFilters} style={styles.applyBtn} accessibilityRole="button">
                <Text style={[styles.applyBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பயன்படுத்து' : 'Apply Filters'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { paddingBottom: 24 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F6FAF3',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: { flex: 1, minWidth: 0 },
  headerTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#F6FAF3',
  },
  filterBtnActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  filterBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  heroBanner: { height: 145, position: 'relative', overflow: 'hidden' },
  heroImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  varietyRow: { paddingHorizontal: 16, gap: 6, marginBottom: 10 },
  varietyChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  varietyChipActive: { backgroundColor: '#EDF6E5', borderColor: '#08752B' },
  varietyText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#3E4C3D' },
  varietyTextActive: { fontFamily: 'Manrope_700Bold', color: '#08752B' },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  tabPill: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  tabText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  tabTextActive: { color: '#FFFFFF' },
  centerBox: { paddingVertical: 40, alignItems: 'center' },
  body: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 14,
    gap: 8,
  },
  aboutCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 14,
    gap: 4,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  locHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardLabel: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  unitBadge: {
    backgroundColor: '#FEF4DC',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  unitBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#825B0C' },
  bigModalPrice: { fontFamily: 'Sora_800ExtraBold', fontSize: 30, color: '#08752B' },
  bigModalUnit: { fontFamily: 'Manrope_600SemiBold', fontSize: 15, color: '#536052' },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, lineHeight: 18, color: '#536052' },
  minMaxRow: {
    flexDirection: 'row',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF3EB',
  },
  minMaxBox: { flex: 1, alignItems: 'center', gap: 2 },
  minMaxVal: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  minMaxLbl: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  linkText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  obsCardRow: {
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#F1F5EE',
    gap: 6,
  },
  obsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  obsLeft: { flex: 1, minWidth: 0, gap: 2 },
  obsMarket: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  obsSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  obsPrice: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#08752B' },
  expandHint: { fontFamily: 'Manrope_500Medium', fontSize: 10.5, color: '#6E7C6D', marginTop: 1 },
  expandedBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  expandedText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  expandedSub: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  compareCta: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareCtaText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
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
  modalScroll: { maxHeight: 390 },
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
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  clearBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  applyBtn: {
    flex: 1.4,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
