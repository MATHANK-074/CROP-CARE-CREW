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
import { FarmingPreferenceCard } from '../../components/onboarding/FarmingPreferenceCard';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  toggleExclusiveMultiSelection,
  TOTAL_ONBOARDING_STEPS,
  type IrrigationMethodId,
  type WaterAvailabilityId,
  type WaterSourceId,
} from '../../types/onboarding';
import type { FarmRecord } from '../../types/location';
import type { AuthErrorCode } from '../../types';

const CARD_SURFACE = '#FFFFFF';
const TRANSLUCENT_CARD = '#FFFFFF';
const SELECTED_SURFACE = '#EDF6E5';
const AQUA_ACCENT = '#DDF1EC';
const PRIMARY_TEXT = '#142A10';
const SECONDARY_TEXT = '#52634D';
const CARD_BORDER = '#D8E4D2';
const PRIMARY_GREEN = '#164521';
const LIME_ACCENT = '#A3D95C';

const FULL_BG = require('../../assets/images/onboarding/water-resources/water-resources-background.webp');
const FARM_THUMB = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');
const OPEN_WELL_IMG = require('../../assets/images/onboarding/water-resources/open-well.webp');
const BOREWELL_IMG = require('../../assets/images/onboarding/water-resources/borewell.webp');
const CANAL_IMG = require('../../assets/images/onboarding/water-resources/canal.webp');
const RAINFED_IMG = require('../../assets/images/onboarding/water-resources/rainfed.webp');
const LAKE_TANK_IMG = require('../../assets/images/onboarding/water-resources/lake-tank.webp');
const OTHER_SRC_IMG = require('../../assets/images/onboarding/water-resources/other-water-source.webp');
const DRIP_IMG = require('../../assets/images/onboarding/water-resources/drip-irrigation.webp');
const SPRINKLER_IMG = require('../../assets/images/onboarding/water-resources/sprinkler-irrigation.webp');
const SURFACE_IMG = require('../../assets/images/onboarding/water-resources/surface-irrigation.webp');
const RAIN_DEP_IMG = require('../../assets/images/onboarding/water-resources/rain-dependent.webp');

export default function WaterResourcesScreen() {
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
    updateWaterResourcesDraft,
    saveWaterResourcesAndContinue,
    skipWaterResourcesAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const [serverFarm, setServerFarm] = useState<FarmRecord | null>(null);
  const [waterSources, setWaterSources] = useState<WaterSourceId[]>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.waterResources.waterSources ?? []
      : isAddMode
      ? addFarmDraft?.waterResources.waterSources ?? []
      : draft?.waterResources?.waterSources ?? []
  );
  const [otherSourceDescription, setOtherSourceDescription] = useState(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.waterResources.otherSourceDescription ?? ''
      : isAddMode
      ? addFarmDraft?.waterResources.otherSourceDescription ?? ''
      : draft?.waterResources?.otherSourceDescription ?? ''
  );
  const [irrigationMethods, setIrrigationMethods] = useState<IrrigationMethodId[]>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.waterResources.irrigationMethods ?? []
      : isAddMode
      ? addFarmDraft?.waterResources.irrigationMethods ?? []
      : draft?.waterResources?.irrigationMethods ?? []
  );
  const [waterAvailability, setWaterAvailability] = useState<WaterAvailabilityId | null>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.waterResources.waterAvailability ?? null
      : isAddMode
      ? addFarmDraft?.waterResources.waterAvailability ?? null
      : draft?.waterResources?.waterAvailability ?? null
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
      const wr = farm.waterResources;
      if (!wr) return;
      if (
        (!draft?.waterResources?.waterSources || draft.waterResources.waterSources.length === 0) &&
        Array.isArray(wr.waterSources) &&
        wr.waterSources.length > 0
      ) {
        setWaterSources(wr.waterSources);
      }
      if (!draft?.waterResources?.otherSourceDescription && wr.otherSourceDescription) {
        setOtherSourceDescription(wr.otherSourceDescription);
      }
      if (
        (!draft?.waterResources?.irrigationMethods ||
          draft.waterResources.irrigationMethods.length === 0) &&
        Array.isArray(wr.irrigationMethods) &&
        wr.irrigationMethods.length > 0
      ) {
        setIrrigationMethods(wr.irrigationMethods);
      }
      if (!draft?.waterResources?.waterAvailability && wr.waterAvailability) {
        setWaterAvailability(wr.waterAvailability);
      }
    });
    return () => {
      active = false;
    };
  }, [session, activeFarmId, draft?.farmLocation?.farmId, draft?.waterResources]);

  const isTablet = width >= 680;
  const isVeryNarrow = width < 340 && isTamil;

  const twoColCardWidth = isTablet
    ? { width: '32%' as const }
    : isVeryNarrow
      ? { width: '100%' as const }
      : { width: '48.4%' as const };

  const fourColCardWidth = isTablet
    ? { width: '23.8%' as const }
    : isVeryNarrow
      ? { width: '100%' as const }
      : { width: '48.4%' as const };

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

  const handleToggleWaterSource = (id: WaterSourceId) => {
    const next = toggleExclusiveMultiSelection(waterSources, id, 'not_sure');
    setWaterSources(next);
    setErrorMsg(null);
    updateWaterResourcesDraft({ waterSources: next });
  };

  const handleOtherTextChange = (text: string) => {
    const cleaned = text.slice(0, 140);
    setOtherSourceDescription(cleaned);
    updateWaterResourcesDraft({ otherSourceDescription: cleaned });
  };

  const handleToggleIrrigation = (id: IrrigationMethodId) => {
    const next = toggleExclusiveMultiSelection(irrigationMethods, id, 'not_sure');
    setIrrigationMethods(next);
    setErrorMsg(null);
    updateWaterResourcesDraft({ irrigationMethods: next });
  };

  const handleSelectAvailability = (id: WaterAvailabilityId) => {
    setWaterAvailability(id);
    setErrorMsg(null);
    updateWaterResourcesDraft({ waterAvailability: id });
  };

  const mapErrorText = (code?: AuthErrorCode): string => {
    if (code && code in t.auth.errors) {
      return t.auth.errors[code as keyof typeof t.auth.errors];
    }
    return t.auth.errors.server_error;
  };

  const handleContinue = async () => {
    if (isSaving) return;
    if (waterSources.length === 0 || irrigationMethods.length === 0 || !waterAvailability) {
      setErrorMsg(t.onboarding.wrValidationError);
      return;
    }

    if (isEditFarmMode) {
      updateEditSection('waterResources', {
        waterSources,
        otherSourceDescription: waterSources.includes('other') ? otherSourceDescription : '',
        irrigationMethods,
        waterAvailability,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      updateAddFarmDraft((prev) => ({
        ...prev,
        waterResources: {
          waterSources,
          otherSourceDescription: waterSources.includes('other') ? otherSourceDescription : '',
          irrigationMethods,
          waterAvailability,
        },
      }));
      markAddFarmCompleted(4, 5);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/crop-preferences?mode=add');
      }
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    const res = await saveWaterResourcesAndContinue({
      waterSources,
      otherSourceDescription: waterSources.includes('other') ? otherSourceDescription : '',
      irrigationMethods,
      waterAvailability,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      return;
    }

    router.push('/onboarding/crop-preferences');
  };

  const handleSkip = async () => {
    if (isSaving) return;
    if (isEditFarmMode) {
      updateEditSection('waterResources', {
        waterSources,
        otherSourceDescription: waterSources.includes('other') ? otherSourceDescription : '',
        irrigationMethods,
        waterAvailability,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      markAddFarmSkipped(4, 5);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/crop-preferences?mode=add');
      }
      return;
    }
    setIsSaving(true);
    await skipWaterResourcesAndContinue();
    setIsSaving(false);
    router.push('/onboarding/crop-preferences');
  };

  const waterSourceOptions: Array<{
    id: Exclude<WaterSourceId, 'not_sure'>;
    title: string;
    image: typeof OPEN_WELL_IMG;
    icon: React.ReactNode;
  }> = [
    {
      id: 'open_well',
      title: t.onboarding.wrSourceOpenWell,
      image: OPEN_WELL_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 20H20M6 20V10H18V20M8 10V6H16V10M12 6V3"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'borewell',
      title: t.onboarding.wrSourceBorewell,
      image: BOREWELL_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3V15M8 15H16M6 20H18M15 8H19V11"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'canal',
      title: t.onboarding.wrSourceCanal,
      image: CANAL_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10C5 8.5 7 8.5 9 10C11 11.5 13 11.5 15 10C17 8.5 19 8.5 21 10M3 15C5 13.5 7 13.5 9 15C11 16.5 13 16.5 15 15C17 13.5 19 13.5 21 15"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'rainfed',
      title: t.onboarding.wrSourceRainfed,
      image: RAINFED_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 15A4 4 0 0 1 7.8 7.1A5 5 0 0 1 17.5 8.5A3.5 3.5 0 0 1 17.5 15H7ZM9 18L8 21M13 18L12 21M17 18L16 21"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'lake_tank',
      title: t.onboarding.wrSourceLakeTank,
      image: LAKE_TANK_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 17C5.5 15.5 8 15.5 10.5 17C13 18.5 15.5 18.5 18 17C19.5 16 20.5 16 21 16.5M5 12H19M8 8H16"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'other',
      title: t.onboarding.wrSourceOther,
      image: OTHER_SRC_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 7H19V19H5V7ZM8 7V5H16V7M9 12H15M9 15H13"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
  ];

  const irrigationOptions: Array<{
    id: Exclude<IrrigationMethodId, 'not_sure'>;
    title: string;
    image: typeof DRIP_IMG;
    icon: React.ReactNode;
  }> = [
    {
      id: 'drip',
      title: t.onboarding.wrIrrigationDrip,
      image: DRIP_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 4C8 8.8 6 12 6 14.8C6 18.2 8.7 21 12 21C15.3 21 18 18.2 18 14.8C18 12 16 8.8 12 4Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
          />
        </Svg>
      ),
    },
    {
      id: 'sprinkler',
      title: t.onboarding.wrIrrigationSprinkler,
      image: SPRINKLER_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20V11M8 11H16M6 7L4 5M12 6V3M18 7L20 5"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'surface',
      title: t.onboarding.wrIrrigationSurface,
      image: SURFACE_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 12C5.5 10.5 8 10.5 10.5 12C13 13.5 15.5 13.5 18 12C19.5 11 20.5 11 21 11.5M3 17C5.5 15.5 8 15.5 10.5 17C13 18.5 15.5 18.5 18 17C19.5 16 20.5 16 21 16.5"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'rain_dependent',
      title: t.onboarding.wrIrrigationRainDependent,
      image: RAIN_DEP_IMG,
      icon: (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 15A4 4 0 0 1 7.8 7.1A5 5 0 0 1 17.5 8.5A3.5 3.5 0 0 1 17.5 15H7ZM9 18L8 21M13 18L12 21"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
  ];

  const availabilityOptions: Array<{
    id: WaterAvailabilityId;
    title: string;
    iconBg: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'year_round',
      title: t.onboarding.wrAvailabilityYearRound,
      iconBg: AQUA_ACCENT,
      icon: (
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
          <Path
            d="M9 5C6.5 8.5 5 11 5 13.2C5 15.5 6.8 17.3 9 17.3C11.2 17.3 13 15.5 13 13.2C13 11 11.5 8.5 9 5ZM16.5 9.5C15 11.8 14 13.5 14 15.2C14 17 15.4 18.5 17.2 18.5C19 18.5 20.4 17 20.4 15.2C20.4 13.5 19.4 11.8 17.9 9.5"
            stroke={PRIMARY_GREEN}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'seasonal',
      title: t.onboarding.wrAvailabilitySeasonal,
      iconBg: SELECTED_SURFACE,
      icon: (
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
          <Path
            d="M8 2V5M16 2V5M3 9H21M5 4H19C20.1 4 21 4.9 21 6V20C21 21.1 20.1 22 19 22H5C3.9 22 3 21.1 3 20V6C3 4.9 3.9 4 5 4Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
    {
      id: 'limited',
      title: t.onboarding.wrAvailabilityLimited,
      iconBg: '#FEF3C7',
      icon: (
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 4C8 8.8 6 12 6 14.8C6 18.2 8.7 21 12 21C15.3 21 18 18.2 18 14.8C18 12 16 8.8 12 4Z"
            stroke="#B45309"
            strokeWidth={1.9}
          />
        </Svg>
      ),
    },
    {
      id: 'unknown',
      title: t.onboarding.wrAvailabilityUnknown,
      iconBg: SELECTED_SURFACE,
      icon: (
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
          <Path
            d="M9.09 9A3 3 0 0 1 14.91 10C14.91 12 12 12.75 12 14.5M12 18H12.01M22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2C17.52 2 22 6.48 22 12Z"
            stroke={PRIMARY_GREEN}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
  ];

  const isSourceNotSure = waterSources.includes('not_sure');
  const isIrrigationNotSure = irrigationMethods.includes('not_sure');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 18) + 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cinematic Hero Section fading smoothly into pure #FFFFFF */}
          <View style={styles.heroSection}>
            <Image
              source={FULL_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="center"
              accessible={false}
            />
            <LinearGradient
              colors={[
                'rgba(255, 255, 255, 0.68)',
                'rgba(255, 255, 255, 0.14)',
                'rgba(255, 255, 255, 0.06)',
                'rgba(255, 255, 255, 0.72)',
                '#FFFFFF',
              ]}
              locations={[0, 0.25, 0.58, 0.84, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            <View
              style={[
                styles.heroInner,
                isTablet && styles.containerTablet,
                { paddingTop: Math.max(insets.top, 12) + 4 },
              ]}
            >
              {/* Compact Header + Progress */}
              <View style={styles.topHeader}>
                <KrishiGuardBrand compact variant="dark" />
              </View>

              {!isEditFarmMode && (
                <View style={styles.progressStrip}>
                  <OnboardingProgress
                    currentStep={isAddMode ? 4 : 6}
                    totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                    completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                    currentStepTitle={isTamil ? 'நீர் மற்றும் வளங்கள்' : 'Water & Resources'}
                    isTamil={isTamil}
                    stepLabel={
                      isAddMode
                        ? isTamil
                          ? 'படி 4 / 7'
                          : 'Step 4 of 7'
                        : isTamil
                        ? 'படி 6 / 8'
                        : 'Step 6 of 8'
                    }
                  />
                </View>
              )}

              {/* Main Heading */}
              <View style={styles.headingWrap}>
                <View style={styles.eyebrowRow}>
                  <View style={styles.eyebrowIcon}>
                    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 4C8 8.8 6 12 6 14.8C6 18.2 8.7 21 12 21C15.3 21 18 18.2 18 14.8C18 12 16 8.8 12 4Z"
                        stroke={PRIMARY_GREEN}
                        strokeWidth={2.2}
                      />
                    </Svg>
                  </View>
                  <Text style={[styles.eyebrow, isTamil && styles.tamilBold]}>
                    {t.onboarding.wrEyebrow}
                  </Text>
                </View>
                <Text
                  style={[styles.title, isTamil && styles.titleTamil]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.onboarding.wrTitle}
                </Text>
              </View>

              {/* Compact Horizontal Farm Summary */}
              <View style={styles.farmSummaryCard}>
                <Image
                  source={FARM_THUMB}
                  style={styles.farmThumb}
                  contentFit="cover"
                  accessible={false}
                />
                <View style={styles.farmSummaryText}>
                  <Text style={[styles.farmSummaryLabel, isTamil && styles.tamilBold]}>
                    {farmSummary.name}
                  </Text>
                  <Text
                    style={[
                      styles.farmSummaryLocation,
                      !farmSummary.hasLocation && styles.farmSummaryMissing,
                      isTamil && styles.tamilMedium,
                    ]}
                    numberOfLines={1}
                  >
                    {farmSummary.locationText}
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push('/onboarding/farm-location')}
                  style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.editPillText, isTamil && styles.tamilBold]}>
                    {t.onboarding.editLocationShort}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Clean Pure White Content Area */}
          <View style={[styles.whiteContent, isTablet && styles.containerTablet]}>

            {/* Section A — Water Source */}
            <View style={styles.sectionBlock}>
              <View style={styles.editorialHeader}>
                <View style={styles.editorialLeft}>
                  <View style={[styles.sectionIconCircle, { backgroundColor: AQUA_ACCENT }]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 4C8 8.8 6 12 6 14.8C6 18.2 8.7 21 12 21C15.3 21 18 18.2 18 14.8C18 12 16 8.8 12 4Z"
                        stroke={PRIMARY_GREEN}
                        strokeWidth={2}
                      />
                    </Svg>
                  </View>
                  <View style={styles.editorialTextCol}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {t.onboarding.wrSourceTitle}
                    </Text>
                    <Text style={[styles.sectionSub, isTamil && styles.tamilMedium]}>
                      {t.onboarding.wrSourceSubtitle}
                    </Text>
                  </View>
                </View>
                <View style={styles.selectionBadge}>
                  <Text style={[styles.selectionBadgeText, isTamil && styles.tamilMedium]}>
                    {t.onboarding.wrMultipleSelectionBadge}
                  </Text>
                </View>
              </View>

              <View style={styles.grid}>
                {waterSourceOptions.map((opt) => (
                  <FarmingPreferenceCard
                    key={opt.id}
                    title={opt.title}
                    image={opt.image}
                    icon={opt.icon}
                    selected={waterSources.includes(opt.id)}
                    selectionMode="checkbox"
                    isTamil={isTamil}
                    compact
                    onPress={() => handleToggleWaterSource(opt.id)}
                    style={twoColCardWidth}
                  />
                ))}
              </View>

              {waterSources.includes('other') && (
                <View style={styles.otherInputWrap}>
                  <TextInput
                    value={otherSourceDescription}
                    onChangeText={handleOtherTextChange}
                    placeholder={t.onboarding.wrOtherSourcePlaceholder}
                    placeholderTextColor={SECONDARY_TEXT}
                    style={[styles.otherInput, isTamil && styles.tamilMedium]}
                    maxLength={140}
                  />
                </View>
              )}

              <Pressable
                onPress={() => handleToggleWaterSource('not_sure')}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSourceNotSure }}
                style={[styles.notSureRow, isSourceNotSure && styles.notSureRowSelected]}
              >
                <View style={styles.notSureLeft}>
                  <View style={styles.notSureQuestionBadge}>
                    <Text style={styles.notSureQuestionMark}>?</Text>
                  </View>
                  <Text style={[styles.notSureText, isTamil && styles.tamilBold]}>
                    {t.onboarding.wrNotSureYet}
                  </Text>
                </View>
                <View style={[styles.notSureBox, isSourceNotSure && styles.notSureChecked]}>
                  {isSourceNotSure && (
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
            </View>

            {/* Section B — Irrigation Method */}
            <View style={styles.sectionBlock}>
              <View style={styles.editorialHeader}>
                <View style={styles.editorialLeft}>
                  <View style={[styles.sectionIconCircle, { backgroundColor: SELECTED_SURFACE }]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 20V11M12 11C12 7.5 14.5 5 18 5C18 8.5 15.5 11 12 11ZM12 13C12 10 9.5 7.5 6 7.5C6 10.5 8.5 13 12 13Z"
                        stroke={PRIMARY_GREEN}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </View>
                  <View style={styles.editorialTextCol}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {t.onboarding.wrIrrigationTitle}
                    </Text>
                    <Text style={[styles.sectionSub, isTamil && styles.tamilMedium]}>
                      {t.onboarding.wrIrrigationSubtitle}
                    </Text>
                  </View>
                </View>
                <View style={styles.selectionBadge}>
                  <Text style={[styles.selectionBadgeText, isTamil && styles.tamilMedium]}>
                    {t.onboarding.wrMultipleSelectionBadge}
                  </Text>
                </View>
              </View>

              <View style={styles.grid}>
                {irrigationOptions.map((opt) => (
                  <FarmingPreferenceCard
                    key={opt.id}
                    title={opt.title}
                    image={opt.image}
                    icon={opt.icon}
                    selected={irrigationMethods.includes(opt.id)}
                    selectionMode="checkbox"
                    isTamil={isTamil}
                    compact
                    onPress={() => handleToggleIrrigation(opt.id)}
                    style={fourColCardWidth}
                  />
                ))}
              </View>

              <Pressable
                onPress={() => handleToggleIrrigation('not_sure')}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isIrrigationNotSure }}
                style={[styles.notSureRow, isIrrigationNotSure && styles.notSureRowSelected]}
              >
                <View style={styles.notSureLeft}>
                  <View style={styles.notSureQuestionBadge}>
                    <Text style={styles.notSureQuestionMark}>?</Text>
                  </View>
                  <Text style={[styles.notSureText, isTamil && styles.tamilBold]}>
                    {t.onboarding.wrNotSureYet}
                  </Text>
                </View>
                <View style={[styles.notSureBox, isIrrigationNotSure && styles.notSureChecked]}>
                  {isIrrigationNotSure && (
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
            </View>

            {/* Section C — Water Availability */}
            <View style={styles.sectionBlock}>
              <View style={styles.editorialHeader}>
                <View style={styles.editorialLeft}>
                  <View style={[styles.sectionIconCircle, { backgroundColor: AQUA_ACCENT }]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M8 2V5M16 2V5M3 9H21M5 4H19C20.1 4 21 4.9 21 6V20C21 21.1 20.1 22 19 22H5C3.9 22 3 21.1 3 20V6C3 4.9 3.9 4 5 4Z"
                        stroke={PRIMARY_GREEN}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    </Svg>
                  </View>
                  <View style={styles.editorialTextCol}>
                    <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                      {t.onboarding.wrAvailabilityTitle}
                    </Text>
                  </View>
                </View>
                <View style={styles.selectionBadge}>
                  <Text style={[styles.selectionBadgeText, isTamil && styles.tamilMedium]}>
                    {t.onboarding.wrSingleSelectionBadge}
                  </Text>
                </View>
              </View>

              <View style={styles.grid}>
                {availabilityOptions.map((opt) => {
                  const selected = waterAvailability === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => handleSelectAvailability(opt.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      style={[
                        styles.availCard,
                        fourColCardWidth,
                        selected ? styles.availCardSelected : styles.availCardIdle,
                      ]}
                    >
                      <View style={styles.availTop}>
                        <View style={[styles.availIconBadge, { backgroundColor: opt.iconBg }]}>
                          {opt.icon}
                        </View>
                        <View
                          style={[styles.availRadio, selected && styles.availRadioSelected]}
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
                      <Text
                        style={[
                          styles.availTitle,
                          isTamil && styles.tamilBold,
                          selected && styles.availTitleSelected,
                        ]}
                      >
                        {opt.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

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
                      router.replace('/onboarding/farming-preferences');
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
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, backgroundColor: '#FFFFFF' },
  heroSection: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  heroInner: {
    width: '100%',
    paddingHorizontal: spacing.md,
    paddingBottom: 14,
    gap: 14,
  },
  whiteContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingTop: 8,
    gap: 18,
  },
  containerTablet: { maxWidth: 760, alignSelf: 'center' },
  topHeader: { flexDirection: 'row', alignItems: 'center' },
  progressStrip: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  headingWrap: { gap: 4, paddingHorizontal: 2 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrowIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: AQUA_ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11.5,
    letterSpacing: 1.4,
    color: PRIMARY_GREEN,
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
  farmSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: TRANSLUCENT_CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 10,
  },
  farmThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: SELECTED_SURFACE,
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
  editPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 36,
    borderRadius: radii.pill,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    justifyContent: 'center',
  },
  editPillText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    color: PRIMARY_GREEN,
  },
  sectionBlock: {
    gap: 10,
    marginTop: 4,
  },
  editorialHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  editorialLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editorialTextCol: { flex: 1, gap: 1 },
  sectionTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 20,
    lineHeight: 25,
    color: PRIMARY_TEXT,
  },
  sectionSub: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: SECONDARY_TEXT,
  },
  selectionBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: TRANSLUCENT_CARD,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    marginTop: 2,
  },
  selectionBadgeText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11,
    color: PRIMARY_GREEN,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  otherInputWrap: {
    backgroundColor: CARD_SURFACE,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PRIMARY_GREEN,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
  },
  otherInput: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    color: PRIMARY_TEXT,
  },
  notSureRow: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: TRANSLUCENT_CARD,
    borderWidth: 1.25,
    borderColor: CARD_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notSureRowSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
  },
  notSureLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  notSureQuestionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notSureQuestionMark: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13.5,
    color: PRIMARY_GREEN,
  },
  notSureText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    color: PRIMARY_TEXT,
  },
  notSureBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    backgroundColor: CARD_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notSureChecked: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
  },
  availCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 11,
    gap: 8,
    minHeight: 88,
    justifyContent: 'space-between',
  },
  availCardIdle: {
    backgroundColor: TRANSLUCENT_CARD,
    borderColor: CARD_BORDER,
  },
  availCardSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
  },
  availTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  availIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    backgroundColor: CARD_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  availRadioSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
  },
  availTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: PRIMARY_TEXT,
  },
  availTitleSelected: {
    color: PRIMARY_GREEN,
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
  actionsWrap: { marginTop: 6, gap: 12 },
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
    backgroundColor: TRANSLUCENT_CARD,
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
    backgroundColor: TRANSLUCENT_CARD,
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
