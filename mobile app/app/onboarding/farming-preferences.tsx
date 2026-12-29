import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { FarmingPreferenceCard } from '../../components/onboarding/FarmingPreferenceCard';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  toggleCultivationPatternSelection,
  TOTAL_ONBOARDING_STEPS,
  type CultivationPatternId,
  type FarmingMethodId,
} from '../../types/onboarding';
import type { FarmRecord } from '../../types/location';
import type { AuthErrorCode } from '../../types';

const CARD_SURFACE = 'rgba(255, 255, 255, 0.92)';
const SELECTED_SURFACE = '#EDF6E5';
const PRIMARY_TEXT = '#142A10';
const SECONDARY_TEXT = '#52634D';
const CARD_BORDER = '#D8E4D2';
const PRIMARY_GREEN = '#164521';
const LIME_ACCENT = '#A3D95C';

const FULL_BG = require('../../assets/images/onboarding/farming-preferences/farming-preferences-background.webp');
const ORGANIC_IMG = require('../../assets/images/onboarding/farming-preferences/organic-farming.webp');
const NATURAL_IMG = require('../../assets/images/onboarding/farming-preferences/natural-farming.webp');
const CONVENTIONAL_IMG = require('../../assets/images/onboarding/farming-preferences/conventional-farming.webp');
const INTEGRATED_IMG = require('../../assets/images/onboarding/farming-preferences/integrated-farming.webp');
const SINGLE_IMG = require('../../assets/images/onboarding/farming-preferences/single-crop.webp');
const MULTIPLE_IMG = require('../../assets/images/onboarding/farming-preferences/multiple-crop-plots.webp');
const INTERCROP_IMG = require('../../assets/images/onboarding/farming-preferences/intercropping.webp');
const MIXED_IMG = require('../../assets/images/onboarding/farming-preferences/mixed-cropping.webp');

export default function FarmingPreferencesScreen() {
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
    updateFarmingPreferencesDraft,
    saveFarmingPreferencesAndContinue,
    skipFarmingPreferencesAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const [serverFarm, setServerFarm] = useState<FarmRecord | null>(null);
  const [farmingMethod, setFarmingMethod] = useState<FarmingMethodId | null>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.farmingPreferences.farmingMethod ?? null
      : isAddMode
      ? addFarmDraft?.farmingPreferences.farmingMethod ?? null
      : draft?.farmingPreferences?.farmingMethod ?? null
  );
  const [cultivationPatterns, setCultivationPatterns] = useState<CultivationPatternId[]>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.farmingPreferences.cultivationPatterns ?? []
      : isAddMode
      ? addFarmDraft?.farmingPreferences.cultivationPatterns ?? []
      : draft?.farmingPreferences?.cultivationPatterns ?? []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      const farm = res.data;
      setServerFarm(farm);
      if (!draft?.farmingPreferences?.farmingMethod && farm.farmingPreferences?.farmingMethod) {
        setFarmingMethod(farm.farmingPreferences.farmingMethod);
      }
      if (
        (!draft?.farmingPreferences?.cultivationPatterns ||
          draft.farmingPreferences.cultivationPatterns.length === 0) &&
        Array.isArray(farm.farmingPreferences?.cultivationPatterns) &&
        farm.farmingPreferences.cultivationPatterns.length > 0
      ) {
        setCultivationPatterns(farm.farmingPreferences.cultivationPatterns);
      }
    });
    return () => {
      active = false;
    };
  }, [session, activeFarmId, draft?.farmLocation?.farmId, draft?.farmingPreferences]);

  const isTablet = width >= 680;
  const isVeryNarrow = width < 340 && isTamil;
  const cardWidthStyle = isTablet
    ? { width: '23.8%' as const }
    : isVeryNarrow
      ? { width: '100%' as const }
      : { width: '48.5%' as const };

  // Never show raw lat/lng as primary location label
  const farmSummary = useMemo(() => {
    if (serverFarm) {
      const parts = [serverFarm.village, serverFarm.district].filter(Boolean);
      const hasCoords =
        typeof serverFarm.latitude === 'number' &&
        typeof serverFarm.longitude === 'number' &&
        !(serverFarm.latitude === 0 && serverFarm.longitude === 0);
      return {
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
        hasLocation: true,
        name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
        locationText:
          adminParts.length > 0 ? adminParts.join(', ') : t.onboarding.locationAddedStatus,
      };
    }

    return {
      hasLocation: false,
      name: draft?.farmLocation?.farmName?.trim() || t.onboarding.selectedFarmLabel,
      locationText: t.onboarding.locationNotAddedYet,
    };
  }, [serverFarm, draft?.farmLocation, t]);

  const handleSelectMethod = (method: FarmingMethodId) => {
    setFarmingMethod(method);
    setErrorMsg(null);
    updateFarmingPreferencesDraft({ farmingMethod: method });
  };

  const handleTogglePattern = (pattern: CultivationPatternId) => {
    const next = toggleCultivationPatternSelection(cultivationPatterns, pattern);
    setCultivationPatterns(next);
    setErrorMsg(null);
    updateFarmingPreferencesDraft({ cultivationPatterns: next });
  };

  const mapErrorText = (code?: AuthErrorCode): string => {
    if (code && code in t.auth.errors) {
      return t.auth.errors[code as keyof typeof t.auth.errors];
    }
    return t.auth.errors.server_error;
  };

  const handleContinue = async () => {
    if (isSaving) return;
    if (!farmingMethod || cultivationPatterns.length === 0) {
      setErrorMsg(t.onboarding.fpValidationError);
      return;
    }

    if (isEditFarmMode) {
      updateEditSection('farmingPreferences', {
        farmingMethod,
        cultivationPatterns,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      updateAddFarmDraft((prev) => ({
        ...prev,
        farmingPreferences: {
          farmingMethod,
          cultivationPatterns,
        },
      }));
      markAddFarmCompleted(3, 4);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/water-resources?mode=add');
      }
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    const res = await saveFarmingPreferencesAndContinue({
      farmingMethod,
      cultivationPatterns,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      return;
    }

    router.push('/onboarding/water-resources');
  };

  const handleSkip = async () => {
    if (isSaving) return;
    if (isEditFarmMode) {
      updateEditSection('farmingPreferences', {
        farmingMethod,
        cultivationPatterns,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      markAddFarmSkipped(3, 4);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/water-resources?mode=add');
      }
      return;
    }
    setIsSaving(true);
    await skipFarmingPreferencesAndContinue();
    setIsSaving(false);
    router.push('/onboarding/water-resources');
  };

  const methodOptions: Array<{
    id: Exclude<FarmingMethodId, 'undecided'>;
    title: string;
    image: typeof ORGANIC_IMG;
    icon: React.ReactNode;
  }> = [
    {
      id: 'organic',
      title: t.onboarding.fpMethodOrganic,
      image: ORGANIC_IMG,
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
    {
      id: 'natural',
      title: t.onboarding.fpMethodNatural,
      image: NATURAL_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3C7 8 5 12 5 15.5C5 19.09 8.13 22 12 22C15.87 22 19 19.09 19 15.5C19 12 17 8 12 3Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
          />
        </Svg>
      ),
    },
    {
      id: 'conventional',
      title: t.onboarding.fpMethodConventional,
      image: CONVENTIONAL_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6 7H18L19 20H5L6 7ZM9 7V5C9 3.9 9.9 3 11 3H13C14.1 3 15 3.9 15 5V7"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'integrated',
      title: t.onboarding.fpMethodIntegrated,
      image: INTEGRATED_IMG,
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
  ];

  const patternOptions: Array<{
    id: Exclude<CultivationPatternId, 'undecided'>;
    title: string;
    image: typeof SINGLE_IMG;
    icon: React.ReactNode;
  }> = [
    {
      id: 'single_crop',
      title: t.onboarding.fpPatternSingle,
      image: SINGLE_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20V8M12 8C12 5.5 14 4 17 4C17 6.5 15 8 12 8Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'multiple_crop_plots',
      title: t.onboarding.fpPatternMultiple,
      image: MULTIPLE_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 4H10V10H4V4ZM14 4H20V10H14V4ZM4 14H10V20H4V14ZM14 14H20V20H14V14Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'intercropping',
      title: t.onboarding.fpPatternIntercropping,
      image: INTERCROP_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 20V6M12 20V10M19 20V6"
            stroke={PRIMARY_GREEN}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'mixed_cropping',
      title: t.onboarding.fpPatternMixed,
      image: MIXED_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 20V12M17 20V12M12 20V7M7 12C5 12 4 10.5 4 8.5C6 8.5 7 10 7 12ZM17 12C19 12 20 10.5 20 8.5C18 8.5 17 10 17 12Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
  ];

  const isMethodUndecided = farmingMethod === 'undecided';
  const isPatternUndecided = cultivationPatterns.includes('undecided');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 20) + 14,
        }}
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
            </View>
          </View>
        </View>

        <View style={[styles.container, styles.bodyPad, isTablet && styles.containerTablet]}>
          <View style={styles.progressSurface}>
            {!isEditFarmMode && (
              <OnboardingProgress
                currentStep={isAddMode ? 3 : 5}
                totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                currentStepTitle={isTamil ? 'விவசாய விருப்பங்கள்' : 'Farming Preferences'}
                isTamil={isTamil}
                stepLabel={
                  isAddMode
                    ? isTamil
                      ? 'படி 3 / 7'
                      : 'Step 3 of 7'
                    : isTamil
                    ? 'படி 5 / 8'
                    : 'Step 5 of 8'
                }
              />
            )}
          </View>

          {/* Screen Heading */}
          <View style={styles.headingWrap}>
            <Text style={[styles.eyebrow, isTamil && styles.tamilBold]}>
              {t.onboarding.fpEyebrow}
            </Text>
            <Text
              style={[styles.title, isTamil && styles.titleTamil]}
              allowFontScaling
              maxFontSizeMultiplier={1.25}
            >
              {t.onboarding.fpTitle}
            </Text>
          </View>

          {/* Section A — Farming Method */}
          <View style={styles.sectionHeaderCard}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {t.onboarding.fpMethodTitle}
            </Text>
            <Text style={[styles.sectionSub, isTamil && styles.tamilMedium]}>
              {t.onboarding.fpMethodSubtitle}
            </Text>
          </View>

          <View style={styles.grid}>
            {methodOptions.map((opt) => (
              <FarmingPreferenceCard
                key={opt.id}
                title={opt.title}
                image={opt.image}
                icon={opt.icon}
                selected={farmingMethod === opt.id}
                selectionMode="radio"
                isTamil={isTamil}
                onPress={() => handleSelectMethod(opt.id)}
                style={cardWidthStyle}
              />
            ))}
          </View>

          <Pressable
            onPress={() => handleSelectMethod('undecided')}
            accessibilityRole="radio"
            accessibilityState={{ checked: isMethodUndecided }}
            style={[
              styles.undecidedRow,
              isMethodUndecided && styles.undecidedRowSelected,
            ]}
          >
            <Text style={[styles.undecidedText, isTamil && styles.tamilBold]}>
              {t.onboarding.fpNotDecidedYet}
            </Text>
            <View
              style={[
                styles.undecidedCircle,
                isMethodUndecided && styles.undecidedSelected,
              ]}
            >
              {isMethodUndecided && (
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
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

          {/* Section B — Cultivation Pattern */}
          <View style={styles.sectionHeaderCard}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {t.onboarding.fpPatternTitle}
            </Text>
            <Text style={[styles.sectionSub, isTamil && styles.tamilMedium]}>
              {t.onboarding.fpPatternSubtitle}
            </Text>
          </View>

          <View style={styles.grid}>
            {patternOptions.map((opt) => (
              <FarmingPreferenceCard
                key={opt.id}
                title={opt.title}
                image={opt.image}
                icon={opt.icon}
                selected={cultivationPatterns.includes(opt.id)}
                selectionMode="checkbox"
                isTamil={isTamil}
                onPress={() => handleTogglePattern(opt.id)}
                style={cardWidthStyle}
              />
            ))}
          </View>

          <Pressable
            onPress={() => handleTogglePattern('undecided')}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isPatternUndecided }}
            style={[
              styles.undecidedRow,
              isPatternUndecided && styles.undecidedRowSelected,
            ]}
          >
            <Text style={[styles.undecidedText, isTamil && styles.tamilBold]}>
              {t.onboarding.fpNotDecidedYet}
            </Text>
            <View
              style={[
                styles.undecidedBox,
                isPatternUndecided && styles.undecidedSelected,
              ]}
            >
              {isPatternUndecided && (
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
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

          {/* Error Banner */}
          {errorMsg && (
            <View style={styles.errorBanner}>
              <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                {errorMsg}
              </Text>
            </View>
          )}

          {/* Navigation Actions */}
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
                    router.replace('/onboarding/land-details');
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: spacing.lg },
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
  container: { width: '100%', gap: 13 },
  containerTablet: { maxWidth: 720, alignSelf: 'center' },
  topHeader: { flexDirection: 'row', alignItems: 'center' },
  progressSurface: {
    backgroundColor: CARD_SURFACE,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headingWrap: { gap: 4, marginTop: 2, paddingHorizontal: 2 },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11.5,
    letterSpacing: 1.4,
    color: PRIMARY_GREEN,
  },
  title: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 25,
    lineHeight: 32,
    color: PRIMARY_TEXT,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 20,
    lineHeight: 28,
  },
  lightCard: {
    backgroundColor: CARD_SURFACE,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 13,
  },
  farmSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  farmIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmSummaryText: { flex: 1, gap: 2 },
  farmSummaryLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    color: PRIMARY_TEXT,
  },
  farmSummaryLocation: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: SECONDARY_TEXT,
  },
  farmSummaryMissing: { color: PRIMARY_GREEN },
  sectionHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: 15.5,
    color: PRIMARY_TEXT,
  },
  sectionSub: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
    color: SECONDARY_TEXT,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  undecidedRow: {
    minHeight: 48,
    borderRadius: radii.lg,
    backgroundColor: CARD_SURFACE,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  undecidedRowSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
  },
  undecidedText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    color: PRIMARY_TEXT,
  },
  undecidedCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  undecidedBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  undecidedSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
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
  actionsWrap: { marginTop: 4, gap: 12 },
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
    backgroundColor: CARD_SURFACE,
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
  pressed: { opacity: 0.82 },
  disabledBtn: { opacity: 0.65 },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  tamilMedium: { fontFamily: fontFamilies.tamilMedium },
});
