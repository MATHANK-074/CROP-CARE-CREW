import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  MILK_ASSETS,
  getAgeAppropriateCattlePhoto,
} from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import {
  clearMilkDraft,
  createInitialMilkDraft,
  evaluateCowMilkEligibilityClient,
  fetchAnimalMilkHistory,
  formatLitersDisplay,
  getTodayLocalDateIso,
  isValidIsoDate,
  loadMilkDraft,
  recordMilkEntry,
  roundLiters,
  saveMilkDraft,
  updateMilkRecord,
  type MilkDraft,
  type MilkHistoryPeriod,
  type MilkHistorySummary,
  type MilkRecordItem,
  type MilkSession,
} from '../../services/livestockMilkService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  morningAmber: '#F59E0B',
  morningBg: '#FEF5E6',
  eveningBlue: '#2563EB',
  eveningBg: '#EAF4FB',
  warnBg: '#FFF4D6',
  warnText: '#92400E',
  urgentBg: '#FDEBEC',
  urgentText: '#B91C1C',
};

type MilkScreenMode = 'selectCow' | 'dateSession' | 'quantity' | 'confirm' | 'history';

function SunIcon({ color = C.morningAmber, size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="4.5" fill={color} />
      <Path
        d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function MoonIcon({ color = C.eveningBlue, size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"
        fill={color}
      />
    </Svg>
  );
}

function CalendarIcon({ color = C.action, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="16" rx="3" stroke={color} strokeWidth="2" />
      <Path d="M8 3v4M16 3v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export default function RecordMilkScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    animalId: paramAnimalId,
    taskId: paramTaskId,
    session: paramSession,
    mode: paramMode,
  } = useLocalSearchParams<{
    animalId?: string;
    taskId?: string;
    session?: string;
    mode?: string;
  }>();

  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const initialSess: MilkSession | null =
    paramSession === 'Morning' || paramSession === 'Evening' ? paramSession : null;

  const [mode, setMode] = useState<MilkScreenMode>(
    paramMode === 'history' && paramAnimalId
      ? 'history'
      : paramAnimalId && initialSess
      ? 'quantity'
      : paramAnimalId
      ? 'dateSession'
      : 'selectCow'
  );
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [loadingCows, setLoadingCows] = useState(true);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<MilkDraft>(() =>
    createInitialMilkDraft(paramAnimalId ? String(paramAnimalId) : null, initialSess)
  );
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `milk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedResult, setSavedResult] = useState<{
    record: MilkRecordItem;
    offlineQueued: boolean;
  } | null>(null);

  // Existing record check for Date & Session
  const [animalRecordsCache, setAnimalRecordsCache] = useState<MilkRecordItem[]>([]);
  const [historyPeriod, setHistoryPeriod] = useState<MilkHistoryPeriod>('week');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySummary, setHistorySummary] = useState<MilkHistorySummary>({
    totalMilkLiters: 0,
    recordedDays: 0,
    averagePerRecordedDayLiters: null,
  });

  // View / Edit Modal
  const [editingRecord, setEditingRecord] = useState<MilkRecordItem | null>(null);
  const [editQtyText, setEditQtyText] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const todayIso = getTodayLocalDateIso();

  const selectedCow = useMemo(
    () => cows.find((c) => c._id === draft.animalId) || null,
    [cows, draft.animalId]
  );

  const loadCows = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoadingCows(false);
      return;
    }
    setLoadingCows(true);
    const res = await fetchCowDashboardSummary(s, activeFarmId);
    setCows(res.cows || []);
    if (!paramAnimalId && !paramMode) {
      const saved = await loadMilkDraft(s.user.id, activeFarmId);
      if (saved && saved.animalId && res.cows.some((c) => c._id === saved.animalId)) {
        setDraft(saved);
      }
    }
    setLoadingCows(false);
  }, [activeFarmId, paramAnimalId, paramMode]);

  useEffect(() => {
    loadCows();
  }, [loadCows]);

  useEffect(() => {
    const s = sessionRef.current;
    if (s?.user?.id && activeFarmId && mode !== 'confirm' && mode !== 'history') {
      saveMilkDraft(s.user.id, activeFarmId, draft);
    }
  }, [draft, activeFarmId, mode]);

  const loadAnimalHistory = useCallback(
    async (animalId: string, period: MilkHistoryPeriod) => {
      const s = sessionRef.current;
      if (!s || !activeFarmId || !animalId) return;
      setHistoryLoading(true);
      const res = await fetchAnimalMilkHistory(s, animalId, activeFarmId, period);
      setAnimalRecordsCache(res.records);
      setHistorySummary(res.summary);
      setHistoryLoading(false);
    },
    [activeFarmId]
  );

  useEffect(() => {
    if (draft.animalId && (mode === 'dateSession' || mode === 'history')) {
      loadAnimalHistory(draft.animalId, mode === 'history' ? historyPeriod : 'all');
    }
  }, [draft.animalId, mode, historyPeriod, loadAnimalHistory]);

  const handleBack = useCallback(() => {
    if (mode === 'dateSession') {
      setMode('selectCow');
      return true;
    }
    if (mode === 'quantity') {
      setMode('dateSession');
      return true;
    }
    if (mode === 'history' && savedResult) {
      setMode('confirm');
      return true;
    }
    router.back();
    return true;
  }, [mode, savedResult, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const eligibleCows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cows.filter((c) => {
      const elig = evaluateCowMilkEligibilityClient(c, draft.recordingDate, todayIso);
      if (!elig.eligible) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.tagId || '').toLowerCase().includes(q) ||
        (c.earTag || '').toLowerCase().includes(q)
      );
    });
  }, [cows, draft.recordingDate, todayIso, search]);

  const dateEligibility = useMemo(() => {
    if (!selectedCow) return { eligible: false, reason: undefined };
    return evaluateCowMilkEligibilityClient(selectedCow, draft.recordingDate, todayIso);
  }, [selectedCow, draft.recordingDate, todayIso]);

  const isDateValid = useMemo(() => {
    const d = draft.recordingDate.trim();
    return isValidIsoDate(d) && d <= todayIso;
  }, [draft.recordingDate, todayIso]);

  const existingDuplicate = useMemo(() => {
    if (!draft.session || !draft.recordingDate) return null;
    return (
      animalRecordsCache.find(
        (r) => r.recordingDate === draft.recordingDate && r.session === draft.session
      ) || null
    );
  }, [animalRecordsCache, draft.recordingDate, draft.session]);

  const parsedQty = useMemo(() => {
    const t = draft.quantityText.trim();
    if (t === '') return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0 || n > 100) return NaN;
    return roundLiters(n);
  }, [draft.quantityText]);

  const stepSegment = mode === 'quantity' ? 2 : 1;

  const adjustQuantity = (delta: number) => {
    const current = parsedQty !== null && !Number.isNaN(parsedQty) ? parsedQty : 0;
    const next = Math.max(0, roundLiters(current + delta));
    setDraft((p) => ({ ...p, quantityText: String(next) }));
  };

  const handleSave = async () => {
    const s = sessionRef.current;
    if (
      !s ||
      !activeFarmId ||
      !draft.animalId ||
      !draft.session ||
      parsedQty === null ||
      Number.isNaN(parsedQty) ||
      submitting
    ) {
      return;
    }
    setFormError('');
    setSubmitting(true);
    const res = await recordMilkEntry({
      session: s,
      animalId: draft.animalId,
      farmId: activeFarmId,
      payload: {
        farmId: activeFarmId,
        recordingDate: draft.recordingDate.trim(),
        session: draft.session,
        yieldLiters: parsedQty,
        notes: draft.notes.trim(),
        linkedTaskId: paramTaskId ? String(paramTaskId) : null,
        idempotencyKey,
      },
    });
    setSubmitting(false);

    if (!res.ok || !res.record) {
      setFormError(res.error || (isTamil ? 'பால் பதிவைச் சேமிக்க முடியவில்லை.' : 'Failed to save milk record.'));
      return;
    }

    await clearMilkDraft(s.user.id, activeFarmId);
    setSavedResult({ record: res.record, offlineQueued: Boolean(res.offlineQueued) });
    setMode('confirm');
  };

  const renderHeader = (title: string, subtitle?: string, showProgress = true) => (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={handleBack}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.headerSub, isTamil && styles.tamilBody]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {showProgress ? (
        <View style={styles.progressRow}>
          {[1, 2].map((seg) => (
            <View
              key={seg}
              style={[
                styles.progressSeg,
                seg <= stepSegment ? styles.progressSegActive : styles.progressSegIdle,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );

  // ==================== SCREEN 5: SAVE CONFIRMATION ====================
  if (mode === 'confirm' && savedResult) {
    const rec = savedResult.record;
    const cowPhoto = getAgeAppropriateCattlePhoto(selectedCow, 0);
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={[
            styles.confirmWrap,
            { paddingTop: Math.max(insets.top, 18) + 18, paddingBottom: Math.max(insets.bottom, 18) + 20 },
          ]}
        >
          <View style={styles.successCircle}>
            <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
              <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>

          <Text style={[styles.confirmTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'பால் பதிவு சேமிக்கப்பட்டது!' : 'Milk Record Saved!'}
          </Text>
          <Text style={[styles.confirmSub, isTamil && styles.tamilBody]}>
            {selectedCow?.name || selectedCow?.tagId || ''}{' '}
            {rec.session === 'Morning'
              ? isTamil ? 'காலைப் பால் அளவு சேமிக்கப்பட்டது.' : 'morning milk has been recorded.'
              : isTamil ? 'மாலைப் பால் அளவு சேமிக்கப்பட்டது.' : 'evening milk has been recorded.'}
          </Text>

          {savedResult.offlineQueued ? (
            <View style={styles.offlineBanner}>
              <Text style={[styles.offlineBannerText, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'பால் பதிவு இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் வந்ததும் ஒத்திசைக்கப்படும்.'
                  : 'Milk record saved on this device — pending synchronization.'}
              </Text>
            </View>
          ) : null}

          <Image source={MILK_ASSETS.milkSuccess} style={styles.confirmHeroImg} contentFit="cover" />

          <View style={styles.summaryCard}>
            <View style={styles.summaryCowRow}>
              <Image source={cowPhoto} style={styles.cowAvatar} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.cowName, isTamil && styles.tamilBold]}>
                  {selectedCow?.name || selectedCow?.tagId}
                </Text>
                <Text style={styles.cowSub}>
                  {[selectedCow?.breed, isTamil ? 'பால் கறக்கும் பசு' : 'Lactating Cow'].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>

            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'தேதி' : 'Date'}</Text>
              <Text style={styles.summaryVal}>{rec.recordingDate}</Text>
            </View>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'நேரம்' : 'Session'}</Text>
              <Text style={styles.summaryVal}>
                {rec.session === 'Morning'
                  ? isTamil ? 'காலை' : 'Morning'
                  : isTamil ? 'மாலை' : 'Evening'}
              </Text>
            </View>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'பால் அளவு' : 'Milk Collected'}</Text>
              <Text style={[styles.summaryVal, { color: C.action }]}>
                {formatLitersDisplay(rec.yieldLiters)} L
              </Text>
            </View>
          </View>

          <View style={{ width: '100%', gap: 10 }}>
            <Pressable
              onPress={() => {
                setSavedResult(null);
                setIdempotencyKey(`milk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
                setDraft((prev) => ({
                  animalId: null,
                  recordingDate: prev.recordingDate,
                  session: prev.session,
                  quantityText: '',
                  notes: '',
                }));
                setMode('selectCow');
              }}
              style={styles.primaryBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? '+ மற்றொரு பால் பதிவு' : '+ Record Another Milk'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('history')}
              style={styles.secondaryOutlineBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'பால் வரலாற்றைக் காண்க' : 'View Milk History'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.replace('/livestock' as any)}
              style={styles.ghostBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.ghostBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'கால்நடைப் பக்கத்திற்குத் திரும்பு' : 'Back to Livestock'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==================== SCREEN 6: INDIVIDUAL MILK HISTORY ====================
  if (mode === 'history') {
    const cowPhoto = getAgeAppropriateCattlePhoto(selectedCow, 0);
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        {renderHeader(
          `${isTamil ? 'பால் வரலாறு' : 'Milk History'} — ${selectedCow?.name || selectedCow?.tagId || ''}`,
          undefined,
          false
        )}

        <View style={styles.historyCowHeader}>
          <Image source={cowPhoto} style={styles.cowAvatar} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.cowName, isTamil && styles.tamilBold]}>
              {selectedCow?.name || selectedCow?.tagId}
            </Text>
            <Text style={styles.cowSub}>
              {[selectedCow?.breed, isTamil ? 'பால் கறக்கும் பசு' : 'Lactating Cow'].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        <View style={styles.periodRow}>
          {(
            [
              { id: 'week', en: 'This Week', ta: 'இந்த வாரம்' },
              { id: 'month', en: 'This Month', ta: 'இந்த மாதம்' },
              { id: 'all', en: 'All Records', ta: 'அனைத்தும்' },
            ] as const
          ).map((p) => {
            const active = historyPeriod === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setHistoryPeriod(p.id)}
                style={[styles.periodPill, active && styles.periodPillActive]}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {isTamil ? p.ta : p.en}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.summaryStrip}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxLabel}>{isTamil ? 'மொத்த பால்' : 'Total Milk'}</Text>
            <Text style={styles.summaryBoxVal}>
              {historySummary.recordedDays > 0 ? `${formatLitersDisplay(historySummary.totalMilkLiters)} L` : '—'}
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxLabel}>{isTamil ? 'சராசரி / நாள்' : 'Avg / Day'}</Text>
            <Text style={styles.summaryBoxVal}>
              {historySummary.averagePerRecordedDayLiters !== null
                ? `${formatLitersDisplay(historySummary.averagePerRecordedDayLiters)} L`
                : '—'}
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryBoxLabel}>{isTamil ? 'பதிவு நாட்கள்' : 'Recorded Days'}</Text>
            <Text style={styles.summaryBoxVal}>{historySummary.recordedDays}</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: Math.max(insets.bottom, 16) + 20 }}
        >
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {isTamil ? 'தினசரிப் பதிவுகள்' : 'Daily Records'}
          </Text>

          {historyLoading ? (
            <ActivityIndicator size="small" color={C.action} style={{ marginTop: 20 }} />
          ) : animalRecordsCache.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பால் பதிவுகள் இல்லை' : 'No milk records found'}
              </Text>
              <Text style={styles.emptyDesc}>
                {isTamil
                  ? 'தேர்ந்தெடுக்கப்பட்ட காலத்திற்கான பால் பதிவுகள் இல்லை.'
                  : 'No recorded milk entries exist for the selected period.'}
              </Text>
            </View>
          ) : (
            animalRecordsCache.map((rec) => {
              const isMorning = rec.session === 'Morning';
              return (
                <Pressable
                  key={rec._id}
                  onPress={() => {
                    if (rec.syncStatus === 'pending_sync') return;
                    setEditingRecord(rec);
                    setEditQtyText(String(rec.yieldLiters));
                    setEditNotes(rec.notes || '');
                  }}
                  style={styles.historyRowCard}
                >
                  <Text style={styles.historyDateText}>{rec.recordingDate}</Text>
                  <View style={[styles.sessionBadge, isMorning ? styles.sessionBadgeAm : styles.sessionBadgePm]}>
                    {isMorning ? <SunIcon size={13} /> : <MoonIcon size={13} />}
                    <Text
                      style={[
                        styles.sessionBadgeText,
                        { color: isMorning ? '#B45309' : C.eveningBlue },
                      ]}
                    >
                      {isMorning ? (isTamil ? 'காலை' : 'Morning') : isTamil ? 'மாலை' : 'Evening'}
                    </Text>
                  </View>
                  <Text style={styles.historyQtyText}>{formatLitersDisplay(rec.yieldLiters)} L</Text>
                  <Text style={styles.chevronText}>›</Text>
                </Pressable>
              );
            })
          )}
        </ScrollView>

        <Modal visible={Boolean(editingRecord)} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {isTamil ? 'பால் பதிவைத் திருத்துக' : 'Edit Milk Record'}
              </Text>
              <Text style={styles.cowSub}>
                {editingRecord?.recordingDate} · {editingRecord?.session}
              </Text>
              <Text style={styles.fieldLabel}>{isTamil ? 'பால் அளவு (லிட்டர்)' : 'Milk Quantity (Litres)'}</Text>
              <TextInput
                value={editQtyText}
                onChangeText={setEditQtyText}
                keyboardType="decimal-pad"
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>{isTamil ? 'குறிப்புகள்' : 'Notes'}</Text>
              <TextInput
                value={editNotes}
                onChangeText={setEditNotes}
                maxLength={200}
                style={styles.input}
                placeholder={isTamil ? 'குறிப்புகள்...' : 'Optional notes...'}
              />
              <View style={styles.modalBtns}>
                <Pressable onPress={() => setEditingRecord(null)} style={styles.modalCancel}>
                  <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    const s = sessionRef.current;
                    if (!s || !draft.animalId || !editingRecord || savingEdit) return;
                    const q = Number(editQtyText.trim());
                    if (!Number.isFinite(q) || q < 0 || q > 100) return;
                    setSavingEdit(true);
                    await updateMilkRecord(s, draft.animalId, editingRecord._id, {
                      yieldLiters: roundLiters(q),
                      notes: editNotes.trim(),
                    });
                    setSavingEdit(false);
                    setEditingRecord(null);
                    loadAnimalHistory(draft.animalId, historyPeriod);
                  }}
                  style={styles.modalSave}
                >
                  <Text style={styles.modalSaveText}>{isTamil ? 'சேமி' : 'Save'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ==================== SCREENS 2, 3, 4 ====================
  const headerTitle =
    mode === 'quantity'
      ? isTamil ? 'பால் அளவு' : 'Milk Quantity'
      : isTamil ? 'பால் பதிவு' : 'Record Milk';

  const headerSub =
    mode === 'selectCow'
      ? isTamil ? 'படி 1 / 2 · பசு & நேரம் தேர்வு' : 'Step 1 of 2 · Select Cow & Session'
      : mode === 'dateSession'
      ? isTamil ? 'படி 1 / 2 · தேதி & நேரம்' : 'Step 1 of 2 · Date & Session'
      : `${isTamil ? 'படி 2 / 2' : 'Step 2 of 2'} · ${selectedCow?.name || selectedCow?.tagId || ''}`;

  const canContinue =
    mode === 'selectCow'
      ? Boolean(draft.animalId)
      : mode === 'dateSession'
      ? Boolean(draft.animalId && isDateValid && dateEligibility.eligible && draft.session && !existingDuplicate)
      : Boolean(draft.animalId && draft.session && parsedQty !== null && !Number.isNaN(parsedQty));

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      {renderHeader(headerTitle, headerSub, true)}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
      >
        {/* SCREEN 2: SELECT LACTATING COW */}
        {mode === 'selectCow' ? (
          <>
            <Image source={MILK_ASSETS.selectCow} style={styles.bannerImg} contentFit="cover" />

            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'பால் கறக்கும் பசுவைத் தேர்ந்தெடுக்கவும்' : 'Select Lactating Cow'}
              </Text>
              <Text style={styles.dateMiniBadge}>{draft.recordingDate}</Text>
            </View>

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={isTamil ? 'பெயர் அல்லது எண் மூலம் தேடவும்...' : 'Search cattle by name or ID...'}
              placeholderTextColor={C.sub}
              style={styles.searchInput}
            />

            {loadingCows ? (
              <ActivityIndicator size="small" color={C.action} style={{ marginTop: 20 }} />
            ) : eligibleCows.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'தகுதியான பால் கறக்கும் பசுக்கள் இல்லை' : 'No eligible lactating cows found.'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {isTamil
                    ? 'பசு விவரங்களைச் சரிபார்க்கவும் அல்லது புதிய பசுவைச் சேர்க்கவும்.'
                    : 'Only confirmed lactating cows are eligible for today’s milk recording.'}
                </Text>
                <Pressable
                  onPress={() => router.push('/livestock/herd' as any)}
                  style={[styles.smallBtn, { alignSelf: 'flex-start', marginTop: 8 }]}
                >
                  <Text style={styles.smallBtnText}>
                    {isTamil ? 'மந்தைப் பட்டியலைக் காண்க' : 'View Herd Inventory'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {eligibleCows.map((cow, idx) => {
                  const selected = draft.animalId === cow._id;
                  return (
                    <Pressable
                      key={cow._id}
                      onPress={() => setDraft((p) => ({ ...p, animalId: cow._id }))}
                      style={[styles.cowCard, selected && styles.cowCardSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Image
                        source={getAgeAppropriateCattlePhoto(cow, idx)}
                        style={styles.cowAvatar}
                        contentFit="cover"
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.cowName, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {cow.name || cow.tagId}
                        </Text>
                        <Text style={styles.cowSub} numberOfLines={1}>
                          {[cow.breed, isTamil ? 'பால் கறக்கும் பசு' : 'Lactating Cow'].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                      <View style={[styles.radioCircle, selected && styles.radioCircleActive]}>
                        {selected ? (
                          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                            <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                          </Svg>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : null}

        {/* SCREEN 3: DATE & SESSION */}
        {mode === 'dateSession' ? (
          <>
            {selectedCow ? (
              <View style={styles.selectedCowBanner}>
                <Image
                  source={getAgeAppropriateCattlePhoto(selectedCow, 0)}
                  style={styles.cowAvatar}
                  contentFit="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.selectedTag}>{isTamil ? 'தேர்ந்தெடுக்கப்பட்ட பசு' : 'Selected Cow'}</Text>
                  <Text style={[styles.cowName, isTamil && styles.tamilBold]}>
                    {selectedCow.name || selectedCow.tagId}
                  </Text>
                  <Text style={styles.cowSub}>
                    {[selectedCow.breed, isTamil ? 'பால் கறக்கும் பசு' : 'Lactating Cow'].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'பால் கறந்த தேதி' : 'Milking Date'}
            </Text>
            <View style={styles.dateInputRow}>
              <CalendarIcon />
              <TextInput
                value={draft.recordingDate}
                onChangeText={(t) => setDraft((p) => ({ ...p, recordingDate: t }))}
                placeholder="YYYY-MM-DD"
                style={styles.dateTextInput}
              />
            </View>
            {!isDateValid ? (
              <Text style={styles.errorText}>
                {isTamil
                  ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும். எதிர்காலத் தேதி அனுமதிக்கப்படாது.'
                  : 'Enter a valid date (YYYY-MM-DD). Future dates are not allowed.'}
              </Text>
            ) : null}

            {isDateValid && !dateEligibility.eligible ? (
              <View style={styles.warnBox}>
                <Text style={styles.warnText}>
                  {dateEligibility.reason === 'historical_review_required'
                    ? isTamil
                      ? 'இந்தத் தேதிக்கான பழைய பால் கறப்புத் தகுதி உறுதிப்படுத்தப்படவில்லை. வரலாற்றுப் பதிவைச் சரிபார்க்கவும்.'
                      : 'Historical lactation eligibility could not be verified for this cow on the selected date.'
                    : isTamil
                    ? 'இந்தக் கால்நடை தேர்ந்தெடுத்த தேதியில் பால் பதிவிற்குத் தகுதியற்றது.'
                    : 'This animal is not eligible for milk recording on the selected date.'}
                </Text>
              </View>
            ) : null}

            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'பால் கறக்கும் நேரம்' : 'Milking Session'}
            </Text>
            <View style={styles.sessionGrid}>
              {(
                [
                  { id: 'Morning', en: 'Morning', sub: '(AM)', ta: 'காலை', icon: 'sun' },
                  { id: 'Evening', en: 'Evening', sub: '(PM)', ta: 'மாலை', icon: 'moon' },
                ] as const
              ).map((sItem) => {
                const active = draft.session === sItem.id;
                return (
                  <Pressable
                    key={sItem.id}
                    onPress={() => setDraft((p) => ({ ...p, session: sItem.id }))}
                    style={[styles.sessionCard, active && styles.sessionCardActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <View style={styles.sessionCardTop}>
                      {sItem.icon === 'sun' ? <SunIcon size={26} /> : <MoonIcon size={26} />}
                      {active ? (
                        <View style={styles.sessionCheck}>
                          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                            <Path d="M5 13l4 4L19 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                          </Svg>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.sessionCardTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? sItem.ta : sItem.en}
                    </Text>
                    <Text style={styles.sessionCardSub}>{sItem.sub}</Text>
                  </Pressable>
                );
              })}
            </View>

            {existingDuplicate ? (
              <View style={styles.warnBox}>
                <Text style={styles.warnTitle}>
                  {isTamil ? 'ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது' : 'Already Recorded'}
                </Text>
                <Text style={styles.warnText}>
                  {formatLitersDisplay(existingDuplicate.yieldLiters)} L ({existingDuplicate.session})
                </Text>
                <View style={styles.dupActions}>
                  <Pressable onPress={() => setMode('history')} style={styles.smallOutlineBtn}>
                    <Text style={styles.smallOutlineText}>{isTamil ? 'பதிவைக் காண்க' : 'View Record'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setEditingRecord(existingDuplicate);
                      setEditQtyText(String(existingDuplicate.yieldLiters));
                      setEditNotes(existingDuplicate.notes || '');
                      setMode('history');
                    }}
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{isTamil ? 'திருத்து' : 'Edit Record'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </>
        ) : null}

        {/* SCREEN 4: MILK QUANTITY */}
        {mode === 'quantity' ? (
          <>
            <Image source={MILK_ASSETS.milkQuantity} style={styles.bannerImg} contentFit="cover" />

            <View style={styles.qtyCard}>
              <Text style={[styles.qtyLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'சேகரிக்கப்பட்ட பால் (லிட்டர்)' : 'Milk Collected (Litres)'}
              </Text>

              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => adjustQuantity(-0.5)}
                  style={styles.stepperBtn}
                  accessibilityLabel="Decrease milk by 0.5 litres"
                >
                  <Text style={styles.stepperBtnText}>−</Text>
                </Pressable>

                <View style={styles.qtyInputWrap}>
                  <TextInput
                    value={draft.quantityText}
                    onChangeText={(t) => setDraft((p) => ({ ...p, quantityText: t.replace(/[^0-9.]/g, '') }))}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor="#94A396"
                    style={styles.qtyInput}
                  />
                  <Text style={styles.qtyUnit}>L</Text>
                </View>

                <Pressable
                  onPress={() => adjustQuantity(0.5)}
                  style={styles.stepperBtn}
                  accessibilityLabel="Increase milk by 0.5 litres"
                >
                  <Text style={styles.stepperBtnText}>+</Text>
                </Pressable>
              </View>

              <View style={styles.quickQtyRow}>
                {[1, 2, 3, 5, 10].map((val) => {
                  const active = parsedQty === val;
                  return (
                    <Pressable
                      key={val}
                      onPress={() => setDraft((p) => ({ ...p, quantityText: String(val) }))}
                      style={[styles.quickQtyPill, active && styles.quickQtyPillActive]}
                    >
                      <Text style={[styles.quickQtyText, active && styles.quickQtyTextActive]}>
                        {val} L
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}
              </Text>
              <TextInput
                value={draft.notes}
                onChangeText={(t) => setDraft((p) => ({ ...p, notes: t }))}
                maxLength={200}
                multiline
                placeholder={isTamil ? 'பால் கறக்கும்போது ஏதேனும் குறிப்புகள்...' : 'Any observations during milking...'}
                placeholderTextColor={C.sub}
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
              />
              <Text style={styles.charCounter}>{draft.notes.length}/200</Text>
            </View>

            {formError ? (
              <View style={styles.urgentAlert}>
                <Text style={styles.urgentAlertText}>{formError}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Pressable
          disabled={!canContinue || submitting}
          onPress={() => {
            if (mode === 'selectCow') setMode('dateSession');
            else if (mode === 'dateSession') setMode('quantity');
            else handleSave();
          }}
          style={[styles.primaryBtn, (!canContinue || submitting) && styles.primaryBtnDisabled]}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {mode === 'quantity'
                ? isTamil ? '✓ பால் பதிவைச் சேமி' : '✓ Save Milk Record'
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
  header: {
    backgroundColor: C.bg,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  headerSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.sub },
  progressRow: { flexDirection: 'row', gap: 8 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2 },
  progressSegActive: { backgroundColor: C.action },
  progressSegIdle: { backgroundColor: C.border },

  scrollBody: { padding: 16, gap: 12, paddingBottom: 24 },
  bannerImg: { width: '100%', height: 118, borderRadius: 14 },

  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionHeading: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: C.text },
  dateMiniBadge: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    color: C.forest,
    backgroundColor: C.softGreen,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },

  searchInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#F8FAF7',
    paddingHorizontal: 14,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    color: C.text,
  },
  cowCard: {
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cowCardSelected: { backgroundColor: C.softGreen, borderColor: C.action },
  cowAvatar: { width: 46, height: 46, borderRadius: 10, backgroundColor: '#F0F4EE' },
  cowName: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  cowSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: { backgroundColor: C.action, borderColor: C.action },

  selectedCowBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: C.softGreen,
    borderWidth: 1,
    borderColor: '#CFE5C5',
  },
  selectedTag: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: C.action },
  dateInputRow: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dateTextInput: { flex: 1, fontFamily: fontFamilies.bodySemiBold, fontSize: 14.5, color: C.text },
  errorText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.urgentText },

  sessionGrid: { flexDirection: 'row', gap: 10 },
  sessionCard: {
    flex: 1,
    minHeight: 110,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sessionCardActive: { backgroundColor: C.softGreen, borderColor: C.action, borderWidth: 1.5 },
  sessionCardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sessionCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionCardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text, marginTop: 4 },
  sessionCardSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },

  warnBox: {
    backgroundColor: C.warnBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    gap: 6,
  },
  warnTitle: { fontFamily: fontFamilies.displayBold, fontSize: 13.5, color: C.warnText },
  warnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.warnText },
  dupActions: { flexDirection: 'row', gap: 8, marginTop: 4 },

  qtyCard: {
    backgroundColor: C.softGreen,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CFE5C5',
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  qtyLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13.5, color: C.forest },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  stepperBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 24, color: C.forest },
  qtyInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CFE5C5',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  qtyInput: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 28,
    color: C.text,
    textAlign: 'center',
    minWidth: 90,
  },
  qtyUnit: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: C.forest },
  quickQtyRow: { flexDirection: 'row', gap: 6, width: '100%' },
  quickQtyPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickQtyPillActive: { backgroundColor: C.action, borderColor: C.action },
  quickQtyText: { fontFamily: fontFamilies.bodyBold, fontSize: 12.5, color: C.text },
  quickQtyTextActive: { color: '#FFFFFF' },

  fieldLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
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
  charCounter: { alignSelf: 'flex-end', fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub },

  urgentAlert: {
    backgroundColor: C.urgentBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  urgentAlertText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.urgentText },

  stickyFooter: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: C.action,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 15.5, color: '#FFFFFF' },
  secondaryOutlineBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.action,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryOutlineBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 14.5, color: C.forest },
  ghostBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#F6F8F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { fontFamily: fontFamilies.bodyBold, fontSize: 14, color: C.text },

  confirmWrap: { paddingHorizontal: 18, alignItems: 'center', gap: 12 },
  successCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: { fontFamily: fontFamilies.displayExtraBold, fontSize: 22, color: C.text },
  confirmSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 13.5, color: C.sub, textAlign: 'center' },
  confirmHeroImg: { width: '100%', height: 130, borderRadius: 14 },
  offlineBanner: {
    width: '100%',
    backgroundColor: C.warnBg,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  offlineBannerText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.warnText, textAlign: 'center' },
  summaryCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    gap: 8,
  },
  summaryCowRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.border },
  summaryMetaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub },
  summaryVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },

  historyCowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  periodRow: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  periodPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  periodText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  periodTextActive: { color: '#FFFFFF' },

  summaryStrip: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  summaryBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  summaryBoxLabel: { fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub },
  summaryBoxVal: { fontFamily: fontFamilies.displayExtraBold, fontSize: 16, color: C.text },

  historyRowCard: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyDateText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.text, width: 88 },
  sessionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  sessionBadgeAm: { backgroundColor: C.morningBg },
  sessionBadgePm: { backgroundColor: C.eveningBg },
  sessionBadgeText: { fontFamily: fontFamilies.bodyBold, fontSize: 11.5 },
  historyQtyText: { flex: 1, fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.text, textAlign: 'right' },
  chevronText: { fontSize: 18, color: C.sub, paddingLeft: 4 },

  smallBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.action,
    justifyContent: 'center',
  },
  smallBtnText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#FFFFFF' },
  smallOutlineBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.action,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  smallOutlineText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: C.forest },

  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    padding: 16,
    gap: 4,
  },
  emptyTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  emptyDesc: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: C.bg, borderRadius: 16, padding: 16, gap: 10 },
  modalTitle: { fontFamily: fontFamilies.displayBold, fontSize: 17, color: C.text },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  modalCancel: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  modalCancelText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 14, color: C.sub },
  modalSave: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: C.action,
    justifyContent: 'center',
  },
  modalSaveText: { fontFamily: fontFamilies.bodyBold, fontSize: 14, color: '#FFFFFF' },

  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilBody: { fontFamily: fontFamilies.tamilMedium },
});
