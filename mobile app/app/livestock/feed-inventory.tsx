import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { BellIcon } from '../../components/home/HomeIcons';
import { INVENTORY_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  createMissingFinanceExpense,
  fetchFarmFeedInventory,
  fetchFarmStockCoverage,
  fetchFeedAlertSummary,
  fetchFeedNotificationSettings,
  fetchFeedStockTransactions,
  fetchIngredientInventoryDetails,
  updateFeedNotificationSettings,
  updateIngredientThreshold,
  type FeedAlertSummary,
  type FeedInventoryItem,
  type FeedNotificationSettings,
  type FeedStockMovementItem,
  type IngredientCoverageItem,
  type StockStatus,
} from '../../services/feedInventoryService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  lowBg: '#FFF4D6',
  lowText: '#B45309',
  outBg: '#FDEBEC',
  outText: '#DC2626',
  neutralBg: '#F3F5F2',
};

type InvTab = 'stock' | 'transactions' | 'settings';
type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'not_recorded';
type TxFilter = 'all' | 'added' | 'usage' | 'wastage' | 'correction';

function getCategoryMeta(cat: string): { en: string; ta: string; image: any } {
  const k = String(cat || '').toLowerCase();
  if (k.includes('green')) return { en: 'Green Fodder', ta: 'பசுந்தீவனம்', image: INVENTORY_ASSETS.greenFodder };
  if (k.includes('dry')) return { en: 'Dry Fodder', ta: 'உலர் தீவனம்', image: INVENTORY_ASSETS.dryFodder };
  if (k.includes('protein')) return { en: 'Protein Feed', ta: 'புரதத் தீவனம்', image: INVENTORY_ASSETS.proteinFeed };
  if (k.includes('energy')) return { en: 'Energy Feed', ta: 'ஆற்றல் தீவனம்', image: INVENTORY_ASSETS.energyFeed };
  if (k.includes('mineral') || k.includes('supplement')) return { en: 'Mineral Mixture', ta: 'தாது உப்பு', image: INVENTORY_ASSETS.mineralMixture };
  if (k.includes('calf')) return { en: 'Calf Feed', ta: 'கன்றுத் தீவனம்', image: INVENTORY_ASSETS.calfFeed };
  if (k.includes('silage')) return { en: 'Silage', ta: 'ஊறுகாய் புல்', image: INVENTORY_ASSETS.silage };
  return { en: 'Commercial Feed', ta: 'கலப்புத் தீவனம்', image: INVENTORY_ASSETS.commercialFeed };
}

function LeafIcon({ color = C.action, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 19C5 10 12 4 20 4c0 8-6 15-15 15Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M5 19l6-6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function WarnIcon({ color = '#D97706', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3L2 20h20L12 3Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M12 9v4M12 17h.01" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function EmptyBoxIcon({ color = C.outText, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="5" width="16" height="14" rx="2" stroke={color} strokeWidth="2" />
      <Path d="M9 10l6 6M15 10l-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function SearchSvg({ color = C.forest, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth="2" />
      <Path d="M16.5 16.5L21 21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function FilterSvg({ color = C.forest, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h16M7 12h10M10 17h4" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export default function FeedInventoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [tab, setTab] = useState<InvTab>('stock');
  const [selectedItem, setSelectedItem] = useState<FeedInventoryItem | null>(null);
  const [recentMovements, setRecentMovements] = useState<FeedStockMovementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FeedInventoryItem[]>([]);
  const [summary, setSummary] = useState({ totalItems: 0, lowStockCount: 0, outOfStockCount: 0 });
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [transactions, setTransactions] = useState<FeedStockMovementItem[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<FeedStockMovementItem | null>(null);

  const [editingThresholdItem, setEditingThresholdItem] = useState<FeedInventoryItem | null>(null);
  const [thresholdInput, setThresholdInput] = useState('');
  const [savingThreshold, setSavingThreshold] = useState(false);

  const [alertSummary, setAlertSummary] = useState<FeedAlertSummary | null>(null);
  const [coverageByIngredient, setCoverageByIngredient] = useState<Record<string, IngredientCoverageItem>>({});
  const [notifSettings, setNotifSettings] = useState<FeedNotificationSettings | null>(null);

  const loadFeedInventory = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [res, sumRes, covRes, prefRes] = await Promise.all([
      fetchFarmFeedInventory(s, activeFarmId),
      fetchFeedAlertSummary(s, activeFarmId),
      fetchFarmStockCoverage(s, activeFarmId),
      fetchFeedNotificationSettings(s, activeFarmId),
    ]);
    setItems(res.items);
    setSummary(res.summary);
    setPendingSyncCount(res.pendingSyncCount);
    if (sumRes.summary) setAlertSummary(sumRes.summary);
    const covMap: Record<string, IngredientCoverageItem> = {};
    for (const c of covRes.items) covMap[c.ingredientId] = c;
    setCoverageByIngredient(covMap);
    setNotifSettings(prefRes.settings);
    setLoading(false);
  }, [activeFarmId]);

  const loadTransactions = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setTxLoading(true);
    const res = await fetchFeedStockTransactions(s, activeFarmId, 1, 30);
    setTransactions(res.transactions);
    setTxLoading(false);
  }, [activeFarmId]);

  useFocusEffect(
    useCallback(() => {
      loadFeedInventory();
      if (tab === 'transactions') loadTransactions();
    }, [loadFeedInventory, loadTransactions, tab])
  );

  useEffect(() => {
    if (tab === 'transactions') loadTransactions();
  }, [tab, loadTransactions]);

  const openStockDetails = async (item: FeedInventoryItem) => {
    setSelectedItem(item);
    setRecentMovements([]);
    const s = sessionRef.current;
    if (s && activeFarmId) {
      const det = await fetchIngredientInventoryDetails(s, activeFarmId, item.ingredientId);
      if (det.item) setSelectedItem(det.item);
      setRecentMovements(det.recentMovements);
    }
  };

  const handleBack = useCallback(() => {
    if (selectedItem) {
      setSelectedItem(null);
      return true;
    }
    if (tab !== 'stock') {
      setTab('stock');
      return true;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/livestock' as any);
    }
    return true;
  }, [selectedItem, tab, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (stockFilter !== 'all' && it.stockStatus !== stockFilter) return false;
      if (!q) return true;
      return (
        it.feedName.toLowerCase().includes(q) ||
        it.feedNameTa.toLowerCase().includes(q) ||
        getCategoryMeta(it.category).en.toLowerCase().includes(q)
      );
    });
  }, [items, stockFilter, searchQuery]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') return transactions;
    if (txFilter === 'added') {
      return transactions.filter((t) => t.movementType === 'stock_addition' || t.movementType === 'opening_stock');
    }
    if (txFilter === 'usage') return transactions.filter((t) => t.movementType === 'feed_usage');
    if (txFilter === 'wastage') return transactions.filter((t) => t.movementType === 'wastage');
    return transactions.filter((t) => t.movementType === 'stock_correction');
  }, [transactions, txFilter]);

  const hasAlerts = summary.lowStockCount > 0 || summary.outOfStockCount > 0;

  const renderStatusBadge = (status: StockStatus) => {
    if (status === 'in_stock') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: C.softGreen }]}>
          <Text style={[styles.statusText, { color: C.action }]}>
            ✓ {isTamil ? 'கையிருப்பில் உள்ளது' : 'In Stock'}
          </Text>
        </View>
      );
    }
    if (status === 'low_stock') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: C.lowBg }]}>
          <Text style={[styles.statusText, { color: C.lowText }]}>
            ▲ {isTamil ? 'குறைந்த இருப்பு' : 'Low Stock'}
          </Text>
        </View>
      );
    }
    if (status === 'out_of_stock') {
      return (
        <View style={[styles.statusBadge, { backgroundColor: C.outBg }]}>
          <Text style={[styles.statusText, { color: C.outText }]}>
            × {isTamil ? 'இருப்பு இல்லை' : 'Out of Stock'}
          </Text>
        </View>
      );
    }
    return (
      <View style={[styles.statusBadge, { backgroundColor: C.neutralBg }]}>
        <Text style={[styles.statusText, { color: C.sub }]}>
          {isTamil ? 'இருப்பு பதிவில்லை' : 'Stock Not Recorded'}
        </Text>
      </View>
    );
  };

  const getSourceLabel = (src: string) => {
    if (src === 'purchased') return isTamil ? 'வாங்கியது' : 'Purchased Stock';
    if (src === 'own_farm') return isTamil ? 'சொந்த பண்ணை' : 'Own Farm Production';
    if (src === 'opening_stock') return isTamil ? 'தொடக்க இருப்பு' : 'Opening Stock';
    if (src === 'usage') return isTamil ? 'தீவனப் பயன்பாடு' : 'Feed Usage';
    if (src === 'wastage') return isTamil ? 'தீவன வீணாவது' : 'Wastage';
    if (src === 'correction') return isTamil ? 'இருப்பு திருத்தம்' : 'Stock Correction';
    return src;
  };

  // ==================== STOCK DETAILS SCREEN ====================
  if (selectedItem) {
    const catMeta = getCategoryMeta(selectedItem.category);
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
          <Pressable onPress={handleBack} style={styles.circleBtn} accessibilityRole="button">
            <BackArrowIcon size={20} color={C.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
              {isTamil ? selectedItem.feedNameTa : selectedItem.feedName}
            </Text>
            <Text style={[styles.headerSub, isTamil && styles.tamilBody]} numberOfLines={1}>
              {isTamil ? 'இருப்பு விவரங்கள்' : 'Stock Details'}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setSelectedItem(null);
              setTab('settings');
            }}
            style={styles.circleBtn}
            accessibilityLabel="Inventory settings"
          >
            <BellIcon size={19} color={C.text} />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: Math.max(insets.bottom, 16) + 84 }}
        >
          <Image source={INVENTORY_ASSETS.hero} style={styles.heroBanner} contentFit="cover" />

          <View style={styles.overviewCard}>
            <Image source={catMeta.image} style={styles.detailThumb} contentFit="cover" />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.overviewTopRow}>
                <Text style={[styles.itemName, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {isTamil ? selectedItem.feedNameTa : selectedItem.feedName}
                </Text>
                {renderStatusBadge(selectedItem.stockStatus)}
              </View>
              <Text style={[styles.itemCategory, isTamil && styles.tamilBody]}>
                {isTamil ? catMeta.ta : catMeta.en}
              </Text>
              <Text style={styles.detailQty}>
                {selectedItem.quantity !== null
                  ? `${selectedItem.quantity} ${selectedItem.unit}`
                  : isTamil ? 'பதிவு செய்யப்படவில்லை' : 'Not recorded'}
              </Text>
              {selectedItem.lowStockThreshold !== null ? (
                <Text style={styles.thresholdNote}>
                  {isTamil ? 'குறைந்த இருப்பு வரம்பு' : 'Low-stock threshold'}: {selectedItem.lowStockThreshold} {selectedItem.unit}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'நுகர்வு முன்னறிவிப்பு' : 'Consumption Forecast'}
            </Text>
            <Text style={[styles.metaBody, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'மீதமுள்ள இருப்பைக் கணிக்கப் போதுமான பயன்பாட்டு வரலாறு இல்லை.'
                : 'Insufficient usage history to estimate remaining stock.'}
            </Text>
          </View>

          <View style={styles.detailActionRow}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/livestock/add-stock' as any,
                  params: { ingredientId: selectedItem.ingredientId },
                })
              }
              style={styles.primaryBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                + {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/livestock/record-usage' as any,
                  params: { ingredientId: selectedItem.ingredientId },
                })
              }
              style={styles.secondaryOutlineBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'பயன்பாடு பதிவு' : 'Record Usage'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.detailActionRow}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/livestock/record-wastage' as any,
                  params: { ingredientId: selectedItem.ingredientId },
                })
              }
              style={styles.secondaryActionBtn}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryActionBtnText}>
                {isTamil ? 'வீணாவது பதிவு' : 'Record Wastage'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/livestock/stock-correction' as any,
                  params: { ingredientId: selectedItem.ingredientId },
                })
              }
              style={styles.secondaryActionBtn}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryActionBtnText}>
                {isTamil ? 'இருப்பு திருத்தம்' : 'Correct Stock'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionRow}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'சமீபத்திய பரிவர்த்தனைகள்' : 'Recent Stock Transactions'}
              </Text>
              <Pressable
                onPress={() => {
                  setSelectedItem(null);
                  setTab('transactions');
                }}
              >
                <Text style={styles.viewAllLink}>{isTamil ? 'அனைத்தும் ›' : 'View All ›'}</Text>
              </Pressable>
            </View>
            {recentMovements.length === 0 ? (
              <Text style={[styles.metaBody, isTamil && styles.tamilBody]}>
                {isTamil ? 'பரிவர்த்தனைகள் இன்னும் இல்லை.' : 'No transactions recorded yet.'}
              </Text>
            ) : (
              recentMovements.map((m) => {
                const isUsage = m.movementType === 'feed_usage' || m.quantityAdded < 0;
                return (
                  <Pressable
                    key={m._id}
                    onPress={() => setSelectedTx(m)}
                    style={styles.txRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txTitle}>{getSourceLabel(m.stockSource)}</Text>
                      <Text style={styles.txSub}>
                        {m.recordedDate}
                        {m.recipientSummary ? ` · ${m.recipientSummary}` : ''}
                      </Text>
                    </View>
                    <Text style={isUsage ? styles.txQtyDeduct : styles.txQtyAdd}>
                      {m.quantityAdded > 0 ? `+${m.quantityAdded}` : m.quantityAdded} {m.canonicalUnit}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>
        </ScrollView>

        <KrishiBottomNav activeTab="livestock" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <Pressable onPress={handleBack} style={styles.circleBtn} accessibilityRole="button">
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
            {isTamil ? 'தீவன இருப்பு' : 'Feed Inventory'}
          </Text>
          <Text style={[styles.headerSub, isTamil && styles.tamilBody]} numberOfLines={1}>
            {isTamil ? 'உங்கள் கால்நடை தீவன இருப்பை நிர்வகிக்கவும்' : 'Manage your cattle feed stock'}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/livestock/feed-alerts' as any)}
          style={styles.circleBtn}
          accessibilityLabel="Feed Alerts"
        >
          <BellIcon size={19} color={C.text} />
          {hasAlerts || (alertSummary?.unreadCount || 0) > 0 ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        {(
          [
            { id: 'stock', en: 'Stock', ta: 'இருப்பு' },
            { id: 'transactions', en: 'Transactions', ta: 'பரிவர்த்தனைகள்' },
            { id: 'settings', en: 'Settings', ta: 'அமைப்புகள்' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabPillText, active && styles.tabPillTextActive, isTamil && styles.tamilBold]}>
                {isTamil ? t.ta : t.en}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: Math.max(insets.bottom, 16) + 84 }}
      >
        {tab === 'stock' ? (
          <>
            <Image source={INVENTORY_ASSETS.hero} style={styles.heroBanner} contentFit="cover" />

            {pendingSyncCount > 0 ? (
              <View style={styles.pendingBanner}>
                <Text style={styles.pendingBannerText}>
                  {isTamil
                    ? `${pendingSyncCount} இருப்புப் பதிவுகள் ஒத்திசைவிற்குக் காத்திருக்கின்றன.`
                    : `${pendingSyncCount} stock addition(s) saved locally — pending synchronization.`}
                </Text>
              </View>
            ) : null}

            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, { backgroundColor: C.softGreen, borderColor: '#CFE5C5' }]}>
                <LeafIcon color={C.action} size={18} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    {isTamil ? 'தீவனங்கள்' : 'Feed Items'}
                  </Text>
                  <Text style={styles.summaryValue}>{summary.totalItems}</Text>
                </View>
              </View>

              <View style={[styles.summaryCard, { backgroundColor: C.lowBg, borderColor: '#FDE68A' }]}>
                <WarnIcon color="#D97706" size={18} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    {isTamil ? 'குறைவு' : 'Low Stock'}
                  </Text>
                  <Text style={styles.summaryValue}>{summary.lowStockCount}</Text>
                </View>
              </View>

              <View style={[styles.summaryCard, { backgroundColor: C.outBg, borderColor: '#FECACA' }]}>
                <EmptyBoxIcon color={C.outText} size={18} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    {isTamil ? 'இல்லை' : 'Out of Stock'}
                  </Text>
                  <Text style={styles.summaryValue}>{summary.outOfStockCount}</Text>
                </View>
              </View>
            </View>

            <View style={styles.qaRow}>
              <Pressable
                onPress={() => router.push('/livestock/add-stock' as any)}
                style={styles.qaCard}
                accessibilityRole="button"
              >
                <Image source={INVENTORY_ASSETS.addStock} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient
                  colors={['rgba(16,38,22,0.08)', 'rgba(16,38,22,0.82)']}
                  locations={[0.25, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.qaPill}>
                  <Text style={[styles.qaPillText, isTamil && styles.tamilBold]}>
                    + {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => router.push('/livestock/record-usage' as any)}
                style={styles.qaCard}
                accessibilityRole="button"
              >
                <Image source={INVENTORY_ASSETS.recordUsage} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient
                  colors={['rgba(16,38,22,0.08)', 'rgba(16,38,22,0.82)']}
                  locations={[0.25, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.qaPill}>
                  <Text style={[styles.qaPillText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'பயன்பாடு பதிவு' : 'Record Usage'}
                  </Text>
                </View>
              </Pressable>
            </View>

            <View style={styles.secondaryActionsRow}>
              <Pressable
                onPress={() => router.push('/livestock/record-wastage' as any)}
                style={styles.secondaryActionBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryActionBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'தீவன வீணாவது' : 'Record Wastage'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/livestock/stock-correction' as any)}
                style={styles.secondaryActionBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryActionBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'இருப்பு திருத்தம்' : 'Correct Stock'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/livestock/feed-analytics' as any)}
                style={styles.secondaryActionBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryActionBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பகுப்பாய்வு' : 'Analytics'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/livestock/feed-alerts' as any)}
                style={styles.secondaryActionBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryActionBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'எச்சரிக்கைகள்' : 'Alerts'}
                  {(alertSummary?.unreadCount || 0) > 0 ? ` (${alertSummary?.unreadCount})` : ''}
                </Text>
              </Pressable>
            </View>

            <View style={styles.sectionRow}>
              <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'உள்ள தீவன இருப்பு' : 'Available Feed Stock'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => setShowSearch((s) => !s)}
                  style={[styles.iconToolBtn, showSearch && styles.iconToolBtnActive]}
                  accessibilityLabel="Search feed stock"
                >
                  <SearchSvg />
                </Pressable>
                <Pressable
                  onPress={() => setShowFilters((s) => !s)}
                  style={[styles.iconToolBtn, showFilters && styles.iconToolBtnActive]}
                  accessibilityLabel="Filter feed stock"
                >
                  <FilterSvg />
                </Pressable>
              </View>
            </View>

            {showSearch ? (
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={isTamil ? 'தீவனப் பெயரைத் தேடவும்...' : 'Search feed ingredient...'}
                placeholderTextColor={C.sub}
                style={styles.searchInput}
              />
            ) : null}

            {showFilters ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(
                  [
                    { id: 'all', en: 'All Stock', ta: 'அனைத்தும்' },
                    { id: 'in_stock', en: 'In Stock', ta: 'கையிருப்பில்' },
                    { id: 'low_stock', en: 'Low Stock', ta: 'குறைவு' },
                    { id: 'out_of_stock', en: 'Out of Stock', ta: 'இல்லை' },
                    { id: 'not_recorded', en: 'Stock Not Recorded', ta: 'பதிவில்லை' },
                  ] as const
                ).map((f) => {
                  const active = stockFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setStockFilter(f.id)}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                        {isTamil ? f.ta : f.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {loading ? (
              <ActivityIndicator size="small" color={C.action} style={{ marginTop: 18 }} />
            ) : filteredItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Image source={INVENTORY_ASSETS.stockAlerts} style={styles.emptyHeroImg} contentFit="cover" />
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'தீவன இருப்பு பதிவு செய்யப்படவில்லை' : 'No feed stock recorded'}
                </Text>
                <Text style={[styles.metaBody, isTamil && styles.tamilBody, { textAlign: 'center' }]}>
                  {isTamil
                    ? 'இருப்பு மற்றும் பயன்பாட்டைக் கண்காணிக்க உங்கள் தீவனத்தைச் சேர்க்கவும்.'
                    : 'Add your available feed to start tracking stock and usage.'}
                </Text>
                <Pressable
                  onPress={() => router.push('/livestock/add-stock' as any)}
                  style={[styles.primaryBtn, { alignSelf: 'stretch', marginTop: 4 }]}
                >
                  <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                    + {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {filteredItems.map((item) => {
                  const catMeta = getCategoryMeta(item.category);
                  return (
                    <Pressable
                      key={item.ingredientId}
                      onPress={() => openStockDetails(item)}
                      style={styles.stockRowCard}
                      accessibilityRole="button"
                    >
                      <Image source={catMeta.image} style={styles.stockThumb} contentFit="cover" />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.itemName, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {isTamil ? item.feedNameTa : item.feedName}
                        </Text>
                        <Text style={[styles.itemCategory, isTamil && styles.tamilBody]} numberOfLines={1}>
                          {isTamil ? catMeta.ta : catMeta.en}
                          {coverageByIngredient[item.ingredientId]?.coverageAvailable &&
                          coverageByIngredient[item.ingredientId]?.estimatedRemainingDays !== null
                            ? ` · ~${coverageByIngredient[item.ingredientId].estimatedRemainingDays}${isTamil ? ' நா' : 'd'}`
                            : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Text style={styles.stockQty}>
                          {item.quantity !== null ? `${item.quantity} ${item.unit}` : '—'}
                        </Text>
                        {renderStatusBadge(item.stockStatus)}
                      </View>
                      <Text style={styles.chevron}>›</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : null}

        {tab === 'transactions' ? (
          <>
            <Image source={INVENTORY_ASSETS.stockTransactions} style={styles.heroBanner} contentFit="cover" />
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/livestock/record-usage' as any,
                  params: { mode: 'history' },
                })
              }
              style={styles.feedingHistoryBannerBtn}
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'உண்மையான தீவன வரலாற்றைக் காண்க ›' : 'View Actual Feeding History ›'}
              </Text>
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(
                [
                  { id: 'all', en: 'All', ta: 'அனைத்தும்' },
                  { id: 'added', en: 'Stock Added', ta: 'சேர்த்தவை' },
                  { id: 'usage', en: 'Feed Usage', ta: 'பயன்பாடு' },
                  { id: 'wastage', en: 'Wastage', ta: 'சேதம்' },
                  { id: 'correction', en: 'Stock Correction', ta: 'திருத்தம்' },
                ] as const
              ).map((f) => {
                const active = txFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setTxFilter(f.id)}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                      {isTamil ? f.ta : f.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {txLoading ? (
              <ActivityIndicator size="small" color={C.action} style={{ marginTop: 18 }} />
            ) : filteredTransactions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'இருப்புப் பரிவர்த்தனைகள் இல்லை' : 'No stock transactions yet'}
                </Text>
                <Text style={[styles.metaBody, isTamil && styles.tamilBody, { textAlign: 'center' }]}>
                  {txFilter === 'added' || txFilter === 'all'
                    ? isTamil
                      ? 'இருப்பு சேர்க்கப்பட்டவுடன் பரிவர்த்தனை வரலாறு இங்கே தோன்றும்.'
                      : 'Stock additions will appear here once recorded.'
                    : isTamil
                    ? 'பயன்பாடு, சேதம் மற்றும் திருத்தப் பதிவுகள் அடுத்த கட்டங்களில் (FI3+) இயக்கப்படும்.'
                    : 'Feed usage, wastage, and correction logs are scheduled for FI3+.'}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {filteredTransactions.map((tx) => {
                  const isUsage = tx.movementType === 'feed_usage' || tx.quantityAdded < 0;
                  return (
                    <Pressable
                      key={tx._id}
                      onPress={() => setSelectedTx(tx)}
                      style={styles.txCard}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.itemName, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {isTamil ? tx.feedNameTa || tx.feedName : tx.feedName || tx.ingredientId}
                        </Text>
                        <Text style={styles.txSub} numberOfLines={1}>
                          {tx.recordedDate} · {getSourceLabel(tx.stockSource)}
                          {tx.recipientSummary ? ` · ${tx.recipientSummary}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={isUsage ? styles.txQtyDeduct : styles.txQtyAdd}>
                          {tx.quantityAdded > 0 ? `+${tx.quantityAdded}` : tx.quantityAdded} {tx.canonicalUnit}
                        </Text>
                        {isUsage ? (
                          <Text style={styles.txSub}>
                            {isTamil ? 'மீதம்' : 'Bal'}: {tx.balanceAfter} {tx.canonicalUnit}
                          </Text>
                        ) : tx.totalPurchaseCost !== null ? (
                          <Text style={styles.txSub}>₹{tx.totalPurchaseCost}</Text>
                        ) : null}
                      </View>
                      <Text style={styles.chevron}>›</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : null}

        {tab === 'settings' ? (
          <>
            <Image source={INVENTORY_ASSETS.stockAlerts} style={styles.heroBanner} contentFit="cover" />
            <View style={styles.sectionCard}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவன குறைந்த இருப்பு வரம்புகள்' : 'Ingredient Low-Stock Thresholds'}
              </Text>
              {items.length === 0 ? (
                <Text style={styles.metaBody}>
                  {isTamil
                    ? 'வரம்பை அமைக்க முதலில் தீவன இருப்பைச் சேர்க்கவும்.'
                    : 'Add initial stock for an ingredient to configure its low-stock threshold.'}
                </Text>
              ) : (
                items.map((item) => (
                  <Pressable
                    key={item.ingredientId}
                    onPress={() => {
                      setEditingThresholdItem(item);
                      setThresholdInput(
                        item.lowStockThreshold !== null ? String(item.lowStockThreshold) : ''
                      );
                    }}
                    style={styles.settingRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.settingTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? item.feedNameTa : item.feedName}
                      </Text>
                      <Text style={styles.settingSub}>
                        {item.lowStockThreshold !== null
                          ? `${isTamil ? 'வரம்பு' : 'Threshold'}: ${item.lowStockThreshold} ${item.unit}`
                          : isTamil ? 'வரம்பு அமைக்கப்படவில்லை' : 'No threshold configured'}
                      </Text>
                    </View>
                    <Text style={styles.viewAllLink}>{isTamil ? 'அமை ›' : 'Configure ›'}</Text>
                  </Pressable>
                ))
              )}
            </View>

            <View style={styles.sectionCard}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'அறிவிப்பு அமைப்புகள்' : 'Notification Settings'}
              </Text>
              {(
                [
                  { key: 'lowStockAlerts', en: 'Low-Stock Alerts', ta: 'குறைந்த இருப்பு எச்சரிக்கைகள்', subEn: 'Alert when stock drops to or below threshold', subTa: 'இருப்பு வரம்புக்கு கீழ் குறையும்போது எச்சரிக்கை' },
                  { key: 'outOfStockAlerts', en: 'Out-of-Stock Alerts', ta: 'இருப்புத் தீர்ந்த எச்சரிக்கைகள்', subEn: 'Critical alert when stock reaches zero', subTa: 'இருப்பு பூஜ்ஜியமாகும்போது முக்கிய எச்சரிக்கை' },
                  { key: 'estimatedShortageAlerts', en: 'Estimated Shortage Alerts', ta: 'மதிப்பிடப்பட்ட பற்றாக்குறை எச்சரிக்கைகள்', subEn: 'Warn when estimated stock coverage is short', subTa: 'மதிப்பிடப்பட்ட இருப்பு நாட்கள் குறையும்போது எச்சரிக்கை' },
                  { key: 'replenishmentReminders', en: 'Replenishment Reminders', ta: 'தீவனம் வாங்க நினைவூட்டல்கள்', subEn: 'Allow scheduled restock reminders', subTa: 'திட்டமிடப்பட்ட இருப்பு நினைவூட்டல்களை அனுமதி' },
                  { key: 'pushNotificationsEnabled', en: 'Push Notifications', ta: 'புஷ் அறிவிப்புகள்', subEn: 'Device push delivery (pending native build)', subTa: 'சாதன புஷ் அறிவிப்பு (நிலுவையில்)' },
                ] as const
              ).map((setting) => {
                const val = notifSettings ? Boolean(notifSettings[setting.key]) : setting.key !== 'pushNotificationsEnabled';
                return (
                  <View key={setting.key} style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.settingTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? setting.ta : setting.en}
                      </Text>
                      <Text style={styles.settingSub}>
                        {isTamil ? setting.subTa : setting.subEn}
                      </Text>
                    </View>
                    <Switch
                      value={val}
                      onValueChange={async (nextVal) => {
                        const s = sessionRef.current;
                        if (!s || !activeFarmId) return;
                        setNotifSettings((prev) =>
                          prev ? { ...prev, [setting.key]: nextVal } : prev
                        );
                        await updateFeedNotificationSettings(s, activeFarmId, { [setting.key]: nextVal });
                      }}
                      trackColor={{ false: '#D1D5DB', true: '#A3D95C' }}
                      thumbColor={val ? C.action : '#9CA3AF'}
                    />
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      <KrishiBottomNav activeTab="livestock" />

      {/* Threshold Configuration Modal */}
      <Modal visible={Boolean(editingThresholdItem)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'குறைந்த இருப்பு வரம்பு' : 'Configure Low-Stock Threshold'}
            </Text>
            <Text style={styles.metaBody}>
              {editingThresholdItem
                ? `${isTamil ? editingThresholdItem.feedNameTa : editingThresholdItem.feedName} (${editingThresholdItem.unit})`
                : ''}
            </Text>
            <TextInput
              value={thresholdInput}
              onChangeText={(t) => setThresholdInput(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder={isTamil ? 'காலியாக விட்டால் வரம்பு நீக்கப்படும்' : 'Leave blank to remove threshold'}
              placeholderTextColor={C.sub}
              style={styles.searchInput}
            />
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setEditingThresholdItem(null)} style={styles.modalCancel}>
                <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                disabled={savingThreshold}
                onPress={async () => {
                  const s = sessionRef.current;
                  if (!s || !activeFarmId || !editingThresholdItem || savingThreshold) return;
                  const val = thresholdInput.trim() === '' ? null : Number(thresholdInput.trim());
                  if (val !== null && (!Number.isFinite(val) || val < 0)) return;
                  setSavingThreshold(true);
                  await updateIngredientThreshold(
                    s,
                    activeFarmId,
                    editingThresholdItem.ingredientId,
                    val,
                    editingThresholdItem.unit
                  );
                  setSavingThreshold(false);
                  setEditingThresholdItem(null);
                  loadFeedInventory();
                }}
                style={styles.modalSaveBtn}
              >
                <Text style={styles.primaryBtnText}>{isTamil ? 'சேமி' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Transaction Detail Modal */}
      <Modal visible={Boolean(selectedTx)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'பரிவர்த்தனை விவரம்' : 'Transaction Details'}
            </Text>
            {selectedTx ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.metaBody}>
                  {isTamil ? 'தீவனம்' : 'Ingredient'}: {isTamil ? selectedTx.feedNameTa || selectedTx.feedName : selectedTx.feedName || selectedTx.ingredientId}
                </Text>
                <Text style={styles.metaBody}>
                  {isTamil ? 'மூலம்' : 'Source'}: {getSourceLabel(selectedTx.stockSource)}
                </Text>
                <Text style={styles.metaBody}>
                  {isTamil ? 'சேர்க்கப்பட்ட அளவு' : 'Added'}: +{selectedTx.quantityAdded} {selectedTx.canonicalUnit}
                </Text>
                <Text style={styles.metaBody}>
                  {isTamil ? 'மாற்றம்' : 'Balance'}: {selectedTx.balanceBefore} → {selectedTx.balanceAfter} {selectedTx.canonicalUnit}
                </Text>
                <Text style={styles.metaBody}>
                  {isTamil ? 'தேதி' : 'Date'}: {selectedTx.recordedDate}
                </Text>
                {selectedTx.supplier ? (
                  <Text style={styles.metaBody}>{isTamil ? 'விற்பனையாளர்' : 'Supplier'}: {selectedTx.supplier}</Text>
                ) : null}
                {selectedTx.stockSource === 'purchased' ? (
                  <View style={{ gap: 4, paddingTop: 4, borderTopWidth: 1, borderTopColor: C.border }}>
                    {selectedTx.totalPurchaseCost !== null ? (
                      <Text style={styles.metaBody}>
                        {isTamil ? 'மொத்த செலவு' : 'Total Cost'}: ₹{selectedTx.totalPurchaseCost}
                      </Text>
                    ) : null}
                    <Text style={styles.metaBody}>
                      {isTamil ? 'பண்ணை நிதி நிலை' : 'Farm Finance'}:{' '}
                      {selectedTx.financeStatus === 'recorded'
                        ? isTamil ? 'பண்ணை நிதியில் பதிவு செய்யப்பட்டது' : 'Recorded in Farm Finance'
                        : selectedTx.financeStatus === 'pending_sync'
                          ? isTamil ? 'ஒத்திசைவு நிலுவையில்' : 'Finance synchronization pending'
                          : selectedTx.financeStatus === 'needs_attention'
                            ? isTamil ? 'கவனம் தேவை' : 'Needs attention'
                            : selectedTx.financeStatus === 'cost_unavailable'
                              ? isTamil ? 'கொள்முதல் விலை இல்லை' : 'Purchase cost unavailable'
                              : isTamil ? 'பண்ணை நிதியில் பதிவு செய்யப்படவில்லை' : 'Not recorded in Farm Finance'}
                    </Text>
                    {selectedTx.linkedFinanceEntryId ? (
                      <Pressable
                        onPress={() => {
                          setSelectedTx(null);
                          router.push('/my-farm/finances' as any);
                        }}
                        style={[styles.secondaryActionBtn, { alignSelf: 'flex-start', marginTop: 2 }]}
                      >
                        <Text style={styles.secondaryActionBtnText}>
                          {isTamil ? 'பண்ணை நிதியைப் பார்' : 'View Finance Entry'}
                        </Text>
                      </Pressable>
                    ) : (selectedTx.financeStatus === 'pending_sync' || selectedTx.financeStatus === 'needs_attention') &&
                      selectedTx.totalPurchaseCost ? (
                      <Pressable
                        onPress={async () => {
                          const s = sessionRef.current;
                          if (!s || !activeFarmId) return;
                          const syncRes = await createMissingFinanceExpense(s, activeFarmId, selectedTx.movementId);
                          if (syncRes.movement) setSelectedTx(syncRes.movement);
                          loadTransactions();
                        }}
                        style={[styles.secondaryActionBtn, { alignSelf: 'flex-start', marginTop: 2 }]}
                      >
                        <Text style={styles.secondaryActionBtnText}>
                          {isTamil ? 'நிதியில் ஒத்திசை' : 'Sync to Farm Finance'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {selectedTx.notes ? (
                  <Text style={styles.metaBody}>{isTamil ? 'குறிப்புகள்' : 'Notes'}: {selectedTx.notes}</Text>
                ) : null}
              </View>
            ) : null}
            <Pressable onPress={() => setSelectedTx(null)} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{isTamil ? 'மூடு' : 'Close'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F6F8F4',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: { position: 'absolute', top: 11, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: C.outText },
  headerTitle: { fontFamily: fontFamilies.displayBold, fontSize: 19, color: C.text },
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },

  tabRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.bg },
  tabPill: { flex: 1, minHeight: 40, borderRadius: 20, backgroundColor: '#F3F6F1', alignItems: 'center', justifyContent: 'center' },
  tabPillActive: { backgroundColor: C.forest },
  tabPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  tabPillTextActive: { color: '#FFFFFF' },

  heroBanner: { width: '100%', height: 116, borderRadius: 14 },
  pendingBanner: { backgroundColor: C.lowBg, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#FDE68A' },
  pendingBannerText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.lowText, textAlign: 'center' },

  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: { flex: 1, minHeight: 64, borderRadius: 12, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 10.5, color: C.sub },
  summaryValue: { fontFamily: fontFamilies.displayExtraBold, fontSize: 17, color: C.text },

  qaRow: { flexDirection: 'row', gap: 10 },
  qaCard: { flex: 1, height: 92, borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end', padding: 10 },
  qaPill: { alignSelf: 'flex-start', backgroundColor: C.forest, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  qaPillText: { fontFamily: fontFamilies.displayBold, fontSize: 12, color: '#FFFFFF' },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionHeading: { fontFamily: fontFamilies.displayBold, fontSize: 16.5, color: C.text },
  iconToolBtn: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  iconToolBtnActive: { backgroundColor: C.softGreen, borderColor: C.action },

  searchInput: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#FAFBF9', paddingHorizontal: 12, fontFamily: fontFamilies.bodyMedium, fontSize: 14, color: C.text },
  filterPill: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, justifyContent: 'center' },
  filterPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  filterPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  filterPillTextActive: { color: '#FFFFFF' },

  stockRowCard: { minHeight: 84, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  stockThumb: { width: 62, height: 62, borderRadius: 10, backgroundColor: '#F3F6F1' },
  itemName: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.text },
  itemCategory: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  stockQty: { fontFamily: fontFamilies.displayExtraBold, fontSize: 15, color: C.text },
  statusBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  statusText: { fontFamily: fontFamilies.bodyBold, fontSize: 10.5 },
  chevron: { fontSize: 18, color: C.sub, paddingLeft: 2 },

  emptyCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: '#FAFBF9', padding: 16, alignItems: 'center', gap: 8 },
  emptyHeroImg: { width: '100%', height: 100, borderRadius: 12 },
  emptyTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: C.text },
  metaBody: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub, lineHeight: 19 },

  overviewCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'center' },
  detailThumb: { width: 68, height: 68, borderRadius: 12 },
  overviewTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailQty: { fontFamily: fontFamilies.displayExtraBold, fontSize: 17, color: C.text },
  thresholdNote: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.sub },

  sectionCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 14, gap: 8 },
  cardHeading: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: C.text },
  viewAllLink: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.action },

  detailActionRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: { flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: '#FFFFFF' },
  secondaryOutlineBtn: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: C.action, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  secondaryOutlineBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.forest },

  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border },
  txCard: { minHeight: 60, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  txTitle: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13.5, color: C.text },
  txSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub },
  txQtyAdd: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.action },
  txQtyDeduct: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.outText },
  feedingHistoryBannerBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.action,
    backgroundColor: C.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryActionsRow: { flexDirection: 'row', gap: 10 },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryActionBtnText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    color: C.forest,
    textAlign: 'center',
  },

  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border },
  settingTitle: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13.5, color: C.text },
  settingSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: C.bg, borderRadius: 16, padding: 18, gap: 12 },
  modalCancel: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  modalCancelText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 14, color: C.sub },
  modalSaveBtn: { minHeight: 44, paddingHorizontal: 18, borderRadius: 10, backgroundColor: C.action, justifyContent: 'center' },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilMedium },
});
