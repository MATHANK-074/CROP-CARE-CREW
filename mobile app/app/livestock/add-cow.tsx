import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  clearCowDraft,
  createInitialCowDraft,
  fetchCowDashboardSummary,
  loadCowDraft,
  registerCow,
  saveCowDraft,
  type AgeInputType,
  type BreedOptionId,
  type CattleSexId,
  type CattleStageId,
  type CowRecord,
  type CowRegistrationDraft,
  type LactationStatusId,
  type PregnancyStatusId,
} from '../../services/livestockService';

const HERO_IMG = require('../../assets/images/livestock/registration/registration-hero.webp');
const IMG_CALF = require('../../assets/images/livestock/breeding-calving.webp');
const IMG_GROWING = require('../../assets/images/livestock/cow-placeholder-01.webp');
const IMG_MILK = require('../../assets/images/livestock/registration/milk-production.webp');
const IMG_BREEDING = require('../../assets/images/livestock/breeding-calving.webp');
const IMG_HEALTH = require('../../assets/images/livestock/registration/health-care.webp');

const PHOTO_BREED_OPTIONS: Array<{
  id: BreedOptionId;
  en: string;
  ta: string;
  image: any;
}> = [
  { id: 'jersey', en: 'Jersey', ta: 'ஜெர்சி', image: require('../../assets/images/livestock/registration/breed-jersey.webp') },
  { id: 'hf', en: 'Holstein Friesian (HF)', ta: 'ஹோல்ஸ்டீன் ஃப்ரீசியன் (HF)', image: require('../../assets/images/livestock/registration/breed-hf.webp') },
  { id: 'kangayam', en: 'Kangayam', ta: 'காங்கேயம்', image: require('../../assets/images/livestock/registration/breed-kangayam.webp') },
  { id: 'gir', en: 'Gir', ta: 'கிர்', image: require('../../assets/images/livestock/registration/breed-gir.webp') },
  { id: 'sahiwal', en: 'Sahiwal', ta: 'சாஹிவால்', image: require('../../assets/images/livestock/registration/breed-sahiwal.webp') },
  { id: 'crossbred', en: 'Crossbred', ta: 'கலப்பினம்', image: require('../../assets/images/livestock/registration/breed-crossbred.webp') },
];

const STAGE_CARDS: Array<{
  id: CattleStageId;
  en: string;
  ta: string;
  subEn: string;
  subTa: string;
  image: any;
}> = [
  {
    id: 'newborn_calf',
    en: 'Newborn Calf',
    ta: 'புதிதாகப் பிறந்த கன்று',
    subEn: '3 quick steps · birth & mother details',
    subTa: '3 எளிய படிகள் · பிறப்பு விவரங்கள்',
    image: IMG_CALF,
  },
  {
    id: 'growing_calf',
    en: 'Growing Calf / Heifer',
    ta: 'வளரும் கன்று',
    subEn: '3 steps · breed, age & weight',
    subTa: '3 படிகள் · இனம், வயது & எடை',
    image: IMG_GROWING,
  },
  {
    id: 'adult_cow',
    en: 'Adult Cow',
    ta: 'வளர்ந்த பசு',
    subEn: '5 steps · milk, breeding & health',
    subTa: '5 படிகள் · பால், சினை & உடல்நலம்',
    image: HERO_IMG,
  },
];

function isValidPastOrTodayDate(raw: string): boolean {
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const dt = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return false;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return dt <= today;
}

function calculateAgeFromDob(dobStr: string, isTamil: boolean): string | null {
  if (!isValidPastOrTodayDate(dobStr)) return null;
  const dob = new Date(`${dobStr.trim()}T00:00:00`);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((todayStart.getTime() - dob.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return isTamil ? 'புதிதாகப் பிறந்தது (0 நாட்கள்)' : 'Newborn (0 days old)';
  }
  if (diffDays < 30) {
    return isTamil ? `${diffDays} நாட்கள்` : `${diffDays} days old`;
  }
  const totalMonths = Math.floor(diffDays / 30.4375);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) {
    return isTamil ? `${months} மாதங்கள்` : `${months} months`;
  }
  return isTamil
    ? `${years} ஆண்டுகள் ${months} மாதங்கள்`
    : `${years} yrs ${months} mos`;
}

function formatStageLabel(stage: CattleStageId, isTamil: boolean): string {
  if (stage === 'newborn_calf') return isTamil ? 'புதிதாகப் பிறந்த கன்று' : 'Newborn Calf';
  if (stage === 'growing_calf') return isTamil ? 'வளரும் கன்று' : 'Growing Calf';
  return isTamil ? 'வளர்ந்த பசு' : 'Adult Cow';
}

function formatSexLabel(sex: CattleSexId, isTamil: boolean): string {
  if (sex === 'female') return isTamil ? 'பெண்' : 'Female';
  if (sex === 'male') return isTamil ? 'ஆண்' : 'Male';
  return isTamil ? 'தெரியவில்லை' : 'Not Sure';
}

function formatLactationLabel(status: LactationStatusId, isTamil: boolean): string {
  switch (status) {
    case 'lactating':
      return isTamil ? 'பால் கறக்கும் நிலை' : 'Producing Milk';
    case 'dry':
      return isTamil ? 'பால் வற்றிய நிலை' : 'Dry Period';
    case 'heifer':
      return isTamil ? 'இளம் கிடாரி' : 'Not Calved Yet (Heifer)';
    default:
      return isTamil ? 'தெரியவில்லை' : 'Not Sure';
  }
}

function formatPregnancyLabel(status: PregnancyStatusId, isTamil: boolean): string {
  switch (status) {
    case 'confirmed_pregnant':
      return isTamil ? 'சினை உறுதி' : 'Confirmed Pregnant';
    case 'not_pregnant':
      return isTamil ? 'சினை இல்லை' : 'Not Pregnant';
    case 'not_sure':
      return isTamil ? 'தெரியவில்லை' : 'Not Sure';
    default:
      return isTamil ? 'பதிவு இல்லை' : 'Not Recorded';
  }
}

export default function AddCowRegistrationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { session } = useAuth();
  const { activeFarm, isOnline } = useFarm();

  const userId = session?.user?.id || '';
  const farmId = activeFarm?.farmId || '';

  const [draft, setDraft] = useState<CowRegistrationDraft>(() => createInitialCowDraft(farmId));
  const [hydrated, setHydrated] = useState(false);
  const [existingCows, setExistingCows] = useState<CowRecord[]>([]);
  const [existingEarTags, setExistingEarTags] = useState<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (userId && farmId) {
        const saved = await loadCowDraft(userId, farmId);
        if (!cancelled && saved) {
          setDraft(saved);
        } else if (!cancelled) {
          setDraft(createInitialCowDraft(farmId));
        }
        if (session) {
          const summary = await fetchCowDashboardSummary(session, farmId).catch(() => null);
          if (!cancelled && summary) {
            setExistingCows(summary.cows);
            const tags = new Set<string>();
            for (const c of summary.cows) {
              if (c.earTag) tags.add(c.earTag.toLowerCase());
              if (c.tagId) tags.add(c.tagId.toLowerCase());
            }
            setExistingEarTags(tags);
          }
        }
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, farmId, session]);

  const updateDraft = useCallback(
    (patch: Partial<CowRegistrationDraft>) => {
      setErrorMsg(null);
      setDraft((prev) => {
        const next = { ...prev, ...patch };
        if (userId && farmId) {
          saveCowDraft(userId, farmId, next);
        }
        return next;
      });
    },
    [userId, farmId]
  );

  const totalSteps = draft.cattleStage === 'adult_cow' ? 5 : 3;
  const isReviewStep = draft.step === totalSteps;

  const adultMotherCandidates = useMemo(
    () =>
      existingCows.filter(
        (c) => c.cattleStage === 'adult_cow' || (c.category === 'Cow' && c.sex !== 'male')
      ),
    [existingCows]
  );

  const selectedMother = useMemo(
    () => adultMotherCandidates.find((m) => (m.cowId || m._id) === draft.motherCowId) || null,
    [adultMotherCandidates, draft.motherCowId]
  );

  const pickCowPhoto = async (mode: 'camera' | 'gallery') => {
    try {
      if (mode === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg(isTamil ? 'கேமரா அனுமதி தேவை.' : 'Camera permission is required.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });
        if (!res.canceled && res.assets?.[0]?.uri) {
          updateDraft({ photoUri: res.assets[0].uri });
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg(isTamil ? 'படத்தொகுப்பு அனுமதி தேவை.' : 'Gallery permission is required.');
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });
        if (!res.canceled && res.assets?.[0]?.uri) {
          updateDraft({ photoUri: res.assets[0].uri });
        }
      }
    } catch {
      setErrorMsg(isTamil ? 'படத்தைத் தேர்ந்தெடுக்க முடியவில்லை.' : 'Could not load image.');
    }
  };

  const handleBackPress = () => {
    setErrorMsg(null);
    if (draft.step > 0) {
      updateDraft({ step: draft.step - 1 });
    } else {
      router.replace('/livestock');
    }
  };

  const validateAndNext = () => {
    setErrorMsg(null);
    if (draft.step === 0) {
      updateDraft({ step: 1 });
      return;
    }

    if (draft.step === 1) {
      if (!draft.name.trim()) {
        setErrorMsg(
          isTamil
            ? 'பெயர் அல்லது அடையாளப் பெயரை உள்ளிடவும்.'
            : 'Please enter a name or identification label.'
        );
        return;
      }
      const cleanTag = draft.earTag.trim().toLowerCase();
      if (cleanTag && existingEarTags.has(cleanTag)) {
        setErrorMsg(
          isTamil
            ? 'இந்தக் காது வில்லை எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது.'
            : 'This ear tag number is already registered in your records.'
        );
        return;
      }
      updateDraft({ step: 2 });
      return;
    }

    if (draft.step === 2) {
      // Newborn birth details OR Growing/Adult breed & age
      if (draft.cattleStage === 'newborn_calf') {
        if (draft.birthDate.trim() && !isValidPastOrTodayDate(draft.birthDate)) {
          setErrorMsg(
            isTamil
              ? 'சரியான பிறந்த தேதியை (YYYY-MM-DD, எதிர்காலம் அல்ல) உள்ளிடவும்.'
              : 'Enter a valid birth date (YYYY-MM-DD) that is not in the future.'
          );
          return;
        }
        if (draft.birthWeight.trim() !== '') {
          const bw = Number(draft.birthWeight);
          if (!Number.isFinite(bw) || bw <= 0) {
            setErrorMsg(
              isTamil ? 'சரியான பிறப்பு எடையை (கிலோ) உள்ளிடவும்.' : 'Birth weight must be a positive number.'
            );
            return;
          }
        }
        updateDraft({ step: 3 });
        return;
      }

      if (draft.ageInputType === 'dob' && draft.birthDate.trim() && !isValidPastOrTodayDate(draft.birthDate)) {
        setErrorMsg(
          isTamil
            ? 'சரியான பிறந்த தேதியை (YYYY-MM-DD, எதிர்காலம் அல்ல) உள்ளிடவும்.'
            : 'Enter a valid birth date (YYYY-MM-DD) that is not in the future.'
        );
        return;
      }
      if (draft.ageInputType === 'approx') {
        if (draft.approxAgeYears.trim() !== '') {
          const y = Number(draft.approxAgeYears);
          if (!Number.isFinite(y) || y < 0 || y > 40) {
            setErrorMsg(isTamil ? 'வயது 0–40க்குள் இருக்க வேண்டும்.' : 'Years must be between 0 and 40.');
            return;
          }
        }
        if (draft.approxAgeMonths.trim() !== '') {
          const m = Number(draft.approxAgeMonths);
          if (!Number.isFinite(m) || m < 0 || m > 11) {
            setErrorMsg(isTamil ? 'மாதங்கள் 0–11க்குள் இருக்க வேண்டும்.' : 'Months must be between 0 and 11.');
            return;
          }
        }
      }
      if (draft.cattleStage === 'growing_calf' && draft.currentWeight.trim() !== '') {
        const cw = Number(draft.currentWeight);
        if (!Number.isFinite(cw) || cw <= 0) {
          setErrorMsg(
            isTamil ? 'சரியான தற்போதைய எடையை (கிலோ) உள்ளிடவும்.' : 'Current weight must be a positive number.'
          );
          return;
        }
      }

      updateDraft({ step: 3 });
      return;
    }

    if (draft.step === 3 && draft.cattleStage === 'adult_cow') {
      if (draft.lactationStatus === 'lactating') {
        if (draft.baselineMorningMilk.trim() !== '') {
          const m = Number(draft.baselineMorningMilk);
          if (!Number.isFinite(m) || m < 0) {
            setErrorMsg(isTamil ? 'காலை பால் அளவு எதிர்மறையாக இருக்கக்கூடாது.' : 'Morning milk cannot be negative.');
            return;
          }
        }
        if (draft.baselineEveningMilk.trim() !== '') {
          const e = Number(draft.baselineEveningMilk);
          if (!Number.isFinite(e) || e < 0) {
            setErrorMsg(isTamil ? 'மாலை பால் அளவு எதிர்மறையாக இருக்கக்கூடாது.' : 'Evening milk cannot be negative.');
            return;
          }
        }
      }
      updateDraft({ step: 4 });
      return;
    }

    if (draft.step === 4 && draft.cattleStage === 'adult_cow') {
      updateDraft({ step: 5 });
    }
  };

  const handleRegister = async () => {
    if (submitLockRef.current || submitting || !session || !userId || !farmId) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await registerCow({ session, userId, draft });
      if (res.ok && res.status === 'completed') {
        router.replace('/livestock');
        return;
      }
      if (res.ok && res.status === 'pending_sync') {
        Alert.alert(
          isTamil ? 'ஒத்திசைவு நிலுவையில்' : 'Pending Synchronization',
          isTamil
            ? 'இணையம் இல்லாததால் பதிவு உள்ளூரில் சேமிக்கப்பட்டது. இணையம் வந்தவுடன் சமர்ப்பிக்கலாம்.'
            : 'Saved locally as pending synchronization. Submit when internet connectivity returns.',
          [{ text: 'OK', onPress: () => router.replace('/livestock') }]
        );
        return;
      }
      setErrorMsg(res.message || (isTamil ? 'பதிவு தோல்வியடைந்தது.' : 'Registration failed.'));
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const selectedBreedLabel = useMemo(() => {
    if (draft.breedOption === 'other') {
      return draft.customBreed.trim() || (isTamil ? 'பிற இனம்' : 'Other Breed');
    }
    if (draft.breedOption === 'not_sure') {
      return isTamil ? 'தெரியவில்லை' : 'Not Sure';
    }
    const found = PHOTO_BREED_OPTIONS.find((b) => b.id === draft.breedOption);
    return found ? (isTamil ? found.ta : found.en) : isTamil ? 'பதிவு இல்லை' : 'Not Recorded';
  }, [draft.breedOption, draft.customBreed, isTamil]);

  const dobDisplayValue = useMemo(() => {
    if ((draft.ageInputType === 'dob' || draft.cattleStage === 'newborn_calf') && draft.birthDate.trim()) {
      return draft.birthDate.trim();
    }
    return isTamil ? 'பதிவு இல்லை' : 'Not Recorded';
  }, [draft.ageInputType, draft.cattleStage, draft.birthDate, isTamil]);

  const calculatedAgeDisplay = useMemo(() => {
    if ((draft.ageInputType === 'dob' || draft.cattleStage === 'newborn_calf') && draft.birthDate.trim()) {
      return calculateAgeFromDob(draft.birthDate, isTamil) || (isTamil ? 'பதிவு இல்லை' : 'Not Recorded');
    }
    if (draft.ageInputType === 'approx') {
      const y = draft.approxAgeYears.trim() || '0';
      const m = draft.approxAgeMonths.trim() || '0';
      return isTamil ? `${y} ஆண்டுகள் ${m} மாதங்கள்` : `${y} yrs ${m} mos`;
    }
    return isTamil ? 'பதிவு இல்லை' : 'Not Recorded';
  }, [draft.ageInputType, draft.cattleStage, draft.birthDate, draft.approxAgeYears, draft.approxAgeMonths, isTamil]);

  if (!hydrated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const renderBreedSelector = () => (
    <>
      <Text style={styles.sectionHeading}>{isTamil ? 'இனம்' : 'Breed'}</Text>
      <View style={styles.breedGrid}>
        {PHOTO_BREED_OPTIONS.map((b) => {
          const active = draft.breedOption === b.id;
          return (
            <Pressable
              key={b.id}
              onPress={() => updateDraft({ breedOption: b.id })}
              style={[styles.breedCard, active && styles.breedCardActive]}
            >
              <View style={styles.breedImgWrap}>
                <Image source={b.image} style={styles.breedImg} contentFit="cover" />
              </View>
              <View style={styles.breedLabelBox}>
                <Text style={[styles.breedName, active && { color: '#08752B' }]} numberOfLines={2}>
                  {isTamil ? b.ta : b.en}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.breedTextRow}>
        {(
          [
            { id: 'other' as BreedOptionId, en: 'Other Breed', ta: 'பிற இனம்' },
            { id: 'not_sure' as BreedOptionId, en: 'Not Sure', ta: 'தெரியவில்லை' },
          ]
        ).map((opt) => {
          const active = draft.breedOption === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => updateDraft({ breedOption: opt.id })}
              style={[styles.breedTextBtn, active && styles.breedTextBtnActive]}
            >
              <Text style={[styles.breedTextBtnLabel, active && { color: '#FFFFFF' }]}>
                {isTamil ? opt.ta : opt.en}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {draft.breedOption === 'other' ? (
        <TextInput
          value={draft.customBreed}
          onChangeText={(v) => updateDraft({ customBreed: v })}
          placeholder={isTamil ? 'இனத்தின் பெயரை உள்ளிடவும்' : 'Enter custom breed name'}
          placeholderTextColor="#8B9889"
          style={styles.input}
        />
      ) : null}
    </>
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <Pressable onPress={handleBackPress} style={styles.backBtn} accessibilityRole="button">
          <BackArrowIcon size={20} color="#142A10" />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
            {isTamil ? 'மாடு பதிவு செய்தல்' : 'Add Cattle Registration'}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {activeFarm?.name || 'Farm'} ·{' '}
            {draft.step === 0
              ? isTamil
                ? 'வகை தேர்வு'
                : 'Select Stage'
              : `${formatStageLabel(draft.cattleStage, isTamil)} · ${
                  isTamil ? `படி ${draft.step} / ${totalSteps}` : `Step ${draft.step} of ${totalSteps}`
                }`}
          </Text>
        </View>
        {draft.step > 0 ? (
          <Pressable
            onPress={async () => {
              await clearCowDraft(userId, farmId);
              setDraft(createInitialCowDraft(farmId));
            }}
            style={styles.resetBtn}
          >
            <Text style={styles.resetBtnText}>{isTamil ? 'மீட்டமை' : 'Reset'}</Text>
          </Pressable>
        ) : null}
      </View>

      {draft.step > 0 ? (
        <View style={styles.progressRow}>
          {Array.from({ length: totalSteps }, (_, idx) => idx + 1).map((s) => (
            <View
              key={`seg:${s}`}
              style={[styles.progressSeg, s <= draft.step && styles.progressSegActive]}
            />
          ))}
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {draft.syncStatus === 'pending_sync' ? (
          <View style={styles.pendingBanner}>
            <Text style={styles.pendingBannerText}>
              {isTamil
                ? 'ஒத்திசைவு நிலுவையில் உள்ள பதிவு உள்ளது.'
                : 'Pending synchronization: saved locally until internet returns.'}
            </Text>
            {isOnline ? (
              <Pressable onPress={handleRegister} style={styles.syncNowBtn}>
                <Text style={styles.syncNowText}>{isTamil ? 'இப்போது சமர்ப்பி' : 'Sync Now'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* STEP 0: LIFE-STAGE SELECTION */}
        {draft.step === 0 ? (
          <View style={styles.stepBody}>
            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'எதைப் பதிவு செய்கிறீர்கள்?' : 'What are you registering?'}
            </Text>
            {STAGE_CARDS.map((st) => {
              const active = draft.cattleStage === st.id;
              return (
                <Pressable
                  key={st.id}
                  onPress={() =>
                    updateDraft({
                      cattleStage: st.id,
                      sex: st.id === 'adult_cow' ? 'female' : draft.sex,
                      step: 1,
                    })
                  }
                  style={[styles.stageCard, active && styles.stageCardActive]}
                  accessibilityRole="button"
                >
                  <Image source={st.image} style={styles.stageImg} contentFit="cover" />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[styles.stageTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? st.ta : st.en}
                    </Text>
                    <Text style={[styles.stageSub, isTamil && styles.tamilBody]}>
                      {isTamil ? st.subTa : st.subEn}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* STEP 1: IDENTITY (All stages) */}
        {draft.step === 1 ? (
          <View style={styles.stepBody}>
            <View style={styles.stepBanner}>
              <Image
                source={
                  draft.photoUri
                    ? { uri: draft.photoUri }
                    : draft.cattleStage === 'newborn_calf'
                    ? IMG_CALF
                    : draft.cattleStage === 'growing_calf'
                    ? IMG_GROWING
                    : HERO_IMG
                }
                style={styles.stepBannerImg}
                contentFit="cover"
              />
            </View>

            <View style={styles.photoBtnRow}>
              <Pressable onPress={() => pickCowPhoto('camera')} style={styles.photoBtn}>
                <Text style={styles.photoBtnText}>{isTamil ? 'கேமரா' : 'Take Photo'}</Text>
              </Pressable>
              <Pressable onPress={() => pickCowPhoto('gallery')} style={styles.photoBtn}>
                <Text style={styles.photoBtnText}>{isTamil ? 'படத்தொகுப்பு' : 'Gallery'}</Text>
              </Pressable>
              {draft.photoUri ? (
                <Pressable
                  onPress={() => updateDraft({ photoUri: null })}
                  style={[styles.photoBtn, { borderColor: '#E8B8B8' }]}
                >
                  <Text style={[styles.photoBtnText, { color: '#C83D3D' }]}>
                    {isTamil ? 'நீக்கு' : 'Remove'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Text style={styles.fieldLabel}>
              {isTamil ? 'பெயர் அல்லது அடையாளம் *' : 'Name or Identification Label *'}
            </Text>
            <TextInput
              value={draft.name}
              onChangeText={(v) => updateDraft({ name: v })}
              placeholder={isTamil ? 'எ.கா., கன்று 1 / பசு 1' : 'e.g., Calf 1 or Cow 1'}
              placeholderTextColor="#8B9889"
              style={styles.input}
            />

            {draft.cattleStage !== 'adult_cow' ? (
              <>
                <Text style={styles.fieldLabel}>{isTamil ? 'பாலினம்' : 'Sex'}</Text>
                <View style={styles.chipRow}>
                  {(['female', 'male', 'unknown'] as CattleSexId[]).map((sx) => (
                    <Pressable
                      key={sx}
                      onPress={() => updateDraft({ sex: sx })}
                      style={[styles.chip, draft.sex === sx && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, draft.sex === sx && styles.chipTextActive]}>
                        {formatSexLabel(sx, isTamil)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.fieldLabel}>
              {isTamil ? 'காது வில்லை எண் (விருப்பம்)' : 'Ear Tag Number (Optional)'}
            </Text>
            <TextInput
              value={draft.earTag}
              onChangeText={(v) => updateDraft({ earTag: v })}
              placeholder={isTamil ? 'எ.கா., TN-1042' : 'e.g., TN-1042'}
              placeholderTextColor="#8B9889"
              style={styles.input}
            />
          </View>
        ) : null}

        {/* STEP 2: NEWBORN BIRTH DETAILS */}
        {draft.step === 2 && draft.cattleStage === 'newborn_calf' ? (
          <View style={styles.stepBody}>
            <Text style={styles.fieldLabel}>
              {isTamil ? 'பிறந்த தேதி (YYYY-MM-DD)' : 'Birth Date (YYYY-MM-DD, Optional)'}
            </Text>
            <TextInput
              value={draft.birthDate}
              onChangeText={(v) => updateDraft({ birthDate: v, ageInputType: v.trim() ? 'dob' : 'unknown' })}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#8B9889"
              style={styles.input}
            />

            {adultMotherCandidates.length > 0 ? (
              <>
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'தாய் பசு (விருப்பம்)' : 'Mother Cow (Optional)'}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  <Pressable
                    onPress={() => updateDraft({ motherCowId: '' })}
                    style={[styles.chip, !draft.motherCowId && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, !draft.motherCowId && styles.chipTextActive]}>
                      {isTamil ? 'தெரியவில்லை' : 'Not Selected'}
                    </Text>
                  </Pressable>
                  {adultMotherCandidates.map((m) => {
                    const id = m.cowId || m._id;
                    const active = draft.motherCowId === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => updateDraft({ motherCowId: id })}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {m.name || m.tagId}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {selectedMother && selectedMother.breedOption && selectedMother.breedOption !== 'not_sure' ? (
                  <Pressable
                    onPress={() =>
                      updateDraft({
                        breedOption: selectedMother.breedOption as BreedOptionId,
                        customBreed: selectedMother.breed || '',
                      })
                    }
                    style={styles.motherSuggestBtn}
                  >
                    <Text style={styles.motherSuggestText}>
                      {isTamil
                        ? `தாய் இனம் (${selectedMother.breed}) என்பதைப் பயன்படுத்தவும்`
                        : `Use mother's recorded breed (${selectedMother.breed})?`}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}

            {renderBreedSelector()}

            <Text style={styles.fieldLabel}>
              {isTamil ? 'பிறப்பு எடை (கிலோ, விருப்பம்)' : 'Birth Weight in kg (Optional)'}
            </Text>
            <TextInput
              value={draft.birthWeight}
              onChangeText={(v) => updateDraft({ birthWeight: v })}
              keyboardType="decimal-pad"
              placeholder="e.g., 24.5"
              placeholderTextColor="#8B9889"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>
              {isTamil ? 'உடல்நலக் குறிப்புகள் (விருப்பம்)' : 'Health Observations (Optional)'}
            </Text>
            <TextInput
              value={draft.knownHealthConcerns}
              onChangeText={(v) => updateDraft({ knownHealthConcerns: v })}
              placeholder={isTamil ? 'குறிப்புகள் இருந்தால் உள்ளிடவும்' : 'Any birth or health notes'}
              placeholderTextColor="#8B9889"
              style={styles.input}
            />
          </View>
        ) : null}

        {/* STEP 2: GROWING CALF OR ADULT COW BREED & AGE */}
        {draft.step === 2 && draft.cattleStage !== 'newborn_calf' ? (
          <View style={styles.stepBody}>
            {renderBreedSelector()}

            <Text style={styles.sectionHeading}>{isTamil ? 'வயது' : 'Age'}</Text>
            <View style={styles.chipRow}>
              {(
                [
                  { id: 'dob' as AgeInputType, en: 'Date of Birth', ta: 'பிறந்த தேதி' },
                  { id: 'approx' as AgeInputType, en: 'Approx. Age', ta: 'தோராய வயது' },
                  { id: 'unknown' as AgeInputType, en: 'Not Sure', ta: 'தெரியவில்லை' },
                ]
              ).map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => updateDraft({ ageInputType: opt.id })}
                  style={[styles.chip, draft.ageInputType === opt.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, draft.ageInputType === opt.id && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              ))}
            </View>

            {draft.ageInputType === 'dob' ? (
              <TextInput
                value={draft.birthDate}
                onChangeText={(v) => updateDraft({ birthDate: v })}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
            ) : null}

            {draft.ageInputType === 'approx' ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput
                  value={draft.approxAgeYears}
                  onChangeText={(v) => updateDraft({ approxAgeYears: v })}
                  keyboardType="number-pad"
                  placeholder={isTamil ? 'ஆண்டுகள்' : 'Years'}
                  placeholderTextColor="#8B9889"
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={draft.approxAgeMonths}
                  onChangeText={(v) => updateDraft({ approxAgeMonths: v })}
                  keyboardType="number-pad"
                  placeholder={isTamil ? 'மாதங்கள் (0-11)' : 'Months (0-11)'}
                  placeholderTextColor="#8B9889"
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
            ) : null}

            {draft.cattleStage === 'growing_calf' ? (
              <>
                <Text style={styles.fieldLabel}>
                  {isTamil ? 'தற்போதைய எடை (கிலோ, விருப்பம்)' : 'Current Weight in kg (Optional)'}
                </Text>
                <TextInput
                  value={draft.currentWeight}
                  onChangeText={(v) => updateDraft({ currentWeight: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 120"
                  placeholderTextColor="#8B9889"
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>
                  {isTamil ? 'உடல்நலக் குறிப்புகள் (விருப்பம்)' : 'Health Observations (Optional)'}
                </Text>
                <TextInput
                  value={draft.knownHealthConcerns}
                  onChangeText={(v) => updateDraft({ knownHealthConcerns: v })}
                  placeholder={isTamil ? 'உடல்நலக் குறிப்புகள்' : 'Health observations'}
                  placeholderTextColor="#8B9889"
                  style={styles.input}
                />
              </>
            ) : null}
          </View>
        ) : null}

        {/* STEP 3: ADULT COW MILK PRODUCTION */}
        {draft.step === 3 && draft.cattleStage === 'adult_cow' ? (
          <View style={styles.stepBody}>
            <View style={styles.stepBanner}>
              <Image source={IMG_MILK} style={styles.stepBannerImg} contentFit="cover" />
            </View>
            <Text style={styles.sectionHeading}>
              {isTamil ? 'பால் கறவை நிலை' : 'Lactation Status'}
            </Text>
            {(['lactating', 'dry', 'heifer', 'not_sure'] as LactationStatusId[]).map((id) => {
              const active = draft.lactationStatus === id;
              return (
                <Pressable
                  key={id}
                  onPress={() =>
                    updateDraft({
                      lactationStatus: id,
                      ...(id !== 'lactating'
                        ? { baselineMorningMilk: '', baselineEveningMilk: '' }
                        : {}),
                    })
                  }
                  style={[styles.optionCard, active && styles.optionCardActive]}
                >
                  <Text style={[styles.optionText, active && { color: '#08752B' }]}>
                    {formatLactationLabel(id, isTamil)}
                  </Text>
                </Pressable>
              );
            })}

            {draft.lactationStatus === 'lactating' ? (
              <View style={styles.baselineBox}>
                <Text style={styles.baselineNote}>
                  {isTamil
                    ? 'அடிப்படைப் பால் உற்பத்தி தகவல் (விருப்பம்) — இன்றைய பால் பதிவை தானாக உருவாக்காது.'
                    : 'Baseline production info (optional) — does not create today’s milk record.'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>{isTamil ? 'காலை (லி)' : 'Morning (L)'}</Text>
                    <TextInput
                      value={draft.baselineMorningMilk}
                      onChangeText={(v) => updateDraft({ baselineMorningMilk: v })}
                      keyboardType="decimal-pad"
                      placeholder="0.0"
                      placeholderTextColor="#8B9889"
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.fieldLabel}>{isTamil ? 'மாலை (லி)' : 'Evening (L)'}</Text>
                    <TextInput
                      value={draft.baselineEveningMilk}
                      onChangeText={(v) => updateDraft({ baselineEveningMilk: v })}
                      keyboardType="decimal-pad"
                      placeholder="0.0"
                      placeholderTextColor="#8B9889"
                      style={styles.input}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* STEP 4: ADULT COW BREEDING & HEALTH */}
        {draft.step === 4 && draft.cattleStage === 'adult_cow' ? (
          <View style={styles.stepBody}>
            <View style={styles.subCard}>
              <Image source={IMG_BREEDING} style={styles.subCardImg} contentFit="cover" />
              <Text style={styles.sectionHeading}>
                {isTamil ? 'இனப்பெருக்கத் தகவல் (விருப்பம்)' : 'Breeding Information (Optional)'}
              </Text>
              <View style={styles.chipRow}>
                {(['confirmed_pregnant', 'not_pregnant', 'not_sure', 'not_recorded'] as PregnancyStatusId[]).map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => updateDraft({ pregnancyStatus: p })}
                    style={[styles.chip, draft.pregnancyStatus === p && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, draft.pregnancyStatus === p && styles.chipTextActive]}>
                      {formatPregnancyLabel(p, isTamil)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={draft.lastCalvingDate}
                onChangeText={(v) => updateDraft({ lastCalvingDate: v })}
                placeholder={isTamil ? 'கடைசி கன்று ஈன்ற தேதி (YYYY-MM-DD)' : 'Last calving date (YYYY-MM-DD)'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
              <TextInput
                value={draft.previousCalvingsCount}
                onChangeText={(v) => updateDraft({ previousCalvingsCount: v })}
                keyboardType="number-pad"
                placeholder={isTamil ? 'முந்தைய கன்றுகளின் எண்ணிக்கை' : 'Previous calvings count'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
              <TextInput
                value={draft.lastInseminationDate}
                onChangeText={(v) => updateDraft({ lastInseminationDate: v })}
                placeholder={isTamil ? 'கடைசி சினை ஊசி தேதி (YYYY-MM-DD)' : 'Last insemination date (YYYY-MM-DD)'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
            </View>

            <View style={styles.subCard}>
              <Image source={IMG_HEALTH} style={styles.subCardImg} contentFit="cover" />
              <Text style={styles.sectionHeading}>
                {isTamil ? 'உடல்நலத் தகவல் (விருப்பம்)' : 'Health Information (Optional)'}
              </Text>
              <TextInput
                value={draft.farmerReportedHealthStatus === 'not_recorded' ? '' : draft.farmerReportedHealthStatus}
                onChangeText={(v) =>
                  updateDraft({ farmerReportedHealthStatus: v.trim() ? v : 'not_recorded' })
                }
                placeholder={isTamil ? 'உடல்நல நிலை' : 'Farmer-reported health status'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
              <TextInput
                value={draft.knownHealthConcerns}
                onChangeText={(v) => updateDraft({ knownHealthConcerns: v })}
                placeholder={isTamil ? 'அறியப்பட்ட உடல்நலப் பிரச்சினைகள்' : 'Known health concerns'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
              <TextInput
                value={draft.previousVaccination}
                onChangeText={(v) => updateDraft({ previousVaccination: v })}
                placeholder={isTamil ? 'முந்தைய தடுப்பூசி விவரம்' : 'Previous vaccination details'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
              <TextInput
                value={draft.ongoingTreatment}
                onChangeText={(v) => updateDraft({ ongoingTreatment: v })}
                placeholder={isTamil ? 'தற்போதைய சிகிச்சை' : 'Ongoing treatment, if applicable'}
                placeholderTextColor="#8B9889"
                style={styles.input}
              />
            </View>
          </View>
        ) : null}

        {/* FINAL STEP: REVIEW & REGISTER (All stages, human-readable localized labels only) */}
        {isReviewStep ? (
          <View style={styles.stepBody}>
            <View style={styles.reviewHero}>
              <Image
                source={
                  draft.photoUri
                    ? { uri: draft.photoUri }
                    : draft.cattleStage === 'newborn_calf'
                    ? IMG_CALF
                    : draft.cattleStage === 'growing_calf'
                    ? IMG_GROWING
                    : HERO_IMG
                }
                style={styles.reviewPhoto}
                contentFit="cover"
              />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={styles.reviewName}>{draft.name.trim()}</Text>
                <Text style={styles.reviewSub}>
                  {formatStageLabel(draft.cattleStage, isTamil)} · {activeFarm?.name || 'Farm'}
                </Text>
              </View>
            </View>

            <View style={styles.reviewCard}>
              <View style={styles.reviewCardTop}>
                <Text style={styles.reviewCardTitle}>{isTamil ? 'அடையாளம்' : 'Identity'}</Text>
                <Pressable onPress={() => updateDraft({ step: 1 })}>
                  <Text style={styles.editLink}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
                </Pressable>
              </View>
              <Text style={styles.reviewLine}>
                {isTamil ? 'பெயர்' : 'Name'}: {draft.name.trim()}
              </Text>
              {draft.cattleStage !== 'adult_cow' ? (
                <Text style={styles.reviewLine}>
                  {isTamil ? 'பாலினம்' : 'Sex'}: {formatSexLabel(draft.sex, isTamil)}
                </Text>
              ) : null}
              <Text style={styles.reviewLine}>
                {isTamil ? 'காது வில்லை' : 'Ear Tag'}:{' '}
                {draft.earTag.trim() || (isTamil ? 'பதிவு இல்லை' : 'Not Recorded')}
              </Text>
            </View>

            <View style={styles.reviewCard}>
              <View style={styles.reviewCardTop}>
                <Text style={styles.reviewCardTitle}>
                  {draft.cattleStage === 'newborn_calf'
                    ? isTamil
                      ? 'பிறப்பு விவரங்கள்'
                      : 'Birth Details'
                    : isTamil
                    ? 'இனம் & வயது'
                    : 'Breed & Age'}
                </Text>
                <Pressable onPress={() => updateDraft({ step: 2 })}>
                  <Text style={styles.editLink}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
                </Pressable>
              </View>
              <Text style={styles.reviewLine}>
                {isTamil ? 'இனம்' : 'Breed'}: {selectedBreedLabel}
              </Text>
              <Text style={styles.reviewLine}>
                {isTamil ? 'பிறந்த தேதி' : 'Date of Birth'}: {dobDisplayValue}
              </Text>
              <Text style={styles.reviewLine}>
                {isTamil ? 'வயது' : 'Age'}: {calculatedAgeDisplay}
              </Text>
              {draft.cattleStage === 'newborn_calf' && draft.birthWeight.trim() ? (
                <Text style={styles.reviewLine}>
                  {isTamil ? 'பிறப்பு எடை' : 'Birth Weight'}: {draft.birthWeight.trim()} kg
                </Text>
              ) : null}
              {draft.cattleStage === 'growing_calf' && draft.currentWeight.trim() ? (
                <Text style={styles.reviewLine}>
                  {isTamil ? 'தற்போதைய எடை' : 'Current Weight'}: {draft.currentWeight.trim()} kg
                </Text>
              ) : null}
              {draft.cattleStage !== 'adult_cow' && draft.knownHealthConcerns.trim() ? (
                <Text style={styles.reviewLine}>
                  {isTamil ? 'உடல்நலக் குறிப்புகள்' : 'Health Notes'}: {draft.knownHealthConcerns.trim()}
                </Text>
              ) : null}
            </View>

            {draft.cattleStage === 'adult_cow' ? (
              <>
                <View style={styles.reviewCard}>
                  <View style={styles.reviewCardTop}>
                    <Text style={styles.reviewCardTitle}>
                      {isTamil ? 'பால் உற்பத்தி' : 'Milk Production'}
                    </Text>
                    <Pressable onPress={() => updateDraft({ step: 3 })}>
                      <Text style={styles.editLink}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.reviewLine}>
                    {isTamil ? 'நிலை' : 'Lactation Status'}:{' '}
                    {formatLactationLabel(draft.lactationStatus, isTamil)}
                  </Text>
                  {draft.lactationStatus === 'lactating' ? (
                    <Text style={styles.reviewLine}>
                      {isTamil ? 'அடிப்படை அளவு' : 'Baseline'}:{' '}
                      {draft.baselineMorningMilk.trim() || (isTamil ? 'பதிவு இல்லை' : 'Not Recorded')} L (AM) /{' '}
                      {draft.baselineEveningMilk.trim() || (isTamil ? 'பதிவு இல்லை' : 'Not Recorded')} L (PM)
                    </Text>
                  ) : null}
                </View>

                <View style={styles.reviewCard}>
                  <View style={styles.reviewCardTop}>
                    <Text style={styles.reviewCardTitle}>
                      {isTamil ? 'இனப்பெருக்கம் & உடல்நலம்' : 'Breeding & Health'}
                    </Text>
                    <Pressable onPress={() => updateDraft({ step: 4 })}>
                      <Text style={styles.editLink}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.reviewLine}>
                    {isTamil ? 'சினை நிலை' : 'Pregnancy Status'}:{' '}
                    {formatPregnancyLabel(draft.pregnancyStatus, isTamil)}
                  </Text>
                  <Text style={styles.reviewLine}>
                    {isTamil ? 'உடல்நல நிலை' : 'Health Status'}:{' '}
                    {draft.farmerReportedHealthStatus === 'not_recorded'
                      ? isTamil
                        ? 'பதிவு இல்லை'
                        : 'Not Recorded'
                      : draft.farmerReportedHealthStatus}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {draft.step > 0 ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          {!isReviewStep ? (
            <Pressable onPress={validateAndNext} style={styles.primaryBtn} accessibilityRole="button">
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'தொடர்க' : 'Continue'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleRegister}
              disabled={submitting}
              style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'பதிவு செய்க' : 'Register'}
                </Text>
              )}
            </Pressable>
          )}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  header: {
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
  headerTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  resetBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  resetBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  progressRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 8 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E3E9DF' },
  progressSegActive: { backgroundColor: '#08752B' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  pendingBanner: { backgroundColor: '#FEF4DC', borderRadius: 12, padding: 10, gap: 6 },
  pendingBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#825B0C' },
  syncNowBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  syncNowText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  errorBox: { backgroundColor: '#FDECEC', borderRadius: 12, padding: 10 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#C83D3D' },
  stepBody: { gap: 12 },
  stageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
    minHeight: 88,
  },
  stageCardActive: { borderColor: '#08752B', borderWidth: 2, backgroundColor: '#FAFDF9' },
  stageImg: { width: 88, height: 68, borderRadius: 12 },
  stageTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#142A10' },
  stageSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  stepBanner: { height: 140, borderRadius: 16, overflow: 'hidden', backgroundColor: '#EDF6E5' },
  stepBannerImg: { width: '100%', height: '100%' },
  photoBtnRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  photoBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    justifyContent: 'center',
  },
  photoBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  fieldLabel: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
  },
  breedGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  breedCard: {
    width: '48%',
    minHeight: 108,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  breedCardActive: { borderColor: '#08752B', borderWidth: 2 },
  breedImgWrap: {
    width: '100%',
    height: 70,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  breedImg: { width: '100%', height: '100%' },
  breedLabelBox: { padding: 8, backgroundColor: '#FFFFFF' },
  breedName: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10' },
  breedTextRow: { flexDirection: 'row', gap: 10 },
  breedTextBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  breedTextBtnActive: { backgroundColor: '#164521', borderColor: '#164521' },
  breedTextBtnLabel: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  motherSuggestBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C5DFBA',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  motherSuggestText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  optionCard: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  optionCardActive: { backgroundColor: '#EDF6E5', borderColor: '#08752B' },
  optionText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  baselineBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 12,
    gap: 8,
  },
  baselineNote: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  subCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 12,
    gap: 10,
  },
  subCardImg: { width: '100%', height: 90, borderRadius: 12 },
  reviewHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 12,
  },
  reviewPhoto: { width: 68, height: 68, borderRadius: 12 },
  reviewName: { fontFamily: 'Sora_800ExtraBold', fontSize: 17, color: '#142A10' },
  reviewSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 12,
    gap: 4,
  },
  reviewCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewCardTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  editLink: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  reviewLine: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#3E4C3D' },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF3EB',
    backgroundColor: '#FFFFFF',
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
