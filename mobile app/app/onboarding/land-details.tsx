import React, { useEffect, useMemo, useState } from 'react';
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
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { OnboardingProgress } from '../../components/onboarding/OnboardingProgress';
import { LandOwnershipCard } from '../../components/onboarding/LandOwnershipCard';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import {
  convertLandArea,
  formatConvertedArea,
  getAreaEquivalents,
  parseLandAreaInput,
  type LandAreaUnit,
} from '../../services/location/landAreaService';
import { colors } from '../../theme/colors';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  isValidLandOwnershipId,
  TOTAL_ONBOARDING_STEPS,
  type LandOwnershipId,
} from '../../types/onboarding';
import type { FarmRecord } from '../../types/location';
import type { AuthErrorCode } from '../../types';

const LIGHT_CARD_SURFACE = 'rgba(255, 255, 255, 0.90)';
const SELECTED_SURFACE = '#EDF6E5';
const PRIMARY_TEXT = '#142A10';
const SECONDARY_TEXT = '#52634D';
const CARD_BORDER = '#D8E4D2';
const PRIMARY_GREEN = '#164521';
const LIME_ACCENT = '#A3D95C';

const FULL_BG = require('../../assets/images/onboarding/land-details/land-details-background.webp');
const OWN_IMG = require('../../assets/images/onboarding/land-details/own-land.webp');
const LEASED_IMG = require('../../assets/images/onboarding/land-details/leased-land.webp');
const OWN_LEASED_IMG = require('../../assets/images/onboarding/land-details/own-and-leased.webp');
const PLANNING_IMG = require('../../assets/images/onboarding/land-details/planning-to-farm.webp');

export default function LandDetailsScreen() {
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
    updateLandDetailsDraft,
    saveLandDetailsAndContinue,
    skipLandDetailsAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const [serverFarm, setServerFarm] = useState<FarmRecord | null>(null);
  const [areaInput, setAreaInput] = useState(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.landDetails.areaInput ?? ''
      : isAddMode
      ? addFarmDraft?.landDetails.areaInput ?? ''
      : draft?.landDetails?.areaInput ?? ''
  );
  const [areaUnit, setAreaUnit] = useState<LandAreaUnit>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.landDetails.areaUnit ?? 'acres'
      : isAddMode
      ? addFarmDraft?.landDetails.areaUnit ?? 'acres'
      : draft?.landDetails?.areaUnit ?? 'acres'
  );
  const [ownership, setOwnership] = useState<LandOwnershipId | null>(() => {
    const saved = isEditFarmMode
      ? editFarmDraft?.editable.landDetails.ownership
      : isAddMode
      ? addFarmDraft?.landDetails.ownership
      : draft?.landDetails?.ownership;
    return isValidLandOwnershipId(saved) ? saved : null;
  });
  const [areaFocused, setAreaFocused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  // Fetch saved farm details by onboarding activeFarmId (without hardcoding)
  useEffect(() => {
    const targetId = activeFarmId || draft?.farmLocation?.farmId;
    if (!session || !targetId) return;
    let active = true;
    getUserFarmById(session, targetId).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const farm = res.data;
      setServerFarm(farm);
      if (!draft?.landDetails?.areaInput && typeof farm.area === 'number' && farm.area > 0) {
        setAreaInput(String(farm.area));
        if (farm.areaUnit === 'acres' || farm.areaUnit === 'cents' || farm.areaUnit === 'hectares') {
          setAreaUnit(farm.areaUnit);
        }
      }
      if (!draft?.landDetails?.ownership && isValidLandOwnershipId(farm.landOwnership)) {
        setOwnership(farm.landOwnership);
      }
    });
    return () => {
      active = false;
    };
  }, [session, activeFarmId, draft?.farmLocation?.farmId, draft?.landDetails?.areaInput, draft?.landDetails?.ownership]);

  const parsedArea = useMemo(() => parseLandAreaInput(areaInput), [areaInput]);
  const equivalents = useMemo(
    () => (parsedArea !== null ? getAreaEquivalents(parsedArea, areaUnit) : null),
    [parsedArea, areaUnit]
  );

  const isTablet = width >= 680;
  const isVeryNarrow = width < 340 && isTamil;

  const farmSummary = useMemo(() => {
    if (serverFarm) {
      const parts = [serverFarm.district, serverFarm.taluk, serverFarm.village].filter(Boolean);
      return {
        hasLocation: true,
        name: serverFarm.name,
        locationText: parts.join(', ') || (serverFarm.latitude ? `${serverFarm.latitude.toFixed(4)}, ${serverFarm.longitude?.toFixed(4)}` : ''),
      };
    }
    const loc = draft?.farmLocation?.selectedLocation;
    if (loc) {
      return {
        hasLocation: true,
        name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
        locationText: loc.displayLabel,
      };
    }
    return {
      hasLocation: false,
      name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
      locationText: t.onboarding.locationNotAddedYet,
    };
  }, [serverFarm, draft?.farmLocation, t]);

  const handleAreaChange = (raw: string) => {
    // Allow digits and at most one decimal point
    const sanitized = raw.replace(/[^0-9.]/g, '');
    const dotParts = sanitized.split('.');
    const normalized =
      dotParts.length > 2 ? `${dotParts[0]}.${dotParts.slice(1).join('')}` : sanitized;
    setAreaInput(normalized);
    setErrorMsg(null);
    updateLandDetailsDraft({ areaInput: normalized });
  };

  const handleUnitChange = (nextUnit: LandAreaUnit) => {
    if (nextUnit === areaUnit) return;
    let nextInput = areaInput;
    if (parsedArea !== null) {
      const converted = convertLandArea(parsedArea, areaUnit, nextUnit);
      nextInput =
        nextUnit === 'cents' ? String(Math.round(converted * 100) / 100) : converted.toFixed(2);
    }
    setAreaUnit(nextUnit);
    setAreaInput(nextInput);
    setErrorMsg(null);
    updateLandDetailsDraft({ areaUnit: nextUnit, areaInput: nextInput });
  };

  const handleSelectOwnership = (id: LandOwnershipId) => {
    setOwnership(id);
    setErrorMsg(null);
    updateLandDetailsDraft({ ownership: id });
  };

  const mapErrorText = (code?: AuthErrorCode): string => {
    if (code && code in t.auth.errors) {
      return t.auth.errors[code as keyof typeof t.auth.errors];
    }
    return t.auth.errors.server_error;
  };

  const handleContinue = async () => {
    if (isSaving) return;
    const hasRawText = areaInput.trim().length > 0;
    if (hasRawText && parsedArea === null) {
      setErrorMsg(t.onboarding.landDetailsInvalidAreaError);
      return;
    }

    const isPlanning = ownership === 'planning_to_farm';
    if (!ownership && parsedArea === null) {
      setErrorMsg(t.onboarding.landDetailsValidationError);
      return;
    }
    if (!isPlanning && parsedArea === null && !ownership) {
      setErrorMsg(t.onboarding.landDetailsValidationError);
      return;
    }

    if (isEditFarmMode) {
      updateEditSection('landDetails', {
        areaInput,
        areaUnit,
        ownership,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      updateAddFarmDraft((prev) => ({
        ...prev,
        landDetails: {
          areaInput,
          areaUnit,
          ownership,
        },
      }));
      markAddFarmCompleted(2, 3);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/farming-preferences?mode=add');
      }
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    const res = await saveLandDetailsAndContinue({
      areaInput,
      areaUnit,
      ownership,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      return;
    }

    router.push('/onboarding/farming-preferences');
  };

  const handleSkip = async () => {
    if (isSaving) return;
    if (isEditFarmMode) {
      updateEditSection('landDetails', {
        areaInput,
        areaUnit,
        ownership,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      markAddFarmSkipped(2, 3);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/farming-preferences?mode=add');
      }
      return;
    }
    setIsSaving(true);
    await skipLandDetailsAndContinue();
    setIsSaving(false);
    router.push('/onboarding/farming-preferences');
  };

  const ownershipOptions: Array<{
    id: LandOwnershipId;
    title: string;
    image: typeof OWN_IMG;
    icon: React.ReactNode;
  }> = [
    {
      id: 'own_land',
      title: t.onboarding.ownershipOwn,
      image: OWN_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 2L4 7V12C4 16.97 7.41 21.5 12 22.9C16.59 21.5 20 16.97 20 12V7L12 2Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
          />
        </Svg>
      ),
    },
    {
      id: 'leased_land',
      title: t.onboarding.ownershipLeased,
      image: LEASED_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M14 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V8L14 2Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
          />
        </Svg>
      ),
    },
    {
      id: 'own_and_leased',
      title: t.onboarding.ownershipOwnAndLeased,
      image: OWN_LEASED_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3L3 8L12 13L21 8L12 3ZM3 13L12 18L21 13"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'planning_to_farm',
      title: t.onboarding.ownershipPlanning,
      image: PLANNING_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20V11M12 11C12 7.5 14.5 5 18 5C18 8.5 15.5 11 12 11ZM12 13C12 10 9.5 7.5 6 7.5C6 10.5 8.5 13 12 13Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
  ];

  const cardWidthStyle = isTablet
    ? { width: '23.8%' as const }
    : isVeryNarrow
      ? { width: '100%' as const }
      : { width: '48.5%' as const };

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
            paddingBottom: Math.max(insets.bottom, 20) + 14,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Hero Banner */}
          <View style={[styles.heroBanner, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
            <Image
              source={FULL_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="center"
              accessible={false}
            />
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.82)', 'rgba(255, 255, 255, 0.08)', '#FFFFFF']}
              locations={[0, 0.55, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={[styles.heroInner, isTablet && styles.containerTablet]}>
              <View style={styles.topHeader}>
                <KrishiGuardBrand compact variant="dark" />
                <View style={styles.stepPill}>
                  <Text style={[styles.stepPillText, isTamil && styles.tamilMedium]}>
                    {isTamil ? 'படி 4 / 8' : 'Step 4 of 8'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.container, styles.bodyPad, isTablet && styles.containerTablet]}>
            <View style={styles.progressSurface}>
              {!isEditFarmMode && (
                <OnboardingProgress
                  currentStep={isAddMode ? 2 : 4}
                  totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                  completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                  currentStepTitle={isTamil ? 'நில விவரங்கள்' : 'Land Details'}
                  isTamil={isTamil}
                  stepLabel={
                    isAddMode
                      ? isTamil
                        ? 'படி 2 / 7'
                        : 'Step 2 of 7'
                      : isTamil
                      ? 'படி 4 / 8'
                      : 'Step 4 of 8'
                  }
                />
              )}
            </View>

            {/* Heading */}
            <View style={styles.headingWrap}>
              <Text style={[styles.eyebrow, isTamil && styles.tamilBold]}>
                {t.onboarding.landDetailsEyebrow}
              </Text>
              <Text
                style={[styles.title, isTamil && styles.titleTamil]}
                allowFontScaling
                maxFontSizeMultiplier={1.25}
              >
                {t.onboarding.landDetailsTitle}
              </Text>
            </View>

            {/* Selected Farm Summary Card */}
            <View style={styles.glassCard}>
              <View style={styles.farmSummaryRow}>
                <View style={styles.farmIconBadge}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 21C16 17.4 19 13.8 19 9.5C19 5.35786 15.866 2 12 2C8.13401 2 5 5.35786 5 9.5C5 13.8 8 17.4 12 21Z"
                      stroke={PRIMARY_GREEN}
                      strokeWidth={2}
                    />
                    <Path
                      d="M12 12C13.3807 12 14.5 10.8807 14.5 9.5C14.5 8.11929 13.3807 7 12 7C10.6193 7 9.5 8.11929 9.5 9.5C9.5 10.8807 10.6193 12 12 12Z"
                      stroke={PRIMARY_GREEN}
                      strokeWidth={2}
                    />
                  </Svg>
                </View>

                <View style={styles.farmSummaryText}>
                  <Text style={[styles.farmSummaryLabel, isTamil && styles.tamilMedium]}>
                    {farmSummary.name}
                  </Text>
                  <Text
                    style={[
                      styles.farmSummaryLocation,
                      !farmSummary.hasLocation && styles.farmSummaryMissing,
                      isTamil && styles.tamilMedium,
                    ]}
                    numberOfLines={2}
                  >
                    {farmSummary.locationText}
                  </Text>
                </View>

                <Pressable
                  onPress={() => router.push('/onboarding/farm-location')}
                  style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.editBtnText, isTamil && styles.tamilBold]}>
                    {t.onboarding.editLocationShort}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Total Land Area Card */}
            <View style={styles.glassCard}>
              <Text style={[styles.sectionLabel, isTamil && styles.tamilBold]}>
                {t.onboarding.totalLandAreaLabel}
              </Text>

              <View style={styles.areaInputRow}>
                <View
                  style={[
                    styles.areaInputWrap,
                    areaFocused && styles.areaInputWrapFocused,
                  ]}
                >
                  <TextInput
                    value={areaInput}
                    onChangeText={handleAreaChange}
                    onFocus={() => setAreaFocused(true)}
                    onBlur={() => setAreaFocused(false)}
                    placeholder={t.onboarding.areaPlaceholder}
                    placeholderTextColor={SECONDARY_TEXT}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    style={styles.areaTextInput}
                    accessibilityLabel={t.onboarding.totalLandAreaLabel}
                  />
                </View>

                <View style={styles.unitPillsRow}>
                  {(
                    [
                      { id: 'acres', label: t.onboarding.unitAcres },
                      { id: 'cents', label: t.onboarding.unitCents },
                      { id: 'hectares', label: t.onboarding.unitHectares },
                    ] as const
                  ).map((u) => {
                    const active = areaUnit === u.id;
                    return (
                      <Pressable
                        key={u.id}
                        onPress={() => handleUnitChange(u.id)}
                        style={[styles.unitPill, active && styles.unitPillActive]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text
                          style={[
                            styles.unitPillText,
                            active && styles.unitPillTextActive,
                            isTamil && styles.tamilMedium,
                          ]}
                        >
                          {u.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Live Area Equivalents */}
              {equivalents && (
                <View style={styles.equivBox}>
                  <Text style={[styles.equivHeader, isTamil && styles.tamilMedium]}>
                    {t.onboarding.areaEquivalentLabel}
                  </Text>
                  <View style={styles.equivGrid}>
                    <View style={styles.equivItem}>
                      <Text style={styles.equivVal}>
                        {formatConvertedArea(equivalents.acres, 2)}
                      </Text>
                      <Text style={[styles.equivUnit, isTamil && styles.tamilMedium]}>
                        {t.onboarding.unitAcres}
                      </Text>
                    </View>
                    <View style={styles.equivDivider} />
                    <View style={styles.equivItem}>
                      <Text style={styles.equivVal}>
                        {formatConvertedArea(equivalents.cents, 2)}
                      </Text>
                      <Text style={[styles.equivUnit, isTamil && styles.tamilMedium]}>
                        {t.onboarding.unitCents}
                      </Text>
                    </View>
                    <View style={styles.equivDivider} />
                    <View style={styles.equivItem}>
                      <Text style={styles.equivVal}>
                        {formatConvertedArea(equivalents.hectares, 3)}
                      </Text>
                      <Text style={[styles.equivUnit, isTamil && styles.tamilMedium]}>
                        {t.onboarding.unitHectares}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Land Ownership Cards */}
            <View style={styles.ownershipHeaderCard}>
              <Text style={[styles.sectionLabel, isTamil && styles.tamilBold]}>
                {t.onboarding.landOwnershipLabel}
              </Text>
              <Text style={[styles.ownershipHint, isTamil && styles.tamilMedium]}>
                {t.onboarding.landOwnershipHint}
              </Text>
            </View>

            <View style={styles.ownershipGrid}>
              {ownershipOptions.map((opt) => (
                <LandOwnershipCard
                  key={opt.id}
                  title={opt.title}
                  image={opt.image}
                  icon={opt.icon}
                  selected={ownership === opt.id}
                  isTamil={isTamil}
                  onPress={() => handleSelectOwnership(opt.id)}
                  style={cardWidthStyle}
                />
              ))}
            </View>

            {/* Error Banner */}
            {errorMsg && (
              <View style={styles.errorBanner}>
                <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                  {errorMsg}
                </Text>
              </View>
            )}

            {/* Primary Continue + Secondary Back / Skip Actions */}
            <View style={styles.actionsWrap}>
              <Pressable
                onPress={handleContinue}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel={t.common.continue}
                style={({ pressed }) => [
                  styles.continueBtn,
                  pressed && !isSaving && styles.pressed,
                  isSaving && styles.disabledBtn,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={[styles.continueText, isTamil && styles.tamilBold]}>
                      {t.common.continue}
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
                      router.replace('/onboarding/farm-location');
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
                  onPress={handleSkip}
                  disabled={isSaving}
                  style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.skipText, isTamil && styles.tamilMedium]}>
                    {t.onboarding.skipAndAddLater}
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
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
  },
  heroBanner: {
    width: '100%',
    minHeight: 170,
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: spacing.lg,
    paddingBottom: 24,
  },
  heroInner: {
    width: '100%',
  },
  bodyPad: {
    paddingHorizontal: spacing.lg,
    backgroundColor: '#FFFFFF',
  },
  container: {
    width: '100%',
    gap: 14,
  },
  containerTablet: {
    maxWidth: 720,
    alignSelf: 'center',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: LIGHT_CARD_SURFACE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  stepPillText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
    color: PRIMARY_GREEN,
  },
  progressSurface: {
    backgroundColor: LIGHT_CARD_SURFACE,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headingWrap: {
    gap: 4,
    marginTop: 2,
    paddingHorizontal: 2,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11.5,
    letterSpacing: 1.4,
    color: PRIMARY_GREEN,
  },
  title: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 26,
    lineHeight: 33,
    color: PRIMARY_TEXT,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 21,
    lineHeight: 30,
  },
  glassCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 14,
    gap: 10,
  },
  farmSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  farmIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmSummaryText: {
    flex: 1,
    gap: 2,
  },
  farmSummaryLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15.5,
    color: PRIMARY_TEXT,
  },
  farmSummaryLocation: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: SECONDARY_TEXT,
  },
  farmSummaryMissing: {
    color: PRIMARY_GREEN,
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: radii.md,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    justifyContent: 'center',
  },
  editBtnText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
    color: PRIMARY_GREEN,
  },
  sectionLabel: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: 15.5,
    color: PRIMARY_TEXT,
  },
  areaInputRow: {
    gap: 10,
  },
  areaInputWrap: {
    minHeight: 54,
    borderRadius: radii.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  areaInputWrapFocused: {
    borderColor: PRIMARY_GREEN,
  },
  areaTextInput: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 22,
    color: PRIMARY_TEXT,
    paddingVertical: 6,
  },
  unitPillsRow: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: SELECTED_SURFACE,
    borderRadius: radii.md,
    padding: 4,
  },
  unitPill: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  unitPillActive: {
    backgroundColor: PRIMARY_GREEN,
  },
  unitPillText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    color: PRIMARY_TEXT,
  },
  unitPillTextActive: {
    color: '#FFFFFF',
  },
  equivBox: {
    backgroundColor: SELECTED_SURFACE,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 10,
    gap: 6,
  },
  equivHeader: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    color: SECONDARY_TEXT,
  },
  equivGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  equivItem: {
    flex: 1,
    alignItems: 'center',
  },
  equivVal: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 16,
    color: PRIMARY_GREEN,
  },
  equivUnit: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 11.5,
    color: SECONDARY_TEXT,
  },
  equivDivider: {
    width: 1,
    height: 26,
    backgroundColor: CARD_BORDER,
  },
  ownershipHeaderCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  ownershipHint: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: SECONDARY_TEXT,
  },
  ownershipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  errorBanner: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.md,
    padding: 10,
  },
  errorText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: '#B42318',
  },
  actionsWrap: {
    marginTop: 4,
    gap: 12,
  },
  continueBtn: {
    width: '100%',
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: PRIMARY_GREEN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    position: 'relative',
    shadowColor: PRIMARY_TEXT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  continueText: {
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
    borderColor: CARD_BORDER,
    backgroundColor: LIGHT_CARD_SURFACE,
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
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    color: PRIMARY_GREEN,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.82,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  tamilBold: {
    fontFamily: fontFamilies.tamilBold,
  },
  tamilMedium: {
    fontFamily: fontFamilies.tamilMedium,
  },
});
