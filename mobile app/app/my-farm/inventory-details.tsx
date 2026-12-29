import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getCropImageSource } from '../../data/cropCatalogue';
import {
  ArchiveIcon,
  BackArrowIcon,
  EditPencilIcon,
  OtherSuppliesIcon,
  StockInIcon,
  UsageOutIcon,
} from '../../components/inventory/InventoryIcons';
import {
  archiveInventoryItem,
  fetchInventoryItemDetail,
  type FarmInventoryItem,
  type StockMovementRecord,
} from '../../services/farmModulesService';

const CAT_SEEDS = require('../../assets/images/inventory/seeds.webp');
const CAT_FERTILIZERS = require('../../assets/images/inventory/fertilizers.webp');
const CAT_PESTICIDES = require('../../assets/images/inventory/crop-protection.webp');
const CAT_ORGANIC = require('../../assets/images/inventory/organic-inputs.webp');
const CAT_EQUIPMENT = require('../../assets/images/inventory/farm-equipment.webp');
const CAT_OTHER = require('../../assets/images/inventory/other-supplies.webp');

function getItemImage(item: FarmInventoryItem) {
  if (item.category === 'harvest_stock') return getCropImageSource(item.name);
  if (item.category === 'seed') return CAT_SEEDS;
  if (item.category === 'fertilizer') return CAT_FERTILIZERS;
  if (item.category === 'pesticide') return CAT_PESTICIDES;
  if (item.category === 'organic') return CAT_ORGANIC;
  if (item.category === 'equipment') return CAT_EQUIPMENT;
  return CAT_OTHER;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function InventoryDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string; itemId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const farmId = params.farmId || activeFarm?.farmId || '';
  const itemId = params.itemId || '';
  const targetFarm = useMemo(
    () => farms.find((f) => f.farmId === farmId) || activeFarm,
    [activeFarm, farmId, farms]
  );

  const [item, setItem] = useState<FarmInventoryItem | null>(null);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    if (!session || !farmId || !itemId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetchInventoryItemDetail(session, farmId, itemId);
      if (res.ok && res.data?.item) {
        setItem(res.data.item);
        setMovements(res.data.movements || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, [farmId, itemId, session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleArchive = () => {
    if (!session || !item) return;
    Alert.alert(
      isTamil ? 'பொருளைக் காப்பகப்படுத்தவா?' : 'Archive Item?',
      isTamil
        ? 'இந்தப் பொருள் செயல் பட்டியலில் இருந்து நீக்கப்படும்; வரலாற்றுப் பதிவுகள் பாதுகாக்கப்படும்.'
        : 'This item will be hidden from active stock while preserving its movement history.',
      [
        { text: isTamil ? 'ரத்து' : 'Cancel', style: 'cancel' },
        {
          text: isTamil ? 'காப்பகப்படுத்து' : 'Archive',
          style: 'destructive',
          onPress: async () => {
            const res = await archiveInventoryItem(session, farmId, item.itemId);
            if (res.ok) router.back();
          },
        },
      ]
    );
  };

  if (!isAuthenticated) return null;
  const img = item ? getItemImage(item) : null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <BackArrowIcon size={18} color="#142A10" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
            {item?.name || (isTamil ? 'பொருள் விவரம்' : 'Item Details')}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
        {item ? (
          <Pressable
            onPress={() =>
              router.push(
                `/my-farm/add-inventory-item?farmId=${encodeURIComponent(farmId)}&itemId=${encodeURIComponent(item.itemId)}` as never
              )
            }
            style={styles.iconCircle}
          >
            <EditPencilIcon size={17} color="#164521" />
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color="#164521" />
        </View>
      ) : !item ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Inventory item not found.</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 28, 36) }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.heroRow}>
              {img ? (
                <Image source={img} style={styles.itemImg} contentFit="cover" />
              ) : (
                <View style={[styles.itemImg, styles.imgFallback]}>
                  <OtherSuppliesIcon size={28} color="#164521" />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.catBadge}>
                  {item.category === 'other' && item.customCategory
                    ? item.customCategory
                    : item.category.replace('_', ' ')}
                </Text>
                {item.unitPriceInr != null ? (
                  <Text style={styles.priceText}>
                    ₹{item.unitPriceInr.toLocaleString('en-IN')} / {item.unit}
                  </Text>
                ) : (
                  <Text style={styles.mutedText}>Unit price not recorded</Text>
                )}
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={[styles.kpiBox, { backgroundColor: '#EDF6E5' }]}>
                <Text style={styles.kpiLbl}>{isTamil ? 'கையிருப்பு' : 'Available'}</Text>
                <Text style={[styles.kpiVal, { color: '#164521' }]}>
                  {item.quantity} {item.unit}
                </Text>
              </View>
              <View style={[styles.kpiBox, { backgroundColor: '#F3F7F0' }]}>
                <Text style={styles.kpiLbl}>{isTamil ? 'குறைந்தபட்சம்' : 'Min Alert'}</Text>
                <Text style={styles.kpiVal}>
                  {item.minStockThreshold != null ? `${item.minStockThreshold} ${item.unit}` : 'None'}
                </Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              {item.category !== 'harvest_stock' ? (
                <>
                  <Pressable
                    onPress={() =>
                      router.push(
                        `/my-farm/inventory-action?farmId=${encodeURIComponent(farmId)}&itemId=${encodeURIComponent(item.itemId)}&mode=stock_in` as never
                      )
                    }
                    style={styles.primaryBtn}
                  >
                    <StockInIcon size={17} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>{isTamil ? 'சேர்' : 'Stock In'}</Text>
                  </Pressable>
                  {item.category !== 'equipment' ? (
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/my-farm/inventory-action?farmId=${encodeURIComponent(farmId)}&itemId=${encodeURIComponent(item.itemId)}&mode=usage` as never
                        )
                      }
                      style={styles.secondaryBtn}
                    >
                      <UsageOutIcon size={17} color="#E87924" />
                      <Text style={styles.secondaryBtnText}>{isTamil ? 'பயன்பாடு' : 'Use Stock'}</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : (
                <Pressable
                  onPress={() =>
                    router.push(
                      `/my-farm/inventory-action?farmId=${encodeURIComponent(farmId)}&itemId=${encodeURIComponent(item.itemId)}&mode=sale` as never
                    )
                  }
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>{isTamil ? 'விற்பனை பதிவு' : 'Record Sale'}</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{isTamil ? 'பொருள் விவரம்' : 'Details'}</Text>
            {item.brand ? <Text style={styles.metaLine}>Brand: {item.brand}</Text> : null}
            {item.variety ? <Text style={styles.metaLine}>Variety: {item.variety}</Text> : null}
            {item.supplierName ? <Text style={styles.metaLine}>Supplier: {item.supplierName} {item.supplierPhone || ''}</Text> : null}
            {item.batchNumber ? <Text style={styles.metaLine}>Batch: {item.batchNumber}</Text> : null}
            {item.expiryDate ? <Text style={styles.metaLine}>Expiry: {formatDate(item.expiryDate)}</Text> : null}
            {item.storageLocation ? <Text style={styles.metaLine}>Storage: {item.storageLocation}</Text> : null}
            {item.equipmentCondition ? <Text style={styles.metaLine}>Condition: {item.equipmentCondition.replace('_', ' ')}</Text> : null}
            {item.notes ? <Text style={styles.metaLine}>Notes: {item.notes}</Text> : null}
            <Pressable onPress={handleArchive} style={styles.archiveRow}>
              <ArchiveIcon size={16} color="#B42318" />
              <Text style={styles.archiveText}>{isTamil ? 'பொருளைக் காப்பகப்படுத்து' : 'Archive Item'}</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'இருப்பு இயக்க வரலாறு' : 'Movement History'} ({movements.length})
            </Text>
            {movements.length === 0 ? (
              <Text style={styles.mutedText}>No movements recorded yet.</Text>
            ) : (
              movements.map((m) => {
                const pos = m.quantityDelta >= 0;
                return (
                  <View key={m.movementId} style={styles.mvRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.mvTitle}>
                        {m.movementType.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                      <Text style={styles.mvMeta}>
                        {formatDate(m.date)}
                        {m.cropName ? ` • ${m.cropName}` : ''}
                        {m.buyerOrSupplierName ? ` • ${m.buyerOrSupplierName}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.mvDelta, { color: pos ? '#08752B' : '#C83D3D' }]}>
                      {pos ? '+' : ''}
                      {m.quantityDelta} {m.unit}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9EFE5',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 12,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemImg: { width: 78, height: 78, borderRadius: 14, backgroundColor: '#EDF6E5' },
  imgFallback: { alignItems: 'center', justifyContent: 'center' },
  itemName: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  catBadge: {
    alignSelf: 'flex-start',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11.5,
    color: '#164521',
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    textTransform: 'capitalize',
  },
  priceText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#465742' },
  mutedText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#6A7866' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiBox: { flex: 1, borderRadius: 12, padding: 12, gap: 2 },
  kpiLbl: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  kpiVal: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  actionRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#164521',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#F6D7BA',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#C05612' },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  metaLine: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#344430' },
  archiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  archiveText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#B42318' },
  mvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  mvTitle: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  mvMeta: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#536052' },
  mvDelta: { fontFamily: 'Sora_700Bold', fontSize: 13.5 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
