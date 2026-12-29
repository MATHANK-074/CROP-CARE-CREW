import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  CROP_CATALOGUE,
  CROP_CATEGORY_ORDER,
  NEUTRAL_CROP_PLACEHOLDER,
  filterCropCatalogue,
  type CropCatalogueItem,
  type CropCategoryId,
} from '../../data/cropCatalogue';
import { createCultivation, fetchCultivations, type CultivationCycle } from '../../services/farmModulesService';
import { fetchFarmPreferences } from '../../services/farmPreferencesService';
import { toCanonicalAcres } from '../../services/plotService';
import { computeFarmLandUtilization } from '../../services/landUtilizationService';
import type { LandAreaUnit } from '../../types/plot';

const HERO_BG = require('../../assets/images/onboarding/crop-preferences/crop-preferences-background.webp');
const CROP_FALLBACK = NEUTRAL_CROP_PLACEHOLDER;

const CATEGORY_LABELS: Record<CropCategoryId, { en: string; ta: string; icon: string }> = {
  all: { en: 'All Crops', ta: 'அனைத்துப் பயிர்கள்', icon: '🌱' },
  vegetables: { en: 'Vegetables', ta: 'காய்கறிகள்', icon: '🥕' },
  spices: { en: 'Spices', ta: 'மசாலா', icon: '🌶️' },
  cereals: { en: 'Grains', ta: 'தானியங்கள்', icon: '🌾' },
  millets: { en: 'Millets', ta: 'சிறுதானியங்கள்', icon: '🌿' },
  oilseeds: { en: 'Oilseeds', ta: 'எண்ணெய் வித்து', icon: '🥜' },
  cash_crops: { en: 'Cash Crops', ta: 'பணப்பயிர்கள்', icon: '🎋' },
};

const QUICK_AREAS: Record<LandAreaUnit, number[]> = {
  acres: [0.25, 0.5, 1, 2],
  cents: [25, 50, 75, 100],
  hectares: [0.25, 0.5, 1, 2],
};

const FARMING_METHODS = [
  { id: 'organic', en: 'Organic', ta: 'இயற்கை / அங்கக' },
  { id: 'conventional', en: 'Conventional', ta: 'பாரம்பரிய முறை' },
  { id: 'integrated', en: 'Integrated', ta: 'ஒருங்கிணைந்த' },
  { id: 'natural', en: 'Natural', ta: 'இயற்கை வேளாண்மை' },
];

const PATTERNS = [
  { id: 'sole', en: 'Single Crop', ta: 'தனிப் பயிர்' },
  { id: 'intercrop', en: 'Intercropping', ta: 'ஊடுபயிர்' },
  { id: 'mixed', en: 'Mixed Cropping', ta: 'கலப்புப் பயிர்' },
] as const;

const VARIETY_OPTIONS = [
  { value: '', en: 'Not specified', ta: 'குறிப்பிடவில்லை' },
  { value: 'Local / Traditional', en: 'Local / Traditional', ta: 'நாட்டு ரகம்' },
  { value: 'Hybrid', en: 'Hybrid', ta: 'வீரிய ஒட்டு' },
  { value: 'Improved High-Yield', en: 'Improved High-Yield', ta: 'மேம்படுத்தப்பட்ட ரகம்' },
  { value: '__custom__', en: 'Custom variety…', ta: 'தனிப்பயன் ரகம்…' },
];

function formatDateIso(daysAgo = 0): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export default function AddCropScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const params = useLocalSearchParams<{
    farmId?: string;
    cropId?: string;
    area?: string;
    areaUnit?: string;
    sowingDate?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(() => {
    if (params.farmId) return farms.find((f) => f.farmId === params.farmId) || activeFarm;
    return activeFarm;
  }, [activeFarm, farms, params.farmId]);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 state
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<CropCategoryId>('all');
  const [showAllCrops, setShowAllCrops] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState<CropCatalogueItem | null>(() => {
    if (!params.cropId) return null;
    return CROP_CATALOGUE.find((c) => c.cropId === params.cropId) || null;
  });

  // Step 2 state (prefilled from farm preferences / suitability navigation where applicable)
  const [areaUnit, setAreaUnit] = useState<LandAreaUnit>(() => {
    const u = String(params.areaUnit || '').toLowerCase();
    if (u === 'cent' || u === 'cents') return 'cents';
    if (u === 'hectare' || u === 'hectares') return 'hectares';
    return 'acres';
  });
  const [areaInput, setAreaInput] = useState(() => {
    const num = Number(params.area);
    return Number.isFinite(num) && num > 0 ? String(params.area) : '';
  });
  const [customAreaMode, setCustomAreaMode] = useState(() => {
    const num = Number(params.area);
    return Number.isFinite(num) && num > 0;
  });
  const [plantingDate, setPlantingDate] = useState(() =>
    params.sowingDate && /^\d{4}-\d{2}-\d{2}$/.test(params.sowingDate)
      ? params.sowingDate
      : formatDateIso(0)
  );
  const [variety, setVariety] = useState('');
  const [customVariety, setCustomVariety] = useState('');
  const [varietyModalOpen, setVarietyModalOpen] = useState(false);
  const [farmingMethod, setFarmingMethod] = useState<string>(
    () => targetFarm?.farmingPreferences?.farmingMethod || 'organic'
  );
  const [pattern, setPattern] = useState<'sole' | 'intercrop' | 'mixed'>(() => {
    const pats = targetFarm?.farmingPreferences?.cultivationPatterns || [];
    if (pats.includes('intercropping')) return 'intercrop';
    if (pats.includes('mixed_cropping')) return 'mixed';
    return 'sole';
  });
  const [notes, setNotes] = useState('');

  // Step 3 state
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  const filteredCrops = useMemo(
    () => filterCropCatalogue(CROP_CATALOGUE, searchQuery, category),
    [category, searchQuery]
  );

  const [existingCycles, setExistingCycles] = useState<CultivationCycle[]>([]);
  const prefsAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm?.farmId) return;
    if (prefsAppliedRef.current === targetFarm.farmId) return;
    prefsAppliedRef.current = targetFarm.farmId;

    fetchFarmPreferences(session, targetFarm.farmId)
      .then((res) => {
        if (!active || !res.ok || !res.data) return;
        const fp = res.data.farmPreferences;
        if (fp?.preferredCropId) {
          const match = CROP_CATALOGUE.find((c) => c.cropId === fp.preferredCropId);
          if (match) {
            setSelectedCrop((prev) => prev || match);
          }
        }
        if (fp?.farmingMethod && ['organic', 'conventional', 'integrated', 'natural'].includes(fp.farmingMethod)) {
          setFarmingMethod(fp.farmingMethod);
        }
        const lm = res.data.effectiveLandMeasurement;
        if (!params.areaUnit) {
          if (lm === 'cent') setAreaUnit('cents');
          else if (lm === 'hectare') setAreaUnit('hectares');
          else if (lm === 'acre') setAreaUnit('acres');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session, targetFarm?.farmId]);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) {
      setExistingCycles([]);
      return;
    }
    fetchCultivations(session, targetFarm.farmId).then((res) => {
      if (active && res.ok && res.data?.cycles) {
        setExistingCycles(res.data.cycles);
      }
    });
    return () => {
      active = false;
    };
  }, [session?.user.id, targetFarm?.farmId]);

  const landUtil = useMemo(
    () => computeFarmLandUtilization(targetFarm, existingCycles),
    [targetFarm, existingCycles]
  );
  const availableAcres = landUtil.availableAcres;

  const cols = width >= 380 && fontScale <= 1.15 ? 3 : 2;

  const handleBack = useCallback(() => {
    if (step === 3) {
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(1);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/my-farm');
    }
  }, [router, step]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack])
  );

  const handleProceedToReview = () => {
    setErrorMsg(null);
    if (areaInput.trim()) {
      const n = Number(areaInput);
      if (!Number.isFinite(n) || n < 0.01) {
        setErrorMsg(t.plots.invalidAreaError);
        return;
      }
      if (
        availableAcres !== null &&
        pattern !== 'intercrop' &&
        pattern !== 'mixed' &&
        toCanonicalAcres(n, areaUnit) > availableAcres + 1e-6
      ) {
        setErrorMsg(
          isTamil
            ? `தேர்ந்தெடுத்த பரப்பு மீதமுள்ள ${availableAcres.toFixed(2)} ஏக்கரை விட அதிகமாக உள்ளது.`
            : `Selected area exceeds the ${availableAcres.toFixed(2)} acres available on this farm.`
        );
        return;
      }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plantingDate.trim())) {
      setErrorMsg(
        isTamil
          ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).'
          : 'Please enter a valid planting date (YYYY-MM-DD).'
      );
      return;
    }
    setStep(3);
  };

  const handleSave = async () => {
    if (!session || !targetFarm || !selectedCrop || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-cycle-${targetFarm.farmId}-${selectedCrop.cropId}-${Date.now()}`;
    }

    const parsedArea = areaInput.trim() ? Number(areaInput) : undefined;
    const resolvedVariety =
      variety === '__custom__' ? customVariety.trim() : variety.trim();

    const noteParts = [notes.trim()];
    if (farmingMethod) {
      noteParts.unshift(`Method: ${farmingMethod}`);
    }

    const res = await createCultivation(session, targetFarm.farmId, {
      cropName: selectedCrop.englishName,
      variety: resolvedVariety,
      plantingDate: plantingDate.trim(),
      ...(parsedArea && Number.isFinite(parsedArea)
        ? { area: parsedArea, areaUnit }
        : {}),
      cultivationPattern: pattern,
      stage: 'seedling',
      status: 'active',
      notes: noteParts.filter(Boolean).join(' • '),
      idempotencyKey: idemKeyRef.current,
    });

    setIsSaving(false);

    if (!res.ok || (!res.pendingSync && !res.data?.cycle)) {
      if (res.status === 409) {
        setErrorMsg(t.plots.exceedsFarmAreaError);
      } else if (res.status === 404) {
        setErrorMsg(
          isTamil
            ? 'பண்ணை அல்லது சாகுபடி சேவை கிடைக்கவில்லை. சர்வரைச் சரிபார்க்கவும்.'
            : 'Farm or cultivation endpoint not found on the server.'
        );
      } else if (res.errorKind === 'network' || res.errorKind === 'timeout') {
        setErrorMsg(
          isTamil
            ? 'இணைய இணைப்புப் பிழை. மீண்டும் முயற்சிக்கவும்.'
            : 'Network error while saving cultivation. Please try again.'
        );
      } else {
        setErrorMsg(
          res.message ||
            (isTamil
              ? 'சாகுபடி விவரங்களைச் சேமிக்க முடியவில்லை. உள்ளீடுகளைச் சரிபார்க்கவும்.'
              : 'Could not start cultivation. Please check your details and try again.')
        );
      }
      return;
    }

    Alert.alert(
      isTamil ? 'பயிர் சாகுபடி' : 'Crop Cultivation',
      res.pendingSync
        ? t.home.syncPending
        : isTamil
        ? 'புதிய பயிர் சாகுபடி சேர்க்கப்பட்டது.'
        : 'Cultivation started successfully.'
    );
    router.replace('/my-farm');
  };

  if (!isAuthenticated) return null;

  const isCompactInitial =
    category === 'all' && !searchQuery.trim() && !showAllCrops;
  const displayedCrops = useMemo(
    () => (isCompactInitial ? filteredCrops.slice(0, 6) : filteredCrops),
    [filteredCrops, isCompactInitial]
  );

  const cropRows: CropCatalogueItem[][] = [];
  for (let i = 0; i < displayedCrops.length; i += cols) {
    cropRows.push(displayedCrops.slice(i, i + cols));
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {step !== 1 ? (
        <View style={[styles.stepHeader, { paddingTop: Math.max(insets.top + 8, 16) }]}>
          <View style={styles.topNavRow}>
            <Pressable onPress={handleBack} style={styles.backPill}>
              <Text style={[styles.backPillText, isTamil && styles.tamilBold]}>
                ← {t.common.back}
              </Text>
            </Pressable>
            <View style={styles.stepPill}>
              <Text style={[styles.stepPillText, isTamil && styles.tamilBold]}>
                {isTamil ? `படி ${step} / 3` : `Step ${step} of 3`}
              </Text>
            </View>
          </View>
          <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
            {step === 2
              ? isTamil
                ? 'சாகுபடி விவரங்கள்'
                : 'Cultivation Details'
              : isTamil
              ? 'சரிபார்த்துச் சேமி'
              : 'Review & Save'}
          </Text>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          step === 1 && { paddingTop: 0, paddingHorizontal: 0 },
          { paddingBottom: Math.max(insets.bottom + 104, 118) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 ? (
          <>
            <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top + 10, 18) }]}>
              <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" contentPosition="right center" />
              <LinearGradient
                colors={[
                  'rgba(255,255,255,0.88)',
                  'rgba(255,255,255,0.45)',
                  'rgba(255,255,255,0.0)',
                ]}
                start={{ x: 0, y: 0.2 }}
                end={{ x: 0.9, y: 0.6 }}
                style={styles.heroBg}
              />
              <LinearGradient
                colors={['rgba(255,255,255,0.0)', 'rgba(255,255,255,0.0)', '#FFFFFF']}
                locations={[0, 0.68, 1]}
                style={styles.heroBg}
              />
              <View style={styles.topNavRow}>
                <Pressable onPress={handleBack} style={styles.backPill}>
                  <Text style={[styles.backPillText, isTamil && styles.tamilBold]}>
                    ← {t.common.back}
                  </Text>
                </Pressable>
                <View style={styles.stepPill}>
                  <Text style={[styles.stepPillText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'படி 1 / 3' : 'Step 1 of 3'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'நீங்கள் என்ன பயிரிடுகிறீர்கள்?' : 'What are you growing?'}
              </Text>
              <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'தொடங்குவதற்கு ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.'
                  : 'Choose a crop to get started.'}
              </Text>
              {targetFarm ? (
                <View style={styles.farmTag}>
                  <Text style={styles.farmTagIcon}>🏡</Text>
                  <Text style={[styles.farmTagText, isTamil && styles.tamilBold]}>
                    {targetFarm.name}
                    {targetFarm.village || targetFarm.district
                      ? ` • ${targetFarm.village || targetFarm.district}`
                      : ''}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.step1Body}>
              <View style={styles.searchWrap}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  style={styles.searchField}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={isTamil ? 'பயிர்களைத் தேடுங்கள்...' : 'Search crops...'}
                  placeholderTextColor="#7B8A79"
                />
                {searchQuery.length > 0 ? (
                  <Pressable
                    onPress={() => setSearchQuery('')}
                    style={styles.clearSearchBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.clearSearchText}>✕</Text>
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catRow}
              >
                {CROP_CATEGORY_ORDER.map((catId) => {
                  const selected = category === catId;
                  return (
                    <Pressable
                      key={catId}
                      onPress={() => setCategory(catId)}
                      style={[styles.catPill, selected && styles.catPillSelected]}
                    >
                      <Text style={styles.catIcon}>{CATEGORY_LABELS[catId].icon}</Text>
                      <Text
                        style={[
                          styles.catText,
                          selected && styles.catTextSelected,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {isTamil ? CATEGORY_LABELS[catId].ta : CATEGORY_LABELS[catId].en}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {category === 'all' && !searchQuery.trim() ? (
                <View style={styles.listHeaderRow}>
                  <Text style={[styles.listSectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'முக்கியப் பயிர்கள்' : 'Commonly Cultivated'}
                  </Text>
                  <Pressable
                    onPress={() => setShowAllCrops((prev) => !prev)}
                    style={styles.viewAllBtn}
                  >
                    <Text style={[styles.viewAllText, isTamil && styles.tamilBold]}>
                      {showAllCrops
                        ? isTamil
                          ? 'குறைவாகக் காட்டு'
                          : 'Show Less'
                        : isTamil
                        ? `அனைத்தும் (${filteredCrops.length}) →`
                        : `View All (${filteredCrops.length}) →`}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {cropRows.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, isTamil && styles.tamilBody]}>
                    {t.onboarding.cpEmptySearch}
                  </Text>
                </View>
              ) : (
                <View style={styles.grid}>
                  {cropRows.map((row, idx) => (
                    <View key={idx} style={styles.gridRow}>
                      {row.map((crop) => {
                        const isSel = selectedCrop?.cropId === crop.cropId;
                        return (
                          <Pressable
                            key={crop.cropId}
                            onPress={() => setSelectedCrop(crop)}
                            style={({ pressed }) => [
                              styles.cropCard,
                              pressed && { backgroundColor: '#F7FAF4' },
                              isSel && styles.cropCardSelected,
                            ]}
                          >
                            <View style={styles.cropImgWrap}>
                              <Image
                                source={crop.image || CROP_FALLBACK}
                                style={styles.cropImg}
                                contentFit="cover"
                              />
                              {isSel ? (
                                <View style={styles.checkBadge}>
                                  <Text style={styles.checkMark}>✓</Text>
                                </View>
                              ) : null}
                            </View>
                            <View style={styles.cropCardBody}>
                              <Text
                                numberOfLines={2}
                                style={[styles.cropNameEn, isTamil && styles.tamilBold]}
                              >
                                {isTamil ? crop.tamilName : crop.englishName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[styles.cropNameSub, isTamil && styles.tamilBody]}
                              >
                                {isTamil ? crop.englishName : crop.tamilName}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                      {row.length < cols
                        ? Array.from({ length: cols - row.length }).map((_, padIdx) => (
                            <View key={`pad-${padIdx}`} style={styles.gridPad} />
                          ))
                        : null}
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        ) : null}

        {step === 2 && selectedCrop ? (
          <>
            <View style={styles.selectedCropBanner}>
              <Image
                source={selectedCrop.image || CROP_FALLBACK}
                style={styles.bannerImg}
                contentFit="cover"
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.bannerTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? selectedCrop.tamilName : selectedCrop.englishName}
                </Text>
                <Text style={[styles.bannerSub, isTamil && styles.tamilBody]}>
                  {isTamil ? selectedCrop.englishName : selectedCrop.tamilName}
                </Text>
              </View>
            </View>

            {errorMsg ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {t.plots.unitLabel}
              </Text>
              <View style={styles.pillRow}>
                {(['acres', 'cents', 'hectares'] as LandAreaUnit[]).map((u) => {
                  const sel = areaUnit === u;
                  const lbl =
                    u === 'cents'
                      ? t.myFarm.unitCents
                      : u === 'hectares'
                      ? t.myFarm.unitHectares
                      : t.myFarm.unitAcres;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => setAreaUnit(u)}
                      style={[styles.choicePill, sel && styles.choicePillSelected]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          sel && styles.choiceTextSelected,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {isTamil ? 'சாகுபடி பரப்பளவு' : 'Cultivated Area'}
              </Text>
              <View style={styles.pillRow}>
                {QUICK_AREAS[areaUnit].map((val) => {
                  const valAcres = toCanonicalAcres(val, areaUnit);
                  const disabled =
                    availableAcres !== null &&
                    pattern !== 'intercrop' &&
                    pattern !== 'mixed' &&
                    valAcres > availableAcres + 1e-6;
                  const sel = !customAreaMode && Number(areaInput) === val;
                  return (
                    <Pressable
                      key={val}
                      disabled={disabled}
                      onPress={() => {
                        setCustomAreaMode(false);
                        setAreaInput(String(val));
                      }}
                      style={[
                        styles.choicePill,
                        sel && styles.choicePillSelected,
                        disabled && { opacity: 0.45 },
                      ]}
                    >
                      <Text
                        style={[styles.choiceText, sel && styles.choiceTextSelected]}
                      >
                        {val}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setCustomAreaMode(true)}
                  style={[styles.choicePill, customAreaMode && styles.choicePillSelected]}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      customAreaMode && styles.choiceTextSelected,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {isTamil ? 'தனிப்பயன்' : 'Custom'}
                  </Text>
                </Pressable>
              </View>
              {customAreaMode ? (
                <TextInput
                  style={styles.input}
                  value={areaInput}
                  onChangeText={setAreaInput}
                  keyboardType="decimal-pad"
                  placeholder={t.plots.areaPlaceholder}
                  placeholderTextColor="#7B8A79"
                />
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {isTamil ? 'நடவு / விதைப்பு தேதி' : 'Planting Date'}
              </Text>
              <View style={styles.pillRow}>
                {[
                  { days: 0, en: 'Today', ta: 'இன்று' },
                  { days: 1, en: 'Yesterday', ta: 'நேற்று' },
                  { days: 7, en: '7 days ago', ta: '7 நாள் முன்' },
                ].map((d) => {
                  const iso = formatDateIso(d.days);
                  const sel = plantingDate === iso;
                  return (
                    <Pressable
                      key={d.days}
                      onPress={() => setPlantingDate(iso)}
                      style={[styles.choicePill, sel && styles.choicePillSelected]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          sel && styles.choiceTextSelected,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {isTamil ? d.ta : d.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                style={styles.input}
                value={plantingDate}
                onChangeText={setPlantingDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#7B8A79"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {isTamil ? 'ரகம் (விருப்பத்தேர்வு)' : 'Variety (Optional)'}
              </Text>
              <Pressable
                style={styles.dropdownTrigger}
                onPress={() => setVarietyModalOpen(true)}
              >
                <Text style={[styles.dropdownText, isTamil && styles.tamilBody]}>
                  {(() => {
                    const found = VARIETY_OPTIONS.find((v) => v.value === variety);
                    return found ? (isTamil ? found.ta : found.en) : variety;
                  })()}
                </Text>
                <Text style={{ color: '#536052' }}>▾</Text>
              </Pressable>
              {variety === '__custom__' ? (
                <TextInput
                  style={styles.input}
                  value={customVariety}
                  onChangeText={setCustomVariety}
                  placeholder={isTamil ? 'ரகத்தின் பெயர்' : 'Enter variety name'}
                  placeholderTextColor="#7B8A79"
                />
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {isTamil ? 'விவசாய முறை' : 'Farming Method'}
              </Text>
              <View style={styles.pillRow}>
                {FARMING_METHODS.map((m) => {
                  const sel = farmingMethod === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => setFarmingMethod(m.id)}
                      style={[styles.choicePill, sel && styles.choicePillSelected]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          sel && styles.choiceTextSelected,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {isTamil ? m.ta : m.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {isTamil ? 'சாகுபடி வகை' : 'Cultivation Type'}
              </Text>
              <View style={styles.pillRow}>
                {PATTERNS.map((p) => {
                  const sel = pattern === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setPattern(p.id)}
                      style={[styles.choicePill, sel && styles.choicePillSelected]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          sel && styles.choiceTextSelected,
                          isTamil && styles.tamilBold,
                        ]}
                      >
                        {isTamil ? p.ta : p.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, isTamil && styles.tamilBold]}>
                {t.plots.notesLabel}
              </Text>
              <TextInput
                style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder={
                  isTamil ? 'விருப்பக் குறிப்புகள்…' : 'Optional cultivation notes…'
                }
                placeholderTextColor="#7B8A79"
                maxLength={400}
              />
            </View>
          </>
        ) : null}

        {step === 3 && selectedCrop ? (
          <>
            {errorMsg ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.reviewCard}>
              <View style={styles.reviewRow}>
                <Image
                  source={selectedCrop.image || CROP_FALLBACK}
                  style={styles.reviewImg}
                  contentFit="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.reviewCropTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? selectedCrop.tamilName : selectedCrop.englishName}
                  </Text>
                  <Text style={[styles.reviewSub, isTamil && styles.tamilBody]}>
                    {targetFarm?.name}
                  </Text>
                </View>
                <Pressable onPress={() => setStep(1)} style={styles.editLink}>
                  <Text style={styles.editLinkText}>
                    {isTamil ? 'மாற்று' : 'Change'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.divider} />

              <View style={styles.summaryPair}>
                <Text style={styles.summaryKey}>
                  {isTamil ? 'பரப்பளவு' : 'Cultivated Area'}
                </Text>
                <Text style={styles.summaryVal}>
                  {areaInput.trim()
                    ? `${areaInput} ${areaUnit}`
                    : isTamil
                    ? 'குறிப்பிடவில்லை'
                    : 'Not specified'}
                </Text>
              </View>
              <View style={styles.summaryPair}>
                <Text style={styles.summaryKey}>
                  {isTamil ? 'நடவு தேதி' : 'Planting Date'}
                </Text>
                <Text style={styles.summaryVal}>{plantingDate}</Text>
              </View>
              <View style={styles.summaryPair}>
                <Text style={styles.summaryKey}>
                  {isTamil ? 'விவசாய முறை' : 'Farming Method'}
                </Text>
                <Text style={styles.summaryVal}>{farmingMethod}</Text>
              </View>
              <View style={styles.summaryPair}>
                <Text style={styles.summaryKey}>
                  {isTamil ? 'சாகுபடி வகை' : 'Cultivation Type'}
                </Text>
                <Text style={styles.summaryVal}>{pattern}</Text>
              </View>
              {(variety && variety !== '__custom__') || customVariety.trim() ? (
                <View style={styles.summaryPair}>
                  <Text style={styles.summaryKey}>
                    {isTamil ? 'ரகம்' : 'Variety'}
                  </Text>
                  <Text style={styles.summaryVal}>
                    {variety === '__custom__' ? customVariety : variety}
                  </Text>
                </View>
              ) : null}

              <Pressable onPress={() => setStep(2)} style={styles.editDetailsBtn}>
                <Text style={[styles.editLinkText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'விவரங்களைத் திருத்து' : 'Edit Cultivation Details'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom + 12, 16) }]}>
        {step === 1 ? (
          <Pressable
            disabled={!selectedCrop}
            onPress={() => setStep(2)}
            style={[styles.primaryBtn, !selectedCrop && { opacity: 0.45 }]}
          >
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {`${t.common.continue}  →`}
            </Text>
          </Pressable>
        ) : step === 2 ? (
          <Pressable onPress={handleProceedToReview} style={styles.primaryBtn}>
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {isTamil ? 'சரிபார்க்கவும்' : 'Review & Save'}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            disabled={isSaving}
            onPress={handleSave}
            style={[styles.primaryBtn, isSaving && { opacity: 0.7 }]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'சாகுபடியைத் தொடங்கு' : 'Start Cultivation'}
              </Text>
            )}
          </Pressable>
        )}
      </View>

      <Modal
        visible={varietyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVarietyModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setVarietyModalOpen(false)}
        >
          <View style={styles.modalSheet}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'ரகத்தைத் தேர்ந்தெடுக்கவும்' : 'Select Variety'}
            </Text>
            {VARIETY_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value || 'none'}
                onPress={() => {
                  setVariety(opt.value);
                  setVarietyModalOpen(false);
                }}
                style={[
                  styles.modalOption,
                  variety === opt.value && { backgroundColor: '#EDF6E5' },
                ]}
              >
                <Text style={[styles.modalOptionText, isTamil && styles.tamilBody]}>
                  {isTamil ? opt.ta : opt.en}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  heroWrap: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
  heroBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  stepHeader: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#EDF6E5',
    borderBottomWidth: 1,
    borderBottomColor: '#D8E4D2',
    gap: 8,
  },
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  backPillText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  stepPill: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  stepPillText: { fontSize: 12, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  heroTitle: { fontSize: 25, color: '#142A10', fontFamily: 'Sora_800ExtraBold', marginTop: 4 },
  heroSub: { fontSize: 13.5, color: '#536052', fontFamily: 'Manrope_500Medium' },
  stepTitle: { fontSize: 22, color: '#142A10', fontFamily: 'Sora_700Bold' },
  farmTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  farmTagIcon: { fontSize: 13 },
  farmTagText: { fontSize: 12.5, color: '#164521', fontFamily: 'Manrope_700Bold' },
  step1Body: { paddingHorizontal: 16, gap: 14 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 48,
    backgroundColor: '#FAFDF8',
    gap: 8,
  },
  searchIcon: { fontSize: 15 },
  searchField: {
    flex: 1,
    fontSize: 14,
    color: '#142A10',
    fontFamily: 'Manrope_500Medium',
    paddingVertical: 10,
  },
  clearSearchBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_700Bold' },
  catRow: { gap: 8, paddingRight: 8 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#EDF6E5',
  },
  catPillSelected: { backgroundColor: '#164521', borderColor: '#164521' },
  catIcon: { fontSize: 13 },
  catText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  catTextSelected: { color: '#FFFFFF' },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listSectionTitle: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold' },
  viewAllBtn: { paddingVertical: 6, paddingHorizontal: 4 },
  viewAllText: { fontSize: 13, color: '#08752B', fontFamily: 'Manrope_700Bold' },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  gridPad: { flex: 1 },
  cropCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  cropCardSelected: { borderColor: '#164521', backgroundColor: '#EDF6E5' },
  cropImgWrap: { position: 'relative', height: 86 },
  cropImg: { width: '100%', height: '100%' },
  checkBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  cropCardBody: { padding: 8, gap: 2 },
  cropNameEn: { fontSize: 13.5, color: '#142A10', fontFamily: 'Sora_700Bold' },
  cropNameSub: { fontSize: 11.5, color: '#536052', fontFamily: 'Manrope_500Medium' },
  emptyBox: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 13.5, color: '#536052', fontFamily: 'Manrope_500Medium' },
  selectedCropBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  bannerImg: { width: 56, height: 56, borderRadius: 12 },
  bannerTitle: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold' },
  bannerSub: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_500Medium' },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_700Bold' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
  },
  choicePillSelected: { backgroundColor: '#164521', borderColor: '#164521' },
  choiceText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  choiceTextSelected: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FAFDF8',
    fontFamily: 'Manrope_500Medium',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FAFDF8',
  },
  dropdownText: { fontSize: 14, color: '#142A10', fontFamily: 'Manrope_500Medium' },
  errorCard: {
    backgroundColor: '#FDECEA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C6C4',
  },
  errorText: { fontSize: 13, color: '#9B2C2C', fontFamily: 'Manrope_500Medium' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 10,
  },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reviewImg: { width: 54, height: 54, borderRadius: 12 },
  reviewCropTitle: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold' },
  reviewSub: { fontSize: 13, color: '#536052', fontFamily: 'Manrope_500Medium' },
  editLink: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
  },
  editLinkText: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_700Bold' },
  divider: { height: 1, backgroundColor: '#E3E9DF', marginVertical: 2 },
  summaryPair: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryKey: { fontSize: 13, color: '#536052', fontFamily: 'Manrope_500Medium' },
  summaryVal: {
    fontSize: 13.5,
    color: '#142A10',
    fontFamily: 'Manrope_700Bold',
    textTransform: 'capitalize',
  },
  editDetailsBtn: { alignSelf: 'flex-start', marginTop: 4 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E3E9DF',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  primaryBtn: {
    backgroundColor: '#08752B',
    borderRadius: 14,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 24, 12, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalSheet: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 6 },
  modalTitle: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold', marginBottom: 6 },
  modalOption: { paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10 },
  modalOptionText: { fontSize: 14, color: '#142A10', fontFamily: 'Manrope_500Medium' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
