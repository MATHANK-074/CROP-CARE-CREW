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
import {
  INVENTORY_ASSETS,
  getAgeAppropriateCattlePhoto,
} from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import { getLifeStageLabel } from '../../services/cattleClassificationLabels';
import {
  convertQtyToCanonicalClient,
  fetchFarmFeedInventory,
  fetchFeedCatalogueForFarm,
  fetchFeedUsageHistory,
  getCompatibleUnits,
  getCurrentLocalTimeHHmm,
  getTodayLocalIso,
  isValidIsoDate,
  removePendingUsageEntry,
  submitFeedUsage,
  type CatalogueIngredient,
  type FeedInventoryItem,
  type FeedUsageRecordItem,
  type FeedingSession,
  type UsageRecipientType,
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

type ScreenMode = 'step1' | 'step2' | 'step3' | 'step4' | 'confirm' | 'history';

interface SelectedIngredientEntry {
  ingredient: CatalogueIngredient;
  quantityText: string;
  unit: string;
  notes: string;
}

export default function RecordUsageScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ingredientId: paramIngredientId, cattleId: paramCattleId, mode: paramMode, taskId: paramTaskId } =
    useLocalSearchParams<{ ingredientId?: string; cattleId?: string; mode?: string; taskId?: string }>();

  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const lang = isTamil ? 'ta' : 'en';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [mode, setMode] = useState<ScreenMode>(
    paramMode === 'history' ? 'history' : 'step1'
  );
  const [loading, setLoading] = useState(true);
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [catalogue, setCatalogue] = useState<CatalogueIngredient[]>([]);
  const [inventoryMap, setInventoryMap] = useState<Map<string, FeedInventoryItem>>(new Map());

  // Step 1: Recipient
  const [recipientType, setRecipientType] = useState<UsageRecipientType>('individual');
  const [selectedCattleIds, setSelectedCattleIds] = useState<string[]>(
    paramCattleId ? [String(paramCattleId)] : []
  );

  // Step 2 & 3: Ingredients & Feeding Details
  const [ingSearch, setIngSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedEntries, setSelectedEntries] = useState<SelectedIngredientEntry[]>([]);
  const [feedingDate, setFeedingDate] = useState(getTodayLocalIso);
  const [feedingTime, setFeedingTime] = useState(getCurrentLocalTimeHHmm);
  const [feedingSession, setFeedingSession] = useState<FeedingSession>('Morning');
  const [remarks, setRemarks] = useState('');

  // Submission & Confirmation
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `usage_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [insufficientInfo, setInsufficientInfo] = useState<{
    ingredientId?: string;
    feedName?: string;
    availableQuantity?: number | null;
    requestedQuantity?: number;
    unit?: string;
  } | null>(null);
  const [savedResult, setSavedResult] = useState<{
    offlineQueued: boolean;
    usageRecord?: FeedUsageRecordItem;
  } | null>(null);

  // History
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<FeedUsageRecordItem[]>([]);

  const loadInitialData = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cowRes, catList, invRes] = await Promise.all([
      fetchCowDashboardSummary(s, activeFarmId),
      fetchFeedCatalogueForFarm(s, activeFarmId),
      fetchFarmFeedInventory(s, activeFarmId),
    ]);
    setCows(cowRes.cows || []);
    setCatalogue(catList);
    const map = new Map<string, FeedInventoryItem>();
    for (const it of invRes.items) map.set(it.ingredientId, it);
    setInventoryMap(map);

    if (paramIngredientId) {
      const pre = catList.find((c) => c.id === String(paramIngredientId));
      if (pre) {
        setSelectedEntries((prev) =>
          prev.some((e) => e.ingredient.id === pre.id)
            ? prev
            : [
                ...prev,
                {
                  ingredient: pre,
                  quantityText: '',
                  unit: pre.recordingUnit === 'liters' ? 'liters' : 'kg',
                  notes: '',
                },
              ]
        );
      }
    }
    setLoading(false);
  }, [activeFarmId, paramIngredientId]);

  const loadHistory = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setHistoryLoading(true);
    const recs = await fetchFeedUsageHistory(s, activeFarmId);
    setHistoryRecords(recs);
    setHistoryLoading(false);
  }, [activeFarmId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (mode === 'history') loadHistory();
  }, [mode, loadHistory]);

  const handleBack = useCallback(() => {
    if (mode === 'step2') { setMode('step1'); return true; }
    if (mode === 'step3') { setMode('step2'); return true; }
    if (mode === 'step4') { setMode('step3'); return true; }
    if (mode === 'history' && savedResult) { setMode('confirm'); return true; }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/livestock/feed-inventory' as any);
    }
    return true;
  }, [mode, savedResult, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const toggleCattle = (id: string) => {
    if (recipientType === 'individual') {
      setSelectedCattleIds([id]);
    } else {
      setSelectedCattleIds((prev) =>
        prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
      );
    }
  };

  const toggleIngredient = (ing: CatalogueIngredient) => {
    setSelectedEntries((prev) => {
      if (prev.some((e) => e.ingredient.id === ing.id)) {
        return prev.filter((e) => e.ingredient.id !== ing.id);
      }
      return [
        ...prev,
        {
          ingredient: ing,
          quantityText: '',
          unit: ing.recordingUnit === 'liters' ? 'liters' : 'kg',
          notes: '',
        },
      ];
    });
  };

  const filteredCatalogue = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    return catalogue.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (!q) return true;
      return c.name.en.toLowerCase().includes(q) || c.name.ta.toLowerCase().includes(q);
    });
  }, [catalogue, catFilter, ingSearch]);

  const previewRows = useMemo(() => {
    return selectedEntries.map((entry) => {
      const inv = inventoryMap.get(entry.ingredient.id);
      const canonicalUnit = entry.ingredient.recordingUnit === 'liters' ? 'liters' : 'kg';
      const entered = Number(entry.quantityText.trim());
      const validNum = Boolean(entry.quantityText.trim()) && Number.isFinite(entered) && entered > 0;
      const fedCanonical = validNum
        ? convertQtyToCanonicalClient(entered, entry.unit, canonicalUnit)
        : 0;
      const current = inv && inv.quantity !== null ? inv.quantity : null;
      const remaining = current !== null ? Math.round((current - fedCanonical) * 1000) / 1000 : null;
      const threshold = inv?.lowStockThreshold ?? null;
      const hitsLowStock =
        remaining !== null &&
        remaining >= 0 &&
        threshold !== null &&
        remaining <= threshold;
      const insufficient = current === null || (remaining !== null && remaining < 0);

      return {
        entry,
        canonicalUnit,
        entered: validNum ? entered : 0,
        fedCanonical,
        validNum,
        current,
        remaining,
        threshold,
        hitsLowStock,
        insufficient,
      };
    });
  }, [selectedEntries, inventoryMap]);

  const validateStep3 = (): string | null => {
    if (!isValidIsoDate(feedingDate.trim())) {
      return isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid feeding date (YYYY-MM-DD).';
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(feedingTime.trim())) {
      return isTamil ? 'சரியான நேரத்தை (HH:mm) உள்ளிடவும்.' : 'Enter a valid feeding time (HH:mm).';
    }
    const localTs = new Date(`${feedingDate.trim()}T${feedingTime.trim()}:00`);
    if (localTs.getTime() > Date.now() + 60_000) {
      return isTamil ? 'எதிர்காலத் தேதி/நேரம் அனுமதிக்கப்படாது.' : 'Future feeding date/time is not allowed.';
    }
    if (previewRows.some((r) => !r.validNum || r.fedCanonical <= 0)) {
      return isTamil ? 'அனைத்துத் தீவனங்களுக்கும் சரியான அளவை உள்ளிடவும்.' : 'Enter a positive quantity for every selected ingredient.';
    }
    return null;
  };

  const handleConfirmFeeding = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || submitting) return;
    setFormError('');
    setInsufficientInfo(null);

    const cattleNames = selectedCattleIds
      .map((id) => cows.find((c) => c._id === id))
      .filter(Boolean)
      .map((c) => c!.name || c!.tagId);

    const ingredientMeta: Record<string, any> = {};
    for (const r of previewRows) {
      ingredientMeta[r.entry.ingredient.id] = {
        feedName: r.entry.ingredient.name.en,
        feedNameTa: r.entry.ingredient.name.ta,
        canonicalUnit: r.canonicalUnit,
        normalizedQuantity: r.fedCanonical,
      };
    }

    setSubmitting(true);
    const res = await submitFeedUsage({
      session: s,
      cattleNamesSnapshot: cattleNames,
      ingredientMeta,
      payload: {
        farmId: activeFarmId,
        recipientType: selectedCattleIds.length > 1 ? 'multiple' : 'individual',
        cattleIds: selectedCattleIds,
        ingredients: previewRows.map((r) => ({
          ingredientId: r.entry.ingredient.id,
          quantity: r.entered,
          unit: r.entry.unit,
          notes: r.entry.notes.trim(),
        })),
        feedingDate: feedingDate.trim(),
        feedingTime: feedingTime.trim(),
        feedingSession,
        notes: remarks.trim(),
        linkedTaskId: paramTaskId ? String(paramTaskId) : null,
        idempotencyKey,
      },
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || (isTamil ? 'தீவனப் பதிவைச் சேமிக்க முடியவில்லை.' : 'Failed to record feed usage.'));
      if (res.details) setInsufficientInfo(res.details);
      return;
    }

    setSavedResult({ offlineQueued: Boolean(res.offlineQueued), usageRecord: res.usageRecord });
    setMode('confirm');
  };

  // ==================== CONFIRMATION SCREEN ====================
  if (mode === 'confirm' && savedResult) {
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
            {isTamil ? 'தீவனப் பயன்பாடு உறுதிசெய்யப்பட்டது!' : 'Feeding Confirmed!'}
          </Text>

          {savedResult.offlineQueued ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                {isTamil
                  ? 'தீவனப் பதிவு இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் வந்ததும் ஒத்திசைக்கப்படும்.'
                  : 'Saved on this device — pending synchronization. Server stock will be deducted once synced.'}
              </Text>
            </View>
          ) : null}

          <View style={styles.summaryCard}>
            <Text style={styles.cardHeading}>
              {isTamil ? 'வழங்கப்பட்ட தீவனங்கள்' : 'Deducted Ingredients'}
            </Text>
            {previewRows.map((r) => (
              <View key={r.entry.ingredient.id} style={styles.metaRow}>
                <Text style={styles.metaKey}>
                  {isTamil ? r.entry.ingredient.name.ta : r.entry.ingredient.name.en}
                </Text>
                <Text style={[styles.metaVal, { color: C.urgentText }]}>
                  -{r.fedCanonical} {r.canonicalUnit}
                  {r.remaining !== null && !savedResult.offlineQueued ? ` (${r.remaining} ${r.canonicalUnit} left)` : ''}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ width: '100%', gap: 10 }}>
            <Pressable onPress={() => setMode('history')} style={styles.primaryBtn}>
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவன வரலாற்றைக் காண்க' : 'View Feeding History'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.replace('/livestock/feed-inventory' as any)}
              style={styles.secondaryOutlineBtn}
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவன இருப்பிற்குத் திரும்பு' : 'Back to Feed Inventory'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==================== FEEDING HISTORY SCREEN ====================
  if (mode === 'history') {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={handleBack} style={styles.backBtn} accessibilityRole="button">
              <BackArrowIcon size={20} color={C.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'உண்மையான தீவன வரலாறு' : 'Actual Feeding History'}
              </Text>
              <Text style={styles.headerSub}>
                {isTamil ? 'உறுதிசெய்யப்பட்ட தீவனப் பயன்பாடுகள்' : 'Confirmed feed usage & stock deductions'}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: Math.max(insets.bottom, 16) + 20 }}
        >
          {historyLoading ? (
            <ActivityIndicator size="small" color={C.action} style={{ marginTop: 24 }} />
          ) : historyRecords.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவனப் பயன்பாட்டுப் பதிவுகள் இல்லை' : 'No actual feeding records yet'}
              </Text>
              <Text style={styles.metaKey}>
                {isTamil
                  ? 'தீவனம் வழங்கப்பட்டதை உறுதிசெய்தவுடன் இங்கே தோன்றும்.'
                  : 'Confirmed feeding entries will appear here.'}
              </Text>
            </View>
          ) : (
            historyRecords.map((rec) => (
              <View key={rec._id} style={styles.historyCard}>
                <View style={styles.metaRow}>
                  <Text style={styles.cardHeading}>
                    {rec.groupName || rec.cattleNamesSnapshot.join(', ') || (isTamil ? 'கால்நடை' : 'Cattle')}
                  </Text>
                  <View
                    style={[
                      styles.syncBadge,
                      rec.syncStatus === 'needs_attention'
                        ? { backgroundColor: C.urgentBg }
                        : rec.syncStatus === 'pending_sync'
                        ? { backgroundColor: C.warnBg }
                        : { backgroundColor: C.softGreen },
                    ]}
                  >
                    <Text
                      style={[
                        styles.syncBadgeText,
                        rec.syncStatus === 'needs_attention'
                          ? { color: C.urgentText }
                          : rec.syncStatus === 'pending_sync'
                          ? { color: C.warnText }
                          : { color: C.action },
                      ]}
                    >
                      {rec.syncStatus === 'needs_attention'
                        ? isTamil ? 'கவனம் தேவை' : 'Needs Attention'
                        : rec.syncStatus === 'pending_sync'
                        ? isTamil ? 'ஒத்திசைவு நிலுவை' : 'Pending Sync'
                        : isTamil ? 'உறுதிசெய்யப்பட்டது' : 'Confirmed'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.metaKey}>
                  {rec.feedingDate} · {rec.feedingTime} · {rec.feedingSession}
                </Text>

                {rec.ingredients.map((ing) => (
                  <View key={ing.ingredientId} style={styles.metaRow}>
                    <Text style={styles.metaKey}>{isTamil ? ing.feedNameTa || ing.feedName : ing.feedName}</Text>
                    <Text style={styles.metaVal}>
                      {ing.normalizedQuantity} {ing.canonicalUnit}
                    </Text>
                  </View>
                ))}

                {rec.notes ? <Text style={styles.metaKey}>{rec.notes}</Text> : null}
                {rec.syncError ? (
                  <View style={styles.urgentAlert}>
                    <Text style={styles.urgentAlertText}>{rec.syncError}</Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                      <Pressable
                        onPress={() => router.push('/livestock/add-stock' as any)}
                        style={styles.smallBtn}
                      >
                        <Text style={styles.smallBtnText}>+ {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}</Text>
                      </Pressable>
                      <Pressable
                        onPress={async () => {
                          const s = sessionRef.current;
                          if (s && activeFarmId) {
                            await removePendingUsageEntry(s.user.id, activeFarmId, rec.usageId);
                            loadHistory();
                          }
                        }}
                        style={styles.smallOutlineBtn}
                      >
                        <Text style={styles.smallOutlineText}>{isTamil ? 'நீக்கு' : 'Discard'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  // ==================== STEPS 1 TO 4 ====================
  const stepNum = mode === 'step1' ? 1 : mode === 'step2' ? 2 : mode === 'step3' ? 3 : 4;
  const stepTitles: Record<number, { en: string; ta: string }> = {
    1: { en: 'Select Cattle', ta: 'கால்நடையைத் தேர்வு செய்க' },
    2: { en: 'Select Feed Ingredients', ta: 'தீவனங்களைத் தேர்வு செய்க' },
    3: { en: 'Enter Feeding Details', ta: 'தீவன அளவு & நேரம்' },
    4: { en: 'Stock Deduction Preview', ta: 'இருப்புக் கழிப்பு முன்னோட்டம்' },
  };

  const canProceed =
    mode === 'step1'
      ? selectedCattleIds.length > 0
      : mode === 'step2'
      ? selectedEntries.length > 0
      : mode === 'step3'
      ? previewRows.every((r) => r.validNum)
      : !previewRows.some((r) => r.insufficient);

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
            <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'தீவனப் பயன்பாடு பதிவு' : 'Record Feed Usage'}
            </Text>
            <Text style={[styles.headerSub, isTamil && styles.tamilBody]}>
              {isTamil ? `படி ${stepNum} / 4` : `Step ${stepNum} of 4`} · {isTamil ? stepTitles[stepNum].ta : stepTitles[stepNum].en}
            </Text>
          </View>
        </View>
        <View style={styles.progressRow}>
          {[1, 2, 3, 4].map((seg) => (
            <View key={seg} style={[styles.progressSeg, seg <= stepNum ? styles.progressActive : styles.progressIdle]} />
          ))}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator size="small" color={C.action} style={{ marginTop: 24 }} />
        ) : null}

        {/* STEP 1: RECIPIENT */}
        {!loading && mode === 'step1' ? (
          <>
            <View style={styles.row2}>
              {(
                [
                  { id: 'individual', en: 'Individual Cattle', ta: 'தனிப்பட்ட கால்நடை' },
                  { id: 'multiple', en: 'Multiple Cattle', ta: 'பல கால்நடைகள்' },
                ] as const
              ).map((rt) => {
                const active = recipientType === rt.id;
                return (
                  <Pressable
                    key={rt.id}
                    onPress={() => {
                      setRecipientType(rt.id);
                      if (rt.id === 'individual' && selectedCattleIds.length > 1) {
                        setSelectedCattleIds([selectedCattleIds[0]]);
                      }
                    }}
                    style={[styles.modePill, active && styles.modePillActive]}
                  >
                    <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                      {isTamil ? rt.ta : rt.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {cows.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{isTamil ? 'கால்நடைகள் இல்லை' : 'No cattle registered in this farm'}</Text>
              </View>
            ) : (
              cows.map((cow, idx) => {
                const selected = selectedCattleIds.includes(cow._id);
                const stage = cow.classification?.lifeStage
                  ? getLifeStageLabel(cow.classification.lifeStage as any, lang)
                  : cow.lifeStage || cow.category;
                return (
                  <Pressable
                    key={cow._id}
                    onPress={() => toggleCattle(cow._id)}
                    style={[styles.cowCard, selected && styles.cowCardSelected]}
                  >
                    <Image source={getAgeAppropriateCattlePhoto(cow, idx)} style={styles.cowAvatar} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemName, isTamil && styles.tamilBold]}>{cow.name || cow.tagId}</Text>
                      <Text style={styles.metaKey}>{[cow.tagId, cow.breed, stage].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View style={[styles.checkCircle, selected && styles.checkCircleActive]}>
                      {selected ? (
                        <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                          <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                        </Svg>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })
            )}
          </>
        ) : null}

        {/* STEP 2: FEED INGREDIENTS */}
        {!loading && mode === 'step2' ? (
          <>
            <TextInput
              value={ingSearch}
              onChangeText={setIngSearch}
              placeholder={isTamil ? 'தீவனத்தைத் தேடவும்...' : 'Search feed ingredient...'}
              placeholderTextColor={C.sub}
              style={styles.input}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {CATEGORIES.map((c) => {
                const active = catFilter === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCatFilter(c.id)}
                    style={[styles.catPill, active && styles.catPillActive]}
                  >
                    <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                      {isTamil ? c.ta : c.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filteredCatalogue.map((ing) => {
              const selected = selectedEntries.some((e) => e.ingredient.id === ing.id);
              const inv = inventoryMap.get(ing.id);
              return (
                <Pressable
                  key={ing.id}
                  onPress={() => toggleIngredient(ing)}
                  style={[styles.cowCard, selected && styles.cowCardSelected]}
                >
                  <Image source={getFeedImage(ing.category)} style={styles.cowAvatar} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, isTamil && styles.tamilBold]}>
                      {isTamil ? ing.name.ta : ing.name.en}
                    </Text>
                    <Text style={styles.metaKey}>
                      {inv && inv.quantity !== null
                        ? `${isTamil ? 'இருப்பு' : 'Available'}: ${inv.quantity} ${inv.unit}`
                        : isTamil ? 'இருப்பு பதிவு செய்யப்படவில்லை' : 'Stock not recorded'}
                    </Text>
                  </View>
                  <View style={[styles.checkCircle, selected && styles.checkCircleActive]}>
                    {selected ? (
                      <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                        <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                      </Svg>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {/* STEP 3: ACTUAL FEEDING DETAILS */}
        {!loading && mode === 'step3' ? (
          <>
            {selectedEntries.map((entry) => {
              const inv = inventoryMap.get(entry.ingredient.id);
              const canonical = entry.ingredient.recordingUnit === 'liters' ? 'liters' : 'kg';
              const units = getCompatibleUnits(canonical);
              return (
                <View key={entry.ingredient.id} style={styles.entryCard}>
                  <View style={styles.metaRow}>
                    <Text style={[styles.itemName, isTamil && styles.tamilBold, { flex: 1 }]}>
                      {isTamil ? entry.ingredient.name.ta : entry.ingredient.name.en}
                    </Text>
                    <Pressable
                      onPress={() =>
                        setSelectedEntries((p) => p.filter((x) => x.ingredient.id !== entry.ingredient.id))
                      }
                    >
                      <Text style={{ color: C.urgentText, fontFamily: fontFamilies.bodyBold, fontSize: 12 }}>
                        {isTamil ? 'நீக்கு' : 'Remove'}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.metaKey}>
                    {inv && inv.quantity !== null
                      ? `${isTamil ? 'உள்ள இருப்பு' : 'Available'}: ${inv.quantity} ${inv.unit}`
                      : isTamil ? 'இருப்பு பதிவு செய்யப்படவில்லை' : 'Stock not recorded'}
                  </Text>
                  <View style={styles.qtyRow}>
                    <TextInput
                      value={entry.quantityText}
                      onChangeText={(t) =>
                        setSelectedEntries((p) =>
                          p.map((x) =>
                            x.ingredient.id === entry.ingredient.id
                              ? { ...x, quantityText: t.replace(/[^0-9.]/g, '') }
                              : x
                          )
                        )
                      }
                      keyboardType="decimal-pad"
                      placeholder="0"
                      style={[styles.input, { flex: 1 }]}
                    />
                    {units.map((u) => {
                      const active = entry.unit === u;
                      return (
                        <Pressable
                          key={u}
                          onPress={() =>
                            setSelectedEntries((p) =>
                              p.map((x) => (x.ingredient.id === entry.ingredient.id ? { ...x, unit: u } : x))
                            )
                          }
                          style={[styles.unitBtn, active && styles.unitBtnActive]}
                        >
                          <Text style={[styles.unitText, active && { color: C.forest }]}>{u}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            <View style={styles.row2}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>{isTamil ? 'தேதி (YYYY-MM-DD)' : 'Feeding Date'}</Text>
                <TextInput value={feedingDate} onChangeText={setFeedingDate} style={styles.input} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.fieldLabel}>{isTamil ? 'நேரம் (HH:mm)' : 'Feeding Time'}</Text>
                <TextInput value={feedingTime} onChangeText={setFeedingTime} style={styles.input} />
              </View>
            </View>

            <Text style={styles.fieldLabel}>{isTamil ? 'வேளை' : 'Feeding Session'}</Text>
            <View style={styles.row2}>
              {(['Morning', 'Afternoon', 'Evening', 'Other'] as const).map((sess) => {
                const active = feedingSession === sess;
                return (
                  <Pressable
                    key={sess}
                    onPress={() => setFeedingSession(sess)}
                    style={[styles.sessPill, active && styles.sessPillActive]}
                  >
                    <Text style={[styles.sessText, active && { color: '#FFFFFF' }]}>{sess}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              multiline
              maxLength={300}
              placeholder={isTamil ? 'குறிப்புகள் (விருப்பம்)...' : 'Optional remarks...'}
              placeholderTextColor={C.sub}
              style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
            />
          </>
        ) : null}

        {/* STEP 4: STOCK DEDUCTION PREVIEW */}
        {!loading && mode === 'step4' ? (
          <>
            <View style={styles.previewBanner}>
              <Text style={[styles.cardHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'இருப்புக் கழிப்பு முன்னோட்டம்' : 'Stock Deduction Preview'}
              </Text>
              <Text style={styles.metaKey}>
                {feedingDate} · {feedingTime} · {feedingSession}
              </Text>
            </View>

            {previewRows.map((r) => (
              <View key={r.entry.ingredient.id} style={styles.entryCard}>
                <Text style={[styles.itemName, isTamil && styles.tamilBold]}>
                  {isTamil ? r.entry.ingredient.name.ta : r.entry.ingredient.name.en}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'தற்போதைய இருப்பு' : 'Current Stock'}</Text>
                  <Text style={styles.metaVal}>
                    {r.current !== null ? `${r.current} ${r.canonicalUnit}` : isTamil ? 'பதிவில்லை' : 'Not recorded'}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'வழங்கப்படும் அளவு' : 'Actual Feed Provided'}</Text>
                  <Text style={[styles.metaVal, { color: C.urgentText }]}>
                    -{r.fedCanonical} {r.canonicalUnit}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>{isTamil ? 'மீதமுள்ள இருப்பு' : 'Remaining Stock'}</Text>
                  <Text style={[styles.metaVal, r.insufficient && { color: C.urgentText }]}>
                    {r.remaining !== null ? `${r.remaining} ${r.canonicalUnit}` : '—'}
                  </Text>
                </View>

                {r.insufficient ? (
                  <View style={styles.urgentAlert}>
                    <Text style={styles.urgentAlertText}>
                      {r.current === null
                        ? isTamil ? 'இருப்பு பதிவு செய்யப்படவில்லை. முதலில் இருப்பு சேர்க்கவும்.' : 'Stock not recorded. Please add stock first.'
                        : isTamil
                        ? `போதுமான இருப்பு இல்லை (${r.current} ${r.canonicalUnit} மட்டுமே உள்ளது).`
                        : `Insufficient stock (available: ${r.current} ${r.canonicalUnit}, requested: ${r.fedCanonical} ${r.canonicalUnit}).`}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                      <Pressable onPress={() => setMode('step3')} style={styles.smallOutlineBtn}>
                        <Text style={styles.smallOutlineText}>{isTamil ? 'அளவை மாற்று' : 'Edit Quantity'}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/livestock/add-stock' as any,
                            params: { ingredientId: r.entry.ingredient.id },
                          })
                        }
                        style={styles.smallBtn}
                      >
                        <Text style={styles.smallBtnText}>+ {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : r.hitsLowStock ? (
                  <View style={styles.warnBox}>
                    <Text style={styles.warnText}>
                      {isTamil
                        ? `எச்சரிக்கை: மீதமுள்ள இருப்பு குறைந்த வரம்பை (${r.threshold} ${r.canonicalUnit}) அடைகிறது.`
                        : `Warning: Remaining stock reaches configured low-stock threshold (${r.threshold} ${r.canonicalUnit}).`}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </>
        ) : null}

        {formError ? (
          <View style={styles.urgentAlert}>
            <Text style={styles.urgentAlertText}>{formError}</Text>
            {insufficientInfo?.ingredientId ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/livestock/add-stock' as any,
                    params: { ingredientId: insufficientInfo.ingredientId },
                  })
                }
                style={[styles.smallBtn, { alignSelf: 'flex-start', marginTop: 6 }]}
              >
                <Text style={styles.smallBtnText}>+ {isTamil ? 'இருப்பு சேர்' : 'Add Stock'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Pressable
          disabled={!canProceed || submitting}
          onPress={() => {
            setFormError('');
            if (mode === 'step1') setMode('step2');
            else if (mode === 'step2') setMode('step3');
            else if (mode === 'step3') {
              const err = validateStep3();
              if (err) setFormError(err);
              else setMode('step4');
            } else {
              handleConfirmFeeding();
            }
          }}
          style={[styles.primaryBtn, (!canProceed || submitting) && styles.primaryBtnDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {mode === 'step4'
                ? isTamil ? 'தீவனம் வழங்கியதை உறுதிசெய்' : 'Confirm Feeding'
                : isTamil ? 'தொடரவும்' : 'Continue'}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 14, paddingBottom: 10, backgroundColor: C.bg, borderBottomWidth: 1, borderBottomColor: C.border, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F6F8F4', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fontFamilies.displayBold, fontSize: 18.5, color: C.text },
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  progressRow: { flexDirection: 'row', gap: 6 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2 },
  progressActive: { backgroundColor: C.action },
  progressIdle: { backgroundColor: C.border },

  row2: { flexDirection: 'row', gap: 8 },
  modePill: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  modePillActive: { backgroundColor: C.forest, borderColor: C.forest },
  modePillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.text },
  modePillTextActive: { color: '#FFFFFF' },

  cowCard: { minHeight: 62, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cowCardSelected: { backgroundColor: C.softGreen, borderColor: C.action },
  cowAvatar: { width: 46, height: 46, borderRadius: 10 },
  itemName: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.text },
  checkCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  checkCircleActive: { backgroundColor: C.action, borderColor: C.action },

  catPill: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  catPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  catPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  catPillTextActive: { color: '#FFFFFF' },

  entryCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 12, gap: 8, backgroundColor: '#FAFBF9' },
  qtyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  unitBtn: { minWidth: 54, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  unitBtnActive: { backgroundColor: C.softGreen, borderColor: C.action },
  unitText: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  sessPill: { flex: 1, minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  sessPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  sessText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },

  fieldLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, fontFamily: fontFamilies.bodyMedium, fontSize: 14, color: C.text },

  previewBanner: { borderRadius: 12, backgroundColor: C.softGreen, padding: 12, gap: 2 },
  cardHeading: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  metaKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  metaVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  urgentAlert: { backgroundColor: C.urgentBg, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FECACA' },
  urgentAlertText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.urgentText },
  warnBox: { width: '100%', backgroundColor: C.warnBg, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FDE68A' },
  warnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.warnText },

  smallBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.action, justifyContent: 'center' },
  smallBtnText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#FFFFFF' },
  smallOutlineBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.action, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  smallOutlineText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: C.forest },

  stickyFooter: { borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 10 },
  primaryBtn: { minHeight: 50, borderRadius: 14, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: '#FFFFFF' },
  secondaryOutlineBtn: { minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.action, alignItems: 'center', justifyContent: 'center' },
  secondaryOutlineBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.forest },

  confirmWrap: { paddingHorizontal: 18, alignItems: 'center', gap: 14 },
  successCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontFamily: fontFamilies.displayExtraBold, fontSize: 21, color: C.text, textAlign: 'center' },
  summaryCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 8 },

  historyCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, padding: 12, gap: 6 },
  syncBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  syncBadgeText: { fontFamily: fontFamilies.bodyBold, fontSize: 11 },
  emptyCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, alignItems: 'center', gap: 6 },
  emptyTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilMedium },
});
