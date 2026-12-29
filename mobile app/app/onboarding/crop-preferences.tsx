import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { CropPreferenceCard } from '../../components/onboarding/CropPreferenceCard';
import {
  CROP_CATALOGUE,
  CROP_CATEGORY_ORDER,
  filterCropCatalogue,
  togglePreferredCropId,
  type CropCategoryId,
} from '../../data/cropCatalogue';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { useAddFarm } from '../../context/AddFarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  TOTAL_ONBOARDING_STEPS,
  type FarmingIntentId,
} from '../../types/onboarding';
import type { FarmRecord } from '../../types/location';

const PRIMARY_GREEN = '#164521';
const PRIMARY_TEXT = '#142A10';
const SECONDARY_TEXT = '#52634D';
const SELECTED_SURFACE = '#EDF6E5';
const CARD_BORDER = '#D8E4D2';
const LIME_ACCENT = '#A3D95C';

const HERO_BG = require('../../assets/images/onboarding/crop-preferences/crop-preferences-background.webp');
const FARM_THUMB = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

const INITIAL_VISIBLE_CROPS = 6;

export default function CropPreferencesScreen() {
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
    updateCropPreferencesDraft,
    saveCropPreferencesAndContinue,
    skipCropPreferencesAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const [serverFarm, setServerFarm] = useState<FarmRecord | null>(null);
  const [farmingIntent, setFarmingIntent] = useState<FarmingIntentId | null>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.cropPreferences.farmingIntent ?? null
      : isAddMode
      ? addFarmDraft?.cropPreferences.farmingIntent ?? null
      : draft?.cropPreferences?.farmingIntent ?? null
  );
  const [preferredCropIds, setPreferredCropIds] = useState<string[]>(() =>
    isEditFarmMode
      ? editFarmDraft?.editable.cropPreferences.preferredCropIds ?? []
      : isAddMode
      ? addFarmDraft?.cropPreferences.preferredCropIds ?? []
      : draft?.cropPreferences?.preferredCropIds ?? []
  );
  const [needsCropSuggestions, setNeedsCropSuggestions] = useState<boolean>(() =>
    isEditFarmMode
      ? Boolean(editFarmDraft?.editable.cropPreferences.needsCropSuggestions)
      : isAddMode
      ? Boolean(addFarmDraft?.cropPreferences.needsCropSuggestions)
      : draft?.cropPreferences?.needsCropSuggestions ?? false
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CropCategoryId>('all');
  const [showAllCrops, setShowAllCrops] = useState(false);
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
      setServerFarm(res.data);
    });
    return () => {
      active = false;
    };
  }, [session, activeFarmId, draft?.farmLocation?.farmId]);

  const isWideTablet = width >= 900;
  const isTablet = width >= 600;
  const useIntentRowGrid = !isTamil && width >= 375;

  const cropCardWidth = isWideTablet
    ? { width: '23.8%' as const }
    : isTablet
      ? { width: '32%' as const }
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

  const filteredCrops = useMemo(
    () => filterCropCatalogue(CROP_CATALOGUE, searchQuery, selectedCategory),
    [searchQuery, selectedCategory]
  );

  const isDefaultUnexpandedView =
    !showAllCrops && searchQuery.trim().length === 0 && selectedCategory === 'all';

  const visibleCrops = useMemo(
    () =>
      isDefaultUnexpandedView
        ? filteredCrops.slice(0, INITIAL_VISIBLE_CROPS)
        : filteredCrops,
    [filteredCrops, isDefaultUnexpandedView]
  );

  const selectedCropItems = useMemo(
    () =>
      preferredCropIds
        .map((id) => CROP_CATALOGUE.find((c) => c.cropId === id))
        .filter((c): c is (typeof CROP_CATALOGUE)[number] => Boolean(c)),
    [preferredCropIds]
  );

  const handleSelectIntent = (intent: FarmingIntentId) => {
    const next = farmingIntent === intent ? null : intent;
    setFarmingIntent(next);
    updateCropPreferencesDraft({ farmingIntent: next });
  };

  const handleToggleSuggestions = (nextVal?: boolean) => {
    const next = typeof nextVal === 'boolean' ? nextVal : !needsCropSuggestions;
    setNeedsCropSuggestions(next);
    setErrorMsg(null);
    updateCropPreferencesDraft({ needsCropSuggestions: next });
  };

  const handleToggleCrop = (cropId: string) => {
    const next = togglePreferredCropId(preferredCropIds, cropId);
    setPreferredCropIds(next);
    setErrorMsg(null);
    updateCropPreferencesDraft({ preferredCropIds: next });
  };

  const handleContinue = async () => {
    if (isSaving) return;
    if (preferredCropIds.length === 0 && !needsCropSuggestions) {
      setErrorMsg(t.onboarding.cpValidationError);
      return;
    }

    if (isEditFarmMode) {
      updateEditSection('cropPreferences', {
        farmingIntent,
        preferredCropIds,
        needsCropSuggestions,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      updateAddFarmDraft((prev) => ({
        ...prev,
        cropPreferences: {
          farmingIntent,
          preferredCropIds,
          needsCropSuggestions,
        },
      }));
      markAddFarmCompleted(5, 6);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/livestock-details?mode=add');
      }
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    await saveCropPreferencesAndContinue({
      farmingIntent,
      preferredCropIds,
      needsCropSuggestions,
    });
    setIsSaving(false);

    router.push('/onboarding/livestock-details');
  };

  const handleSkip = async () => {
    if (isSaving) return;
    if (isEditFarmMode) {
      updateEditSection('cropPreferences', {
        farmingIntent,
        preferredCropIds,
        needsCropSuggestions,
      });
      router.back();
      return;
    }

    if (isAddMode) {
      markAddFarmSkipped(5, 6);
      if (returnTo === 'review') {
        router.replace('/my-farms/review');
      } else {
        router.push('/onboarding/livestock-details?mode=add');
      }
      return;
    }
    setIsSaving(true);
    await skipCropPreferencesAndContinue();
    setIsSaving(false);
    router.push('/onboarding/livestock-details');
  };

  const getCategoryLabel = (cat: CropCategoryId): string => {
    switch (cat) {
      case 'vegetables':
        return t.onboarding.cpCatVegetables;
      case 'spices':
        return t.onboarding.cpCatSpices;
      case 'cereals':
        return t.onboarding.cpCatCereals;
      case 'millets':
        return t.onboarding.cpCatMillets;
      case 'oilseeds':
        return t.onboarding.cpCatOilseeds;
      case 'cash_crops':
        return t.onboarding.cpCatCashCrops;
      case 'all':
      default:
        return t.onboarding.cpCatAll;
    }
  };

  const intentOptions: Array<{
    id: FarmingIntentId;
    title: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'currently_growing',
      title: t.onboarding.cpIntentGrowing,
      icon: (
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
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
      id: 'planning_to_grow',
      title: t.onboarding.cpIntentPlanning,
      icon: (
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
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
      id: 'land_empty',
      title: t.onboarding.cpIntentEmpty,
      icon: (
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 17H21M6 13H18M9 9H15"
            stroke={PRIMARY_GREEN}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
  ];

  const selectedCountText =
    preferredCropIds.length === 1
      ? t.onboarding.cpSelectedCountSingular
      : `${preferredCropIds.length} ${t.onboarding.cpSelectedCountPlural}`;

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
          {/* Top Hero Section: vibrant right landscape + localized left readability scrim */}
          <View style={styles.heroSection}>
            <Image
              source={HERO_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="right"
              accessible={false}
            />

            {/* Localized horizontal white-to-transparent gradient behind left heading */}
            <LinearGradient
              colors={[
                'rgba(255, 255, 255, 0.92)',
                'rgba(255, 255, 255, 0.72)',
                'rgba(255, 255, 255, 0.14)',
                'rgba(255, 255, 255, 0)',
              ]}
              locations={[0, 0.42, 0.72, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            {/* Smooth bottom fade into pure #FFFFFF */}
            <LinearGradient
              colors={['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.78)', '#FFFFFF']}
              locations={[0.64, 0.86, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            <View
              style={[
                styles.heroInner,
                isWideTablet && styles.containerWide,
                { paddingTop: Math.max(insets.top, 12) + 4 },
              ]}
            >
              <View style={styles.topHeader}>
                <KrishiGuardBrand compact variant="dark" />
              </View>

              {!isEditFarmMode && (
                <View style={styles.progressStrip}>
                  <OnboardingProgress
                    currentStep={isAddMode ? 5 : 7}
                    totalSteps={isAddMode ? 7 : TOTAL_ONBOARDING_STEPS}
                    completedSteps={isAddMode ? (addFarmDraft?.completedSteps ?? []) as any : completedSteps}
                    currentStepTitle={isTamil ? 'பயிர் விருப்பங்கள்' : 'Crop Preferences'}
                    isTamil={isTamil}
                    stepLabel={
                      isAddMode
                        ? isTamil
                          ? 'படி 5 / 7'
                          : 'Step 5 of 7'
                        : isTamil
                        ? 'படி 7 / 8'
                        : 'Step 7 of 8'
                    }
                  />
                </View>
              )}

              <View style={styles.headingWrap}>
                <Text
                  style={[styles.title, isTamil && styles.titleTamil]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.onboarding.cpTitle}
                </Text>
                <Text
                  style={[styles.subtitle, isTamil && styles.tamilMedium]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.onboarding.cpSubtitle}
                </Text>
              </View>
            </View>
          </View>

          {/* Pure White Content Area */}
          <View style={[styles.whiteContent, isWideTablet && styles.containerWide]}>
            {/* Balanced Farming Intent */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {t.onboarding.cpIntentTitle}
              </Text>

              {useIntentRowGrid ? (
                <View style={styles.intentThreeColRow}>
                  {intentOptions.map((opt) => {
                    const selected = farmingIntent === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => handleSelectIntent(opt.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        style={[
                          styles.intentColCard,
                          selected ? styles.intentCardSelected : styles.intentCardIdle,
                        ]}
                      >
                        <View style={styles.intentColTop}>
                          <View style={styles.intentIconBadge}>{opt.icon}</View>
                          <View
                            style={[
                              styles.intentRadio,
                              selected && styles.intentRadioSelected,
                            ]}
                          >
                            {selected && (
                              <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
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
                            styles.intentColText,
                            selected && styles.intentTextSelected,
                          ]}
                        >
                          {opt.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.intentStack}>
                  {intentOptions.map((opt) => {
                    const selected = farmingIntent === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => handleSelectIntent(opt.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        style={[
                          styles.intentRowCard,
                          selected ? styles.intentCardSelected : styles.intentCardIdle,
                        ]}
                      >
                        <View style={styles.intentRowLeft}>
                          <View style={styles.intentIconBadge}>{opt.icon}</View>
                          <Text
                            style={[
                              styles.intentRowText,
                              isTamil && styles.tamilBold,
                              selected && styles.intentTextSelected,
                            ]}
                          >
                            {opt.title}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.intentRadio,
                            selected && styles.intentRadioSelected,
                          ]}
                        >
                          {selected && (
                            <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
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
              )}

              {/* Independent Crop Suggestions Toggle Row */}
              <Pressable
                onPress={() => handleToggleSuggestions()}
                accessibilityRole="switch"
                accessibilityState={{ checked: needsCropSuggestions }}
                style={styles.suggestionRow}
              >
                <View style={styles.suggestionIconBadge}>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 3L14.2 8.2L19.5 9L15.6 12.7L16.6 18L12 15.4L7.4 18L8.4 12.7L4.5 9L9.8 8.2L12 3Z"
                      stroke={PRIMARY_GREEN}
                      strokeWidth={1.9}
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
                <View style={styles.suggestionTextCol}>
                  <Text style={[styles.suggestionTitle, isTamil && styles.tamilBold]}>
                    {t.onboarding.cpNeedSuggestions}
                  </Text>
                  <Text style={[styles.suggestionDesc, isTamil && styles.tamilMedium]}>
                    {t.onboarding.cpNeedSuggestionsDesc}
                  </Text>
                </View>
                <Switch
                  value={needsCropSuggestions}
                  onValueChange={(v) => handleToggleSuggestions(v)}
                  trackColor={{ false: '#CFD9C9', true: PRIMARY_GREEN }}
                  thumbColor="#FFFFFF"
                />
              </Pressable>
            </View>

            {/* Editorial Crop Selection Heading */}
            <View style={styles.cropSectionHeader}>
              <View style={styles.cropSectionLeft}>
                <View style={styles.cropSectionIcon}>
                  <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 20V11M12 11C12 7.5 14.5 5 18 5C18 8.5 15.5 11 12 11ZM12 13C12 10 9.5 7.5 6 7.5C6 10.5 8.5 13 12 13Z"
                      stroke={PRIMARY_GREEN}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
                <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                  {t.onboarding.cpChooseTitle}
                </Text>
              </View>
              <View style={styles.multiBadge}>
                <Text style={[styles.multiBadgeText, isTamil && styles.tamilMedium]}>
                  {t.onboarding.wrMultipleSelectionBadge}
                </Text>
              </View>
            </View>

            {/* Search & Category Filter */}
            <View style={styles.searchWrap}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M21 21L16.65 16.65M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z"
                  stroke={SECONDARY_TEXT}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </Svg>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t.onboarding.cpSearchPlaceholder}
                placeholderTextColor={SECONDARY_TEXT}
                style={[styles.searchInput, isTamil && styles.tamilMedium]}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {searchQuery.length > 0 && (
                <Pressable
                  onPress={() => setSearchQuery('')}
                  accessibilityLabel="Clear search"
                  style={styles.clearSearchBtn}
                >
                  <Text style={styles.clearSearchText}>✕</Text>
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
            >
              {CROP_CATEGORY_ORDER.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[styles.catPill, active ? styles.catPillActive : styles.catPillIdle]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.catText,
                        active ? styles.catTextActive : styles.catTextIdle,
                        isTamil && styles.tamilBold,
                      ]}
                    >
                      {getCategoryLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Compact Crop Grid (initial 6 crops, expandable via View All Crops) */}
            {visibleCrops.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, isTamil && styles.tamilMedium]}>
                  {t.onboarding.cpEmptySearch}
                </Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {visibleCrops.map((crop) => (
                  <CropPreferenceCard
                    key={crop.cropId}
                    name={isTamil ? crop.tamilName : crop.englishName}
                    image={crop.image}
                    selected={preferredCropIds.includes(crop.cropId)}
                    isTamil={isTamil}
                    onPress={() => handleToggleCrop(crop.cropId)}
                    style={cropCardWidth}
                  />
                ))}
              </View>
            )}

            {/* View All Crops / Show Less toggle when browsing All Crops without search */}
            {searchQuery.trim().length === 0 &&
              selectedCategory === 'all' &&
              filteredCrops.length > INITIAL_VISIBLE_CROPS && (
                <Pressable
                  onPress={() => setShowAllCrops((v) => !v)}
                  style={({ pressed }) => [styles.viewAllBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.viewAllText, isTamil && styles.tamilBold]}>
                    {showAllCrops
                      ? t.onboarding.cpShowLessCrops
                      : `${t.onboarding.cpViewAllCrops} (${filteredCrops.length}) >`}
                  </Text>
                </Pressable>
              )}

            {/* Selected Crop Summary (includes selections even outside initial 6) */}
            {selectedCropItems.length > 0 && (
              <View style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                  <View style={styles.summaryHeader}>
                    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 20V11M12 11C12 7.5 14.5 5 18 5C18 8.5 15.5 11 12 11ZM12 13C12 10 9.5 7.5 6 7.5C6 10.5 8.5 13 12 13Z"
                        stroke={PRIMARY_GREEN}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                    <Text style={[styles.summaryCount, isTamil && styles.tamilBold]}>
                      {selectedCountText}
                    </Text>
                  </View>
                  {!showAllCrops && (
                    <Pressable onPress={() => setShowAllCrops(true)}>
                      <Text style={[styles.summaryViewAllLink, isTamil && styles.tamilBold]}>
                        {t.onboarding.cpViewAllCrops} &gt;
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={styles.chipsWrap}>
                  {selectedCropItems.map((item) => (
                    <Pressable
                      key={item.cropId}
                      onPress={() => handleToggleCrop(item.cropId)}
                      style={styles.selectedChip}
                    >
                      <Text style={[styles.selectedChipText, isTamil && styles.tamilMedium]}>
                        {isTamil ? item.tamilName : item.englishName} ✕
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <View style={styles.errorBanner}>
                <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                  {errorMsg}
                </Text>
              </View>
            )}

            {/* Navigation Buttons */}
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
                      router.replace('/onboarding/water-resources');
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
  heroSection: { width: '100%', position: 'relative', overflow: 'hidden' },
  heroInner: {
    width: '100%',
    paddingHorizontal: spacing.md,
    paddingBottom: 14,
    gap: 11,
  },
  whiteContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    gap: 14,
  },
  containerWide: { maxWidth: 880, alignSelf: 'center' },
  topHeader: { flexDirection: 'row', alignItems: 'center' },
  progressStrip: { paddingHorizontal: 2, paddingVertical: 2 },
  headingWrap: { gap: 3, paddingHorizontal: 2, maxWidth: '78%' },
  title: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 28,
    lineHeight: 33,
    color: PRIMARY_TEXT,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 22,
    lineHeight: 29,
  },
  subtitle: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13.5,
    lineHeight: 19,
    color: SECONDARY_TEXT,
  },
  farmSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 9,
  },
  farmThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: SELECTED_SURFACE,
  },
  farmSummaryText: { flex: 1, gap: 1 },
  farmSummaryLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14.5,
    color: PRIMARY_TEXT,
  },
  farmSummaryLocation: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
    color: SECONDARY_TEXT,
  },
  farmSummaryMissing: { color: PRIMARY_GREEN },
  editPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 34,
    borderRadius: radii.pill,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    justifyContent: 'center',
  },
  editPillText: { fontFamily: fontFamilies.bodyBold, fontSize: 12.5, color: PRIMARY_GREEN },
  sectionBlock: { gap: 10 },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: fontFamilies.displayBold,
    fontSize: 20,
    lineHeight: 25,
    color: PRIMARY_TEXT,
  },
  intentThreeColRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  intentColCard: {
    width: '32%',
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 10,
    minHeight: 84,
    justifyContent: 'space-between',
    gap: 6,
  },
  intentColTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  intentColText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    lineHeight: 16,
    color: PRIMARY_TEXT,
    textAlign: 'center',
  },
  intentStack: { gap: 8 },
  intentRowCard: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  intentRowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  intentRowText: {
    flex: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: PRIMARY_TEXT,
  },
  intentCardIdle: { backgroundColor: '#FFFFFF', borderColor: CARD_BORDER },
  intentCardSelected: { backgroundColor: SELECTED_SURFACE, borderColor: PRIMARY_GREEN },
  intentIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intentRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intentRadioSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
  },
  intentTextSelected: { color: PRIMARY_GREEN },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    backgroundColor: SELECTED_SURFACE,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 54,
  },
  suggestionIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTextCol: { flex: 1, gap: 1 },
  suggestionTitle: { fontFamily: fontFamilies.bodyBold, fontSize: 14, color: PRIMARY_TEXT },
  suggestionDesc: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: SECONDARY_TEXT },
  cropSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  cropSectionLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cropSectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: SELECTED_SURFACE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  multiBadgeText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: PRIMARY_GREEN },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: CARD_BORDER,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    color: PRIMARY_TEXT,
  },
  clearSearchBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: { fontSize: 12, color: PRIMARY_GREEN, fontWeight: '700' },
  categoryRow: { gap: 8, paddingVertical: 2 },
  catPill: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catPillIdle: { backgroundColor: '#FFFFFF', borderColor: CARD_BORDER },
  catPillActive: { backgroundColor: PRIMARY_GREEN, borderColor: PRIMARY_GREEN },
  catText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5 },
  catTextIdle: { color: PRIMARY_GREEN },
  catTextActive: { color: '#FFFFFF' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  viewAllBtn: {
    minHeight: 44,
    borderRadius: radii.pill,
    borderWidth: 1.25,
    borderColor: CARD_BORDER,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  viewAllText: { fontFamily: fontFamilies.bodyBold, fontSize: 13.5, color: PRIMARY_GREEN },
  emptyBox: {
    paddingVertical: 22,
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  emptyText: { fontFamily: fontFamilies.bodyMedium, fontSize: 14, color: SECONDARY_TEXT },
  summaryCard: {
    backgroundColor: SELECTED_SURFACE,
    borderRadius: 16,
    borderWidth: 1.25,
    borderColor: CARD_BORDER,
    padding: 12,
    gap: 8,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  summaryCount: { fontFamily: fontFamilies.bodyBold, fontSize: 14, color: PRIMARY_GREEN },
  summaryViewAllLink: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
    color: PRIMARY_GREEN,
    textDecorationLine: 'underline',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectedChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: PRIMARY_GREEN,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  selectedChipText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
    color: PRIMARY_GREEN,
  },
  errorBanner: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.md,
    padding: 10,
  },
  errorText: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: '#B42318' },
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
  },
  continueText: { fontFamily: fontFamilies.displayBold, fontSize: 17, color: '#FFFFFF' },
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
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPillText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 14, color: PRIMARY_GREEN },
  skipBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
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
