import React, { useEffect, useState } from 'react';
import {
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
import { LocationMethodCard } from '../../components/onboarding/LocationMethodCard';
import { OnboardingContinueButton } from '../../components/onboarding/OnboardingContinueButton';
import { ManualLocationModal } from '../../components/onboarding/ManualLocationModal';
import { GpsConfirmModal } from '../../components/onboarding/GpsConfirmModal';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { saveFarmLocation } from '../../services/farmService';
import { colors } from '../../theme/colors';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import { TOTAL_ONBOARDING_STEPS } from '../../types/onboarding';
import type { SelectedFarmLocation } from '../../types/location';
import type { AuthErrorCode } from '../../types';

const HERO_BG = require('../../assets/images/onboarding/farm-location/farm-location-background.webp');
const GPS_IMG = require('../../assets/images/onboarding/farm-location/gps-location.webp');
const SATELLITE_IMG = require('../../assets/images/onboarding/farm-location/satellite-location.webp');
const MANUAL_IMG = require('../../assets/images/onboarding/farm-location/manual-location.webp');
const MULTI_FARM_IMG = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

export default function FarmLocationScreen() {
  const router = useRouter();
  const { mode, farmId, returnTo } = useLocalSearchParams<{
    mode?: string;
    farmId?: string;
    returnTo?: string;
  }>();
  const isAddMode = mode === 'add';
  const isEditFarmMode = mode === 'edit' && returnTo === 'farm-edit';
  const isEditMode = mode === 'edit' && Boolean(farmId) && !isEditFarmMode;
  const isStandaloneMode = isAddMode || isEditMode;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { farms, refreshFarms, selectFarm } = useFarm();
  const { draft: editFarmDraft, updateEditSection } = useEditFarm();
  const {
    draft: addFarmDraft,
    ensureDraft: ensureAddFarmDraft,
    updateDraft: updateAddFarmDraft,
    markStepCompleted: markAddFarmCompleted,
    markStepSkipped: markAddFarmSkipped,
  } = useAddFarm();
  const {
    draft,
    completedSteps,
    updateFarmLocationDraft,
    saveFarmLocationAndContinue,
    skipFarmLocationAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const editTargetFarm = isEditMode
    ? farms.find((f) => f.farmId === farmId) || null
    : null;

  const [farmName, setFarmName] = useState(() =>
    isAddMode
      ? addFarmDraft?.farmLocation?.farmName ?? ''
      : isEditFarmMode
      ? editFarmDraft?.editable.farmLocation.farmName ?? ''
      : isEditMode
      ? editTargetFarm?.name ?? ''
      : draft?.farmLocation?.farmName ?? ''
  );
  const [nameFocused, setNameFocused] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<SelectedFarmLocation | null>(() =>
    isAddMode
      ? addFarmDraft?.farmLocation?.selectedLocation ?? null
      : isEditFarmMode
      ? editFarmDraft?.editable.farmLocation.selectedLocation ?? null
      : isEditMode
      ? null
      : draft?.farmLocation?.selectedLocation ?? null
  );
  const [gpsModalVisible, setGpsModalVisible] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync restored draft / map-picker selection into local state
  useEffect(() => {
    if (draft?.farmLocation?.selectedLocation) {
      setSelectedLocation(draft.farmLocation.selectedLocation);
      setErrorMsg(null);
    }
    if (draft?.farmLocation?.farmName && !farmName) {
      setFarmName(draft.farmLocation.farmName);
    }
  }, [draft?.farmLocation?.selectedLocation, draft?.farmLocation?.farmName, farmName]);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const isTablet = width >= 600;
  const isCompactHeight = height < 680;
  const heroHeight = isTablet
    ? Math.min(Math.round(height * 0.25), 255)
    : isCompactHeight
      ? Math.max(168, Math.round(height * 0.24))
      : Math.min(220, Math.round(height * 0.255));

  const contentMaxWidth = isTablet ? 540 : undefined;

  const mapErrorText = (code?: AuthErrorCode): string => {
    if (code && code in t.auth.errors) {
      return t.auth.errors[code as keyof typeof t.auth.errors];
    }
    return t.auth.errors.server_error;
  };

  const handleFarmNameChange = (text: string) => {
    const cleaned = text.slice(0, 60);
    setFarmName(cleaned);
    updateFarmLocationDraft({ farmName: cleaned });
  };

  const handleLocationChosen = (loc: SelectedFarmLocation) => {
    setSelectedLocation(loc);
    setErrorMsg(null);
    updateFarmLocationDraft({ selectedLocation: loc });
  };

  const handleClearLocation = () => {
    setSelectedLocation(null);
    updateFarmLocationDraft({ selectedLocation: null });
  };

  const handleOpenMap = (coords?: { latitude: number; longitude: number }) => {
    if (coords) {
      router.push({
        pathname: '/onboarding/map-picker',
        params: {
          lat: String(coords.latitude),
          lng: String(coords.longitude),
        },
      });
    } else {
      router.push('/onboarding/map-picker');
    }
  };

  const handleContinue = async () => {
    if (isSaving) return;

    if (isEditFarmMode) {
      if (!farmName.trim()) {
        setErrorMsg(t.addFarm.farmNameRequiredError);
        return;
      }
      updateEditSection('farmLocation', {
        farmName: farmName.trim(),
        selectedLocation,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      if (!farmName.trim()) {
        setErrorMsg(t.addFarm.farmNameRequiredError);
        return;
      }
      if (!selectedLocation) {
        setErrorMsg(t.onboarding.locationRequiredError);
        return;
      }
      ensureAddFarmDraft();
      updateAddFarmDraft((prev) => ({
        ...prev,
        farmLocation: {
          farmName: farmName.trim(),
          selectedLocation,
        },
      }));
      markAddFarmCompleted(1, 2);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/land-details?mode=add');
      }
      return;
    }

    if (!selectedLocation) {
      setErrorMsg(t.onboarding.locationRequiredError);
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);

    if (isEditMode && farmId && session) {
      const res = await saveFarmLocation(session, {
        existingFarmId: farmId,
        farmName: farmName.trim() || editTargetFarm?.name || 'Farm',
        isDefaultName: !farmName.trim(),
        selectedLocation,
      });
      setIsSaving(false);

      if (!res.ok) {
        setErrorMsg(mapErrorText(res.errorCode));
        return;
      }

      if (res.data?.farmId) {
        selectFarm(res.data.farmId);
      }
      await refreshFarms();
      router.back();
      return;
    }

    const res = await saveFarmLocationAndContinue({
      farmName,
      selectedLocation,
    });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(mapErrorText(res.errorCode));
      return;
    }

    router.push('/onboarding/land-details');
  };

  const handleSkip = async () => {
    if (isSaving) return;

    if (isAddMode) {
      if (!farmName.trim()) {
        setErrorMsg(t.addFarm.farmNameRequiredError);
        return;
      }
      ensureAddFarmDraft();
      updateAddFarmDraft((prev) => ({
        ...prev,
        farmLocation: {
          farmName: farmName.trim(),
          selectedLocation: null,
        },
      }));
      markAddFarmSkipped(1, 2);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/land-details?mode=add');
      }
      return;
    }

    setIsSaving(true);
    await skipFarmLocationAndContinue();
    setIsSaving(false);
    router.push('/onboarding/land-details');
  };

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
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cinematic Hero */}
          <View style={[styles.hero, { height: heroHeight }]}>
            <Image
              source={HERO_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="top center"
              accessible={false}
            />
            <LinearGradient
              colors={['rgba(255,255,255,0.65)', 'rgba(255,255,255,0.1)', 'transparent']}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            <View
              style={[
                styles.heroTopBar,
                { paddingTop: Math.max(insets.top, 10) + 4 },
              ]}
            >
              <Pressable
                onPress={() => {
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.replace('/onboarding/farming-experience');
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={t.common.back}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M15 18L9 12L15 6"
                    stroke={colors.onboardingForest}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </Pressable>

              <View style={styles.brandWrap}>
                <KrishiGuardBrand compact variant="dark" centered />
              </View>

              <View style={styles.backPlaceholder} />
            </View>
          </View>

          {/* Curved Warm White Surface */}
          <View style={styles.sheet}>
            <View
              style={[
                styles.inner,
                contentMaxWidth ? { maxWidth: contentMaxWidth, alignSelf: 'center', width: '100%' } : null,
              ]}
            >
              {!isEditFarmMode && (
                <OnboardingProgress
                  currentStep={isAddMode ? 1 : 3}
                  totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                  completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                  currentStepTitle={isTamil ? 'பண்ணை இடம்' : 'Farm Location'}
                  isTamil={isTamil}
                  stepLabel={
                    isAddMode
                      ? isTamil
                        ? 'படி 1 / 7'
                        : 'Step 1 of 7'
                      : isTamil
                      ? 'படி 3 / 8'
                      : 'Step 3 of 8'
                  }
                />
              )}

              {/* Heading */}
              <View style={styles.headingRow}>
                <View style={styles.headingIconBadge}>
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 21C16 17.4 19 13.8 19 9.5C19 5.35786 15.866 2 12 2C8.13401 2 5 5.35786 5 9.5C5 13.8 8 17.4 12 21Z"
                      stroke={colors.onboardingForest}
                      strokeWidth={2}
                    />
                    <Path
                      d="M12 12C13.3807 12 14.5 10.8807 14.5 9.5C14.5 8.11929 13.3807 7 12 7C10.6193 7 9.5 8.11929 9.5 9.5C9.5 10.8807 10.6193 12 12 12Z"
                      stroke={colors.onboardingForest}
                      strokeWidth={2}
                    />
                  </Svg>
                </View>
                <View style={styles.headingTextCol}>
                  <Text
                    style={[styles.title, isTamil && styles.titleTamil]}
                    allowFontScaling
                    maxFontSizeMultiplier={1.25}
                  >
                    {t.onboarding.farmLocationTitle}
                  </Text>
                </View>
              </View>

              <Text
                style={[styles.subtitle, isTamil && styles.subtitleTamil]}
                allowFontScaling
                maxFontSizeMultiplier={1.25}
              >
                {t.onboarding.farmLocationSubtitle}
              </Text>

              {/* Optional Farm Name */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, isTamil && styles.tamilMedium]}>
                  {t.onboarding.farmNameLabel}
                </Text>
                <View
                  style={[
                    styles.inputBox,
                    nameFocused && styles.inputBoxFocused,
                  ]}
                >
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M3 10.5L12 3L21 10.5V20C21 20.5523 20.5523 21 20 21H4C3.44772 21 3 20.5523 3 20V10.5Z"
                      stroke={colors.onboardingForest}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                  <TextInput
                    value={farmName}
                    onChangeText={handleFarmNameChange}
                    onFocus={() => setNameFocused(true)}
                    onBlur={() => setNameFocused(false)}
                    placeholder={t.onboarding.farmNamePlaceholder}
                    placeholderTextColor={colors.onboardingTextMuted}
                    style={[styles.input, isTamil && styles.tamilMedium]}
                    maxLength={60}
                    returnKeyType="done"
                  />
                </View>
              </View>

              {/* Selected Location Summary Card */}
              {selectedLocation && (
                <View style={styles.summaryCard}>
                  <View style={styles.summaryTopRow}>
                    <Text style={[styles.summaryLabel, isTamil && styles.tamilBold]}>
                      {t.onboarding.selectedLocationHeading}
                    </Text>
                    <View style={styles.summaryActions}>
                      <Pressable
                        onPress={() => {
                          if (selectedLocation.source === 'map_pin') {
                            handleOpenMap(selectedLocation.coordinates || undefined);
                          } else if (selectedLocation.source === 'manual_lgd') {
                            setManualModalVisible(true);
                          } else {
                            setGpsModalVisible(true);
                          }
                        }}
                      >
                        <Text style={[styles.summaryLink, isTamil && styles.tamilMedium]}>
                          {t.onboarding.editLocation}
                        </Text>
                      </Pressable>
                      <Text style={styles.summaryDivider}>•</Text>
                      <Pressable onPress={handleClearLocation}>
                        <Text style={[styles.summaryClear, isTamil && styles.tamilMedium]}>
                          {t.onboarding.clearLocation}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.summaryValue, isTamil && styles.tamilMedium]}>
                    {selectedLocation.displayLabel}
                  </Text>
                  {selectedLocation.secondaryLabel ? (
                    <Text style={styles.summarySub}>{selectedLocation.secondaryLabel}</Text>
                  ) : null}
                </View>
              )}

              {/* 3 Location Selection Cards */}
              <View style={styles.cardsStack}>
                <LocationMethodCard
                  title={t.onboarding.gpsCardTitle}
                  description={t.onboarding.gpsCardDesc}
                  image={GPS_IMG}
                  selected={selectedLocation?.source === 'gps'}
                  isTamil={isTamil}
                  onPress={() => setGpsModalVisible(true)}
                  accessibilityLabel={t.onboarding.gpsCardTitle}
                />

                <LocationMethodCard
                  title={t.onboarding.mapCardTitle}
                  description={t.onboarding.mapCardDesc}
                  image={SATELLITE_IMG}
                  selected={selectedLocation?.source === 'map_pin'}
                  isTamil={isTamil}
                  onPress={() => handleOpenMap(selectedLocation?.coordinates || undefined)}
                  accessibilityLabel={t.onboarding.mapCardTitle}
                />

                <LocationMethodCard
                  title={t.onboarding.manualCardTitle}
                  description={t.onboarding.manualCardDesc}
                  image={MANUAL_IMG}
                  selected={selectedLocation?.source === 'manual_lgd'}
                  isTamil={isTamil}
                  onPress={() => setManualModalVisible(true)}
                  accessibilityLabel={t.onboarding.manualCardTitle}
                />
              </View>

              {/* Multi-Farm Info Card */}
              <View style={styles.multiFarmCard}>
                <Image
                  source={MULTI_FARM_IMG}
                  style={styles.multiFarmPhoto}
                  contentFit="cover"
                  accessible={false}
                />
                <View style={styles.multiFarmText}>
                  <Text style={[styles.multiFarmTitle, isTamil && styles.tamilBold]}>
                    {t.onboarding.multiFarmTitle}
                  </Text>
                  <Text style={[styles.multiFarmDesc, isTamil && styles.tamilMedium]}>
                    {t.onboarding.multiFarmDesc}
                  </Text>
                </View>
              </View>

              {/* Validation / API Error Banner */}
              {errorMsg && (
                <View style={styles.errorBanner}>
                  <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                    {errorMsg}
                  </Text>
                </View>
              )}

              {/* Continue CTA */}
              <View style={styles.ctaWrap}>
                <OnboardingContinueButton
                  label={t.common.continue}
                  loading={isSaving}
                  disabled={!selectedLocation || isSaving}
                  isTamil={isTamil}
                  onPress={handleContinue}
                />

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

      <GpsConfirmModal
        visible={gpsModalVisible}
        onClose={() => setGpsModalVisible(false)}
        onConfirmAtFarm={handleLocationChosen}
        onUseMapInstead={(coords) => handleOpenMap(coords)}
      />

      <ManualLocationModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onConfirm={handleLocationChosen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.onboardingBg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(20,61,36,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 40,
  },
  brandWrap: {
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  sheet: {
    flex: 1,
    marginTop: -28,
    backgroundColor: colors.onboardingBg,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 20,
    paddingHorizontal: spacing.lg,
  },
  inner: {
    gap: 14,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  headingIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.onboardingSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingTextCol: {
    flex: 1,
  },
  title: {
    fontFamily: fontFamilies.outfitBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.onboardingForest,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 20,
    lineHeight: 28,
  },
  subtitle: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onboardingTextMuted,
  },
  subtitleTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 13.5,
    lineHeight: 21,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13.5,
    color: colors.onboardingText,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    borderWidth: 1.25,
    borderColor: colors.onboardingBorder,
    paddingHorizontal: 14,
  },
  inputBoxFocused: {
    borderColor: colors.onboardingForest,
  },
  input: {
    flex: 1,
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 15,
    color: colors.onboardingText,
  },
  summaryCard: {
    backgroundColor: colors.onboardingSage,
    borderRadius: radii.lg,
    borderWidth: 1.25,
    borderColor: colors.onboardingForest,
    padding: 12,
    gap: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    color: colors.onboardingForest,
  },
  summaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryLink: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    color: colors.onboardingForest,
    textDecorationLine: 'underline',
  },
  summaryDivider: {
    color: colors.onboardingTextMuted,
  },
  summaryClear: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    color: '#B42318',
  },
  summaryValue: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14.5,
    color: colors.onboardingText,
  },
  summarySub: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12,
    color: colors.onboardingTextMuted,
  },
  cardsStack: {
    gap: 10,
  },
  multiFarmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.onboardingSage,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    padding: 10,
  },
  multiFarmPhoto: {
    width: 68,
    height: 54,
    borderRadius: radii.md,
  },
  multiFarmText: {
    flex: 1,
    gap: 2,
  },
  multiFarmTitle: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13.5,
    color: colors.onboardingForest,
  },
  multiFarmDesc: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.onboardingTextMuted,
  },
  errorBanner: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.md,
    padding: 10,
  },
  errorText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 13,
    color: '#B42318',
  },
  ctaWrap: {
    marginTop: 4,
    gap: 10,
    alignItems: 'center',
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  skipText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14.5,
    color: colors.onboardingForest,
    textDecorationLine: 'underline',
  },
  tamilBold: {
    fontFamily: fontFamilies.tamilBold,
  },
  tamilMedium: {
    fontFamily: fontFamilies.tamilMedium,
  },
});
