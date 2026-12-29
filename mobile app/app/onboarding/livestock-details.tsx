import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { OnboardingProgress } from '../../components/onboarding/OnboardingProgress';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  TOTAL_ONBOARDING_STEPS,
  type LivestockOwnershipStatus,
  type LivestockTypeId,
} from '../../types/onboarding';
import type { FarmRecord } from '../../types/location';
import type { AuthErrorCode } from '../../types';

const PRIMARY_GREEN = '#164521';
const PRIMARY_TEXT = '#142A10';
const SECONDARY_TEXT = '#52634D';
const LIME_ACCENT = '#A3D95C';
const SELECTED_SURFACE = '#EDF6E5';
const NEUTRAL_BORDER = '#D8E4D2';
const PAGE_BG = '#FFFFFF';

const HERO_BG = require('../../assets/images/onboarding/livestock-details/livestock-background.jpg');
const COW_IMG = require('../../assets/images/onboarding/livestock-details/cow.jpg');
const BUFFALO_IMG = require('../../assets/images/onboarding/livestock-details/buffalo.jpg');
const GOAT_IMG = require('../../assets/images/onboarding/livestock-details/goat.jpg');
const SHEEP_IMG = require('../../assets/images/onboarding/livestock-details/sheep.jpg');
const POULTRY_IMG = require('../../assets/images/onboarding/livestock-details/poultry.jpg');
const DUCK_IMG = require('../../assets/images/onboarding/livestock-details/duck.jpg');

interface AnimalCatalogItem {
  id: LivestockTypeId;
  en: string;
  ta: string;
  image: ImageSource | null;
}

const ANIMAL_CATALOG: AnimalCatalogItem[] = [
  { id: 'cow', en: 'Cow', ta: 'பசு', image: COW_IMG },
  { id: 'buffalo', en: 'Buffalo', ta: 'எருமை', image: BUFFALO_IMG },
  { id: 'goat', en: 'Goat', ta: 'வெள்ளாடு', image: GOAT_IMG },
  { id: 'sheep', en: 'Sheep', ta: 'செம்மறியாடு', image: SHEEP_IMG },
  { id: 'poultry', en: 'Poultry', ta: 'கோழி', image: POULTRY_IMG },
  { id: 'duck', en: 'Duck', ta: 'வாத்து', image: DUCK_IMG },
];

export default function LivestockDetailsScreen() {
  const router = useRouter();
  const { mode, returnTo } = useLocalSearchParams<{ mode?: string; returnTo?: string }>();
  const isAddMode = mode === 'add';
  const isEditFarmMode = mode === 'edit' && returnTo === 'farm-edit';
  const { draft: editFarmDraft, updateEditSection } = useEditFarm();
  const {
    draft: addFarmDraft,
    updateDraft: updateAddFarmDraft,
    markStepCompleted: markAddFarmCompleted,
    markStepSkipped: markAddFarmSkipped,
  } = useAddFarm();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const {
    draft,
    activeFarmId,
    completedSteps,
    updateLivestockDetailsDraft,
    saveLivestockDetailsAndComplete,
    skipLivestockDetailsAndComplete,
  } = useOnboarding();

  const isTamil = language === 'ta';
  const isTablet = width >= 680;
  const useThreeAnimalCols = width >= 600;
  const useHorizontalOwnership = width < 390 || isTamil;

  const [serverFarm, setServerFarm] = useState<FarmRecord | null>(null);
  const [ownershipStatus, setOwnershipStatus] = useState<LivestockOwnershipStatus | null>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.livestockDetails.ownershipStatus ?? null
      : isAddMode
      ? addFarmDraft?.livestockDetails.ownershipStatus ?? null
      : draft?.livestockDetails?.ownershipStatus ?? null
  );
  const [selectedTypes, setSelectedTypes] = useState<LivestockTypeId[]>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.livestockDetails.selectedTypes ?? []
      : isAddMode
      ? addFarmDraft?.livestockDetails.selectedTypes ?? []
      : draft?.livestockDetails?.selectedTypes ?? []
  );
  const [counts, setCounts] = useState<Partial<Record<LivestockTypeId, number | null>>>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.livestockDetails.counts ?? {}
      : isAddMode
      ? addFarmDraft?.livestockDetails.counts ?? {}
      : draft?.livestockDetails?.counts ?? {}
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);

  const hasLocalEditsRef = useRef(false);
  const selectionRef = useRef<{
    selectedTypes: LivestockTypeId[];
    counts: Partial<Record<LivestockTypeId, number | null>>;
  }>({
    selectedTypes,
    counts,
  });

  // Keep ref in sync after state updates
  selectionRef.current = { selectedTypes, counts };

  // Restore saved draft asynchronously if hydrated after initial mount, without overwriting local edits
  useEffect(() => {
    if (hasLocalEditsRef.current) return;
    const saved = draft?.livestockDetails;
    if (!saved) return;
    if (saved.ownershipStatus) {
      setOwnershipStatus(saved.ownershipStatus);
    }
    if (Array.isArray(saved.selectedTypes) && saved.selectedTypes.length > 0) {
      setSelectedTypes(saved.selectedTypes);
      selectionRef.current.selectedTypes = saved.selectedTypes;
    }
    if (saved.counts && Object.keys(saved.counts).length > 0) {
      setCounts(saved.counts);
      selectionRef.current.counts = saved.counts;
    }
  }, [draft?.livestockDetails]);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  useEffect(() => {
    const targetId = activeFarmId || draft?.farmLocation?.farmId;
    if (!session || !targetId) return;
    let active = true;
    getUserFarmById(session, targetId).then((res) => {
      if (!active || !res.ok || !res.data) return;
      setServerFarm(res.data);
    });
    return () => {
      active = false;
    };
  }, [session, activeFarmId, draft?.farmLocation?.farmId]);

  const farmSummary = useMemo(() => {
    if (serverFarm) {
      const parts = [serverFarm.village, serverFarm.district].filter(Boolean);
      const hasCoords =
        typeof serverFarm.latitude === 'number' &&
        typeof serverFarm.longitude === 'number' &&
        !(serverFarm.latitude === 0 && serverFarm.longitude === 0);
      return {
        hasFarm: true,
        hasLocation: parts.length > 0 || hasCoords,
        name: serverFarm.name,
        locationText:
          parts.length > 0
            ? parts.join(', ')
            : hasCoords
              ? t.onboarding.locationAddedStatus
              : t.onboarding.locationNotAddedYet,
      };
    }

    const loc = draft?.farmLocation?.selectedLocation;
    if (loc) {
      const adminParts = [
        loc.administrative?.villageName || loc.administrative?.unlistedLocality,
        loc.administrative?.districtName,
      ].filter(Boolean);
      return {
        hasFarm: true,
        hasLocation: true,
        name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
        locationText:
          adminParts.length > 0 ? adminParts.join(', ') : t.onboarding.locationAddedStatus,
      };
    }

    return {
      hasFarm: Boolean(draft?.farmLocation?.farmName?.trim()),
      hasLocation: false,
      name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
      locationText: t.onboarding.locationNotAddedYet,
    };
  }, [serverFarm, draft?.farmLocation, t]);

  const handleSelectOwnership = (status: LivestockOwnershipStatus) => {
    hasLocalEditsRef.current = true;
    setOwnershipStatus(status);
    setErrorMsg(null);
    setCanRetry(false);
    updateLivestockDetailsDraft({ ownershipStatus: status });
  };

  const handleToggleAnimal = (id: LivestockTypeId) => {
    hasLocalEditsRef.current = true;
    setErrorMsg(null);
    setCanRetry(false);

    const prevTypes = selectionRef.current.selectedTypes;
    const prevCounts = selectionRef.current.counts;
    const exists = prevTypes.includes(id);
    const nextTypes = exists
      ? prevTypes.filter((item) => item !== id)
      : [...prevTypes, id];

    if (exists) {
      const nextCounts = { ...prevCounts };
      delete nextCounts[id];
      selectionRef.current = { selectedTypes: nextTypes, counts: nextCounts };
      setSelectedTypes(nextTypes);
      setCounts(nextCounts);
      updateLivestockDetailsDraft({ selectedTypes: nextTypes, counts: nextCounts });
    } else {
      selectionRef.current = { selectedTypes: nextTypes, counts: prevCounts };
      setSelectedTypes(nextTypes);
      updateLivestockDetailsDraft({ selectedTypes: nextTypes });
    }
  };

  const handleStepCount = (id: LivestockTypeId, delta: number) => {
    hasLocalEditsRef.current = true;
    const prevCounts = selectionRef.current.counts;
    const current = prevCounts[id];
    const baseVal = typeof current === 'number' ? current : 0;
    const nextVal = Math.max(0, baseVal + delta);
    const nextCounts = { ...prevCounts, [id]: nextVal };

    selectionRef.current.counts = nextCounts;
    setCounts(nextCounts);
    updateLivestockDetailsDraft({ counts: nextCounts });
  };

  const handleChangeCountText = (id: LivestockTypeId, raw: string) => {
    hasLocalEditsRef.current = true;
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    const prevCounts = selectionRef.current.counts;

    if (digitsOnly === '') {
      const nextCounts = { ...prevCounts, [id]: null };
      selectionRef.current.counts = nextCounts;
      setCounts(nextCounts);
      updateLivestockDetailsDraft({ counts: nextCounts });
      return;
    }

    const parsed = parseInt(digitsOnly, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      const capped = Math.min(parsed, 99999);
      const nextCounts = { ...prevCounts, [id]: capped };
      selectionRef.current.counts = nextCounts;
      setCounts(nextCounts);
      updateLivestockDetailsDraft({ counts: nextCounts });
    }
  };

  const mapErrorText = (code?: AuthErrorCode): string => {
    if (code && code in t.auth.errors) {
      return t.auth.errors[code as keyof typeof t.auth.errors];
    }
    return isTamil
      ? 'தகவலைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
      : 'Could not sync onboarding status. Your draft is saved — please retry.';
  };

  const handleCompleteSetup = async () => {
    if (isSaving) return;

    if (!ownershipStatus) {
      setErrorMsg(
        isTamil
          ? 'தொடர கால்நடை வளர்ப்பு நிலையைத் தேர்ந்தெடுக்கவும் (அல்லது Skip & Finish அழுத்தவும்).'
          : 'Please select your livestock ownership status, or tap Skip & Finish.'
      );
      setCanRetry(false);
      return;
    }

    if (ownershipStatus !== 'no_livestock' && selectedTypes.length === 0) {
      setErrorMsg(
        isTamil
          ? 'குறைந்தது ஒரு கால்நடை வகையைத் தேர்ந்தெடுக்கவும்.'
          : 'Please select at least one livestock type.'
      );
      setCanRetry(false);
      return;
    }

    if (isEditFarmMode) {
      updateEditSection('livestockDetails', {
        ownershipStatus,
        selectedTypes,
        counts,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      updateAddFarmDraft((prev) => ({
        ...prev,
        livestockDetails: {
          ownershipStatus,
          selectedTypes,
          counts,
        },
      }));
      markAddFarmCompleted(6, 7);
      router.replace('/my-farms/review');
      return;
    }

    setErrorMsg(null);
    setCanRetry(false);
    setIsSaving(true);

    const res = await saveLivestockDetailsAndComplete({
      ownershipStatus,
      selectedTypes,
      counts,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      setCanRetry(true);
      return;
    }

    router.replace('/home');
  };

  const handleSkipAndFinish = async () => {
    if (isSaving) return;
    if (isEditFarmMode) {
      updateEditSection('livestockDetails', {
        ownershipStatus,
        selectedTypes,
        counts,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      markAddFarmSkipped(6, 7);
      router.replace('/my-farms/review');
      return;
    }
    setErrorMsg(null);
    setCanRetry(false);
    setIsSaving(true);
    const res = await skipLivestockDetailsAndComplete();
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      setCanRetry(true);
      return;
    }

    router.replace('/home');
  };

  const ownershipOptions: Array<{
    id: LivestockOwnershipStatus;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'currently_raising',
      label: isTamil ? 'தற்போது வளர்க்கிறேன்' : 'Yes, I do',
      icon: (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 12L9 17L20 6"
            stroke={PRIMARY_GREEN}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'planning_to_raise',
      label: isTamil ? 'வளர்க்கத் திட்டமிடுகிறேன்' : 'Planning to Raise',
      icon: (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M8 2V5M16 2V5M3 9H21M5 4H19C20.1 4 21 4.9 21 6V20C21 21.1 20.1 22 19 22H5C3.9 22 3 21.1 3 20V6C3 4.9 3.9 4 5 4Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'no_livestock',
      label: isTamil ? 'கால்நடைகள் இல்லை' : 'No Livestock',
      icon: (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9" stroke={PRIMARY_GREEN} strokeWidth={2} />
          <Path d="M6.5 6.5L17.5 17.5" stroke={PRIMARY_GREEN} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      ),
    },
  ];

  const showAnimalGrid =
    ownershipStatus === 'currently_raising' || ownershipStatus === 'planning_to_raise';
  const showCounts = ownershipStatus === 'currently_raising' && selectedTypes.length > 0;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 20) + 18,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Hero Section with Livestock Background */}
          <View style={styles.heroWrapper}>
            <Image
              source={HERO_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="right center"
              accessible={false}
            />
            {/* Localized horizontal white-to-transparent gradient behind text */}
            <LinearGradient
              colors={['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.72)', 'rgba(255,255,255,0.12)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            {/* Smooth bottom fade into pure white */}
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', '#FFFFFF']}
              locations={[0.45, 0.82, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            <View
              style={[
                styles.heroContent,
                isTablet && styles.containerTablet,
                { paddingTop: Math.max(insets.top, 14) + 6 },
              ]}
            >
              <View style={styles.topHeader}>
                <KrishiGuardBrand compact variant="dark" />
              </View>

              {!isEditFarmMode && (
                <OnboardingProgress
                  currentStep={isAddMode ? 6 : 8}
                  totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                  completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                  currentStepTitle={isTamil ? 'கால்நடை விவரங்கள்' : 'Livestock Details'}
                  isTamil={isTamil}
                  stepLabel={
                    isAddMode
                      ? isTamil
                        ? 'படி 6 / 7'
                        : 'Step 6 of 7'
                      : isTamil
                      ? 'படி 8 / 8'
                      : 'Step 8 of 8'
                  }
                />
              )}

              <View style={styles.headingWrap}>
                <Text
                  style={[styles.title, isTamil && styles.titleTamil]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {isTamil ? 'உங்கள் கால்நடைகளைப் பற்றி சொல்லுங்கள்' : 'Tell us about your livestock'}
                </Text>
                <Text
                  style={[styles.subtitle, isTamil && styles.tamilMedium]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {isTamil
                    ? 'உங்கள் பண்ணைக்கான கால்நடை பராமரிப்பு வழிகாட்டுதலைத் தனிப்பயனாக்க உதவுங்கள்.'
                    : 'Help us personalize livestock insights and care guidance for your farm.'}
                </Text>
              </View>

              {/* Farm Summary Card */}
              <View style={styles.farmCard}>
                <View style={styles.farmIconBadge}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 21C16 17.4 19 13.8 19 9.5C19 5.35786 15.866 2 12 2C8.13401 2 5 5.35786 5 9.5C5 13.8 8 17.4 12 21Z"
                      stroke={PRIMARY_GREEN}
                      strokeWidth={2}
                    />
                    <Circle cx="12" cy="9.5" r="2.5" stroke={PRIMARY_GREEN} strokeWidth={2} />
                  </Svg>
                </View>
                <View style={styles.farmTextWrap}>
                  <Text style={[styles.farmName, isTamil && styles.tamilBold]} numberOfLines={1}>
                    {farmSummary.name}
                  </Text>
                  <Text
                    style={[
                      styles.farmLocation,
                      !farmSummary.hasLocation && styles.farmLocationMissing,
                      isTamil && styles.tamilMedium,
                    ]}
                    numberOfLines={1}
                  >
                    {farmSummary.locationText}
                  </Text>
                </View>
                {farmSummary.hasFarm && (
                  <Pressable
                    onPress={() => router.push('/onboarding/farm-location')}
                    style={styles.farmEditBtn}
                    accessibilityRole="button"
                    accessibilityLabel={isTamil ? 'பண்ணையைத் திருத்து' : 'Edit farm'}
                  >
                    <Text style={[styles.farmEditText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'திருத்து' : 'Edit'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {/* Pure White Content Area */}
          <View style={[styles.bodyContent, isTablet && styles.containerTablet]}>
            {/* Section 1: Ownership Status */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'கால்நடைகளை வளர்க்கிறீர்களா?' : 'Do you raise livestock?'}
              </Text>

              <View
                style={[
                  styles.ownershipContainer,
                  useHorizontalOwnership ? styles.ownershipColumn : styles.ownershipRow,
                ]}
              >
                {ownershipOptions.map((opt) => {
                  const selected = ownershipStatus === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => handleSelectOwnership(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      style={[
                        styles.ownershipCard,
                        useHorizontalOwnership
                          ? styles.ownershipCardHorizontal
                          : styles.ownershipCardVertical,
                        selected ? styles.cardSelected : styles.cardIdle,
                      ]}
                    >
                      <View style={styles.ownershipIconWrap}>{opt.icon}</View>
                      <Text
                        style={[
                          styles.ownershipLabel,
                          useHorizontalOwnership && styles.ownershipLabelLeft,
                          isTamil && styles.tamilBold,
                          selected && styles.textSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <View
                        style={[
                          styles.radioCircle,
                          useHorizontalOwnership ? undefined : styles.radioTopRight,
                          selected && styles.radioSelected,
                        ]}
                      >
                        {selected && (
                          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                            <Path
                              d="M5 12.5L9.5 17L19 7.5"
                              stroke="#FFFFFF"
                              strokeWidth={3}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </Svg>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* No Livestock Confirmation */}
            {ownershipStatus === 'no_livestock' && (
              <View style={styles.noLivestockBanner}>
                <Text style={[styles.noLivestockText, isTamil && styles.tamilMedium]}>
                  {isTamil
                    ? 'சரி! கால்நடை விவரங்கள் தேவையில்லை. உங்கள் அமைப்பை இப்போது நிறைவு செய்யலாம்.'
                    : 'Got it! No livestock details needed. You can complete your setup now.'}
                </Text>
              </View>
            )}

            {/* Section 2: Livestock Type Selection */}
            {showAnimalGrid && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? 'உங்கள் கால்நடை வகைகளைத் தேர்ந்தெடுக்கவும்' : 'Select your livestock'}
                  </Text>
                  <View style={styles.multiBadge}>
                    <Text style={[styles.multiBadgeText, isTamil && styles.tamilMedium]}>
                      {isTamil ? 'பல தேர்வுகள்' : 'Multiple'}
                    </Text>
                  </View>
                </View>

                <View style={styles.animalGrid}>
                  {ANIMAL_CATALOG.map((animal) => {
                    const selected = selectedTypes.includes(animal.id);
                    const label = isTamil ? animal.ta : animal.en;
                    return (
                      <Pressable
                        key={animal.id}
                        onPress={() => handleToggleAnimal(animal.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={label}
                        style={[
                          styles.animalCard,
                          useThreeAnimalCols ? styles.animalCardThreeCol : styles.animalCardTwoCol,
                          selected ? styles.cardSelected : styles.cardIdle,
                        ]}
                      >
                        <View style={styles.animalImageWrap}>
                          {animal.image ? (
                            <Image
                              source={animal.image}
                              style={styles.animalImage}
                              contentFit="cover"
                              contentPosition="center"
                              accessible={false}
                            />
                          ) : (
                            <View style={styles.animalFallback}>
                              <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                                <Path
                                  d="M12 3C9 3 7 5.5 7 8.5C7 10.5 8 12 9 13L7 20H17L15 13C16 12 17 10.5 17 8.5C17 5.5 15 3 12 3Z"
                                  stroke={PRIMARY_GREEN}
                                  strokeWidth={1.8}
                                  strokeLinejoin="round"
                                />
                              </Svg>
                            </View>
                          )}
                          <View
                            style={[
                              styles.animalCheck,
                              selected ? styles.radioSelected : styles.animalCheckIdle,
                            ]}
                          >
                            {selected && (
                              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                                <Path
                                  d="M5 12.5L9.5 17L19 7.5"
                                  stroke="#FFFFFF"
                                  strokeWidth={3}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </Svg>
                            )}
                          </View>
                        </View>
                        <View
                          style={[
                            styles.animalCaption,
                            selected && styles.animalCaptionSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.animalName,
                              isTamil && styles.tamilBold,
                              selected && styles.textSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {label}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Selected Livestock Summary */}
                {selectedTypes.length > 0 && (
                  <View style={styles.summaryBar}>
                    <Text style={[styles.summaryCountText, isTamil && styles.tamilBold]}>
                      {isTamil
                        ? `${selectedTypes.length} கால்நடை வகைகள் தேர்ந்தெடுக்கப்பட்டுள்ளன`
                        : `${selectedTypes.length} livestock ${selectedTypes.length === 1 ? 'type' : 'types'} selected`}
                    </Text>
                    <View style={styles.chipRow}>
                      {selectedTypes.map((id) => {
                        const item = ANIMAL_CATALOG.find((a) => a.id === id);
                        if (!item) return null;
                        return (
                          <Pressable
                            key={id}
                            onPress={() => handleToggleAnimal(id)}
                            style={styles.chip}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${isTamil ? item.ta : item.en}`}
                          >
                            <Text style={[styles.chipText, isTamil && styles.tamilBold]}>
                              {isTamil ? item.ta : item.en} ×
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Section 3: Approximate Animal Counts */}
            {showCounts && (
              <View style={styles.sectionBlock}>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {isTamil
                    ? 'கால்நடைகளின் எண்ணிக்கை (விருப்பத் தேர்வு)'
                    : 'Approximate count (Optional)'}
                </Text>

                <View style={styles.countsList}>
                  {selectedTypes.map((id) => {
                    const item = ANIMAL_CATALOG.find((a) => a.id === id);
                    if (!item) return null;
                    const countVal = counts[id];
                    const displayVal =
                      typeof countVal === 'number' ? String(countVal) : '';

                    return (
                      <View key={id} style={styles.countRow}>
                        <View style={styles.countLeft}>
                          {item.image ? (
                            <Image
                              source={item.image}
                              style={styles.countThumb}
                              contentFit="cover"
                              accessible={false}
                            />
                          ) : (
                            <View style={[styles.countThumb, styles.countThumbFallback]}>
                              <Text style={styles.countThumbFallbackText}>🐔</Text>
                            </View>
                          )}
                          <Text style={[styles.countAnimalName, isTamil && styles.tamilBold]}>
                            {isTamil ? item.ta : item.en}
                          </Text>
                        </View>

                        <View style={styles.stepper}>
                          <Pressable
                            onPress={() => handleStepCount(id, -1)}
                            style={styles.stepBtn}
                            accessibilityRole="button"
                            accessibilityLabel={`Decrease ${item.en} count`}
                          >
                            <Text style={styles.stepBtnText}>−</Text>
                          </Pressable>
                          <TextInput
                            value={displayVal}
                            onChangeText={(text) => handleChangeCountText(id, text)}
                            keyboardType="number-pad"
                            placeholder="—"
                            placeholderTextColor={SECONDARY_TEXT}
                            style={styles.countInput}
                            maxLength={5}
                            accessibilityLabel={`${item.en} count`}
                          />
                          <Pressable
                            onPress={() => handleStepCount(id, 1)}
                            style={styles.stepBtn}
                            accessibilityRole="button"
                            accessibilityLabel={`Increase ${item.en} count`}
                          >
                            <Text style={styles.stepBtnText}>+</Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Error Banner with Retry */}
            {errorMsg && (
              <View style={styles.errorBanner}>
                <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                  {errorMsg}
                </Text>
                {canRetry && (
                  <Pressable onPress={handleCompleteSetup} style={styles.retryBtn}>
                    <Text style={[styles.retryBtnText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Navigation Actions */}
            <View style={styles.actionsWrap}>
              <Pressable
                onPress={handleCompleteSetup}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel={isTamil ? 'அமைப்பை நிறைவு செய்யவும்' : 'Complete Setup'}
                style={({ pressed }) => [
                  styles.completeBtn,
                  pressed && !isSaving && styles.pressed,
                  isSaving && styles.disabledBtn,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={[styles.completeBtnText, isTamil && styles.tamilBold]}>
                      {isTamil ? 'அமைப்பை நிறைவு செய்யவும்' : 'Complete Setup'}
                    </Text>
                    <View style={styles.arrowCircle}>
                      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M5 12H19M13 6L19 12L13 18"
                          stroke={PRIMARY_TEXT}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                  </>
                )}
              </Pressable>

              <View style={styles.secondaryRow}>
                <Pressable
                  onPress={() => {
                    if (router.canGoBack()) {
                      router.back();
                    } else {
                      router.replace('/onboarding/crop-preferences');
                    }
                  }}
                  disabled={isSaving}
                  style={({ pressed }) => [styles.backPill, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.backPillText, isTamil && styles.tamilMedium]}>
                    ← {t.common.back}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSkipAndFinish}
                  disabled={isSaving}
                  style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.skipText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'தவிர்த்து முடிக்கவும்' : 'Skip & Finish'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  flex: { flex: 1 },
  heroWrapper: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
  },
  heroContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 14,
    gap: 12,
  },
  bodyContent: {
    backgroundColor: PAGE_BG,
    paddingHorizontal: spacing.lg,
    paddingTop: 8,
    gap: 20,
  },
  containerTablet: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headingWrap: {
    gap: 6,
  },
  title: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 28,
    lineHeight: 34,
    color: PRIMARY_TEXT,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 22,
    lineHeight: 30,
  },
  subtitle: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: SECONDARY_TEXT,
  },
  farmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    padding: 12,
    gap: 10,
  },
  farmIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmTextWrap: { flex: 1, gap: 2 },
  farmName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    color: PRIMARY_TEXT,
  },
  farmLocation: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: SECONDARY_TEXT,
  },
  farmLocationMissing: { color: PRIMARY_GREEN },
  farmEditBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmEditText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    color: PRIMARY_GREEN,
  },
  sectionBlock: { gap: 12 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 20,
    lineHeight: 26,
    color: PRIMARY_TEXT,
    flexShrink: 1,
  },
  multiBadge: {
    backgroundColor: SELECTED_SURFACE,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  multiBadgeText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    color: PRIMARY_GREEN,
  },
  ownershipContainer: { gap: 10 },
  ownershipRow: { flexDirection: 'row' },
  ownershipColumn: { flexDirection: 'column' },
  ownershipCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    position: 'relative',
  },
  ownershipCardVertical: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 98,
    gap: 8,
  },
  ownershipCardHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    gap: 12,
    paddingHorizontal: 14,
  },
  cardIdle: {
    backgroundColor: PAGE_BG,
    borderColor: NEUTRAL_BORDER,
  },
  cardSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
  },
  ownershipIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownershipLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    color: PRIMARY_TEXT,
    textAlign: 'center',
  },
  ownershipLabelLeft: {
    flex: 1,
    textAlign: 'left',
  },
  textSelected: { color: PRIMARY_GREEN },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: NEUTRAL_BORDER,
    backgroundColor: PAGE_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioTopRight: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  radioSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
    borderWidth: 0,
  },
  noLivestockBanner: {
    backgroundColor: SELECTED_SURFACE,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    padding: 14,
  },
  noLivestockText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: PRIMARY_GREEN,
  },
  animalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  animalCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  animalCardTwoCol: { width: '48.3%' },
  animalCardThreeCol: { width: '31.8%' },
  animalImageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#EFF4EB',
    position: 'relative',
  },
  animalImage: {
    width: '100%',
    height: '100%',
  },
  animalFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SELECTED_SURFACE,
  },
  animalCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animalCheckIdle: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1.5,
    borderColor: NEUTRAL_BORDER,
  },
  animalCaption: {
    backgroundColor: PAGE_BG,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  animalCaptionSelected: {
    backgroundColor: SELECTED_SURFACE,
  },
  animalName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    color: PRIMARY_TEXT,
  },
  summaryBar: {
    backgroundColor: SELECTED_SURFACE,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    padding: 12,
    gap: 8,
  },
  summaryCountText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13.5,
    color: PRIMARY_GREEN,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: PAGE_BG,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    color: PRIMARY_TEXT,
  },
  countsList: { gap: 10 },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PAGE_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    padding: 10,
    minHeight: 58,
  },
  countLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  countThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  countThumbFallback: {
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countThumbFallbackText: { fontSize: 18 },
  countAnimalName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    color: PRIMARY_TEXT,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 18,
    color: PRIMARY_GREEN,
  },
  countInput: {
    minWidth: 48,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: NEUTRAL_BORDER,
    textAlign: 'center',
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    color: PRIMARY_TEXT,
    paddingHorizontal: 6,
  },
  errorBanner: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  errorText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13.5,
    color: '#B42318',
  },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#B42318',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  retryBtnText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  actionsWrap: { gap: 12, marginTop: 4 },
  completeBtn: {
    width: '100%',
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: PRIMARY_GREEN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    position: 'relative',
  },
  completeBtnText: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  arrowCircle: {
    position: 'absolute',
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: LIME_ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backPill: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1.25,
    borderColor: NEUTRAL_BORDER,
    backgroundColor: PAGE_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPillText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    color: PRIMARY_GREEN,
  },
  skipBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    color: PRIMARY_GREEN,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.84 },
  disabledBtn: { opacity: 0.65 },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilMedium: { fontFamily: fontFamilies.tamilMedium },
});
