import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import {
  BellIcon,
  ChevronDownIcon,
  LocationPinIcon,
  RefreshIcon,
} from '../components/home/HomeIcons';
import { ChevronRightIcon } from '../components/my-farm/MyFarmIcons';
import { useFarm } from '../context/FarmContext';
import {
  AAVIN_PROCUREMENT_CONFIG,
  NAMAKKAL_EGG_SOURCE,
  TN_BROILER_SOURCE,
} from '../data/livestockDairyMarketConfig';
import {
  getMarketCommodityImage,
  getMarketCommodityMeta,
  isSupportedMarketCommodity,
} from '../data/marketCommodityRegistry';
import { useAuth, useLanguage } from '../hooks';
import { useMarketSync } from '../hooks/useMarketSync';
import { fetchCultivations, type CultivationCycle } from '../services/farmModulesService';
import { queryLocalMarketPrices } from '../services/market/marketDb';
import {
  fetchAndCacheTargetedCropPrices,
  getOfflinePersonalizedCropPrices,
} from '../services/market/marketSyncClient';
import { resolveProfileImageUrl } from '../services/profilePhotoService';
import { openExternalMarketUrl } from '../utils/externalMarketLink';
import {
  formatRupeeAmount,
  getUnitLabel,
  getUnitSuffix,
  isVerifiedKgUnit,
} from '../utils/marketPriceFormat';
import { getMarketFreshnessBadge } from '../utils/marketFreshness';
import type { PersonalizedCropPriceGroup } from '../types/market';

const HERO_BG = require('../assets/images/home/home-farm-background.webp');
const IMG_EXPLORE = require('../assets/images/market/explore-markets.webp');
const IMG_COMPARE = require('../assets/images/market/compare-prices.webp');
const IMG_HISTORY = require('../assets/images/market/price-history.webp');
const IMG_SELLING = require('../assets/images/market/selling-assistant.webp');
const IMG_EGGS = require('../assets/images/market/livestock/namakkal-eggs.webp');
const IMG_BROILER = require('../assets/images/market/livestock/broiler-chicken.webp');
const IMG_AAVIN = require('../assets/images/market/livestock/aavin-dairy.webp');

function ExternalLinkIcon({ size = 14, color = '#08752B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3h7v7M10 14L21 3M21 14v5a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function formatSyncTime(iso: string | null, isTamil: boolean): string {
  if (!iso) return isTamil ? 'இன்னும் இல்லை' : 'Not synced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return isTamil ? 'இன்னும் இல்லை' : 'Not synced';
  return d.toLocaleTimeString(isTamil ? 'ta-IN' : 'en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatSourceDate(dateStr: string | null, isTamil: boolean): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name?: string | null): string {
  const parts = String(name || 'F').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function MarketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const isWideScreen = screenWidth >= 700;

  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    isOnline,
  } = useFarm();

  const { syncSnapshot, isManualRefreshing, refreshMarket } = useMarketSync();

  const [farmModalVisible, setFarmModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [totalCachedRecords, setTotalCachedRecords] = useState<number>(0);
  const [hasVerifiedCachedUnit, setHasVerifiedCachedUnit] = useState<boolean>(false);
  const [cropGroups, setCropGroups] = useState<PersonalizedCropPriceGroup[]>([]);
  const [externalLinkNotice, setExternalLinkNotice] = useState<string | null>(null);
  const [refreshToast, setRefreshToast] = useState<string | null>(null);
  const [isTargetedLoading, setIsTargetedLoading] = useState<boolean>(false);
  const targetedSeqRef = useRef<number>(0);

  const userId = session?.user?.id || '';
  const token = session?.token || '';
  const farmId = activeFarm?.farmId || '';
  const farmDistrict =
    activeFarm?.administrativeLocation?.districtName || activeFarm?.district || '';

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const activeFarmRef = useRef(activeFarm);
  activeFarmRef.current = activeFarm;
  const cyclesCacheRef = useRef<Record<string, CultivationCycle[]>>({});

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const refreshLocalCropPrices = useCallback(async () => {
    const [localSummary, onionProbe] = await Promise.all([
      queryLocalMarketPrices({ limit: 1 }),
      queryLocalMarketPrices({ commodity: 'Onion', limit: 1 }),
    ]);
    setTotalCachedRecords(localSummary.total);
    setHasVerifiedCachedUnit(
      Boolean(onionProbe.records[0] && isVerifiedKgUnit(onionProbe.records[0]))
    );

    const currentFarm = activeFarmRef.current;
    if (!userId || !currentFarm || !farmId) {
      setCropGroups([]);
      return;
    }

    const cachedCycles = cyclesCacheRef.current[farmId] || [];
    const personalized = await getOfflinePersonalizedCropPrices({
      userId,
      activeFarm: currentFarm,
      activeCycles: cachedCycles,
    });
    setCropGroups(
      personalized.crops.filter((g) => isSupportedMarketCommodity(g.cropName, g.cropId))
    );
  }, [userId, farmId, farmDistrict]);

  const showRefreshToast = useCallback((msg: string) => {
    setRefreshToast(msg);
    setTimeout(() => {
      setRefreshToast((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const handleManualRefresh = useCallback(async () => {
    if (isManualRefreshing) return;
    if (!isOnline) {
      showRefreshToast(
        isTamil
          ? 'இணையம் இல்லை: சேமிக்கப்பட்ட சந்தை விலைகள் காட்டப்படுகின்றன.'
          : 'Offline: showing last cached market prices.'
      );
      return;
    }
    const res = await refreshMarket(true);
    await loadLocalMarketSummary();
    await refreshLocalCropPrices();
    if (!res.success) {
      showRefreshToast(
        res.error ||
          (isTamil ? 'சந்தை விலையைப் புதுப்பிக்க முடியவில்லை.' : 'Could not refresh market prices.')
      );
      return;
    }
    if (res.noNewerData || (res.skipped && res.reason === 'manual_rate_limited')) {
      showRefreshToast(
        isTamil
          ? 'புதிய சந்தை விலைகள் இல்லை. கடைசியாக வெளியிடப்பட்ட தரவு காட்டப்படுகிறது.'
          : 'No newer market prices available. Showing latest published data.'
      );
      return;
    }
    showRefreshToast(
      isTamil ? 'சந்தை விலைகள் புதுப்பிக்கப்பட்டன.' : 'Market prices updated.'
    );
  }, [isManualRefreshing, isOnline, isTamil, refreshMarket, refreshLocalCropPrices, showRefreshToast]);

  const loadLocalMarketSummary = useCallback(async () => {
    const [localSummary, onionProbe] = await Promise.all([
      queryLocalMarketPrices({ limit: 1 }),
      queryLocalMarketPrices({ commodity: 'Onion', limit: 1 }),
    ]);
    setTotalCachedRecords(localSummary.total);
    setHasVerifiedCachedUnit(
      Boolean(onionProbe.records[0] && isVerifiedKgUnit(onionProbe.records[0]))
    );

    const currentFarm = activeFarmRef.current;
    const currentSession = sessionRef.current;
    if (!userId || !currentFarm || !farmId) {
      setCropGroups([]);
      return;
    }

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
    setCropGroups(
      personalized.crops.filter((g) => isSupportedMarketCommodity(g.cropName, g.cropId))
    );

    if (isOnline && token) {
      const seq = ++targetedSeqRef.current;
      setIsTargetedLoading(true);
      fetchAndCacheTargetedCropPrices({ farmId, token })
        .then((fastRes) => {
          if (seq !== targetedSeqRef.current) return;
          if (fastRes.ok) {
            const supported = fastRes.crops.filter((g) =>
              isSupportedMarketCommodity(g.cropName, g.cropId)
            );
            setCropGroups((prev) => {
              if (supported.length > 0) return supported;
              return prev;
            });
          }
        })
        .catch(() => {
          // Preserve existing cached cropGroups on transient targeted fetch failure
        })
        .finally(() => {
          if (seq === targetedSeqRef.current) {
            setIsTargetedLoading(false);
          }
        });
    } else {
      targetedSeqRef.current += 1;
      setIsTargetedLoading(false);
    }
  }, [userId, token, farmId, farmDistrict, isOnline]);

  useFocusEffect(
    useCallback(() => {
      loadLocalMarketSummary();
      refreshLocalCropPrices();
    }, [loadLocalMarketSummary, refreshLocalCropPrices])
  );

  useEffect(() => {
    if (syncSnapshot.lastSuccessfulSync || syncSnapshot.latestSourceMarketDate) {
      loadLocalMarketSummary();
      refreshLocalCropPrices();
    }
  }, [
    syncSnapshot.lastSuccessfulSync,
    syncSnapshot.latestSourceMarketDate,
    syncSnapshot.recordsChanged,
    loadLocalMarketSummary,
    refreshLocalCropPrices,
  ]);

  const activeDistrictLabel = useMemo(() => {
    if (!activeFarm) return isTamil ? 'பண்ணையைத் தேர்ந்தெடுக்கவும்' : 'Select Farm';
    const d = activeFarm.administrativeLocation?.districtName || activeFarm.district;
    return d
      ? `${d}, ${isTamil ? 'தமிழ்நாடு' : 'Tamil Nadu'}`
      : `${activeFarm.name}, ${isTamil ? 'தமிழ்நாடு' : 'Tamil Nadu'}`;
  }, [activeFarm, isTamil]);

  const syncStatusLabel = useMemo(() => {
    switch (syncSnapshot.status) {
      case 'syncing':
      case 'checking':
        return isTamil ? 'பயிர் ஒத்திசைவு...' : 'Crop Sync...';
      case 'up_to_date':
        return isTamil ? 'பயிர் ஒத்திசைவு' : 'Crop Synced';
      case 'offline_with_cache':
        return isTamil ? 'ஆஃப்லைன் (பயிர்)' : 'Offline (Crops)';
      case 'offline_without_cache':
        return isTamil ? 'ஆஃப்லைன்' : 'Offline';
      case 'stale':
        return isTamil ? 'பழைய தரவு' : 'Stale Cache';
      case 'failed':
        return isTamil ? 'ஒத்திசைவு தோல்வி' : 'Sync Failed';
      default:
        return totalCachedRecords > 0
          ? isTamil
            ? 'பயிர் சேமிப்பு'
            : 'Crop Cache'
          : isTamil
          ? 'தரவு இல்லை'
          : 'No Cache';
    }
  }, [isTamil, syncSnapshot.status, totalCachedRecords]);

  const derivedCropUnitStatus = useMemo(() => {
    const anyObs = cropGroups.find((g) => g.observations.length > 0)?.observations[0];
    if (anyObs) {
      return isVerifiedKgUnit(anyObs)
        ? isTamil
          ? 'சரிபார்க்கப்பட்ட ₹/கிலோ'
          : 'Verified ₹/kg'
        : isTamil
        ? 'அலகு சரிபார்க்கப்படவில்லை'
        : 'Unit unverified';
    }
    if (hasVerifiedCachedUnit) {
      return isTamil ? 'சரிபார்க்கப்பட்ட ₹/கிலோ' : 'Verified ₹/kg';
    }
    return isTamil ? 'அலகு சரிபார்க்கப்படவில்லை' : 'Unit unverified';
  }, [cropGroups, hasVerifiedCachedUnit, isTamil]);

  const handleOpenExternal = useCallback(
    async (url: string) => {
      setExternalLinkNotice(null);
      await openExternalMarketUrl({
        url,
        isOnline,
        isTamil,
        onNotice: (msg) => setExternalLinkNotice(msg),
      });
    },
    [isOnline, isTamil]
  );

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const profileImageUrl = resolveProfileImageUrl(session?.user?.profile_img);

  const quickActions = [
    {
      key: 'explore',
      title: isTamil ? 'சந்தைகளைப் பார்' : 'Explore Markets',
      subtitle: isTamil ? 'அனைத்துப் பயிர்கள் & விலைகள்' : 'All crops & prices',
      image: IMG_EXPLORE,
      route: '/market/explore',
    },
    {
      key: 'compare',
      title: isTamil ? 'விலை ஒப்பீடு' : 'Compare Prices',
      subtitle: isTamil ? 'மாவட்டங்கள் & சந்தைகள்' : 'Across districts & markets',
      image: IMG_COMPARE,
      route: '/market/compare',
    },
    {
      key: 'history',
      title: isTamil ? 'விலை வரலாறு' : 'Price History',
      subtitle: isTamil ? 'கடந்த சந்தை விலைகள்' : 'Past market prices',
      image: IMG_HISTORY,
      route: '/market/history',
    },
    {
      key: 'selling',
      title: isTamil ? 'விற்பனை உதவி' : 'Selling Assistant',
      subtitle: isTamil ? 'நிகர வருவாயைக் கணக்கிடு' : 'Estimate net proceeds',
      image: IMG_SELLING,
      route: '/market/selling-assistant',
    },
  ];

  const aavinVerified =
    AAVIN_PROCUREMENT_CONFIG.verificationStatus === 'verified' &&
    AAVIN_PROCUREMENT_CONFIG.cowMilkRate !== null &&
    AAVIN_PROCUREMENT_CONFIG.buffaloMilkRate !== null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={handleManualRefresh}
            tintColor="#08752B"
            colors={['#08752B']}
          />
        }
      >
        {/* 1. Market Intelligence Hero */}
        <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Image
            source={HERO_BG}
            style={styles.heroBg}
            contentFit="cover"
            contentPosition="right center"
          />
          <LinearGradient
            colors={[
              'rgba(255,255,255,0.94)',
              'rgba(255,255,255,0.72)',
              'rgba(255,255,255,0.12)',
            ]}
            locations={[0, 0.45, 0.85]}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.heroBg}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.88)', '#FFFFFF']}
            locations={[0.45, 0.82, 1]}
            style={styles.heroBg}
          />

          <View style={styles.topBar}>
            <KrishiGuardBrand compact variant="dark" />
            <View style={styles.topActions}>
              <Pressable
                onPress={handleManualRefresh}
                disabled={isManualRefreshing || !isOnline}
                style={[styles.iconCircleBtn, (!isOnline || isManualRefreshing) && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel="Refresh Market Prices"
              >
                {isManualRefreshing ? (
                  <ActivityIndicator size="small" color="#08752B" />
                ) : (
                  <RefreshIcon size={17} color="#142A10" />
                )}
              </Pressable>
              <Pressable
                onPress={() => router.push('/tasks')}
                style={styles.iconCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <BellIcon size={18} color="#142A10" />
              </Pressable>
              <Pressable
                onPress={() => router.push('/profile')}
                style={styles.avatarBtn}
                accessibilityRole="button"
                accessibilityLabel="Profile"
              >
                {profileImageUrl ? (
                  <RNImage source={{ uri: profileImageUrl }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarText}>{getInitials(session?.user?.name)}</Text>
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.heroTextCol}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சந்தை நுண்ணறிவு' : 'Market Intelligence'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'சந்தையை அறிந்து நம்பிக்கையுடன் விற்பனை செய்யுங்கள்.'
                : 'Know your market. Sell with confidence.'}
            </Text>
            <Pressable
              onPress={() => setFarmModalVisible(true)}
              style={styles.districtPill}
              accessibilityRole="button"
            >
              <LocationPinIcon size={14} color="#08752B" />
              <Text style={[styles.districtPillText, isTamil && styles.tamilBold]} numberOfLines={1}>
                {activeDistrictLabel}
              </Text>
              <ChevronDownIcon size={14} color="#142A10" />
            </Pressable>
            <Text style={[styles.cropDate, { marginTop: 6 }]} numberOfLines={1}>
              {!isOnline
                ? isTamil
                  ? 'ஆஃப்லைன் சேமிப்பு'
                  : 'Cached Offline'
                : isTamil
                  ? `ஒத்திசைவு: ${formatSyncTime(syncSnapshot.lastSuccessfulSync, true)} • சரிபார்ப்பு: ${formatSyncTime(syncSnapshot.lastAttemptedSync || syncSnapshot.lastSuccessfulSync, true)}`
                  : `Synced: ${formatSyncTime(syncSnapshot.lastSuccessfulSync, false)} • Checked: ${formatSyncTime(syncSnapshot.lastAttemptedSync || syncSnapshot.lastSuccessfulSync, false)}`}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          {refreshToast ? (
            <View
              style={{
                backgroundColor: '#EDF6E5',
                borderColor: '#CFE6BF',
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 9,
                marginBottom: 10,
              }}
            >
              <Text style={{ fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#08752B' }}>
                {refreshToast}
              </Text>
            </View>
          ) : null}
          {/* 2. My Crop Prices */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'எனது பயிர்களின் விலை' : 'My Crop Prices'}
                </Text>
                <Text style={[styles.sectionSub, isTamil && styles.tamilBody]}>
                  {cropGroups.length > 0
                    ? isTamil
                      ? `${cropGroups.length} சாகுபடிப் பயிர்கள்`
                      : `${cropGroups.length} active ${cropGroups.length === 1 ? 'crop' : 'crops'}`
                    : isTamil
                    ? 'தற்போதைய சாகுபடிகள் இல்லை'
                    : 'No active cultivations'}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/market/explore' as any)}
                style={styles.viewAllPill}
                accessibilityRole="button"
              >
                <Text style={[styles.viewAllText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்தும் →' : 'View All →'}
                </Text>
              </Pressable>
            </View>

            {cropGroups.length === 0 ? (
              <View style={styles.emptyCropCard}>
                <Text style={[styles.emptyCropTitle, isTamil && styles.tamilBold]}>
                  {isTamil
                    ? 'உங்கள் பயிர்களுக்கான சந்தை விலைகளைப் பாருங்கள்'
                    : 'Track prices for your cultivated crops'}
                </Text>
                <Text style={[styles.emptyCropSub, isTamil && styles.tamilBody]}>
                  {isTamil
                    ? 'உங்கள் பண்ணையில் பயிர் சேர்க்கவும் அல்லது அனைத்துத் தமிழ்நாடு சந்தைகளையும் பார்க்கவும்.'
                    : 'Add an active crop in My Farm or explore approved Tamil Nadu mandi prices.'}
                </Text>
                <Pressable
                  onPress={() => router.push('/market/explore' as any)}
                  style={styles.emptyExploreBtn}
                  accessibilityRole="button"
                >
                  <Text style={[styles.emptyExploreText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'சந்தைகளைப் பார்' : 'Explore Markets'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.cropRow}
              >
                {cropGroups.map((group) => {
                  const obs = group.observations[0] || null;
                  const meta = getMarketCommodityMeta(
                    obs?.commodityKey || group.cropName,
                    obs?.commodityTa
                  );
                  const img = getMarketCommodityImage(obs?.commodityKey || group.cropName);
                  const verifiedKg = isVerifiedKgUnit(obs);

                  return (
                    <Pressable
                      key={group.cycleId}
                      onPress={() =>
                        router.push(
                          `/market/details?commodity=${encodeURIComponent(
                            obs?.commodity || group.cropName
                          )}&district=${encodeURIComponent(
                            obs?.district || activeFarm?.district || ''
                          )}&market=${encodeURIComponent(obs?.market || '')}&variety=${encodeURIComponent(
                            obs?.variety || ''
                          )}` as any
                        )
                      }
                      style={styles.cropCard}
                      accessibilityRole="button"
                    >
                      {img ? (
                        <Image source={img} style={styles.cropImg} contentFit="cover" />
                      ) : (
                        <View style={[styles.cropImg, { backgroundColor: '#EDF6E5' }]} />
                      )}
                      <View style={styles.cropBody}>
                        <Text
                          style={[styles.cropName, isTamil && styles.tamilBold]}
                          numberOfLines={1}
                        >
                          {isTamil ? meta.displayNameTa : meta.displayNameEn}
                        </Text>

                        {obs ? (
                          <>
                            {(() => {
                              const badge = getMarketFreshnessBadge({
                                arrivalDate: obs.arrivalDate,
                                isOnline,
                                isTamil,
                              });
                              const isGreen = badge.tone === 'green';
                              return (
                                <View
                                  style={{
                                    alignSelf: 'flex-start',
                                    backgroundColor: isGreen ? '#EDF6E5' : '#FEF3C7',
                                    borderRadius: 999,
                                    paddingHorizontal: 7,
                                    paddingVertical: 2,
                                    marginBottom: 3,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontFamily: 'Manrope_600SemiBold',
                                      fontSize: 10,
                                      color: isGreen ? '#08752B' : '#92400E',
                                    }}
                                  >
                                    {badge.label}
                                  </Text>
                                </View>
                              );
                            })()}
                            <Text style={styles.cropPrice}>
                              {formatRupeeAmount(obs.modalPrice, { isKg: verifiedKg })}
                              {verifiedKg ? (
                                <Text style={styles.cropPriceUnit}>
                                  {getUnitSuffix(obs, isTamil)}
                                </Text>
                              ) : null}
                            </Text>
                            <Text style={styles.cropMeta} numberOfLines={1}>
                              {obs.market}
                            </Text>
                            <Text style={styles.cropDate} numberOfLines={1}>
                              {formatSourceDate(obs.arrivalDate, isTamil)} ·{' '}
                              {getUnitLabel(obs, isTamil)}
                            </Text>
                          </>
                        ) : (
                          <Text
                            style={[styles.cropUnavail, isTamil && styles.tamilBody]}
                            numberOfLines={2}
                          >
                            {isTargetedLoading
                              ? isTamil
                                ? 'விலைகள் ஒத்திசைக்கப்படுகின்றன...'
                                : 'Syncing market prices...'
                              : syncSnapshot.status === 'failed' ||
                                syncSnapshot.status === 'offline_without_cache' ||
                                group.reasonCode === 'empty_cache'
                              ? isTamil
                                ? 'சந்தை விலைகள் கிடைக்கவில்லை'
                                : 'Market prices unavailable'
                              : isTamil
                              ? 'இந்த மாவட்டத்தில் விலை இல்லை'
                              : 'No price in district'}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* 4. Livestock & Dairy Prices — Compact Cards */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'கால்நடை மற்றும் பால் விலைகள்' : 'Livestock & Dairy Prices'}
              </Text>
            </View>

            {externalLinkNotice ? (
              <View style={styles.externalNoticeBanner}>
                <Text style={[styles.externalNoticeText, isTamil && styles.tamilBody]}>
                  {externalLinkNotice}
                </Text>
              </View>
            ) : null}

            <View style={[styles.livestockGrid, isWideScreen && styles.livestockGridWide]}>
              {/* Poultry Row: 2 Compact Equal-Width Cards on Mobile */}
              <View style={[styles.poultryRow, isWideScreen && styles.poultryRowWide]}>
                {/* Card A — Namakkal Egg Prices */}
                <Pressable
                  onPress={() => handleOpenExternal(NAMAKKAL_EGG_SOURCE.url)}
                  style={({ pressed }) => [styles.poultryCard, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                >
                  <Image source={IMG_EGGS} style={styles.poultryImg} contentFit="cover" />
                  <View style={styles.poultryBody}>
                    <View>
                      <Text
                        style={[styles.poultryTitle, isTamil && styles.tamilBold]}
                        numberOfLines={1}
                      >
                        {isTamil ? 'முட்டை விலை' : 'Egg Prices'}
                      </Text>
                      <Text style={styles.poultryCoverage} numberOfLines={1}>
                        {isTamil ? NAMAKKAL_EGG_SOURCE.coverageTa : NAMAKKAL_EGG_SOURCE.coverageEn}
                      </Text>
                    </View>
                    <View style={styles.compactLinkRow}>
                      <Text style={[styles.compactLinkText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'விலையைப் பார்' : 'View Price'}
                      </Text>
                      <ExternalLinkIcon size={13} color="#08752B" />
                    </View>
                  </View>
                </Pressable>

                {/* Card B — Tamil Nadu Broiler Prices */}
                <Pressable
                  onPress={() => handleOpenExternal(TN_BROILER_SOURCE.url)}
                  style={({ pressed }) => [styles.poultryCard, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                >
                  <Image source={IMG_BROILER} style={styles.poultryImg} contentFit="cover" />
                  <View style={styles.poultryBody}>
                    <View>
                      <Text
                        style={[styles.poultryTitle, isTamil && styles.tamilBold]}
                        numberOfLines={1}
                      >
                        {isTamil ? 'கறிக்கோழி விலை' : 'Broiler Prices'}
                      </Text>
                      <Text style={styles.poultryCoverage} numberOfLines={1}>
                        {isTamil ? TN_BROILER_SOURCE.coverageTa : TN_BROILER_SOURCE.coverageEn}
                      </Text>
                    </View>
                    <View style={styles.compactLinkRow}>
                      <Text style={[styles.compactLinkText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'விலையைப் பார்' : 'View Price'}
                      </Text>
                      <ExternalLinkIcon size={13} color="#08752B" />
                    </View>
                  </View>
                </Pressable>
              </View>

              {/* Card C — Compact Horizontal Aavin Milk Card */}
              <View style={[styles.aavinCard, isWideScreen && styles.aavinCardWide]}>
                <Pressable
                  onPress={() => setInfoModalVisible(true)}
                  style={({ pressed }) => [
                    { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, gap: 10 },
                    pressed && { opacity: 0.92 },
                  ]}
                  accessibilityRole="button"
                >
                  <Image source={IMG_AAVIN} style={styles.aavinImg} contentFit="cover" />
                  <View style={styles.aavinCenter}>
                    <Text
                      style={[styles.aavinTitle, isTamil && styles.tamilBold]}
                      numberOfLines={1}
                    >
                      {isTamil ? 'ஆவின் பால் கொள்முதல் விலை' : 'Aavin Milk Prices'}
                    </Text>

                    <View style={styles.aavinRatesRow}>
                      <View style={styles.aavinRateChip}>
                        <Text style={styles.aavinRateLbl}>
                          {isTamil ? 'பசும்பால்' : 'Cow Milk'}
                        </Text>
                        <Text style={styles.aavinRateVal}>
                          {AAVIN_PROCUREMENT_CONFIG.cowMilkRate !== null
                            ? `₹${AAVIN_PROCUREMENT_CONFIG.cowMilkRate}/L`
                            : '—'}
                        </Text>
                      </View>
                      <View style={styles.aavinRateChip}>
                        <Text style={styles.aavinRateLbl}>
                          {isTamil ? 'எருமைப்பால்' : 'Buffalo Milk'}
                        </Text>
                        <Text style={styles.aavinRateVal}>
                          {AAVIN_PROCUREMENT_CONFIG.buffaloMilkRate !== null
                            ? `₹${AAVIN_PROCUREMENT_CONFIG.buffaloMilkRate}/L`
                            : '—'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.aavinStatusLine} numberOfLines={1}>
                      {aavinVerified
                        ? `${isTamil ? 'நடைமுறை' : 'Effective'}: ${
                            AAVIN_PROCUREMENT_CONFIG.effectiveDate
                          } · ${isTamil ? 'அதிகாரப்பூர்வ விலை' : 'Official Rate'}`
                        : `${isTamil ? 'அறிவிப்பு' : 'Reported'}: ${
                            AAVIN_PROCUREMENT_CONFIG.effectiveDate || '—'
                          } · ${isTamil ? 'சரிபார்ப்பு நிலுவையில்' : 'Verification Pending'}`}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => handleOpenExternal(AAVIN_PROCUREMENT_CONFIG.sourceUrl)}
                  style={styles.aavinExtBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Open Aavin website"
                >
                  <ExternalLinkIcon size={15} color="#08752B" />
                </Pressable>
              </View>
            </View>
          </View>

          {/* 5. Crop Market Tools */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பயிர் சந்தைக் கருவிகள்' : 'Crop Market Tools'}
            </Text>
            <View style={styles.quickGrid}>
              {[quickActions.slice(0, 2), quickActions.slice(2, 4)].map((row, rIdx) => (
                <View key={rIdx} style={styles.quickRow}>
                  {row.map((card) => (
                    <Pressable
                      key={card.key}
                      onPress={() => router.push(card.route as any)}
                      style={({ pressed }) => [styles.quickCard, pressed && { opacity: 0.94 }]}
                      accessibilityRole="button"
                    >
                      <Image
                        source={card.image}
                        style={styles.quickBg}
                        contentFit="cover"
                        contentPosition="right center"
                      />
                      <LinearGradient
                        colors={[
                          'rgba(255,255,255,0.95)',
                          'rgba(255,255,255,0.74)',
                          'rgba(255,255,255,0)',
                        ]}
                        locations={[0, 0.44, 0.72]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={styles.quickBg}
                      />
                      <View style={styles.quickArrow}>
                        <ChevronRightIcon size={13} color="#142A10" />
                      </View>
                      <View style={styles.quickContent}>
                        <Text
                          style={[styles.quickTitle, isTamil && styles.tamilBold]}
                          numberOfLines={2}
                        >
                          {card.title}
                        </Text>
                        <Text
                          style={[styles.quickSub, isTamil && styles.tamilBody]}
                          numberOfLines={2}
                        >
                          {card.subtitle}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* 7. Existing Bottom Navigation */}
      <KrishiBottomNav activeTab="market" />

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={selectFarm}
        onAddFarm={() => {
          setFarmModalVisible(false);
          router.push('/onboarding/farm-location?mode=add');
        }}
        onClose={() => setFarmModalVisible(false)}
      />

      <Modal
        visible={infoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சந்தைத் தரவு மற்றும் ஆதாரங்கள்' : 'Market Data & Sources'}
            </Text>
            <Text style={[styles.modalBody, isTamil && styles.tamilBody]}>
              {isTamil
                ? `• பயிர் விலைகள்: AGMARKNET (data.gov.in) மூலம் ஒத்திசைக்கப்படுகின்றன. சரிபார்க்கப்பட்ட குவிண்டால் விலைகள் (₹/கிலோ) என மாற்றப்படுகின்றன.\n• முட்டை விலை: ${NAMAKKAL_EGG_SOURCE.sourceNameTa} (துணை ஆதாரம்). அதிகாரப்பூர்வ குறிப்பு: e2necc.com.\n• கறிக்கோழி விலை: ${TN_BROILER_SOURCE.sourceNameTa} (மூன்றாம் தரப்பு பிராந்திய ஆதாரம்).\n• ஆவின் பால் கொள்முதல்: அரசாணை சரிபார்க்கப்படும் வரை விலைகள் வெளியிடப்படாது.`
                : `• Crop prices: Synced from AGMARKNET (data.gov.in). Verified quintal commodities are converted to ₹/kg (${derivedCropUnitStatus}).\n• Egg prices: ${NAMAKKAL_EGG_SOURCE.sourceNameEn} (external secondary source). Official reference: e2necc.com.\n• Broiler prices: ${TN_BROILER_SOURCE.sourceNameEn} (third-party regional source; not uniform statewide or company-specific).\n• Milk procurement: Aavin (aavin.tn.gov.in) — ${
                    aavinVerified ? 'Verified government order' : 'Rate Verification Pending'
                  }.`}
            </Text>
            {NAMAKKAL_EGG_SOURCE.officialReferenceUrl ? (
              <Pressable
                onPress={() => {
                  setInfoModalVisible(false);
                  handleOpenExternal(NAMAKKAL_EGG_SOURCE.officialReferenceUrl!);
                }}
                style={styles.neccLinkBtn}
                accessibilityRole="button"
              >
                <Text style={styles.neccLinkText}>
                  {isTamil ? 'NECC தளம் (e2necc.com) ↗' : 'Visit NECC Official Reference (e2necc.com) ↗'}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setInfoModalVisible(false)}
              style={styles.modalCloseBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.modalCloseText, isTamil && styles.tamilBold]}>
                {isTamil ? 'மூடு' : 'Close'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { flexGrow: 1 },
  heroWrap: {
    minHeight: 205,
    paddingHorizontal: 16,
    paddingBottom: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 44, height: 44, borderRadius: 22 },
  avatarText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  heroTextCol: { marginTop: 12, gap: 5, maxWidth: '78%' },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 23, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, lineHeight: 17, color: '#394A37' },
  districtPill: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 44,
    maxWidth: '100%',
  },
  districtPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#142A10',
    flexShrink: 1,
  },
  body: { paddingHorizontal: 16, gap: 14 },
  syncCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  syncMetricsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  syncMetric: { flex: 1, minWidth: 0, gap: 1 },
  syncLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 10.5, color: '#536052' },
  syncVal: { fontFamily: 'Sora_700Bold', fontSize: 12, color: '#142A10' },
  syncDivider: { width: 1, height: 24, backgroundColor: '#DCE8D6' },
  refreshBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtnDisabled: { opacity: 0.45 },
  sectionBlock: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10', flexShrink: 1 },
  sectionSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  viewAllPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
  },
  viewAllText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  emptyCropCard: {
    backgroundColor: '#F7FAF4',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 6,
  },
  emptyCropTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  emptyCropSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, lineHeight: 17, color: '#536052' },
  emptyExploreBtn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#08752B',
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: 46,
    justifyContent: 'center',
  },
  emptyExploreText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  cropRow: { gap: 10, paddingRight: 4 },
  cropCard: {
    width: 152,
    minHeight: 154,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  cropImg: { width: '100%', height: 72 },
  cropBody: { padding: 8, gap: 2 },
  cropName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  cropPrice: { fontFamily: 'Sora_800ExtraBold', fontSize: 15, color: '#08752B' },
  cropPriceUnit: { fontSize: 11.5, fontFamily: 'Manrope_600SemiBold', color: '#536052' },
  cropMeta: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#142A10' },
  cropDate: { fontFamily: 'Manrope_500Medium', fontSize: 10.5, color: '#536052' },
  cropUnavail: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052', marginTop: 2 },
  externalNoticeBanner: {
    backgroundColor: '#FEF4DC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  externalNoticeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#825B0C' },
  livestockGrid: { gap: 10 },
  livestockGridWide: { flexDirection: 'row', alignItems: 'stretch' },
  poultryRow: { flexDirection: 'row', gap: 10 },
  poultryRowWide: { flex: 2 },
  poultryCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 138,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  poultryImg: { width: '100%', height: 64 },
  poultryBody: { padding: 10, gap: 6, flex: 1, justifyContent: 'space-between' },
  poultryTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  poultryCoverage: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#536052' },
  compactLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  compactLinkText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  aavinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 108,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 10,
    gap: 10,
  },
  aavinCardWide: { flex: 1 },
  aavinImg: { width: 68, height: 68, borderRadius: 10, backgroundColor: '#EDF6E5' },
  aavinCenter: { flex: 1, minWidth: 0, gap: 5 },
  aavinHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  aavinTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', flexShrink: 1 },
  aavinExtBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aavinRatesRow: { flexDirection: 'row', gap: 8 },
  aavinRateChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  aavinRateLbl: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#3E4C3D' },
  aavinRateVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 13.5, color: '#08752B' },
  aavinStatusLine: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#6E7C6D' },
  quickGrid: { gap: 10 },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 114,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
    justifyContent: 'center',
  },
  quickBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  quickContent: { padding: 11, gap: 3, maxWidth: '64%' },
  quickArrow: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  quickSub: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 15, color: '#394A37' },
  attributionCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 12,
    gap: 8,
  },
  attrHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  attrTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  sourceList: { gap: 4 },
  sourceLine: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, lineHeight: 16, color: '#536052' },
  sourceBold: { fontFamily: 'Manrope_700Bold', color: '#142A10' },
  infoPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  infoPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,42,16,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  modalBody: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 19, color: '#536052' },
  neccLinkBtn: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  neccLinkText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  modalCloseBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
