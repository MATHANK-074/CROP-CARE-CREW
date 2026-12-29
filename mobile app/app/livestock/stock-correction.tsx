import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  convertQtyToCanonicalClient,
  fetchFarmFeedInventory,
  getCompatibleUnits,
  getCurrentLocalTimeHHmm,
  getTodayLocalIso,
  isValidIsoDate,
  submitStockCorrection,
  type CorrectionReasonId,
  type FeedInventoryItem,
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

const CORRECTION_REASONS: Array<{ id: CorrectionReasonId; en: string; ta: string }> = [
  { id: 'physical_count_difference', en: 'Physical stock count difference', ta: 'நேரடி எண்ணிக்கை வித்தியாசம்' },
  { id: 'incorrect_previous_entry', en: 'Incorrect previous entry', ta: 'முந்தைய தவறான பதிவு' },
  { id: 'measurement_difference', en: 'Measurement difference', ta: 'அளவீட்டு வித்தியாசம்' },
  { id: 'unrecorded_loss', en: 'Previously unrecorded loss', ta: 'முன்பு பதியப்படாத இழப்பு' },
  { id: 'other', en: 'Other', ta: 'மற்றவை' },
];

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

export default function StockCorrectionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ingredientId: paramIngredientId } = useLocalSearchParams<{ ingredientId?: string }>();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FeedInventoryItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    paramIngredientId ? String(paramIngredientId) : null
  );
  const [actualText, setActualText] = useState('');
  const [unit, setUnit] = useState('kg');
  const [reason, setReason] = useState<CorrectionReasonId>('physical_count_difference');
  const [customReason, setCustomReason] = useState('');
  const [recordedDate, setRecordedDate] = useState(getTodayLocalIso);
  const [recordedTime, setRecordedTime] = useState(getCurrentLocalTimeHHmm);
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `corr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedResult, setSavedResult] = useState<{ offline: boolean; delta: number; finalQty: number } | null>(null);

  const loadInventory = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchFarmFeedInventory(s, activeFarmId);
    setItems(res.items);
    if (paramIngredientId) {
      const found = res.items.find((i) => i.ingredientId === String(paramIngredientId));
      if (found) {
        setSelectedId(found.ingredientId);
        setUnit(found.unit);
      }
    }
    setLoading(false);
  }, [activeFarmId, paramIngredientId]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const selectedItem = useMemo(
    () => items.find((i) => i.ingredientId === selectedId) || null,
    [items, selectedId]
  );

  const canonicalUnit = selectedItem?.unit || 'kg';
  const compatibleUnits = getCompatibleUnits(canonicalUnit);

  const parsedActual = useMemo(() => {
    if (actualText.trim() === '') return null;
    const n = Number(actualText.trim());
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  }, [actualText]);

  const actualCanonical = useMemo(() => {
    if (parsedActual === null) return null;
    if (parsedActual === 0) return 0;
    return convertQtyToCanonicalClient(parsedActual, unit, canonicalUnit);
  }, [parsedActual, unit, canonicalUnit]);

  const systemQty = selectedItem?.quantity ?? null;
  const diff =
    systemQty !== null && actualCanonical !== null
      ? Math.round((actualCanonical - systemQty) * 1000) / 1000
      : null;

  const noCorrectionNeeded = diff !== null && diff === 0;

  const handleConfirm = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || !selectedItem || parsedActual === null || actualCanonical === null || submitting) {
      return;
    }
    setFormError('');

    if (!isValidIsoDate(recordedDate.trim())) {
      setFormError(isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(recordedTime.trim())) {
      setFormError(isTamil ? 'சரியான நேரத்தை (HH:mm) உள்ளிடவும்.' : 'Enter a valid time (HH:mm).');
      return;
    }
    const localTs = new Date(`${recordedDate.trim()}T${recordedTime.trim()}:00`);
    if (localTs.getTime() > Date.now() + 60_000) {
      setFormError(isTamil ? 'எதிர்காலத் தேதி/நேரம் அனுமதிக்கப்படாது.' : 'Future correction date/time is not allowed.');
      return;
    }
    if (reason === 'other' && !customReason.trim()) {
      setFormError(isTamil ? 'தயவுசெய்து விளக்கத்தை எழுதவும்.' : 'Please enter a custom explanation.');
      return;
    }
    if (noCorrectionNeeded) {
      setFormError(isTamil ? 'அளவீடு சமமாக உள்ளதால் திருத்தம் தேவையில்லை.' : 'Measured quantity equals recorded stock; no correction required.');
      return;
    }

    setSubmitting(true);
    const res = await submitStockCorrection(s, {
      farmId: activeFarmId,
      ingredientId: selectedItem.ingredientId,
      actualQuantity: parsedActual,
      unit,
      reason,
      customReason: reason === 'other' ? customReason.trim() : undefined,
      recordedDate: recordedDate.trim(),
      recordedTime: recordedTime.trim(),
      expectedVersion: selectedItem.version || 1,
      notes: notes.trim(),
      idempotencyKey,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.stale) {
        // Refresh inventory so farmer reviews the newer server balance before reconfirming
        await loadInventory();
        setIdempotencyKey(`corr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
        setFormError(
          isTamil
            ? 'இருப்பு புதுப்பிக்கப்பட்டுள்ளது. புதிய கணினி இருப்பைச் சரிபார்த்து மீண்டும் உறுதிப்படுத்தவும்.'
            : 'Stock changed on the server. The refreshed balance is shown above — please review and reconfirm.'
        );
        return;
      }
      setFormError(res.error || (isTamil ? 'திருத்தத்தைச் சேமிக்க முடியவில்லை.' : 'Failed to save stock correction.'));
      return;
    }

    setSavedResult({
      offline: Boolean(res.offlineQueued),
      delta: diff ?? 0,
      finalQty: actualCanonical,
    });
  };

  if (savedResult && selectedItem) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={[
            styles.confirmWrap,
            { paddingTop: Math.max(insets.top, 20) + 24, paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
        >
          <View style={styles.successCircle}>
            <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
              <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text style={[styles.confirmTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'இருப்பு திருத்தம் சேமிக்கப்பட்டது!' : 'Stock Correction Saved!'}
          </Text>
          {savedResult.offline ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                {isTamil
                  ? 'சாதனத்தில் சேமிக்கப்பட்டது — இணையம் வந்ததும் சரிபார்க்கப்பட்டு ஒத்திசைக்கப்படும்.'
                  : 'Saved on this device — pending synchronization.'}
              </Text>
            </View>
          ) : null}
          <View style={styles.summaryCard}>
            <Text style={styles.itemName}>
              {isTamil ? selectedItem.feedNameTa : selectedItem.feedName}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'திருத்த அளவு' : 'Correction'}</Text>
              <Text style={[styles.metaVal, { color: savedResult.delta >= 0 ? C.action : C.urgentText }]}>
                {savedResult.delta >= 0 ? `+${savedResult.delta}` : savedResult.delta} {canonicalUnit}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>{isTamil ? 'உண்மையான இருப்பு' : 'Actual Stock'}</Text>
              <Text style={styles.metaVal}>
                {savedResult.finalQty} {canonicalUnit}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.replace('/livestock/feed-inventory' as any)}
            style={[styles.primaryBtn, { width: '100%' }]}
          >
            <Text style={styles.primaryBtnText}>{isTamil ? 'தீவன இருப்பிற்குத் திரும்பு' : 'Back to Feed Inventory'}</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/feed-inventory' as any);
          }}
          style={styles.backBtn}
          accessibilityRole="button"
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'இருப்பு திருத்தம்' : 'Stock Correction'}
          </Text>
          <Text style={styles.headerSub}>
            {isTamil ? 'நேரடி இருப்பைச் சரிபார்த்து சரிசெய்க' : 'Physical stock verification & adjustment'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator size="small" color={C.action} style={{ marginTop: 24 }} />
        ) : items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.itemName}>{isTamil ? 'தீவன இருப்பு இல்லை' : 'No stock recorded yet'}</Text>
            <Text style={styles.metaKey}>
              {isTamil
                ? 'முதலில் தொடக்க இருப்பைச் சேர்க்கவும்.'
                : 'Initialize opening stock in Add Stock before verifying physical balances.'}
            </Text>
            <Pressable onPress={() => router.push('/livestock/add-stock' as any)} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>+ {isTamil ? 'தொடக்க இருப்பு சேர்' : 'Add Opening Stock'}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.fieldLabel}>{isTamil ? 'தீவனத்தைத் தேர்வு செய்க' : 'Select Feed Ingredient'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {items.map((it) => {
                const active = it.ingredientId === selectedId;
                return (
                  <Pressable
                    key={it.ingredientId}
                    onPress={() => {
                      setSelectedId(it.ingredientId);
                      setUnit(it.unit);
                    }}
                    style={[styles.ingChip, active && styles.ingChipActive]}
                  >
                    <Image source={getFeedImage(it.category)} style={styles.chipImg} contentFit="cover" />
                    <View>
                      <Text style={[styles.chipTitle, active && { color: C.forest }]}>
                        {isTamil ? it.feedNameTa : it.feedName}
                      </Text>
                      <Text style={styles.chipSub}>{it.quantity} {it.unit}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            {selectedItem ? (
              <>
                <View style={styles.infoBanner}>
                  <Image source={getFeedImage(selectedItem.category)} style={styles.thumbLg} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, isTamil && styles.tamilBold]}>
                      {isTamil ? selectedItem.feedNameTa : selectedItem.feedName}
                    </Text>
                    <Text style={styles.metaKey}>
                      {isTamil ? 'கணினி இருப்பு' : 'System Recorded Stock'}: {selectedItem.quantity} {selectedItem.unit}
                    </Text>
                  </View>
                </View>

                <Text style={styles.fieldLabel}>{isTamil ? 'உண்மையான இருப்பு' : 'Actual Stock (Physically Measured)'}</Text>
                <View style={styles.qtyRow}>
                  <TextInput
                    value={actualText}
                    onChangeText={(t) => setActualText(t.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    style={[styles.input, { flex: 1, fontSize: 18, fontFamily: fontFamilies.displayBold }]}
                  />
                  {compatibleUnits.map((u) => {
                    const active = unit === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setUnit(u)}
                        style={[styles.unitBtn, active && styles.unitBtnActive]}
                      >
                        <Text style={[styles.unitText, active && { color: C.forest }]}>{u}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>{isTamil ? 'திருத்தக் காரணம்' : 'Correction Reason'}</Text>
                <View style={styles.reasonWrap}>
                  {CORRECTION_REASONS.map((r) => {
                    const active = reason === r.id;
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => setReason(r.id)}
                        style={[styles.reasonPill, active && styles.reasonPillActive]}
                      >
                        <Text style={[styles.reasonText, active && { color: '#FFFFFF' }]}>
                          {isTamil ? r.ta : r.en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {reason === 'other' ? (
                  <TextInput
                    value={customReason}
                    onChangeText={setCustomReason}
                    placeholder={isTamil ? 'விளக்கத்தை எழுதவும்...' : 'Required custom explanation...'}
                    style={styles.input}
                  />
                ) : null}

                <View style={styles.row2}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.fieldLabel}>{isTamil ? 'தேதி' : 'Date (YYYY-MM-DD)'}</Text>
                    <TextInput value={recordedDate} onChangeText={setRecordedDate} style={styles.input} />
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.fieldLabel}>{isTamil ? 'நேரம்' : 'Time (HH:mm)'}</Text>
                    <TextInput value={recordedTime} onChangeText={setRecordedTime} style={styles.input} />
                  </View>
                </View>

                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  maxLength={200}
                  placeholder={isTamil ? 'குறிப்புகள் (விருப்பம்)...' : 'Optional notes...'}
                  style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
                />

                {diff !== null ? (
                  <View style={noCorrectionNeeded ? styles.warnBox : styles.previewBox}>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaKey}>{isTamil ? 'கணினி இருப்பு' : 'System Stock'}</Text>
                      <Text style={styles.metaVal}>{systemQty} {canonicalUnit}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaKey}>{isTamil ? 'உண்மையான இருப்பு' : 'Actual Stock'}</Text>
                      <Text style={styles.metaVal}>{actualCanonical} {canonicalUnit}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaKey}>{isTamil ? 'வித்தியாசம்' : 'Correction'}</Text>
                      <Text style={[styles.metaVal, { color: diff >= 0 ? C.action : C.urgentText }]}>
                        {noCorrectionNeeded
                          ? isTamil ? 'திருத்தம் தேவையில்லை' : 'No correction required'
                          : `${diff > 0 ? `+${diff}` : diff} ${canonicalUnit}`}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </>
            ) : null}

            {formError ? (
              <View style={styles.urgentAlert}>
                <Text style={styles.urgentAlertText}>{formError}</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {selectedItem ? (
        <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          <Pressable
            disabled={parsedActual === null || noCorrectionNeeded || submitting}
            onPress={handleConfirm}
            style={[
              styles.primaryBtn,
              (parsedActual === null || noCorrectionNeeded || submitting) && styles.primaryBtnDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'இருப்பு திருத்தத்தை உறுதிசெய்' : 'Confirm Correction'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  backBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F6F8F4', borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fontFamilies.displayBold, fontSize: 18.5, color: C.text },
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },

  ingChip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  ingChipActive: { backgroundColor: C.softGreen, borderColor: C.action },
  chipImg: { width: 38, height: 38, borderRadius: 8 },
  chipTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: C.text },
  chipSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub },

  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: C.softGreen, borderWidth: 1, borderColor: '#CFE5C5' },
  thumbLg: { width: 52, height: 52, borderRadius: 10 },
  itemName: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },

  fieldLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  qtyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  row2: { flexDirection: 'row', gap: 10 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: '#FAFBF9', paddingHorizontal: 12, paddingVertical: 10, fontFamily: fontFamilies.bodyMedium, fontSize: 14, color: C.text },
  unitBtn: { minWidth: 56, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  unitBtnActive: { backgroundColor: C.softGreen, borderColor: C.action },
  unitText: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  reasonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonPill: { minHeight: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  reasonPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  reasonText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },

  previewBox: { borderRadius: 14, borderWidth: 1, borderColor: '#CFE5C5', backgroundColor: C.softGreen, padding: 12, gap: 6 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  metaKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  metaVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  urgentAlert: { backgroundColor: C.urgentBg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#FECACA' },
  urgentAlertText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.urgentText },
  warnBox: { width: '100%', backgroundColor: C.warnBg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#FDE68A', gap: 6 },
  warnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.warnText, textAlign: 'center' },

  emptyCard: { borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, gap: 8 },
  stickyFooter: { borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 10 },
  primaryBtn: { minHeight: 50, borderRadius: 14, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: '#FFFFFF' },

  confirmWrap: { paddingHorizontal: 18, alignItems: 'center', gap: 14 },
  successCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.action, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontFamily: fontFamilies.displayExtraBold, fontSize: 21, color: C.text, textAlign: 'center' },
  summaryCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 8 },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
});
