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
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  HEALTH_ASSETS,
  getAgeAppropriateCattlePhoto,
} from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';
import { getLifeStageLabel } from '../../services/cattleClassificationLabels';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import {
  clearHealthDraft,
  createHealthRecord,
  createInitialHealthDraft,
  fetchAnimalHealthRecords,
  getTodayLocalIso,
  isValidIsoDateString,
  loadHealthDraft,
  saveHealthDraft,
  updateHealthRecord,
  type ActivityLevel,
  type AppetiteStatus,
  type GeneralCondition,
  type HealthHistoryFilter,
  type HealthRecordDraft,
  type HealthRecordItem,
  type HealthSymptomId,
  type VetConsultedStatus,
} from '../../services/livestockHealthService';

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
  neutralBg: '#F3F5F2',
};

type ViewMode = 'step1' | 'step2' | 'step3' | 'confirm' | 'history';

const SYMPTOMS: Array<{
  id: HealthSymptomId;
  en: string;
  ta: string;
  udderOnly?: boolean;
}> = [
  { id: 'fever_suspected', en: 'Fever suspected', ta: 'காய்ச்சல் சந்தேகம்' },
  { id: 'diarrhoea', en: 'Diarrhoea', ta: 'வயிற்றுப்போக்கு' },
  { id: 'cough', en: 'Cough', ta: 'இருமல்' },
  { id: 'reduced_feeding', en: 'Reduced feeding', ta: 'தீவனம் குறைவு' },
  { id: 'difficulty_walking', en: 'Difficulty walking', ta: 'நடக்கச் சிரமம்' },
  { id: 'swelling', en: 'Swelling', ta: 'வீக்கம்' },
  { id: 'breathing_difficulty', en: 'Breathing difficulty', ta: 'சுவாசச் சிரமம்' },
  { id: 'nasal_discharge', en: 'Nasal discharge', ta: 'மூக்கு ஒழுகுதல்' },
  { id: 'eye_discharge', en: 'Eye discharge', ta: 'கண் ஒழுகுதல்' },
  { id: 'injury', en: 'Injury', ta: 'காயம்' },
  { id: 'udder_swelling', en: 'Udder swelling', ta: 'மடி வீக்கம்', udderOnly: true },
  { id: 'udder_redness_pain', en: 'Udder redness / pain', ta: 'மடி சிவப்பு / வலி', udderOnly: true },
  { id: 'other', en: 'Other symptoms', ta: 'பிற அறிகுறிகள்' },
];

function SymptomOutlineIcon({ id, active }: { id: HealthSymptomId; active: boolean }) {
  const color = active ? C.action : C.sub;
  if (id === 'fever_suspected') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
        <Path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" stroke={color} strokeWidth="2" />
      </Svg>
    );
  }
  if (id === 'breathing_difficulty' || id === 'cough') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
        <Path d="M4 12h10a3 3 0 1 0-3-3M4 16h13a3 3 0 1 1-3 3" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth="2" />
      <Path d="M12 8v4M12 16h.01" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function FieldOutlineIcon({ kind }: { kind: 'date' | 'temp' | 'weight' | 'notes' | 'photo' | 'vet' | 'follow' }) {
  const color = C.action;
  if (kind === 'date' || kind === 'follow') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="5" width="18" height="16" rx="3" stroke={color} strokeWidth="2" />
        <Path d="M8 3v4M16 3v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'temp') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
        <Path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" stroke={color} strokeWidth="2" />
      </Svg>
    );
  }
  if (kind === 'photo') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
        <Rect x="3" y="6" width="18" height="14" rx="2.5" stroke={color} strokeWidth="2" />
        <Circle cx="12" cy="13" r="3.5" stroke={color} strokeWidth="2" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth="2" />
      <Path d="M9 12h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function getAnimalCardPhoto(cow?: CowRecord | null, idx = 0) {
  if (cow?.profile_img) {
    return { uri: resolveProfileImageUrl(cow.profile_img) || cow.profile_img };
  }
  const isCalf =
    cow?.cattleStage === 'newborn_calf' ||
    cow?.cattleStage === 'growing_calf' ||
    cow?.category === 'Calf';
  if (isCalf) return HEALTH_ASSETS.calfProfile;
  return getAgeAppropriateCattlePhoto(cow, idx);
}

export default function RecordHealthScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { animalId: paramAnimalId, taskId: paramTaskId, mode: paramMode } =
    useLocalSearchParams<{ animalId?: string; taskId?: string; mode?: string }>();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const lang = isTamil ? 'ta' : 'en';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [mode, setMode] = useState<ViewMode>(
    paramMode === 'history' && paramAnimalId
      ? 'history'
      : paramAnimalId
      ? 'step2'
      : 'step1'
  );
  const [cows, setCows] = useState<CowRecord[]>([]);
  const [loadingCows, setLoadingCows] = useState(true);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<HealthRecordDraft>(() =>
    createInitialHealthDraft(paramAnimalId ? String(paramAnimalId) : null)
  );
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `health_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedResult, setSavedResult] = useState<{
    record: HealthRecordItem;
    offlineQueued: boolean;
  } | null>(null);

  // History state
  const [historyFilter, setHistoryFilter] = useState<HealthHistoryFilter>('all');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<HealthRecordItem[]>([]);
  const [editingRecord, setEditingRecord] = useState<HealthRecordItem | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const selectedCow = useMemo(
    () => cows.find((c) => c._id === draft.animalId) || null,
    [cows, draft.animalId]
  );

  const isNewbornCalf = selectedCow?.cattleStage === 'newborn_calf';
  const isUdderApplicable =
    selectedCow?.cattleStage === 'adult_cow' &&
    selectedCow?.sex === 'female';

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
      const saved = await loadHealthDraft(s.user.id, activeFarmId);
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
      saveHealthDraft(s.user.id, activeFarmId, draft);
    }
  }, [draft, activeFarmId, mode]);

  const loadHistory = useCallback(
    async (targetAnimalId: string, filter: HealthHistoryFilter) => {
      const s = sessionRef.current;
      if (!s || !activeFarmId || !targetAnimalId) return;
      setHistoryLoading(true);
      const res = await fetchAnimalHealthRecords(s, targetAnimalId, activeFarmId, filter);
      setHistoryRecords(res.records);
      setHistoryLoading(false);
    },
    [activeFarmId]
  );

  useEffect(() => {
    if (mode === 'history' && draft.animalId) {
      loadHistory(draft.animalId, historyFilter);
    }
  }, [mode, draft.animalId, historyFilter, loadHistory]);

  const handleBack = useCallback(() => {
    if (mode === 'step2') {
      setMode('step1');
      return true;
    }
    if (mode === 'step3') {
      setMode('step2');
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

  const filteredCows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cows;
    return cows.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.tagId || '').toLowerCase().includes(q) ||
        (c.earTag || '').toLowerCase().includes(q)
    );
  }, [cows, search]);

  const hasUrgentSymptom = useMemo(
    () =>
      draft.observedSymptoms.includes('breathing_difficulty') ||
      (draft.appetite === 'not_eating' && draft.activityLevel === 'weak'),
    [draft.observedSymptoms, draft.appetite, draft.activityLevel]
  );

  const toggleSymptom = (sym: HealthSymptomId) => {
    setDraft((prev) => {
      const exists = prev.observedSymptoms.includes(sym);
      const next = exists
        ? prev.observedSymptoms.filter((s) => s !== sym)
        : [...prev.observedSymptoms, sym];
      return { ...prev, observedSymptoms: next };
    });
  };

  const handleSelectCondition = (cond: GeneralCondition) => {
    setDraft((prev) => ({
      ...prev,
      generalCondition: cond,
      observedSymptoms: cond === 'no_concerns' ? [] : prev.observedSymptoms,
      otherSymptomNotes: cond === 'no_concerns' ? '' : prev.otherSymptomNotes,
    }));
  };

  const handlePickPhoto = async (fromCamera: boolean) => {
    if (draft.localPhotoUris.length >= 3) return;
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setDraft((prev) => ({
        ...prev,
        localPhotoUris: [...prev.localPhotoUris, result.assets[0].uri],
      }));
    }
  };

  const handleSave = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || !draft.animalId || !draft.generalCondition || submitting) return;
    setFormError('');

    const obsDate = draft.observationDate.trim();
    if (!isValidIsoDateString(obsDate)) {
      setFormError(
        isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).'
      );
      return;
    }
    if (obsDate > getTodayLocalIso()) {
      setFormError(
        isTamil ? 'எதிர்காலத் தேதியைத் தேர்வு செய்ய முடியாது.' : 'Future observation dates are not allowed.'
      );
      return;
    }

    let temperatureValue: number | null = null;
    if (draft.temperatureText.trim()) {
      const t = Number(draft.temperatureText.trim());
      if (!Number.isFinite(t) || t < 30 || t > 45) {
        setFormError(
          isTamil ? 'உடல் வெப்பநிலை 30 முதல் 45 °Cக்குள் இருக்க வேண்டும்.' : 'Body temperature must be between 30 and 45 °C.'
        );
        return;
      }
      temperatureValue = Number(t.toFixed(1));
    }

    let weightValue: number | null = null;
    if (draft.weightText.trim()) {
      const w = Number(draft.weightText.trim());
      if (!Number.isFinite(w) || w <= 0 || w > 2000) {
        setFormError(
          isTamil ? 'உடல் எடை 1 முதல் 2000 கிலோவுக்குள் இருக்க வேண்டும்.' : 'Body weight must be between 0.1 and 2000 kg.'
        );
        return;
      }
      weightValue = Number(w.toFixed(1));
    }

    const followUp = draft.followUpDate.trim() || null;
    if (followUp && !isValidIsoDateString(followUp)) {
      setFormError(
        isTamil ? 'சரியான பின்தொடர்தல் தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid follow-up date (YYYY-MM-DD).'
      );
      return;
    }

    if (draft.generalCondition === 'no_concerns' && draft.observedSymptoms.length > 0) {
      setFormError(
        isTamil
          ? 'அறிகுறிகள் இல்லாத நிலையில் அறிகுறிகளைத் தேர்வு செய்ய முடியாது.'
          : 'Cannot combine "No concerns observed" with selected symptoms.'
      );
      return;
    }

    setSubmitting(true);
    const res = await createHealthRecord({
      session: s,
      animalId: draft.animalId,
      farmId: activeFarmId,
      localPhotoUris: draft.localPhotoUris,
      payload: {
        farmId: activeFarmId,
        observationDate: obsDate,
        generalCondition: draft.generalCondition,
        appetite: draft.appetite,
        activityLevel: draft.activityLevel,
        observedSymptoms: draft.observedSymptoms,
        otherSymptomNotes: draft.otherSymptomNotes.trim(),
        temperatureValue,
        weightValue,
        notes: draft.notes.trim(),
        vetConsulted: draft.vetConsulted,
        vetDetails:
          draft.vetConsulted === 'yes'
            ? {
                nameOrContact: draft.vetNameOrContact.trim(),
                advice: draft.vetAdvice.trim(),
              }
            : undefined,
        followUpDate: followUp,
        linkedTaskId: paramTaskId ? String(paramTaskId) : null,
        idempotencyKey,
      },
    });
    setSubmitting(false);

    if (!res.ok || !res.record) {
      setFormError(res.error || (isTamil ? 'பதிவு சேமிக்க முடியவில்லை.' : 'Failed to save health record.'));
      return;
    }

    await clearHealthDraft(s.user.id, activeFarmId);
    setSavedResult({ record: res.record, offlineQueued: Boolean(res.offlineQueued) });
    setMode('confirm');
  };

  const getSymptomLabel = (id: HealthSymptomId) => {
    const found = SYMPTOMS.find((s) => s.id === id);
    return found ? (isTamil ? found.ta : found.en) : id;
  };

  const getConditionLabel = (cond?: GeneralCondition | null) => {
    if (cond === 'no_concerns') return isTamil ? 'அறிகுறிகள் இல்லை' : 'No concerns observed';
    if (cond === 'showing_symptoms') return isTamil ? 'அறிகுறிகள் உள்ளன' : 'Showing symptoms';
    return isTamil ? 'உறுதியாகத் தெரியவில்லை' : 'Not sure';
  };

  const getAppetiteLabel = (app?: AppetiteStatus | null) => {
    if (app === 'normal') {
      return isNewbornCalf
        ? isTamil ? 'சாதாரணமாகப் பால் குடிக்கிறது' : 'Suckling normally'
        : isTamil ? 'சாதாரணம்' : 'Normal';
    }
    if (app === 'reduced') {
      return isNewbornCalf
        ? isTamil ? 'குறைவாகப் பால் குடிக்கிறது' : 'Reduced suckling'
        : isTamil ? 'குறைவு' : 'Reduced';
    }
    if (app === 'not_eating') {
      return isNewbornCalf
        ? isTamil ? 'பால் குடிக்கவில்லை' : 'Not suckling'
        : isTamil ? 'உண்ணவில்லை' : 'Not eating';
    }
    return isTamil ? 'தெரியாது' : 'Unknown';
  };

  const getActivityLabel = (act?: ActivityLevel | null) => {
    if (act === 'active') return isTamil ? 'சுறுசுறுப்பு' : 'Active';
    if (act === 'less_active') return isTamil ? 'குறைந்த சுறுசுறுப்பு' : 'Less active';
    if (act === 'weak') return isTamil ? 'சோர்வு' : 'Weak';
    return isTamil ? 'தெரியாது' : 'Unknown';
  };

  const stepNumber = mode === 'step1' ? 1 : mode === 'step2' ? 2 : mode === 'step3' ? 3 : 0;

  const renderHeader = (title: string, subtitle?: string) => (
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

      {stepNumber > 0 ? (
        <View style={styles.progressRow}>
          {[1, 2, 3].map((seg) => (
            <View
              key={seg}
              style={[
                styles.progressSeg,
                seg <= stepNumber ? styles.progressSegActive : styles.progressSegIdle,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );

  // ==================== CONFIRMATION SCREEN ====================
  if (mode === 'confirm' && savedResult) {
    const rec = savedResult.record;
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
              <Path
                d="M5 13l4 4L19 7"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          <Text style={[styles.confirmTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'உடல்நலப் பதிவு சேமிக்கப்பட்டது!' : 'Health Record Saved!'}
          </Text>
          <Text style={[styles.confirmSub, isTamil && styles.tamilBody]}>
            {selectedCow?.name || selectedCow?.tagId || ''}{' '}
            {isTamil ? 'உடல்நலக் கண்காணிப்பு பதிவு செய்யப்பட்டது.' : 'health observation has been recorded.'}
          </Text>

          {savedResult.offlineQueued ? (
            <View style={styles.offlineBanner}>
              <Text style={[styles.offlineBannerText, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'உடல்நலப் பதிவு இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் வந்ததும் ஒத்திசைக்கப்படும்.'
                  : 'Health record saved on this device — pending synchronization.'}
              </Text>
            </View>
          ) : null}

          <View style={styles.summaryCard}>
            <Text style={[styles.summaryHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'பதிவுச் சுருக்கம்' : 'Record Summary'}
            </Text>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'தேதி' : 'Date'}</Text>
              <Text style={styles.summaryVal}>{rec.observationDate || getTodayLocalIso()}</Text>
            </View>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'நிலை' : 'Condition'}</Text>
              <Text style={styles.summaryVal}>{getConditionLabel(rec.generalCondition)}</Text>
            </View>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'பசி' : 'Appetite'}</Text>
              <Text style={styles.summaryVal}>{getAppetiteLabel(rec.appetite)}</Text>
            </View>
            <View style={styles.summaryMetaRow}>
              <Text style={styles.summaryKey}>{isTamil ? 'சுறுசுறுப்பு' : 'Activity'}</Text>
              <Text style={styles.summaryVal}>{getActivityLabel(rec.activityLevel)}</Text>
            </View>
            {rec.observedSymptoms && rec.observedSymptoms.length > 0 ? (
              <View style={styles.summaryMetaRow}>
                <Text style={styles.summaryKey}>{isTamil ? 'அறிகுறிகள்' : 'Symptoms'}</Text>
                <Text style={[styles.summaryVal, { flex: 1, textAlign: 'right' }]}>
                  {rec.observedSymptoms.map(getSymptomLabel).join(', ')}
                </Text>
              </View>
            ) : null}
            {rec.temperatureValue != null ? (
              <View style={styles.summaryMetaRow}>
                <Text style={styles.summaryKey}>{isTamil ? 'வெப்பநிலை' : 'Temperature'}</Text>
                <Text style={styles.summaryVal}>{rec.temperatureValue} °C</Text>
              </View>
            ) : null}
            {rec.weightValue != null ? (
              <View style={styles.summaryMetaRow}>
                <Text style={styles.summaryKey}>{isTamil ? 'எடை' : 'Weight'}</Text>
                <Text style={styles.summaryVal}>{rec.weightValue} kg</Text>
              </View>
            ) : null}
          </View>

          <Image
            source={HEALTH_ASSETS.healthyCattle}
            style={styles.confirmFooterImg}
            contentFit="cover"
          />

          <View style={{ width: '100%', gap: 10 }}>
            <Pressable
              onPress={() => setMode('history')}
              style={styles.secondaryOutlineBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryOutlineBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'உடல்நல வரலாற்றைக் காண்க' : 'View Health History'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (paramTaskId) {
                  router.replace({
                    pathname: '/tasks',
                    params: {
                      toast: savedResult.offlineQueued
                        ? 'completed_locally'
                        : 'activity_recorded',
                    },
                  } as any);
                } else {
                  router.replace('/livestock' as any);
                }
              }}
              style={styles.primaryBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {paramTaskId
                  ? isTamil
                    ? 'பணிகளுக்குத் திரும்பு'
                    : 'Back to Tasks'
                  : isTamil
                    ? 'கால்நடைப் பக்கத்திற்குத் திரும்பு'
                    : 'Back to Livestock'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==================== HEALTH HISTORY SCREEN ====================
  if (mode === 'history') {
    const animalPhoto = getAnimalCardPhoto(selectedCow, 0);
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        {renderHeader(
          `${selectedCow?.name || selectedCow?.tagId || (isTamil ? 'கால்நடை' : 'Cattle')} — ${
            isTamil ? 'உடல்நல வரலாறு' : 'Health History'
          }`,
          selectedCow?.classification?.lifeStage
            ? getLifeStageLabel(selectedCow.classification.lifeStage as any, lang)
            : selectedCow?.lifeStage || ''
        )}

        <View style={styles.historyAnimalBar}>
          <Image source={animalPhoto} style={styles.historyAvatar} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.cowName, isTamil && styles.tamilBold]}>
              {selectedCow?.name || selectedCow?.tagId}
            </Text>
            <Text style={styles.cowSub}>
              {selectedCow?.breed || (isTamil ? 'மாடு' : 'Cattle')}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setSavedResult(null);
              setIdempotencyKey(`health_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
              setDraft(createInitialHealthDraft(draft.animalId));
              setMode('step2');
            }}
            style={styles.smallAddBtn}
            accessibilityRole="button"
          >
            <Text style={styles.smallAddBtnText}>
              {isTamil ? '+ பதிவு செய்' : '+ Record Health'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={{ maxHeight: 50 }}
        >
          {(
            [
              { id: 'all', en: 'All Records', ta: 'அனைத்தும்' },
              { id: 'no_concerns', en: 'No Concerns Observed', ta: 'அறிகுறி இல்லை' },
              { id: 'concerns', en: 'Observed Concerns', ta: 'அறிகுறிகள் உள்ளன' },
              { id: 'follow_up', en: 'Follow-up Records', ta: 'பின்தொடர்தல்' },
            ] as const
          ).map((f) => {
            const active = historyFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setHistoryFilter(f.id)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {isTamil ? f.ta : f.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Math.max(insets.bottom, 16) + 20 }}
        >
          {historyLoading ? (
            <ActivityIndicator size="small" color={C.action} style={{ marginTop: 24 }} />
          ) : historyRecords.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'உடல்நலப் பதிவுகள் இல்லை' : 'No health observations recorded yet'}
              </Text>
              <Text style={styles.emptyDesc}>
                {isTamil
                  ? 'இந்தக் கால்நடையின் உடல்நலக் கண்காணிப்பைப் பதிவு செய்யவும்.'
                  : 'Record a health observation to start tracking this animal’s history.'}
              </Text>
            </View>
          ) : (
            historyRecords.map((rec) => {
              const isUrgent = Boolean(rec.hasUrgentConcern);
              const isNoConcern = rec.generalCondition === 'no_concerns';
              const isUnknown = !rec.generalCondition || rec.generalCondition === 'not_sure';
              const badgeStyle = isUrgent
                ? { bg: C.urgentBg, txt: C.urgentText, label: isTamil ? 'அவசரக் கவனம்' : 'Urgent Concern' }
                : isNoConcern
                ? { bg: C.softGreen, txt: C.action, label: isTamil ? 'அறிகுறிகள் இல்லை' : 'No Concerns Observed' }
                : isUnknown
                ? { bg: C.neutralBg, txt: C.sub, label: isTamil ? 'உறுதியற்றது' : 'Uncertain' }
                : { bg: C.warnBg, txt: C.warnText, label: isTamil ? 'அறிகுறிகள் உள்ளன' : 'Observed Concerns' };

              const firstPhoto = rec.photos?.[0]
                ? resolveProfileImageUrl(rec.photos[0]) || rec.photos[0]
                : null;

              return (
                <View key={rec._id} style={styles.historyCard}>
                  <View style={styles.historyCardTop}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.historyDate}>
                        {rec.observationDate || String(rec.date || '').slice(0, 10)}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: badgeStyle.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: badgeStyle.txt }]}>
                          {badgeStyle.label}
                        </Text>
                      </View>
                    </View>
                    {firstPhoto ? (
                      <Image source={{ uri: firstPhoto }} style={styles.historyPhotoThumb} contentFit="cover" />
                    ) : null}
                  </View>

                  {rec.observedSymptoms && rec.observedSymptoms.length > 0 ? (
                    <Text style={styles.historyBodyText}>
                      {rec.observedSymptoms.map(getSymptomLabel).join(' • ')}
                    </Text>
                  ) : null}

                  <Text style={styles.historyMeta}>
                    {isTamil ? 'பசி' : 'Appetite'}: {getAppetiteLabel(rec.appetite)} ·{' '}
                    {isTamil ? 'சுறுசுறுப்பு' : 'Activity'}: {getActivityLabel(rec.activityLevel)}
                  </Text>

                  {(rec.temperatureValue != null || rec.weightValue != null) ? (
                    <Text style={styles.historyMeta}>
                      {rec.temperatureValue != null ? `${rec.temperatureValue} °C` : ''}
                      {rec.temperatureValue != null && rec.weightValue != null ? '  ·  ' : ''}
                      {rec.weightValue != null ? `${rec.weightValue} kg` : ''}
                    </Text>
                  ) : null}

                  {rec.notes ? <Text style={styles.historyNotes}>{rec.notes}</Text> : null}

                  {rec.followUpDate ? (
                    <Text style={styles.followUpLine}>
                      {isTamil ? 'பின்தொடர்தல் தேதி' : 'Follow-up'}: {rec.followUpDate}
                    </Text>
                  ) : null}

                  {rec.syncStatus === 'pending_sync' ? (
                    <Text style={styles.pendingSyncTag}>
                      {isTamil ? 'சாதனத்தில் சேமிக்கப்பட்டது · ஒத்திசைவு நிலுவை' : 'Saved on device · Pending sync'}
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => {
                        setEditingRecord(rec);
                        setEditNotes(rec.notes || '');
                        setEditFollowUp(rec.followUpDate || '');
                      }}
                      style={styles.editLinkBtn}
                    >
                      <Text style={styles.editLinkText}>
                        {isTamil ? 'குறிப்பு / பின்தொடர்தல் திருத்து' : 'Edit Notes / Follow-up'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>

        <Modal visible={Boolean(editingRecord)} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {isTamil ? 'குறிப்பைத் திருத்துக' : 'Edit Health Record'}
              </Text>
              <Text style={styles.fieldLabel}>{isTamil ? 'குறிப்புகள்' : 'Notes'}</Text>
              <TextInput
                value={editNotes}
                onChangeText={setEditNotes}
                multiline
                style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
                placeholder={isTamil ? 'குறிப்புகள்...' : 'Additional notes...'}
              />
              <Text style={styles.fieldLabel}>
                {isTamil ? 'பின்தொடர்தல் தேதி (YYYY-MM-DD)' : 'Follow-up Date (YYYY-MM-DD)'}
              </Text>
              <TextInput
                value={editFollowUp}
                onChangeText={setEditFollowUp}
                style={styles.input}
                placeholder="YYYY-MM-DD"
              />
              <View style={styles.modalBtns}>
                <Pressable onPress={() => setEditingRecord(null)} style={styles.modalCancel}>
                  <Text style={styles.modalCancelText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    const s = sessionRef.current;
                    if (!s || !draft.animalId || !editingRecord || savingEdit) return;
                    setSavingEdit(true);
                    await updateHealthRecord(s, draft.animalId, editingRecord._id, {
                      notes: editNotes.trim(),
                      followUpDate: editFollowUp.trim() || null,
                    });
                    setSavingEdit(false);
                    setEditingRecord(null);
                    loadHistory(draft.animalId, historyFilter);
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

  // ==================== STEPS 1, 2, 3 ====================
  const headerTitle =
    mode === 'step1'
      ? isTamil ? 'உடல்நலம் பதிவு' : 'Record Health'
      : mode === 'step2'
      ? isTamil ? 'உடல்நலக் கண்காணிப்பு' : 'Health Observation'
      : isTamil ? 'உடல்நலப் பதிவை முடிக்கவும்' : 'Complete Health Record';

  const headerSub =
    mode === 'step1'
      ? isTamil ? 'படி 1 / 3 · கால்நடை தேர்வு' : 'Step 1 of 3 · Select Cattle'
      : mode === 'step2'
      ? `${isTamil ? 'படி 2 / 3' : 'Step 2 of 3'} · ${selectedCow?.name || selectedCow?.tagId || ''}`
      : `${isTamil ? 'படி 3 / 3' : 'Step 3 of 3'} · ${selectedCow?.name || selectedCow?.tagId || ''}`;

  const canContinue =
    mode === 'step1'
      ? Boolean(draft.animalId)
      : mode === 'step2'
      ? Boolean(draft.generalCondition)
      : Boolean(draft.animalId && draft.generalCondition);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      {renderHeader(headerTitle, headerSub)}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
      >
        {mode === 'step1' ? (
          <>
            <Image
              source={HEALTH_ASSETS.healthyCattle}
              style={styles.bannerStep1}
              contentFit="cover"
            />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={isTamil ? 'பெயர் அல்லது எண் மூலம் தேடவும்...' : 'Search cattle by name or ID...'}
              placeholderTextColor={C.sub}
              style={styles.searchInput}
            />

            {loadingCows ? (
              <ActivityIndicator size="small" color={C.action} style={{ marginTop: 20 }} />
            ) : filteredCows.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'கால்நடைகள் எதுவும் இல்லை' : 'No cattle found in this farm'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {isTamil
                    ? 'உடல்நலம் பதிவு செய்ய முதலில் கால்நடையைச் சேர்க்கவும்.'
                    : 'Register cattle first to record health observations.'}
                </Text>
                <Pressable
                  onPress={() => router.push('/livestock/add-cow' as any)}
                  style={[styles.smallAddBtn, { alignSelf: 'flex-start', marginTop: 8 }]}
                >
                  <Text style={styles.smallAddBtnText}>
                    {isTamil ? '+ கால்நடை சேர்' : '+ Add Cattle'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {filteredCows.map((cow, idx) => {
                  const selected = draft.animalId === cow._id;
                  const stageText = cow.classification?.lifeStage
                    ? getLifeStageLabel(cow.classification.lifeStage as any, lang)
                    : cow.lifeStage || cow.category;
                  return (
                    <Pressable
                      key={cow._id}
                      onPress={() => setDraft((prev) => ({ ...prev, animalId: cow._id }))}
                      style={[styles.cowCard, selected && styles.cowCardSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Image
                        source={getAnimalCardPhoto(cow, idx)}
                        style={styles.cowAvatar}
                        contentFit="cover"
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.cowName, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {cow.name || cow.tagId}
                        </Text>
                        <Text style={styles.cowSub} numberOfLines={1}>
                          {[cow.breed, stageText].filter(Boolean).join(' · ')}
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

        {mode === 'step2' ? (
          <>
            <Image
              source={HEALTH_ASSETS.healthObservation}
              style={styles.bannerStep2}
              contentFit="cover"
            />

            <Text style={[styles.questionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'இன்று உங்கள் கால்நடை எப்படி உள்ளது?' : 'How is your cattle today?'}
            </Text>
            <View style={styles.optionRow3}>
              {(
                [
                  { id: 'no_concerns', en: 'No concerns observed', ta: 'அறிகுறிகள் இல்லை' },
                  { id: 'showing_symptoms', en: 'Showing symptoms', ta: 'அறிகுறிகள் உள்ளன' },
                  { id: 'not_sure', en: 'Not sure', ta: 'உறுதியில்லை' },
                ] as const
              ).map((opt) => {
                const active = draft.generalCondition === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleSelectCondition(opt.id)}
                    style={[styles.choicePill, active && styles.choicePillActive]}
                  >
                    <Text style={[styles.choicePillText, active && styles.choicePillTextActive]}>
                      {isTamil ? opt.ta : opt.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.questionTitle, isTamil && styles.tamilBold]}>
              {isNewbornCalf
                ? isTamil ? 'பால் குடிக்கும் அளவு' : 'Suckling & Feeding'
                : isTamil ? 'தீவனம் / பசி' : 'Appetite'}
            </Text>
            <View style={styles.optionWrap}>
              {(['normal', 'reduced', 'not_eating', 'unknown'] as const).map((app) => {
                const active = draft.appetite === app;
                return (
                  <Pressable
                    key={app}
                    onPress={() => setDraft((p) => ({ ...p, appetite: app }))}
                    style={[styles.chipBtn, active && styles.chipBtnActive]}
                  >
                    <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                      {getAppetiteLabel(app)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.questionTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சுறுசுறுப்பு நிலை' : 'Activity'}
            </Text>
            <View style={styles.optionWrap}>
              {(['active', 'less_active', 'weak', 'unknown'] as const).map((act) => {
                const active = draft.activityLevel === act;
                return (
                  <Pressable
                    key={act}
                    onPress={() => setDraft((p) => ({ ...p, activityLevel: act }))}
                    style={[styles.chipBtn, active && styles.chipBtnActive]}
                  >
                    <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                      {getActivityLabel(act)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {(draft.generalCondition === 'showing_symptoms' || draft.generalCondition === 'not_sure') ? (
              <>
                <Text style={[styles.questionTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? 'கண்டறியப்பட்ட அறிகுறிகள்' : 'Observed Symptoms (Select all that apply)'}
                </Text>
                <View style={styles.symptomGrid}>
                  {SYMPTOMS.filter((s) => !s.udderOnly || isUdderApplicable).map((sym) => {
                    const active = draft.observedSymptoms.includes(sym.id);
                    return (
                      <Pressable
                        key={sym.id}
                        onPress={() => toggleSymptom(sym.id)}
                        style={[styles.symptomCard, active && styles.symptomCardActive]}
                      >
                        <SymptomOutlineIcon id={sym.id} active={active} />
                        <Text
                          style={[styles.symptomText, active && styles.symptomTextActive]}
                          numberOfLines={2}
                        >
                          {isTamil ? sym.ta : sym.en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {draft.observedSymptoms.includes('other') ? (
                  <TextInput
                    value={draft.otherSymptomNotes}
                    onChangeText={(t) => setDraft((p) => ({ ...p, otherSymptomNotes: t }))}
                    placeholder={isTamil ? 'பிற அறிகுறிகளை விவரிக்கவும்...' : 'Describe other observed symptoms...'}
                    placeholderTextColor={C.sub}
                    style={styles.input}
                  />
                ) : null}

                {hasUrgentSymptom ? (
                  <View style={styles.urgentAlert}>
                    <Text style={[styles.urgentAlertText, isTamil && styles.tamilBold]}>
                      {isTamil
                        ? 'சுவாசச் சிரமம் அல்லது கடுமையான சோர்வுக்கு உடனடி கால்நடை மருத்துவர் ஆலோசனை தேவை.'
                        : 'Breathing difficulty or severe weakness requires urgent veterinary attention.'}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}

        {mode === 'step3' ? (
          <>
            <Image
              source={HEALTH_ASSETS.healthRecord}
              style={styles.bannerStep3}
              contentFit="cover"
            />

            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <FieldOutlineIcon kind="date" />
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'கண்காணிப்பு தேதி (YYYY-MM-DD)' : 'Observation Date (YYYY-MM-DD)'}
                </Text>
              </View>
              <TextInput
                value={draft.observationDate}
                onChangeText={(t) => setDraft((p) => ({ ...p, observationDate: t }))}
                placeholder="YYYY-MM-DD"
                style={styles.input}
              />
            </View>

            <View style={styles.row2}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <View style={styles.fieldLabelRow}>
                  <FieldOutlineIcon kind="temp" />
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    {isTamil ? 'வெப்பநிலை (°C)' : 'Temp (°C, optional)'}
                  </Text>
                </View>
                <TextInput
                  value={draft.temperatureText}
                  onChangeText={(t) => setDraft((p) => ({ ...p, temperatureText: t }))}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'எ.கா. 38.6' : 'Optional'}
                  placeholderTextColor={C.sub}
                  style={styles.input}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <View style={styles.fieldLabelRow}>
                  <FieldOutlineIcon kind="weight" />
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    {isTamil ? 'எடை (kg)' : 'Weight (kg, optional)'}
                  </Text>
                </View>
                <TextInput
                  value={draft.weightText}
                  onChangeText={(t) => setDraft((p) => ({ ...p, weightText: t }))}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'விருப்பம்' : 'Optional'}
                  placeholderTextColor={C.sub}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <FieldOutlineIcon kind="notes" />
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'கூடுதல் குறிப்புகள் (விருப்பம்)' : 'Additional Notes (optional)'}
                </Text>
              </View>
              <TextInput
                value={draft.notes}
                onChangeText={(t) => setDraft((p) => ({ ...p, notes: t }))}
                multiline
                placeholder={isTamil ? 'கண்காணிப்புக் குறிப்புகள்...' : 'Any helpful observations...'}
                placeholderTextColor={C.sub}
                style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <FieldOutlineIcon kind="photo" />
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'புகைப்படம் சேர் (விருப்பம்)' : 'Add Photo (optional)'}
                </Text>
              </View>
              <View style={styles.photoBtnRow}>
                <Pressable onPress={() => handlePickPhoto(true)} style={styles.photoPickBtn}>
                  <Text style={styles.photoPickText}>{isTamil ? 'புகைப்படம் எடு' : 'Take Photo'}</Text>
                </Pressable>
                <Pressable onPress={() => handlePickPhoto(false)} style={styles.photoPickBtn}>
                  <Text style={styles.photoPickText}>{isTamil ? 'கேலரியில் தேர்வு' : 'Choose from Gallery'}</Text>
                </Pressable>
              </View>
              {draft.localPhotoUris.length > 0 ? (
                <View style={styles.photoPreviewRow}>
                  {draft.localPhotoUris.map((uri, i) => (
                    <View key={`${uri}_${i}`} style={styles.photoThumbWrap}>
                      <Image source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                      <Pressable
                        onPress={() =>
                          setDraft((p) => ({
                            ...p,
                            localPhotoUris: p.localPhotoUris.filter((_, idx) => idx !== i),
                          }))
                        }
                        style={styles.photoRemoveBtn}
                        accessibilityLabel="Remove photo"
                      >
                        <Text style={styles.photoRemoveText}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <FieldOutlineIcon kind="vet" />
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'கால்நடை மருத்துவரை அணுகியதா?' : 'Veterinarian Consulted?'}
                </Text>
              </View>
              <View style={styles.optionWrap}>
                {(
                  [
                    { id: 'yes', en: 'Yes', ta: 'ஆம்' },
                    { id: 'no', en: 'No', ta: 'இல்லை' },
                    { id: 'not_recorded', en: 'Not recorded', ta: 'பதிவு செய்யவில்லை' },
                  ] as const
                ).map((v) => {
                  const active = draft.vetConsulted === v.id;
                  return (
                    <Pressable
                      key={v.id}
                      onPress={() => setDraft((p) => ({ ...p, vetConsulted: v.id }))}
                      style={[styles.chipBtn, active && styles.chipBtnActive]}
                    >
                      <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                        {isTamil ? v.ta : v.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {draft.vetConsulted === 'yes' ? (
              <View style={{ gap: 8 }}>
                <TextInput
                  value={draft.vetNameOrContact}
                  onChangeText={(t) => setDraft((p) => ({ ...p, vetNameOrContact: t }))}
                  placeholder={isTamil ? 'மருத்துவர் பெயர் / தொடர்பு (விருப்பம்)' : 'Vet name or contact (optional)'}
                  placeholderTextColor={C.sub}
                  style={styles.input}
                />
                <TextInput
                  value={draft.vetAdvice}
                  onChangeText={(t) => setDraft((p) => ({ ...p, vetAdvice: t }))}
                  placeholder={isTamil ? 'மருத்துவர் அறிவுரை (விருப்பம்)' : 'Recorded advice (optional)'}
                  placeholderTextColor={C.sub}
                  style={styles.input}
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <FieldOutlineIcon kind="follow" />
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'பின்தொடர்தல் தேதி (விருப்பம்)' : 'Follow-up Reminder Date (optional)'}
                </Text>
              </View>
              <TextInput
                value={draft.followUpDate}
                onChangeText={(t) => setDraft((p) => ({ ...p, followUpDate: t }))}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={C.sub}
                style={styles.input}
              />
            </View>

            {formError ? (
              <View style={styles.urgentAlert}>
                <Text style={styles.urgentAlertText}>{formError}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {/* Sticky Bottom Action */}
      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Pressable
          disabled={!canContinue || submitting}
          onPress={() => {
            if (mode === 'step1') setMode('step2');
            else if (mode === 'step2') setMode('step3');
            else handleSave();
          }}
          style={[styles.primaryBtn, (!canContinue || submitting) && styles.primaryBtnDisabled]}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {mode === 'step3'
                ? isTamil ? 'உடல்நலப் பதிவைச் சேமி' : 'Save Health Record'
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
  progressRow: { flexDirection: 'row', gap: 6 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2 },
  progressSegActive: { backgroundColor: C.action },
  progressSegIdle: { backgroundColor: C.border },

  scrollBody: { padding: 16, gap: 12, paddingBottom: 24 },
  bannerStep1: { width: '100%', height: 112, borderRadius: 14 },
  bannerStep2: { width: '100%', height: 108, borderRadius: 14 },
  bannerStep3: { width: '100%', height: 84, borderRadius: 14 },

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
    minHeight: 66,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cowCardSelected: {
    backgroundColor: C.softGreen,
    borderColor: C.action,
  },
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

  questionTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 15,
    color: C.text,
    marginTop: 2,
  },
  optionRow3: { flexDirection: 'row', gap: 8 },
  choicePill: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePillActive: { backgroundColor: C.action, borderColor: C.action },
  choicePillText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    color: C.text,
    textAlign: 'center',
  },
  choicePillTextActive: { color: '#FFFFFF' },

  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipBtn: {
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnActive: { backgroundColor: C.softGreen, borderColor: C.action },
  chipBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.text },
  chipBtnTextActive: { color: C.forest },

  symptomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  symptomCard: {
    width: '48.6%',
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  symptomCardActive: { backgroundColor: C.softGreen, borderColor: C.action },
  symptomText: { flex: 1, fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.text },
  symptomTextActive: { color: C.forest },

  urgentAlert: {
    backgroundColor: C.urgentBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  urgentAlertText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: C.urgentText },

  fieldGroup: { gap: 6 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fieldLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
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
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  photoPickBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.action,
    backgroundColor: C.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPickText: { fontFamily: fontFamilies.bodyBold, fontSize: 12.5, color: C.forest },
  photoPreviewRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  photoThumbWrap: { position: 'relative', width: 72, height: 72 },
  photoThumb: { width: 72, height: 72, borderRadius: 10 },
  photoRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#142A10',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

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
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.action,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryOutlineBtnText: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.forest },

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
    backgroundColor: '#FAFBF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    gap: 8,
  },
  summaryHeading: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text },
  summaryMetaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryKey: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub },
  summaryVal: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: C.text },
  confirmFooterImg: { width: '100%', height: 96, borderRadius: 14, opacity: 0.92 },

  historyAnimalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  historyAvatar: { width: 44, height: 44, borderRadius: 10 },
  smallAddBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.action,
    justifyContent: 'center',
  },
  smallAddBtnText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#FFFFFF' },
  filterRow: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  filterPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    justifyContent: 'center',
  },
  filterPillActive: { backgroundColor: C.forest, borderColor: C.forest },
  filterText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.text },
  filterTextActive: { color: '#FFFFFF' },

  historyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    padding: 12,
    gap: 6,
  },
  historyCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  historyDate: { fontFamily: fontFamilies.displayBold, fontSize: 14, color: C.text },
  statusBadge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  statusBadgeText: { fontFamily: fontFamilies.bodyBold, fontSize: 11.5 },
  historyPhotoThumb: { width: 56, height: 56, borderRadius: 10 },
  historyBodyText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  historyMeta: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  historyNotes: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: C.text },
  followUpLine: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.action },
  pendingSyncTag: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: C.warnText },
  editLinkBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  editLinkText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: C.action },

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
  modalCard: {
    backgroundColor: C.bg,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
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
