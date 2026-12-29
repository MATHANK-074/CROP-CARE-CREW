import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  AlertTriangleIcon,
  BackArrowIcon,
  BoxIcon,
  CalendarAlertIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  HarvestCrateIcon,
  HistoryIcon,
  MoreDotsIcon,
  OverviewIcon,
  PlusIcon,
  SearchIcon,
  StockInIcon,
  UsageOutIcon,
  ValueCoinIcon,
} from '../../components/inventory/InventoryIcons';
import {
  archiveInventoryItem,
  fetchInventory,
  fetchInventoryMovements,
  getCachedInventory,
  getCachedInventoryMovements,
  type FarmInventoryItem,
  type InventoryAlert,
  type InventorySummary,
  type StockMovementRecord,
} from '../../services/farmModulesService';

const HERO_BG = require('../../assets/images/inventory/inventory-hero.webp');
const QA_ADD_ITEM = require('../../assets/images/inventory/add-item.webp');
const QA_STOCK_IN = require('../../assets/images/inventory/stock-in.webp');
const QA_RECORD_USAGE = require('../../assets/images/inventory/record-usage.webp');
const QA_HARVEST_STOCK = require('../../assets/images/inventory/harvest-stock.webp');

const CAT_SEEDS = require('../../assets/images/inventory/seeds.webp');
const CAT_FERTILIZERS = require('../../assets/images/inventory/fertilizers.webp');
const CAT_CROP_PROTECTION = require('../../assets/images/inventory/crop-protection.webp');
const CAT_ORGANIC = require('../../assets/images/inventory/organic-inputs.webp');
const CAT_EQUIPMENT = require('../../assets/images/inventory/farm-equipment.webp');
const CAT_OTHER = require('../../assets/images/inventory/other-supplies.webp');

type InventoryTab = 'overview' | 'inputs' | 'harvest' | 'history';
type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'expiring_soon' | 'expired';

const CATEGORY_CARDS = [
  { key: 'seed', en: 'Seeds', ta: 'விதைகள்', image: CAT_SEEDS },
  { key: 'fertilizer', en: 'Fertilizers', ta: 'உரங்கள்', image: CAT_FERTILIZERS },
  { key: 'pesticide', en: 'Crop Protection', ta: 'பயிர் பாதுகாப்பு', image: CAT_CROP_PROTECTION },
  { key: 'organic', en: 'Organic Inputs', ta: 'இயற்கை இடுபொருட்கள்', image: CAT_ORGANIC },
  { key: 'equipment', en: 'Farm Equipment', ta: 'பண்ணை கருவிகள்', image: CAT_EQUIPMENT },
  { key: 'other', en: 'Other Supplies', ta: 'மற்ற பொருட்கள்', image: CAT_OTHER },
] as const;

function getCategoryImage(category: string, itemName?: string) {
  if (category === 'harvest_stock') return getCropImageSource(itemName || '');
  if (category === 'seed') return CAT_SEEDS;
  if (category === 'fertilizer') return CAT_FERTILIZERS;
  if (category === 'pesticide') return CAT_CROP_PROTECTION;
  if (category === 'organic') return CAT_ORGANIC;
  if (category === 'equipment') return CAT_EQUIPMENT;
  return CAT_OTHER;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function isExpiringSoon(iso?: string | null, days = 30): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  const now = Date.now();
  return ms >= now && ms <= now + days * 86_400_000;
}

function isExpired(iso?: string | null): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  return ms < Date.now();
}

export default function FarmInventoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const {
    activeTab,
    navigateToTab: setActiveTab,
    handleBack,
  } = useModuleNavigation<InventoryTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [farmSelectorOpen, setFarmSelectorOpen] = useState(false);
  const [menuItem, setMenuItem] = useState<FarmInventoryItem | null>(null);

  const [items, setItems] = useState<FarmInventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalItems: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    expiringSoonCount: 0,
    expiredCount: 0,
    recordedStockValueInr: null,
    valuedItemCount: 0,
    unvaluedItemCount: 0,
    expiryReminderDays: 30,
  });
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [mvTypeFilter, setMvTypeFilter] = useState<string>('all');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadData = useCallback(
    async (silent = false) => {
      if (!session || !targetFarm) {
        setIsLoading(false);
        return;
      }
      const seq = ++loadSeqRef.current;
      const farmId = targetFarm.farmId;
      const userId = session.user.id;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      const [cachedInv, cachedMv] = await Promise.all([
        getCachedInventory(userId, farmId),
        getCachedInventoryMovements(userId, farmId),
      ]);
      if (seq !== loadSeqRef.current) return;

      if (cachedInv) {
        setItems(cachedInv.items);
        if (cachedInv.summary) setSummary(cachedInv.summary);
        if (cachedInv.alerts) setAlerts(cachedInv.alerts);
      }
      if (cachedMv) setMovements(cachedMv);

      try {
        const [invRes, mvRes] = await Promise.all([
          fetchInventory(session, farmId),
          fetchInventoryMovements(session, farmId),
        ]);
        if (seq !== loadSeqRef.current) return;

        if (invRes.ok && invRes.data) {
          setItems(invRes.data.items || []);
          if (invRes.data.summary) setSummary(invRes.data.summary);
          setAlerts(invRes.data.alerts || []);
        } else if (!cachedInv) {
          setLoadError(invRes.message || 'Could not load inventory records.');
        }

        if (mvRes.ok && mvRes.data?.movements) {
          setMovements(mvRes.data.movements);
        }
      } finally {
        if (seq === loadSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [session?.user.id, targetFarm?.farmId]
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const inputItems = useMemo(
    () => items.filter((i) => i.category !== 'harvest_stock'),
    [items]
  );
  const harvestItems = useMemo(
    () => items.filter((i) => i.category === 'harvest_stock'),
    [items]
  );

  const filteredInputs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inputItems.filter((it) => {
      if (catFilter !== 'all' && it.category !== catFilter) return false;
      if (q && !`${it.name} ${it.brand || ''} ${it.customCategory || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      const isOut = it.quantity <= 0;
      const isLow =
        !isOut &&
        typeof it.minStockThreshold === 'number' &&
        it.quantity <= it.minStockThreshold;
      const exp = isExpired(it.expiryDate);
      const soon = isExpiringSoon(it.expiryDate, summary.expiryReminderDays || 30);

      if (stockFilter === 'in_stock') return !isOut && !isLow;
      if (stockFilter === 'low_stock') return isLow;
      if (stockFilter === 'out_of_stock') return isOut;
      if (stockFilter === 'expiring_soon') return soon;
      if (stockFilter === 'expired') return exp;
      return true;
    });
  }, [catFilter, inputItems, searchQuery, stockFilter, summary.expiryReminderDays]);

  const filteredMovements = useMemo(() => {
    if (mvTypeFilter === 'all') return movements;
    return movements.filter((m) => m.movementType === mvTypeFilter);
  }, [movements, mvTypeFilter]);

  const openAddItem = (category?: string) => {
    if (!targetFarm) return;
    const qs = `farmId=${encodeURIComponent(targetFarm.farmId)}${category ? `&category=${category}` : ''}`;
    router.push(`/my-farm/add-inventory-item?${qs}` as never);
  };

  const openAction = (mode: string, itemId?: string) => {
    if (!targetFarm) return;
    const qs = `farmId=${encodeURIComponent(targetFarm.farmId)}&mode=${mode}${
      itemId ? `&itemId=${encodeURIComponent(itemId)}` : ''
    }`;
    router.push(`/my-farm/inventory-action?${qs}` as never);
  };

  const openDetails = (itemId: string) => {
    if (!targetFarm) return;
    setMenuItem(null);
    router.push(
      `/my-farm/inventory-details?farmId=${encodeURIComponent(targetFarm.farmId)}&itemId=${encodeURIComponent(itemId)}` as never
    );
  };

  const handleArchiveItem = (it: FarmInventoryItem) => {
    setMenuItem(null);
    if (!session || !targetFarm) return;
    Alert.alert(
      isTamil ? 'பொருளைக் காப்பகப்படுத்தவா?' : 'Archive Item?',
      `${it.name} will be removed from active stock.`,
      [
        { text: isTamil ? 'ரத்து' : 'Cancel', style: 'cancel' },
        {
          text: isTamil ? 'காப்பகப்படுத்து' : 'Archive',
          style: 'destructive',
          onPress: async () => {
            const res = await archiveInventoryItem(session, targetFarm.farmId, it.itemId);
            if (res.ok) loadData(true);
          },
        },
      ]
    );
  };

  if (!isAuthenticated) return null;

  const tabs: Array<{
    key: InventoryTab;
    en: string;
    ta: string;
    renderIcon: (c: string) => React.ReactNode;
  }> = [
    { key: 'overview', en: 'Overview', ta: 'சுருக்கம்', renderIcon: (c) => <OverviewIcon size={15} color={c} /> },
    { key: 'inputs', en: 'Farm Inputs', ta: 'இடுபொருள்', renderIcon: (c) => <BoxIcon size={15} color={c} /> },
    { key: 'harvest', en: 'Harvest Stock', ta: 'அறுவடை', renderIcon: (c) => <HarvestCrateIcon size={15} color={c} /> },
    { key: 'history', en: 'Stock History', ta: 'வரலாறு', renderIcon: (c) => <HistoryIcon size={15} color={c} /> },
  ];

  const stockValueText =
    summary.recordedStockValueInr !== null
      ? `₹${Math.round(summary.recordedStockValueInr).toLocaleString('en-IN')}`
      : isTamil
        ? 'மதிப்பு இல்லை'
        : 'Unvalued';

  const stockValueMeta =
    summary.totalItems === 0
      ? isTamil
        ? 'இன்னும் பொருட்கள் பதிவு செய்யப்படவில்லை'
        : 'No items recorded yet'
      : summary.valuedItemCount === 0
        ? isTamil
          ? 'பொருட்களின் விலை இன்னும் சேர்க்கப்படவில்லை'
          : 'Add purchase prices to track stock value'
        : summary.unvaluedItemCount > 0
          ? isTamil
            ? `பகுதி மதிப்பீடு (${summary.valuedItemCount}/${summary.totalItems} பொருட்கள்)`
            : `Partially Valued (${summary.valuedItemCount} of ${summary.totalItems} items)`
          : isTamil
            ? `${summary.valuedItemCount} பொருட்களின் பதிவு மதிப்பு`
            : `Across ${summary.valuedItemCount} valued item${summary.valuedItemCount === 1 ? '' : 's'}`;

  const expiringTotal = summary.expiringSoonCount + summary.expiredCount;

  const quickActions = [
    {
      key: 'add',
      title: isTamil ? 'பொருள் சேர்' : 'Add Item',
      desc: isTamil ? 'புதிய பொருளைப் பதிவு செய்' : 'Register farm supplies',
      image: QA_ADD_ITEM,
      badgeBg: '#EDF6E5',
      renderIcon: () => <PlusIcon size={15} color="#164521" />,
      onPress: () => openAddItem(),
    },
    {
      key: 'stock_in',
      title: isTamil ? 'இருப்பு சேர்' : 'Stock In',
      desc: isTamil ? 'வரும் பொருட்களைப் பதிவு செய்' : 'Record incoming supplies',
      image: QA_STOCK_IN,
      badgeBg: '#EBF4FE',
      renderIcon: () => <StockInIcon size={15} color="#17549A" />,
      onPress: () => openAction('stock_in'),
    },
    {
      key: 'usage',
      title: isTamil ? 'பயன்பாடு' : 'Record Usage',
      desc: isTamil ? 'பயன்படுத்திய அளவைக் குறி' : 'Track consumed inputs',
      image: QA_RECORD_USAGE,
      badgeBg: '#FFF3E8',
      renderIcon: () => <UsageOutIcon size={15} color="#C05612" />,
      onPress: () => openAction('usage'),
    },
    {
      key: 'harvest',
      title: isTamil ? 'அறுவடை இருப்பு' : 'Harvest Stock',
      desc: isTamil ? 'அறுவடை விளைபொருட்கள்' : 'Manage harvested produce',
      image: QA_HARVEST_STOCK,
      badgeBg: '#F4F0FC',
      renderIcon: () => <HarvestCrateIcon size={15} color="#7955C7" />,
      onPress: () => setActiveTab('harvest'),
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 32, 40) }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadData(true);
            }}
            tintColor="#164521"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Cinematic Storehouse Hero */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top + 8, 16) }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" contentPosition="right" />
          <LinearGradient
            colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.68)', 'rgba(255,255,255,0.06)']}
            locations={[0, 0.48, 0.9]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', '#FFFFFF']}
            locations={[0.6, 0.86, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topBar}>
            <Pressable
              onPress={handleBack}
              style={styles.backCircle}
              accessibilityLabel="Go back"
            >
              <BackArrowIcon size={18} color="#142A10" />
            </Pressable>
          </View>

          <View style={styles.heroTextWrap}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சரக்கு & இருப்பு' : 'Inventory & Stock'}
            </Text>
            <Text style={[styles.heroSub, isTamil && styles.tamilRegular]}>
              {isTamil
                ? 'பண்ணை இடுபொருட்கள் மற்றும் அறுவடை இருப்பை நிர்வகிக்கவும்.'
                : 'Manage your farm supplies and harvest stock.'}
            </Text>
            <Pressable onPress={() => setFarmSelectorOpen(true)} style={styles.farmPill}>
              <Text style={styles.farmPillText} numberOfLines={1}>
                {targetFarm?.name || (isTamil ? 'பண்ணை தேர்வு' : 'Select Farm')}
              </Text>
              <ChevronDownIcon size={13} color="#164521" />
            </Pressable>
          </View>
        </View>

        {/* Compact Horizontally Scrollable Tab Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navStrip}
        >
          {tabs.map((tab) => {
            const sel = activeTab === tab.key;
            const fg = sel ? '#FFFFFF' : '#2B3E26';
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.navPill, sel && styles.navPillActive]}
              >
                {tab.renderIcon(fg)}
                <Text
                  style={[styles.navLabel, sel && styles.navLabelActive, isTamil && styles.tamilBold]}
                  numberOfLines={1}
                >
                  {isTamil ? tab.ta : tab.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.body}>
          {loadError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
            </View>
          ) : null}

          {isLoading && items.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={styles.loadingText}>
                {isTamil ? 'இருப்பு விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading inventory...'}
              </Text>
            </View>
          ) : activeTab === 'overview' ? (
            <>
              {/* Integrated Inventory Summary Card */}
              <LinearGradient
                colors={['#F1F8EB', '#FFFFFF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.summaryCard}
              >
                <View style={styles.summaryHeroRow}>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text style={[styles.summaryOverline, isTamil && styles.tamilRegular]}>
                      {isTamil ? 'பதிவு செய்யப்பட்ட இருப்பு மதிப்பு' : 'Recorded Stock Value'}
                    </Text>
                    <Text
                      style={[
                        styles.summaryValueText,
                        summary.recordedStockValueInr === null && styles.summaryValueMuted,
                      ]}
                    >
                      {stockValueText}
                    </Text>
                    <Text style={styles.summaryMetaText}>{stockValueMeta}</Text>
                  </View>
                  <View style={styles.summaryCoinWrap}>
                    <ValueCoinIcon size={26} color="#164521" />
                  </View>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryStatsRow}>
                  <View style={styles.summaryStatCol}>
                    <View style={styles.summaryStatHead}>
                      <BoxIcon size={15} color="#164521" />
                      <Text style={styles.summaryStatNum}>{summary.totalItems}</Text>
                    </View>
                    <Text style={styles.summaryStatLabel} numberOfLines={1}>
                      {isTamil ? 'மொத்த பொருட்கள்' : 'Total Items'}
                    </Text>
                  </View>

                  <View style={styles.summaryVertDivider} />

                  <View style={styles.summaryStatCol}>
                    <View style={styles.summaryStatHead}>
                      <AlertTriangleIcon
                        size={15}
                        color={summary.lowStockCount > 0 ? '#B87B00' : '#536052'}
                      />
                      <Text
                        style={[
                          styles.summaryStatNum,
                          summary.lowStockCount > 0 && { color: '#946200' },
                        ]}
                      >
                        {summary.lowStockCount}
                      </Text>
                    </View>
                    <Text style={styles.summaryStatLabel} numberOfLines={1}>
                      {isTamil ? 'குறைந்த இருப்பு' : 'Low Stock'}
                    </Text>
                  </View>

                  <View style={styles.summaryVertDivider} />

                  <View style={styles.summaryStatCol}>
                    <View style={styles.summaryStatHead}>
                      <CalendarAlertIcon
                        size={15}
                        color={expiringTotal > 0 ? '#C83D3D' : '#536052'}
                      />
                      <Text
                        style={[
                          styles.summaryStatNum,
                          expiringTotal > 0 && { color: '#C83D3D' },
                        ]}
                      >
                        {expiringTotal}
                      </Text>
                    </View>
                    <Text style={styles.summaryStatLabel} numberOfLines={1}>
                      {isTamil ? 'காலாவதி' : 'Expiring Soon'}
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              {/* Empty Onboarding Card when no items exist */}
              {items.length === 0 ? (
                <View style={styles.onboardCard}>
                  <Image source={HERO_BG} style={styles.onboardImg} contentFit="cover" />
                  <View style={styles.onboardBody}>
                    <Text style={[styles.onboardTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'உங்கள் பண்ணை இருப்பைத் தொடங்குங்கள்' : 'Start your farm inventory'}
                    </Text>
                    <Text style={[styles.onboardDesc, isTamil && styles.tamilRegular]}>
                      {isTamil
                        ? 'விதைகள், உரங்கள், இடுபொருட்கள் மற்றும் அறுவடை விளைபொருட்களை ஒரே இடத்தில் நிர்வகிக்கவும்.'
                        : 'Keep track of your seeds, fertilizers, supplies and harvested produce.'}
                    </Text>
                    <Pressable onPress={() => openAddItem()} style={styles.onboardCta}>
                      <PlusIcon size={16} color="#FFFFFF" />
                      <Text style={[styles.onboardCtaText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'முதல் பொருளைச் சேர்க்க' : 'Add First Item'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* Needs Attention — ONLY rendered when genuine alerts exist */}
              {alerts.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'கவனம் தேவை' : 'Needs Attention'} ({alerts.length})
                  </Text>
                  <View style={styles.attentionList}>
                    {alerts.slice(0, 4).map((al, i) => {
                      const img = getCategoryImage(al.category, al.itemName);
                      const isCritical = al.type === 'expired' || al.type === 'out_of_stock';
                      const badgeLabel =
                        al.type === 'expired'
                          ? isTamil
                            ? 'காலாவதியானது'
                            : 'Expired'
                          : al.type === 'out_of_stock'
                            ? isTamil
                              ? 'இருப்பு இல்லை'
                              : 'Out of Stock'
                            : al.type === 'expiring_soon'
                              ? isTamil
                                ? 'விரைவில் காலாவதி'
                                : 'Expiring Soon'
                              : isTamil
                                ? 'குறைந்த இருப்பு'
                                : 'Low Stock';
                      return (
                        <Pressable
                          key={`${al.itemId}-${al.type}-${i}`}
                          onPress={() => openDetails(al.itemId)}
                          style={styles.attentionCard}
                        >
                          <Image source={img} style={styles.attentionImg} contentFit="cover" />
                          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                            <Text style={styles.attentionName} numberOfLines={1}>
                              {al.itemName}
                            </Text>
                            <Text style={styles.attentionSub} numberOfLines={1}>
                              {al.expiryDate
                                ? `${isTamil ? 'காலாவதி' : 'Expiry'}: ${formatDate(al.expiryDate)}`
                                : `${al.quantity ?? 0} ${al.unit || ''} ${isTamil ? 'உள்ளது' : 'remaining'}`}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.attentionBadge,
                              { backgroundColor: isCritical ? '#FCECEC' : '#FEF6E2' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.attentionBadgeText,
                                { color: isCritical ? '#C83D3D' : '#946200' },
                              ]}
                            >
                              {badgeLabel}
                            </Text>
                          </View>
                          <ChevronRightIcon size={15} color="#7A8777" />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Photographic Quick Actions (2x2 Grid) */}
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'விரைவுச் செயல்கள்' : 'Quick Actions'}
                </Text>
                <View style={styles.qaGrid}>
                  {quickActions.map((qa) => (
                    <Pressable key={qa.key} onPress={qa.onPress} style={styles.qaCard}>
                      <View style={styles.qaImgWrap}>
                        <Image source={qa.image} style={styles.qaImg} contentFit="cover" />
                        <View style={[styles.qaIconBadge, { backgroundColor: qa.badgeBg }]}>
                          {qa.renderIcon()}
                        </View>
                      </View>
                      <View style={styles.qaBody}>
                        <Text style={[styles.qaTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {qa.title}
                        </Text>
                        <Text style={[styles.qaDesc, isTamil && styles.tamilRegular]} numberOfLines={2}>
                          {qa.desc}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Browse by Category (Catalogue) */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'வகை வாரியாகப் பார்' : 'Browse by Category'}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setCatFilter('all');
                      setStockFilter('all');
                      setActiveTab('inputs');
                    }}
                    style={styles.seeAllBtn}
                  >
                    <Text style={styles.seeAllText}>{isTamil ? 'அனைத்தும்' : 'See All'}</Text>
                    <ChevronRightIcon size={14} color="#164521" />
                  </Pressable>
                </View>

                <View style={styles.catGrid}>
                  {CATEGORY_CARDS.map((cat) => {
                    const count = inputItems.filter((i) => i.category === cat.key).length;
                    const hasLow = inputItems.some(
                      (i) =>
                        i.category === cat.key &&
                        typeof i.minStockThreshold === 'number' &&
                        i.quantity <= i.minStockThreshold
                    );
                    return (
                      <Pressable
                        key={cat.key}
                        onPress={() => {
                          setCatFilter(cat.key);
                          setStockFilter('all');
                          setActiveTab('inputs');
                        }}
                        style={styles.catCard}
                      >
                        <Image source={cat.image} style={styles.catImg} contentFit="cover" />
                        <View style={styles.catBody}>
                          <Text style={[styles.catTitle, isTamil && styles.tamilBold]} numberOfLines={2}>
                            {isTamil ? cat.ta : cat.en}
                          </Text>
                          <View style={styles.catMetaRow}>
                            <Text style={styles.catCount}>
                              {count} {count === 1 ? (isTamil ? 'பொருள்' : 'item') : isTamil ? 'பொருட்கள்' : 'items'}
                            </Text>
                            {hasLow ? (
                              <Text style={styles.catLowBadge}>{isTamil ? 'குறைவு' : 'Low'}</Text>
                            ) : (
                              <ChevronRightIcon size={14} color="#7A8777" />
                            )}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Recent Stock Movements — ONLY rendered when records exist */}
              {movements.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'சமீபத்திய இயக்கங்கள்' : 'Recent Stock Movements'}
                    </Text>
                    <Pressable onPress={() => setActiveTab('history')} style={styles.seeAllBtn}>
                      <Text style={styles.seeAllText}>{isTamil ? 'அனைத்தும்' : 'View All'}</Text>
                      <ChevronRightIcon size={14} color="#164521" />
                    </Pressable>
                  </View>

                  <View style={styles.movementsCard}>
                    {movements.slice(0, 4).map((mv, idx) => {
                      const pos = mv.quantityDelta >= 0;
                      return (
                        <Pressable
                          key={mv.movementId}
                          onPress={() => openDetails(mv.itemId)}
                          style={[styles.recentMvRow, idx > 0 && styles.recentMvBorder]}
                        >
                          <View
                            style={[
                              styles.mvIconCircle,
                              { backgroundColor: pos ? '#EDF6E5' : '#FFF3E8' },
                            ]}
                          >
                            {pos ? (
                              <StockInIcon size={15} color="#08752B" />
                            ) : (
                              <UsageOutIcon size={15} color="#C05612" />
                            )}
                          </View>
                          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                            <Text style={styles.recentMvTitle} numberOfLines={1}>
                              {mv.itemName}
                            </Text>
                            <Text style={styles.recentMvSub} numberOfLines={1}>
                              {mv.movementType.replace(/_/g, ' ')} • {formatDate(mv.date)}
                            </Text>
                          </View>
                          <Text style={[styles.mvDelta, { color: pos ? '#08752B' : '#C83D3D' }]}>
                            {pos ? '+' : ''}
                            {mv.quantityDelta} {mv.unit}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          ) : activeTab === 'inputs' ? (
            <View style={{ gap: 12 }}>
              <View style={styles.searchWrap}>
                <SearchIcon size={17} color="#536052" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={isTamil ? 'பொருள் தேடு...' : 'Search item (e.g. Urea, Seeds)...'}
                  placeholderTextColor="#8B9887"
                  style={styles.searchInput}
                />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {(['all', 'seed', 'fertilizer', 'pesticide', 'organic', 'equipment', 'other'] as const).map((c) => {
                  const label =
                    c === 'all'
                      ? isTamil
                        ? 'அனைத்தும்'
                        : 'All'
                      : c === 'pesticide'
                        ? isTamil
                          ? 'பாதுகாப்பு'
                          : 'Crop Protection'
                        : c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setCatFilter(c)}
                      style={[styles.filterChip, catFilter === c && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, catFilter === c && styles.filterChipTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {(
                  [
                    { key: 'all', label: 'All Status' },
                    { key: 'in_stock', label: 'In Stock' },
                    { key: 'low_stock', label: 'Low Stock' },
                    { key: 'out_of_stock', label: 'Out of Stock' },
                    { key: 'expiring_soon', label: 'Expiring Soon' },
                    { key: 'expired', label: 'Expired' },
                  ] as const
                ).map((st) => (
                  <Pressable
                    key={st.key}
                    onPress={() => setStockFilter(st.key)}
                    style={[styles.miniChip, stockFilter === st.key && styles.miniChipActive]}
                  >
                    <Text style={[styles.miniChipText, stockFilter === st.key && styles.miniChipTextActive]}>
                      {st.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {filteredInputs.length === 0 ? (
                <View style={styles.emptyCard}>
                  <BoxIcon size={30} color="#164521" />
                  <Text style={styles.emptyTitle}>
                    {inputItems.length === 0
                      ? isTamil
                        ? 'பண்ணை இடுபொருட்களை நிர்வகிக்கத் தொடங்குங்கள்'
                        : 'Start your farm inventory'
                      : isTamil
                        ? 'பொருந்தும் பொருட்கள் இல்லை'
                        : 'No items match your filters'}
                  </Text>
                  <Text style={styles.emptySub}>
                    {inputItems.length === 0
                      ? isTamil
                        ? 'விதைகள், உரங்கள் மற்றும் இடுபொருட்களைப் பதிவு செய்யுங்கள்.'
                        : 'Keep track of your seeds, fertilizers, supplies and harvested produce.'
                      : isTamil
                        ? 'வேறு வடிகட்டியைத் தேர்ந்தெடுக்கவும்.'
                        : 'Try clearing search or choosing another category.'}
                  </Text>
                  <Pressable
                    onPress={() => openAddItem(catFilter !== 'all' ? catFilter : undefined)}
                    style={styles.primaryCta}
                  >
                    <PlusIcon size={16} color="#FFFFFF" />
                    <Text style={styles.primaryCtaText}>
                      {isTamil ? 'முதல் பொருளைச் சேர்க்க' : 'Add First Item'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                filteredInputs.map((item) => {
                  const img = getCategoryImage(item.category, item.name);
                  const isOut = item.quantity <= 0;
                  const isLow =
                    !isOut &&
                    typeof item.minStockThreshold === 'number' &&
                    item.quantity <= item.minStockThreshold;
                  const exp = isExpired(item.expiryDate);
                  const badge = exp
                    ? { label: 'Expired', bg: '#FCECEC', fg: '#C83D3D' }
                    : isOut
                      ? { label: 'Out of Stock', bg: '#FCECEC', fg: '#C83D3D' }
                      : isLow
                        ? { label: 'Low Stock', bg: '#FEF6E2', fg: '#946200' }
                        : { label: 'In Stock', bg: '#EDF6E5', fg: '#164521' };

                  return (
                    <View key={item.itemId} style={styles.itemCard}>
                      <Pressable onPress={() => openDetails(item.itemId)} style={styles.itemTopRow}>
                        <Image source={img} style={styles.itemThumb} contentFit="cover" />
                        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.itemMeta} numberOfLines={1}>
                            {item.category === 'other' && item.customCategory
                              ? item.customCategory
                              : item.category === 'pesticide'
                                ? 'Crop Protection'
                                : item.category}
                            {item.expiryDate ? ` • Exp ${formatDate(item.expiryDate)}` : ''}
                          </Text>
                          <View style={styles.itemQtyRow}>
                            <Text style={styles.itemQty}>
                              {item.quantity} {item.unit}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                                {badge.label}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <Pressable onPress={() => setMenuItem(item)} style={styles.moreBtn}>
                          <MoreDotsIcon size={18} color="#465742" />
                        </Pressable>
                      </Pressable>

                      <View style={styles.itemActionRow}>
                        <Pressable onPress={() => openAction('stock_in', item.itemId)} style={styles.itemBtnSoft}>
                          <Text style={styles.itemBtnSoftText}>{isTamil ? 'இருப்பு சேர்' : 'Stock In'}</Text>
                        </Pressable>
                        {item.category !== 'equipment' ? (
                          <Pressable onPress={() => openAction('usage', item.itemId)} style={styles.itemBtnDark}>
                            <Text style={styles.itemBtnDarkText}>{isTamil ? 'பயன்பாடு' : 'Record Usage'}</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : activeTab === 'harvest' ? (
            <View style={{ gap: 12 }}>
              {harvestItems.length === 0 ? (
                <View style={styles.onboardCard}>
                  <Image source={QA_HARVEST_STOCK} style={styles.onboardImg} contentFit="cover" />
                  <View style={styles.onboardBody}>
                    <Text style={[styles.onboardTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'அறுவடை இருப்பு இன்னும் இல்லை' : 'No harvest stock recorded yet.'}
                    </Text>
                    <Text style={styles.onboardDesc}>
                      {isTamil
                        ? 'அறுவடை பதிவு செய்யும்போது "அறுவடை இருப்பில் சேர்க்க" என்பதை இயக்கவும்.'
                        : 'Enable "Add to Harvest Stock" when recording a harvest in Crops & Harvest.'}
                    </Text>
                    <Pressable
                      onPress={() => router.push('/my-farm/crops' as never)}
                      style={styles.onboardCta}
                    >
                      <Text style={styles.onboardCtaText}>
                        {isTamil ? 'பயிர்கள் & அறுவடை' : 'Go to Crops & Harvest'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                harvestItems.map((h) => (
                  <View key={h.itemId} style={styles.itemCard}>
                    <View style={styles.itemTopRow}>
                      <Image source={getCropImageSource(h.name)} style={styles.itemThumb} contentFit="cover" />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={styles.itemName}>{h.name}</Text>
                        <Text style={styles.itemMeta}>
                          {isTamil ? 'கையிருப்பு: ' : 'Available: '}
                          {h.quantity} {h.unit}
                          {h.soldQuantity ? ` • Sold: ${h.soldQuantity} ${h.unit}` : ''}
                        </Text>
                        {h.pendingReceivableInr && h.pendingReceivableInr > 0 ? (
                          <Text style={styles.pendingWarn}>
                            Pending payment: ₹{Math.round(h.pendingReceivableInr).toLocaleString('en-IN')}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.itemActionRow}>
                      <Pressable onPress={() => openAction('sale', h.itemId)} style={styles.itemBtnDark}>
                        <Text style={styles.itemBtnDarkText}>{isTamil ? 'விற்பனை' : 'Record Sale'}</Text>
                      </Pressable>
                      <Pressable onPress={() => openAction('personal_consumption', h.itemId)} style={styles.itemBtnSoft}>
                        <Text style={styles.itemBtnSoftText}>{isTamil ? 'பயன்பாடு' : 'Consume'}</Text>
                      </Pressable>
                      <Pressable onPress={() => openAction('loss_damage', h.itemId)} style={styles.itemBtnSoft}>
                        <Text style={styles.itemBtnSoftText}>{isTamil ? 'சேதம்' : 'Loss'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {(['all', 'stock_in', 'usage', 'harvest_received', 'sale', 'adjustment'] as const).map((mt) => (
                  <Pressable
                    key={mt}
                    onPress={() => setMvTypeFilter(mt)}
                    style={[styles.filterChip, mvTypeFilter === mt && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, mvTypeFilter === mt && styles.filterChipTextActive]}>
                      {mt === 'all' ? 'All' : mt.replace(/_/g, ' ')}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {filteredMovements.length === 0 ? (
                <View style={styles.emptyCard}>
                  <HistoryIcon size={30} color="#164521" />
                  <Text style={styles.emptyTitle}>
                    {isTamil ? 'இருப்பு இயக்கப் பதிவுகள் இல்லை' : 'Record your first stock movement.'}
                  </Text>
                </View>
              ) : (
                filteredMovements.map((mv) => {
                  const pos = mv.quantityDelta >= 0;
                  return (
                    <Pressable key={mv.movementId} onPress={() => openDetails(mv.itemId)} style={styles.mvCard}>
                      <View
                        style={[
                          styles.mvIconCircle,
                          { backgroundColor: pos ? '#EDF6E5' : '#FFF3E8' },
                        ]}
                      >
                        {pos ? (
                          <StockInIcon size={15} color="#08752B" />
                        ) : (
                          <UsageOutIcon size={15} color="#C05612" />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {mv.itemName}
                        </Text>
                        <Text style={styles.itemMeta}>
                          {mv.movementType.replace(/_/g, ' ')} • {formatDate(mv.date)}
                          {mv.cropName ? ` • ${mv.cropName}` : ''}
                        </Text>
                        {mv.linkedFinanceEntryId ? (
                          <Text style={styles.finLinkedTag}>Linked to Farm Finances</Text>
                        ) : null}
                      </View>
                      <Text style={[styles.mvDelta, { color: pos ? '#08752B' : '#C83D3D' }]}>
                        {pos ? '+' : ''}
                        {mv.quantityDelta} {mv.unit}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <FarmSelectorModal
        visible={farmSelectorOpen}
        onClose={() => setFarmSelectorOpen(false)}
        farms={farms}
        activeFarmId={targetFarm?.farmId ?? null}
        onSelectFarm={(nextFarmId) => {
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
          setFarmSelectorOpen(false);
        }}
        onAddFarm={() => {
          setFarmSelectorOpen(false);
          router.push('/onboarding/farm-location?mode=add' as never);
        }}
      />

      <Modal visible={!!menuItem} transparent animationType="fade" onRequestClose={() => setMenuItem(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuItem(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sectionTitle}>{menuItem?.name}</Text>
            <Pressable onPress={() => menuItem && openDetails(menuItem.itemId)} style={styles.modalRow}>
              <Text style={styles.modalRowText}>{isTamil ? 'முழு விவரம் & வரலாறு' : 'View Details & History'}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const it = menuItem;
                setMenuItem(null);
                if (it && targetFarm) {
                  router.push(
                    `/my-farm/add-inventory-item?farmId=${encodeURIComponent(targetFarm.farmId)}&itemId=${encodeURIComponent(it.itemId)}` as never
                  );
                }
              }}
              style={styles.modalRow}
            >
              <Text style={styles.modalRowText}>{isTamil ? 'திருத்து' : 'Edit Item'}</Text>
            </Pressable>
            <Pressable
              onPress={() => menuItem && handleArchiveItem(menuItem)}
              style={[styles.modalRow, { backgroundColor: '#FCECEC' }]}
            >
              <Text style={[styles.modalRowText, { color: '#C83D3D' }]}>
                {isTamil ? 'காப்பகப்படுத்து' : 'Archive Item'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    minHeight: 196,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: '#DCE5D7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextWrap: { gap: 4, maxWidth: '82%' },
  heroTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 24, color: '#142A10' },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#3F523B', lineHeight: 19 },
  farmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.96)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CFE0C6',
    marginTop: 8,
    minHeight: 36,
  },
  farmPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521', maxWidth: 180 },
  navStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: '#F4F7F1',
    borderWidth: 1,
    borderColor: '#E3E9DF',
    minHeight: 44,
  },
  navPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  navLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  navLabelActive: { color: '#FFFFFF' },
  body: { paddingHorizontal: 16, paddingTop: 6, gap: 20 },
  errorBox: { backgroundColor: '#FCECEC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#F5C2C0' },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#C83D3D' },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 30,
    backgroundColor: '#F8FAF6',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  loadingText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE6D5',
    padding: 16,
    gap: 14,
    shadowColor: '#142A10',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  summaryHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryOverline: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#4B5E47' },
  summaryValueText: { fontFamily: 'Sora_800ExtraBold', fontSize: 27, color: '#142A10' },
  summaryValueMuted: { fontSize: 22, color: '#3F523B' },
  summaryMetaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#5E6F5A' },
  summaryCoinWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#E4F1DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryDivider: { height: 1, backgroundColor: '#E4ECE0' },
  summaryStatsRow: { flexDirection: 'row', alignItems: 'center' },
  summaryStatCol: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 4 },
  summaryStatHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  summaryStatNum: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  summaryStatLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  summaryVertDivider: { width: 1, height: 30, backgroundColor: '#E4ECE0' },
  onboardCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE6D5',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#142A10',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  onboardImg: { width: '100%', height: 128 },
  onboardBody: { padding: 16, gap: 6 },
  onboardTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  onboardDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  onboardCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#164521',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 18,
    marginTop: 8,
    minHeight: 48,
  },
  onboardCtaText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#FFFFFF' },
  sectionBlock: { gap: 10 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, justifyContent: 'center' },
  seeAllText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  attentionList: { gap: 8 },
  attentionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E9DFC5',
    padding: 10,
    minHeight: 64,
  },
  attentionImg: { width: 46, height: 46, borderRadius: 10, backgroundColor: '#F3F7F0' },
  attentionName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  attentionSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  attentionBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  attentionBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  qaCard: {
    width: '48.2%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#142A10',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  qaImgWrap: { position: 'relative', width: '100%', height: 86 },
  qaImg: { width: '100%', height: '100%' },
  qaIconBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  qaBody: { padding: 11, gap: 2 },
  qaTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  qaDesc: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052', lineHeight: 16 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: '48.2%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  catImg: { width: '100%', height: 96 },
  catBody: { padding: 10, gap: 4 },
  catTitle: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10', lineHeight: 18 },
  catMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catCount: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  catLowBadge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10.5,
    color: '#946200',
    backgroundColor: '#FEF6E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  movementsCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
  },
  recentMvRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  recentMvBorder: { borderTopWidth: 1, borderTopColor: '#EEF2EB' },
  mvIconCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  recentMvTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  recentMvSub: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052', textTransform: 'capitalize' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    minHeight: 48,
  },
  searchInput: { flex: 1, fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#142A10' },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F3F7F0',
    minHeight: 40,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: '#164521' },
  filterChipText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#2B3E26', textTransform: 'capitalize' },
  filterChipTextActive: { color: '#FFFFFF' },
  miniChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    backgroundColor: '#FFFFFF',
  },
  miniChipActive: { backgroundColor: '#EDF6E5', borderColor: '#164521' },
  miniChipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#465742' },
  miniChipTextActive: { color: '#164521', fontFamily: 'Manrope_700Bold' },
  emptyCard: {
    backgroundColor: '#FAFBF9',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', textAlign: 'center' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center' },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#164521',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
    minHeight: 48,
  },
  primaryCtaText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 12,
    gap: 10,
  },
  itemTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemThumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: '#EDF6E5' },
  itemName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', textTransform: 'capitalize' },
  itemQtyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  itemQty: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  statusBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5 },
  pendingWarn: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#946200' },
  moreBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  itemActionRow: { flexDirection: 'row', gap: 8 },
  itemBtnSoft: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  itemBtnSoftText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  itemBtnDark: {
    flex: 1,
    backgroundColor: '#164521',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  itemBtnDarkText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  mvCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 12,
  },
  mvDelta: { fontFamily: 'Sora_700Bold', fontSize: 14 },
  finLinkedTag: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: '#08752B' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,28,12,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 10,
  },
  modalRow: { padding: 14, borderRadius: 12, backgroundColor: '#F5F7F3', minHeight: 48, justifyContent: 'center' },
  modalRowText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
