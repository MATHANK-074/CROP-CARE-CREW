import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { INVENTORY_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  clearAddStockDraft,
  computePurchaseCostPreview,
  convertQtyToCanonicalClient,
  createInitialAddStockDraft,
  fetchFarmFeedInventory,
  fetchFeedCatalogueDetailed,
  getCompatibleUnits,
  getTodayLocalIso,
  isValidIsoDate,
  loadAddStockDraft,
  saveAddStockDraft,
  submitStockAddition,
  type AddStockDraft,
  type CatalogueIngredient,
  type FeedInventoryItem,
  type FeedStockMovementItem,
  type StockSource,
} from '../../services/feedInventoryService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  warnBg: '#FFF4D6',
  warnText: '#92400E',
  urgentBg: '#FDEBEC',
  urgentText: '#B91C1C',
};

const CATEGORIES = [
  { id: 'all', en: 'All Feed', ta: 'அனைத்தும்' },
  { id: 'green_fodder', en: 'Green Fodder', ta: 'பசுந்தீவனம்' },
  { id: 'dry_fodder', en: 'Dry Fodder', ta: 'உலர் தீவனம்' },
  { id: 'protein_feed', en: 'Protein Feed', ta: 'புரதத் தீவனம்' },
  { id: 'energy_feed', en: 'Energy Feed', ta: 'ஆற்றல் தீவனம்' },
  { id: 'calf_feed', en: 'Calf Feed', ta: 'கன்றுத் தீவனம்' },
  { id: 'supplement', en: 'Mineral Mixture', ta: 'தாது உப்பு' },
  { id: 'silage', en: 'Silage', ta: 'ஊறுகாய் புல்' },
  { id: 'commercial_feed', en: 'Commercial Feed', ta: 'கலப்புத் தீவனம்' },
] as const;

function getFeedImage(category: string) {
  const k = String(category || '').toLowerCase();
  if (k.includes('green')) return INVENTORY_ASSETS.greenFodder;
  if (k.includes('dry')) return INVENTORY_ASSETS.dryFodder;
  if (k.includes('protein')) return INVENTORY_ASSETS.proteinFeed;
  if (k.includes('energy')) return INVENTORY_ASSETS.energyFeed;
  if (k.includes('mineral') || k.includes('supplement')) return INVENTORY_ASSETS.mineralMixture;
  if (k.includes('calf')) return INVENTORY_ASSETS.calfFeed;
  if (k.includes('silage')) return INVENTORY_ASSETS.silage;
  return INVENTORY_ASSETS.commercialFeed;
}

function getCategoryLabel(category: string, isTamil: boolean) {
  const f = CATEGORIES.find((c) => c.id === category);
  return f ? (isTamil ? f.ta : f.en) : category;
}

type StepMode = 'step1' | 'step2' | 'confirm';

export default function AddStockScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ingredientId: paramIngredientId } = useLocalSearchParams<{ ingredientId?: string }>();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [mode, setMode] = useState<StepMode>(paramIngredientId ? 'step2' : 'step1');
  const [loading, setLoading] = useState(true);
  const [catalogueErrorKind, setCatalogueErrorKind] = useState<'none' | 'missing_farm' | 'offline_empty' | 'api_error'>('none');
  const [catalogue, setCatalogue] = useState<CatalogueIngredient[]>([]);
  const [inventoryMap, setInventoryMap] = useState<Map<string, FeedInventoryItem>>(new Map());
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [draft, setDraft] = useState<AddStockDraft>(() =>
    createInitialAddStockDraft(paramIngredientId ? String(paramIngredientId) : null, 'kg')
  );
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `stock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedResult, setSavedResult] = useState<{
    offlineQueued: boolean;
    item?: FeedInventoryItem;
    movement?: FeedStockMovementItem;
    canonicalAdded: number;
    canonicalUnit: string;
    totalCost: number | null;
    source: StockSource;
    recordedDate: string;
  } | null>(null);

  const sessionToken = session?.token || null;
  const sessionUserId = session?.user?.id || null;

  const loadData = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !sessionToken || !sessionUserId) {
      setLoading(true);
      return;
    }
    if (!activeFarmId) {
      setCatalogueErrorKind('missing_farm');
      setLoading(false);
      return;
    }
    setLoading(true);
    setCatalogueErrorKind('none');
    const [catRes, invRes] = await Promise.all([
      fetchFeedCatalogueDetailed(s, activeFarmId),
      fetchFarmFeedInventory(s, activeFarmId),
    ]);
    const catList = catRes.feeds;
    setCatalogue(catList);
    if (catList.length === 0 && catRes.errorKind !== 'none') {
      setCatalogueErrorKind(catRes.errorKind);
    }
    const map = new Map<string, FeedInventoryItem>();
    for (const it of invRes.items) {
      map.set(it.ingredientId, it);
    }
    setInventoryMap(map);

    if (paramIngredientId) {
      const def = catList.find((c) => c.id === String(paramIngredientId));
      const existing = map.get(String(paramIngredientId));
      const unit = def?.recordingUnit === 'liters' ? 'liters' : 'kg';
      setDraft((prev) => ({
        ...prev,
        ingredientId: String(paramIngredientId),
        unit,
        stockSource: existing ? 'purchased' : prev.stockSource,
        thresholdText:
          existing?.lowStockThreshold !== null && existing?.lowStockThreshold !== undefined
            ? String(existing.lowStockThreshold)
            : '',
      }));
    } else {
      const saved = await loadAddStockDraft(s.user.id, activeFarmId);
      if (saved && saved.ingredientId && catList.some((c) => c.id === saved.ingredientId)) {
        setDraft(saved);
      }
    }
    setLoading(false);
  }, [activeFarmId, paramIngredientId, sessionToken, sessionUserId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const s = sessionRef.current;
    if (s?.user?.id && activeFarmId && mode !== 'confirm') {
      saveAddStockDraft(s.user.id, activeFarmId, draft);
    }
  }, [draft, activeFarmId, mode]);

  const handleBack = useCallback(() => {
    if (mode === 'step2' && !paramIngredientId) {
      setMode('step1');
      return true;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/livestock/feed-inventory' as any);
    }
    return true;
  }, [mode, paramIngredientId, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const selectedIng = useMemo(
    () => catalogue.find((c) => c.id === draft.ingredientId) || null,
    [catalogue, draft.ingredientId]
  );

  const existingStock = useMemo(
    () => (draft.ingredientId ? inventoryMap.get(draft.ingredientId) || null : null),
    [inventoryMap, draft.ingredientId]
  );

  const canonicalUnit = selectedIng?.recordingUnit === 'liters' ? 'liters' : 'kg';
  const compatibleUnits = getCompatibleUnits(canonicalUnit);

  const filteredCatalogue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.filter((c) => {
      const cat = String(c.category || '').trim().toLowerCase();
      if (catFilter !== 'all' && cat !== catFilter) return false;
      if (!q) return true;
      return (
        String(c.name?.en || '').toLowerCase().includes(q) ||
        String(c.name?.ta || '').toLowerCase().includes(q)
      );
    });
  }, [catalogue, catFilter, search]);

  const parsedQty = useMemo(() => {
    const n = Number(draft.quantityText.trim());
    if (!draft.quantityText.trim() || !Number.isFinite(n) || n <= 0) return null;
    return n;
  }, [draft.quantityText]);

  const canonicalAdded = useMemo(() => {
    if (parsedQty === null) return null;
    return convertQtyToCanonicalClient(parsedQty, draft.unit, canonicalUnit);
  }, [parsedQty, draft.unit, canonicalUnit]);

  const calculatedCost = useMemo(() => {
    if (draft.stockSource !== 'purchased' || parsedQty === null) return null;
    const p = Number(draft.priceText.trim());
    if (!draft.priceText.trim() || !Number.isFinite(p) || p < 0) return null;
    return computePurchaseCostPreview(
      parsedQty,
      draft.unit,
      p,
      draft.priceBasisUnit || canonicalUnit,
      canonicalUnit
    );
  }, [draft.stockSource, draft.priceText, draft.unit, draft.priceBasisUnit, parsedQty, canonicalUnit]);

  const handleSelectIngredient = (ing: CatalogueIngredient) => {
    const unit = ing.recordingUnit === 'liters' ? 'liters' : 'kg';
    const ex = inventoryMap.get(ing.id);
    setDraft((prev) => ({
      ...prev,
      ingredientId: ing.id,
      unit,
      stockSource: ex && prev.stockSource === 'opening_stock' ? 'purchased' : prev.stockSource,
      thresholdText:
        ex?.lowStockThreshold !== null && ex?.lowStockThreshold !== undefined
          ? String(ex.lowStockThreshold)
          : '',
    }));
  };

  const handleSave = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || !draft.ingredientId || parsedQty === null || canonicalAdded === null || submitting) {
      return;
    }
    setFormError('');

    const recDate = draft.recordedDate.trim();
    if (!isValidIsoDate(recDate)) {
      setFormError(isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (recDate > getTodayLocalIso()) {
      setFormError(isTamil ? 'எதிர்காலத் தேதி அனுமதிக்கப்படாது.' : 'Future stock entry dates are not allowed.');
      return;
    }
    if (draft.stockSource === 'opening_stock' && existingStock) {
      setFormError(
        isTamil
          ? 'ஏற்கனவே இருப்பு உள்ள தீவனத்திற்குத் தொடக்க இருப்பு சேர்க்க முடியாது.'
          : 'Opening stock cannot be added when an inventory balance already exists.'
      );
      return;
    }

    let pricePerUnit: number | null = null;
    if (draft.stockSource === 'purchased' && draft.priceText.trim()) {
      const p = Number(draft.priceText.trim());
      if (!Number.isFinite(p) || p < 0) {
        setFormError(isTamil ? 'சரியான விலையை உள்ளிடவும்.' : 'Enter a valid non-negative price.');
        return;
      }
      pricePerUnit = Math.round(p * 100) / 100;
    }

    let lowStockThreshold: number | null | undefined = undefined;
    if (draft.thresholdText.trim()) {
      const th = Number(draft.thresholdText.trim());
      if (!Number.isFinite(th) || th < 0) {
        setFormError(isTamil ? 'சரியான குறைந்த இருப்பு வரம்பை உள்ளிடவும்.' : 'Low-stock threshold must be non-negative.');
        return;
      }
      lowStockThreshold = th;
    } else if (existingStock?.lowStockThreshold != null) {
      lowStockThreshold = null;
    }

    setSubmitting(true);
    const res = await submitStockAddition(s, {
      farmId: activeFarmId,
      ingredientId: draft.ingredientId,
      stockSource: draft.stockSource,
      quantity: parsedQty,
      unit: draft.unit,
      recordedDate: recDate,
      pricePerUnit,
      priceBasisUnit: draft.priceBasisUnit || canonicalUnit,
      supplier: draft.supplier.trim(),
      paymentMethod: draft.stockSource === 'purchased' ? draft.paymentMethod || null : null,
      paymentStatus: draft.stockSource === 'purchased' ? draft.paymentStatus || null : null,
      billNumber: draft.stockSource === 'purchased' ? (draft.billNumber || '').trim() : '',
      recordInFarmFinance: draft.stockSource === 'purchased' ? draft.recordInFarmFinance !== false : false,
      lowStockThreshold,
      notes: draft.notes.trim(),
      idempotencyKey,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || (isTamil ? 'இருப்பு சேர்க்க முடியவில்லை.' : 'Failed to add feed stock.'));
      return;
    }

    await clearAddStockDraft(s.user.id, activeFarmId);
    setSavedResult({
      offlineQueued: Boolean(res.offlineQueued),
      item: res.item,
      movement: res.movement,
      canonicalAdded,
      canonicalUnit,
      totalCost: calculatedCost,
      source: draft.stockSource,
      recordedDate: recDate,
    });
    setMode('confirm');
  };

  // ==================== SAVE CONFIRMATION ====================
  if (mode === 'confirm' && savedResult && selectedIng) {
    const updatedQty =
      savedResult.item?.quantity ??
      Math.round(((existingStock?.quantity || 0) + savedResult.canonicalAdded) * 1000) / 1000;

    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={[
            styles.confirmWrap,
            { paddingTop: Math.max(insets.top, 20) + 20, paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
        >
          <View style={styles.successCircle}>
            <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
              <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>

          <Text style={[styles.confirmTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'இருப்பு வெற்றிகரமாகச் சேர்க்கப்பட்டது!' : 'Stock Added Successfully!'}
          </Text>

          {savedResult.offlineQueued ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                {isTamil
                  ? 'தீவன இருப்பு இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் வந்ததும் ஒத்திசைக்கப்படும்.'
                  : 'Stock saved on this device — pending synchronization.'}
              </Text>
            </View>
          ) : null}

          <View style={styles.summaryCard}>
            <View style={styles.selectedRow}>
              <Image source={getFeedImage(selectedIng.category)} style={styles.thumbLg} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.ingName, isTamil && styles.tamilBold]}>
                  {isTamil ? selectedIng.name.ta : selectedIng.name.en}
                </Text>
                <Text style={styles.ingSub}>{getCategoryLabel(selectedIng.category, isTamil)}</Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'சேர்க்கப்பட்ட அளவு' : 'Quantity Added'}</Text>
              <Text style={[styles.metaVal, { color: C.action }]}>
                +{savedResult.canonicalAdded} {savedResult.canonicalUnit}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'புதிய இருப்பு' : 'Updated Stock'}</Text>
              <Text style={styles.metaVal}>
                {updatedQty} {savedResult.canonicalUnit}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'மூலம்' : 'Stock Source'}</Text>
              <Text style={styles.metaVal}>
                {savedResult.source === 'purchased'
                  ? isTamil ? 'வாங்கியது' : 'Purchased'
                  : savedResult.source === 'own_farm'
                  ? isTamil ? 'சொந்த பண்ணை' : 'Own Farm'
                  : isTamil ? 'தொடக்க இருப்பு' : 'Opening Stock'}
              </Text>
            </View>
            {savedResult.totalCost !== null ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>{isTamil ? 'மொத்த விலை' : 'Purchase Cost'}</Text>
                <Text style={styles.metaVal}>₹{savedResult.totalCost}</Text>
              </View>
            ) : null}
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'தேதி' : 'Date'}</Text>
              <Text style={styles.metaVal}>{savedResult.recordedDate}</Text>
            </View>
          </View>

          <View style={{ width: '100%', gap: 10 }}>
            <Pressable
              onPress={() => {
                setSavedResult(null);
                setIdempotencyKey(`stock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
                setDraft(createInitialAddStockDraft(null, 'kg'));
                loadData();
                setMode('step1');
              }}
              style={styles.primaryBtn}
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                + {isTamil ? 'மற்றொரு தீவனம் சேர்' : 'Add Another Feed'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.replace('/livestock/feed-inventory' as any)}
              style={styles.secondaryOutlineBtn}
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவன இருப்பிற்குத் திரும்பு' : 'Back to Inventory'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  const stepSeg = mode === 'step1' ? 1 : 2;
  const canContinue = mode === 'step1' ? Boolean(draft.ingredientId) : parsedQty !== null && parsedQty > 0;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={handleBack} style={styles.backBtn} accessibilityRole="button">
            <BackArrowIcon size={20} color={C.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
              {mode === 'step1'
                ? isTamil ? 'தீவனம் தேர்வு' : 'Select Feed'
                : isTamil ? 'இருப்பு விவரங்கள்' : 'Add Stock Details'}
            </Text>
            <Text style={[styles.headerSub, isTamil && styles.tamilBody]} numberOfLines={1}>
              {mode === 'step1'
                ? isTamil ? 'சேர்க்க விரும்பும் தீவனத்தைத் தேர்ந்தெடுக்கவும்' : 'Choose the feed you want to add'
                : isTamil ? selectedIng?.name.ta : selectedIng?.name.en}
            </Text>
          </View>
        </View>
        <View style={styles.progressRow}>
          {[1, 2].map((s) => (
            <View key={s} style={[styles.progressSeg, s <= stepSeg ? styles.progressActive : styles.progressIdle]} />
          ))}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        {mode === 'step1' ? (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={isTamil ? 'தீவனத்தைத் தேடவும்...' : 'Search feed ingredient...'}
              placeholderTextColor={C.sub}
              style={styles.searchInput}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {CATEGORIES.map((cat) => {
                const active = catFilter === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCatFilter(cat.id)}
                    style={[styles.catPill, active && styles.catPillActive]}
                  >
                    <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                      {isTamil ? cat.ta : cat.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <View style={{ paddingVertical: 32, alignItems: 'center', gap: 10 }}>
                <ActivityIndicator size="small" color={C.action} />
                <Text style={{ fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub }}>
                  {isTamil ? 'தீவனப் பொருட்கள் ஏற்றப்படுகின்றன…' : 'Loading feed ingredients…'}
                </Text>
              </View>
            ) : catalogueErrorKind === 'missing_farm' ? (
              <View style={{ paddingVertical: 28, alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: fontFamilies.bodySemiBold, fontSize: 13.5, color: C.text, textAlign: 'center' }}>
                  {isTamil ? 'தொடர ஒரு பண்ணையைத் தேர்ந்தெடுக்கவும்.' : 'Please select a farm to continue.'}
                </Text>
              </View>
            ) : catalogueErrorKind === 'offline_empty' || catalogueErrorKind === 'api_error' ? (
              <View style={{ paddingVertical: 28, alignItems: 'center', gap: 12 }}>
                <Text style={{ fontFamily: fontFamilies.bodySemiBold, fontSize: 13.5, color: C.urgentText, textAlign: 'center' }}>
                  {catalogueErrorKind === 'offline_empty'
                    ? isTamil
                      ? 'ஆஃப்லைனில் தீவனப் பட்டியல் கிடைக்கவில்லை. இணையத்துடன் இணைத்து மீண்டும் முயற்சிக்கவும்.'
                      : 'Feed catalogue unavailable offline. Connect to the internet and try again.'
                    : isTamil
                      ? 'தீவனப் பொருட்களை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
                      : 'Unable to load feed ingredients. Please try again.'}
                </Text>
                <Pressable onPress={loadData} style={[styles.unitBtn, styles.unitBtnActive, { paddingHorizontal: 18 }]}>
                  <Text style={styles.unitBtnTextActive}>{isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}</Text>
                </Pressable>
              </View>
            ) : filteredCatalogue.length === 0 ? (
              <View style={{ paddingVertical: 28, alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: fontFamilies.bodyMedium, fontSize: 13.5, color: C.sub, textAlign: 'center' }}>
                  {isTamil ? 'பொருந்தும் தீவனப் பொருட்கள் எதுவும் இல்லை.' : 'No matching feed ingredients found.'}
                </Text>
              </View>
            ) : (
              <View style={styles.grid2}>
                {filteredCatalogue.map((ing) => {
                  const selected = draft.ingredientId === ing.id;
                  const inv = inventoryMap.get(ing.id);
                  return (
                    <Pressable
                      key={ing.id}
                      onPress={() => handleSelectIngredient(ing)}
                      style={[styles.ingCard, selected && styles.ingCardSelected]}
                    >
                      <Image source={getFeedImage(ing.category)} style={styles.ingPhoto} contentFit="cover" />
                      {selected ? (
                        <View style={styles.checkBadge}>
                          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                            <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                          </Svg>
                        </View>
                      ) : null}
                      <View style={{ padding: 8, gap: 2 }}>
                        <Text style={[styles.ingCardTitle, isTamil && styles.tamilBold]} numberOfLines={2}>
                          {isTamil ? ing.name.ta : ing.name.en}
                        </Text>
                        <Text style={styles.ingCardCat} numberOfLines={1}>
                          {getCategoryLabel(ing.category, isTamil)} · {ing.recordingUnit}
                        </Text>
                        {inv && inv.quantity !== null ? (
                          <Text style={styles.ingCardStock} numberOfLines={1}>
                            {isTamil ? 'இருப்பு' : 'Stock'}: {inv.quantity} {inv.unit}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : (
          <>
            {selectedIng ? (
              <View style={styles.selectedRowCard}>
                <Image source={getFeedImage(selectedIng.category)} style={styles.thumbLg} contentFit="cover" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.ingName, isTamil && styles.tamilBold]}>
                    {isTamil ? selectedIng.name.ta : selectedIng.name.en}
                  </Text>
                  <Text style={styles.ingSub}>
                    {getCategoryLabel(selectedIng.category, isTamil)} · {canonicalUnit}
                  </Text>
                  <Text style={styles.ingCardStock}>
                    {existingStock && existingStock.quantity !== null
                      ? `${isTamil ? 'தற்போதைய இருப்பு' : 'Current Stock'}: ${existingStock.quantity} ${existingStock.unit}`
                      : isTamil
                      ? 'முதல் இருப்புப் பதிவு'
                      : 'First stock entry (not yet recorded)'}
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'இருப்பு மூலம்' : 'Stock Source'}
            </Text>
            <View style={styles.sourceRow}>
              {(
                [
                  { id: 'purchased', en: 'Purchased', ta: 'வாங்கியது' },
                  { id: 'own_farm', en: 'Own Farm', ta: 'சொந்த பண்ணை' },
                  { id: 'opening_stock', en: 'Opening Stock', ta: 'தொடக்க இருப்பு' },
                ] as const
              ).map((src) => {
                const disabled = src.id === 'opening_stock' && Boolean(existingStock);
                const active = draft.stockSource === src.id;
                return (
                  <Pressable
                    key={src.id}
                    disabled={disabled}
                    onPress={() => setDraft((p) => ({ ...p, stockSource: src.id }))}
                    style={[
                      styles.sourcePill,
                      active && styles.sourcePillActive,
                      disabled && { opacity: 0.4 },
                    ]}
                  >
                    <Text style={[styles.sourceText, active && styles.sourceTextActive]}>
                      {isTamil ? src.ta : src.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'அளவு & அலகு' : 'Quantity & Unit'}
            </Text>
            <View style={styles.qtyRow}>
              <TextInput
                value={draft.quantityText}
                onChangeText={(t) => setDraft((p) => ({ ...p, quantityText: t.replace(/[^0-9.]/g, '') }))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={C.sub}
                style={[styles.input, { flex: 1, fontSize: 18, fontFamily: fontFamilies.displayBold }]}
              />
              {compatibleUnits.map((u) => {
                const active = draft.unit === u;
                return (
                  <Pressable
                    key={u}
                    onPress={() => setDraft((p) => ({ ...p, unit: u }))}
                    style={[styles.unitBtn, active && styles.unitBtnActive]}
                  >
                    <Text style={[styles.unitBtnText, active && styles.unitBtnTextActive]}>{u}</Text>
                  </Pressable>
                );
              })}
            </View>

            {draft.stockSource === 'purchased' ? (
              <View style={styles.purchaseCard}>
                <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
                  {isTamil ? 'வாங்கிய விவரம் (விருப்பம்)' : 'Purchase & Finance Details (optional)'}
                </Text>
                <View style={styles.row2}>
                  <TextInput
                    value={draft.priceText}
                    onChangeText={(t) => setDraft((p) => ({ ...p, priceText: t.replace(/[^0-9.]/g, '') }))}
                    keyboardType="decimal-pad"
                    placeholder={`₹ / ${draft.priceBasisUnit || canonicalUnit}`}
                    placeholderTextColor={C.sub}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={draft.supplier}
                    onChangeText={(t) => setDraft((p) => ({ ...p, supplier: t }))}
                    placeholder={isTamil ? 'விற்பனையாளர்' : 'Supplier name'}
                    placeholderTextColor={C.sub}
                    style={[styles.input, { flex: 1.3 }]}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  {compatibleUnits.map((bu) => {
                    const active = (draft.priceBasisUnit || canonicalUnit) === bu;
                    return (
                      <Pressable
                        key={`basis_${bu}`}
                        onPress={() => setDraft((p) => ({ ...p, priceBasisUnit: bu }))}
                        style={[styles.unitBtn, active && styles.unitBtnActive, { paddingHorizontal: 10, paddingVertical: 6 }]}
                      >
                        <Text style={[styles.unitBtnText, active && styles.unitBtnTextActive]}>
                          {isTamil ? `விலை / ${bu}` : `Price / ${bu}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {calculatedCost !== null ? (
                  <Text style={styles.costCalc}>
                    {isTamil ? 'மொத்த செலவு' : 'Total Cost'}: ₹{calculatedCost}
                  </Text>
                ) : (
                  <Text style={{ fontSize: 11.5, color: C.sub }}>
                    {isTamil
                      ? 'விலை உள்ளிடப்படாவிட்டால் நிதி செலவு உருவாக்கப்படாது.'
                      : 'Leave price blank if unknown — no ₹0 expense will be fabricated.'}
                  </Text>
                )}
                <View style={styles.row2}>
                  <TextInput
                    value={draft.billNumber || ''}
                    onChangeText={(t) => setDraft((p) => ({ ...p, billNumber: t }))}
                    placeholder={isTamil ? 'ரசீது எண் (விருப்பம்)' : 'Bill / Ref No. (optional)'}
                    placeholderTextColor={C.sub}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {(['cash', 'upi', 'bank_transfer', 'credit'] as const).map((pm) => {
                    const active = draft.paymentMethod === pm;
                    return (
                      <Pressable
                        key={pm}
                        onPress={() => setDraft((p) => ({ ...p, paymentMethod: active ? null : pm }))}
                        style={[styles.unitBtn, active && styles.unitBtnActive, { paddingHorizontal: 10, paddingVertical: 6 }]}
                      >
                        <Text style={[styles.unitBtnText, active && styles.unitBtnTextActive]}>
                          {pm.replace('_', ' ').toUpperCase()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  onPress={() => setDraft((p) => ({ ...p, recordInFarmFinance: p.recordInFarmFinance === false }))}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderRadius: 10,
                    backgroundColor: draft.recordInFarmFinance !== false ? C.softGreen : '#F3F5F2',
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.text }}>
                      {isTamil ? 'பண்ணை நிதியில் பதிவு செய்' : 'Record in Farm Finance'}
                    </Text>
                    <Text style={{ fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub }}>
                      {isTamil
                        ? 'உறுதிப்படுத்தியவுடன் தீவனம் கொள்முதல் செலவாக இணைக்கப்படும்.'
                        : 'Confirming with a valid price creates a linked Feed Purchase expense.'}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.action }}>
                    {draft.recordInFarmFinance !== false ? (isTamil ? 'ஆம்' : 'ON') : isTamil ? 'இல்லை' : 'OFF'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.row2}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>{isTamil ? 'தேதி (YYYY-MM-DD)' : 'Entry Date'}</Text>
                <TextInput
                  value={draft.recordedDate}
                  onChangeText={(t) => setDraft((p) => ({ ...p, recordedDate: t }))}
                  placeholder="YYYY-MM-DD"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>
                  {isTamil ? `குறைந்த வரம்பு (${draft.unit})` : `Low Threshold (${draft.unit})`}
                </Text>
                <TextInput
                  value={draft.thresholdText}
                  onChangeText={(t) => setDraft((p) => ({ ...p, thresholdText: t.replace(/[^0-9.]/g, '') }))}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'விருப்பம்' : 'Optional'}
                  placeholderTextColor={C.sub}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}</Text>
              <TextInput
                value={draft.notes}
                onChangeText={(t) => setDraft((p) => ({ ...p, notes: t }))}
                multiline
                maxLength={200}
                placeholder={isTamil ? 'குறிப்புகள்...' : 'Optional stock notes...'}
                placeholderTextColor={C.sub}
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
              />
            </View>

            {/* Stock Preview */}
            {canonicalAdded !== null ? (
              <View style={styles.previewBox}>
                <Text style={styles.previewHeading}>{isTamil ? 'இருப்பு முன்னோட்டம்' : 'Stock Preview'}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'தற்போதைய இருப்பு' : 'Current Recorded Stock'}</Text>
                  <Text style={styles.metaVal}>
                    {existingStock && existingStock.quantity !== null
                      ? `${existingStock.quantity} ${canonicalUnit}`
                      : isTamil ? 'முதல் பதிவு' : 'First entry'}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'சேர்க்கப்படும் அளவு' : 'Adding'}</Text>
                  <Text style={[styles.metaVal, { color: C.action }]}>+{canonicalAdded} {canonicalUnit}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'எதிர்பார்க்கப்படும் இருப்பு' : 'Expected Updated Stock'}</Text>
                  <Text style={styles.metaVal}>
                    {Math.round(((existingStock?.quantity || 0) + canonicalAdded) * 1000) / 1000} {canonicalUnit}
                  </Text>
                </View>
              </View>
            ) : null}

            {formError ? (
              <View style={styles.urgentAlert}>
                <Text style={styles.urgentAlertText}>{formError}</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Pressable
          disabled={!canContinue || submitting}
          onPress={() => {
            if (mode === 'step1') setMode('step2');
            else handleSave();
          }}
          style={[styles.primaryBtn, (!canContinue || submitting) && styles.primaryBtnDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {mode === 'step1'
                ? isTamil ? 'தொடரவும்' : 'Continue'
                : isTamil ? '+ இருப்பு சேர்' : '+ Add Stock'}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F6F8F4',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: fontFamilies.displayBold, fontSize: 19, color: C.text },
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  progressRow: { flexDirection: 'row', gap: 8 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2 },
  progressActive: { backgroundColor: C.action },
  progressIdle: { backgroundColor: C.border },

  searchInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 12,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    color: C.text,
  },
  catPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    justifyContent: 'center',
  },
  catPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  catPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  catPillTextActive: { color: '#FFFFFF' },

  grid2: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  ingCard: {
    width: '48.4%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  ingCardSelected: { backgroundColor: C.softGreen, borderColor: C.action, borderWidth: 1.5 },
  ingPhoto: { width: '100%', height: 86 },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingCardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: C.text },
  ingCardCat: { fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub },
  ingCardStock: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.action },

  selectedRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: C.softGreen,
    borderWidth: 1,
    borderColor: '#CFE5C5',
  },
  selectedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  thumbLg: { width: 54, height: 54, borderRadius: 10 },
  ingName: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  ingSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },

  fieldLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  sourceRow: { flexDirection: 'row', gap: 8 },
  sourcePill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  sourcePillActive: { backgroundColor: C.forest, borderColor: C.forest },
  sourceText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text, textAlign: 'center' },
  sourceTextActive: { color: '#FFFFFF' },

  qtyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  unitBtn: {
    minWidth: 58,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  unitBtnActive: { backgroundColor: C.softGreen, borderColor: C.action },
  unitBtnText: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },
  unitBtnTextActive: { color: C.forest },

  purchaseCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    padding: 12,
    gap: 8,
  },
  costCalc: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.action },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    color: C.text,
  },

  previewBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CFE5C5',
    backgroundColor: C.softGreen,
    padding: 12,
    gap: 6,
  },
  previewHeading: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.forest },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  metaKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  metaVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  urgentAlert: { backgroundColor: C.urgentBg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#FECACA' },
  urgentAlertText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.urgentText },
  warnBox: { width: '100%', backgroundColor: C.warnBg, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FDE68A' },
  warnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.warnText, textAlign: 'center' },

  stickyFooter: { borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 10 },
  primaryBtn: { minHeight: 50, borderRadius: 14, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: '#FFFFFF' },
  secondaryOutlineBtn: { minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.action, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  secondaryOutlineBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.forest },

  confirmWrap: { paddingHorizontal: 18, alignItems: 'center', gap: 14 },
  successCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontFamily: fontFamilies.displayExtraBold, fontSize: 21, color: C.text, textAlign: 'center' },
  summaryCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 8 },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilMedium },
});
