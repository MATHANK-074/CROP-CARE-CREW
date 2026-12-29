import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  getLocationDisplayName,
  searchDistricts,
  searchTaluks,
  searchVillages,
} from '../../services/location/locationDataService';
import type {
  DistrictRecord,
  SelectedFarmLocation,
  TalukRecord,
  VillageRecord,
} from '../../types/location';
import { colors } from '../../theme/colors';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import { useLanguage } from '../../hooks';

type SelectorStep = 'district' | 'taluk' | 'village';

export interface ManualLocationModalProps {
  visible: boolean;
  initialDistrictCode?: string | null;
  initialTalukCode?: string | null;
  initialVillageCode?: string | null;
  onClose: () => void;
  onConfirm: (location: SelectedFarmLocation) => void;
}

export function ManualLocationModal({
  visible,
  onClose,
  onConfirm,
}: ManualLocationModalProps) {
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [step, setStep] = useState<SelectorStep>('district');
  const [query, setQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictRecord | null>(null);
  const [selectedTaluk, setSelectedTaluk] = useState<TalukRecord | null>(null);
  const [selectedVillage, setSelectedVillage] = useState<VillageRecord | null>(null);
  const [useUnlisted, setUseUnlisted] = useState(false);
  const [unlistedText, setUnlistedText] = useState('');

  useEffect(() => {
    if (visible) {
      setQuery('');
    }
  }, [visible, step]);

  const districtItems = useMemo(
    () => (step === 'district' ? searchDistricts(query) : []),
    [step, query]
  );

  const talukItems = useMemo(
    () =>
      step === 'taluk' && selectedDistrict
        ? searchTaluks(selectedDistrict.code, query)
        : [],
    [step, selectedDistrict, query]
  );

  const villageItems = useMemo(
    () =>
      step === 'village' && selectedTaluk
        ? searchVillages(selectedTaluk.code, query)
        : [],
    [step, selectedTaluk, query]
  );

  const handleReset = () => {
    setSelectedDistrict(null);
    setSelectedTaluk(null);
    setSelectedVillage(null);
    setUseUnlisted(false);
    setUnlistedText('');
    setQuery('');
    setStep('district');
  };

  const handleSelectDistrict = (district: DistrictRecord) => {
    setSelectedDistrict(district);
    setSelectedTaluk(null);
    setSelectedVillage(null);
    setUseUnlisted(false);
    setUnlistedText('');
    setQuery('');
    setStep('taluk');
  };

  const handleSelectTaluk = (taluk: TalukRecord) => {
    setSelectedTaluk(taluk);
    setSelectedVillage(null);
    setUseUnlisted(false);
    setUnlistedText('');
    setQuery('');
    setStep('village');
  };

  const handleSelectVillage = (village: VillageRecord) => {
    setSelectedVillage(village);
    setUseUnlisted(false);
  };

  const canConfirm =
    Boolean(selectedDistrict) &&
    Boolean(selectedTaluk) &&
    (Boolean(selectedVillage) || (useUnlisted && unlistedText.trim().length >= 2));

  const handleConfirm = () => {
    if (!selectedDistrict || !selectedTaluk) return;
    const villageName = useUnlisted
      ? unlistedText.trim()
      : selectedVillage?.name || '';
    const villageDisplay = useUnlisted
      ? unlistedText.trim()
      : getLocationDisplayName(selectedVillage, language);
    const talukDisplay = getLocationDisplayName(selectedTaluk, language);
    const districtDisplay = getLocationDisplayName(selectedDistrict, language);

    onConfirm({
      source: 'manual_lgd',
      precision: selectedVillage ? 'village' : 'unknown',
      coordinates: null,
      accuracyMeters: null,
      confirmedByFarmer: true,
      capturedAt: new Date().toISOString(),
      administrative: {
        stateCode: '33',
        stateName: 'Tamil Nadu',
        districtCode: selectedDistrict.code,
        districtName: selectedDistrict.name,
        districtNameTa: selectedDistrict.nameTa,
        talukCode: selectedTaluk.code,
        talukName: selectedTaluk.name,
        talukNameTa: selectedTaluk.nameTa,
        villageCode: selectedVillage?.code || null,
        villageName: selectedVillage?.name || null,
        villageNameTa: selectedVillage?.nameTa || null,
        unlistedLocality: useUnlisted ? unlistedText.trim() : null,
      },
      displayLabel: [villageDisplay || villageName, talukDisplay, districtDisplay]
        .filter(Boolean)
        .join(', '),
      secondaryLabel: 'Tamil Nadu',
    });
    onClose();
  };

  const searchPlaceholder =
    step === 'district'
      ? t.onboarding.searchDistrictPlaceholder
      : step === 'taluk'
      ? t.onboarding.searchTalukPlaceholder
      : t.onboarding.searchVillagePlaceholder;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            style={styles.headerBtn}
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
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {t.onboarding.manualModalTitle}
          </Text>
          <Pressable onPress={handleReset} style={styles.resetBtn}>
            <Text style={[styles.resetText, isTamil && styles.tamilMedium]}>
              {t.onboarding.resetSelection}
            </Text>
          </Pressable>
        </View>

        {/* Step Breadcrumbs */}
        <View style={styles.stepBar}>
          <Pressable
            onPress={() => setStep('district')}
            style={[styles.stepTab, step === 'district' && styles.stepTabActive]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.stepTabText,
                step === 'district' && styles.stepTabTextActive,
                isTamil && styles.tamilMedium,
              ]}
            >
              {selectedDistrict
                ? getLocationDisplayName(selectedDistrict, language)
                : t.onboarding.selectDistrict}
            </Text>
          </Pressable>

          <Pressable
            disabled={!selectedDistrict}
            onPress={() => selectedDistrict && setStep('taluk')}
            style={[
              styles.stepTab,
              step === 'taluk' && styles.stepTabActive,
              !selectedDistrict && styles.stepTabDisabled,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.stepTabText,
                step === 'taluk' && styles.stepTabTextActive,
                isTamil && styles.tamilMedium,
              ]}
            >
              {selectedTaluk
                ? getLocationDisplayName(selectedTaluk, language)
                : t.onboarding.selectTaluk}
            </Text>
          </Pressable>

          <Pressable
            disabled={!selectedTaluk}
            onPress={() => selectedTaluk && setStep('village')}
            style={[
              styles.stepTab,
              step === 'village' && styles.stepTabActive,
              !selectedTaluk && styles.stepTabDisabled,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.stepTabText,
                step === 'village' && styles.stepTabTextActive,
                isTamil && styles.tamilMedium,
              ]}
            >
              {selectedVillage
                ? getLocationDisplayName(selectedVillage, language)
                : useUnlisted && unlistedText.trim()
                ? unlistedText.trim()
                : t.onboarding.selectVillage}
            </Text>
          </Pressable>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M21 21L16.65 16.65M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z"
              stroke={colors.onboardingTextMuted}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.onboardingTextMuted}
            style={[styles.searchInput, isTamil && styles.tamilMedium]}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Unlisted village option in Step 3 */}
        {step === 'village' && (
          <View style={styles.unlistedBox}>
            <Pressable
              onPress={() => {
                setUseUnlisted((v) => !v);
                setSelectedVillage(null);
              }}
              style={styles.unlistedToggle}
            >
              <View style={[styles.checkbox, useUnlisted && styles.checkboxChecked]}>
                {useUnlisted && (
                  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M5 12.5L9.5 17L19 7.5"
                      stroke={colors.white}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                )}
              </View>
              <Text style={[styles.unlistedLabel, isTamil && styles.tamilMedium]}>
                {t.onboarding.unlistedVillageOption}
              </Text>
            </Pressable>

            {useUnlisted && (
              <TextInput
                value={unlistedText}
                onChangeText={setUnlistedText}
                placeholder={t.onboarding.unlistedVillagePlaceholder}
                placeholderTextColor={colors.onboardingTextMuted}
                style={[styles.unlistedInput, isTamil && styles.tamilMedium]}
              />
            )}
          </View>
        )}

        {/* Virtualized FlatList */}
        {step === 'district' && (
          <FlatList
            data={districtItems}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = selectedDistrict?.code === item.code;
              return (
                <Pressable
                  onPress={() => handleSelectDistrict(item)}
                  style={[styles.row, isSelected && styles.rowSelected]}
                >
                  <Text style={[styles.rowTitle, isTamil && styles.tamilMedium]}>
                    {getLocationDisplayName(item, language)}
                  </Text>
                  {isTamil && item.nameTa && item.nameTa !== item.name && (
                    <Text style={styles.rowSub}>{item.name}</Text>
                  )}
                </Pressable>
              );
            }}
          />
        )}

        {step === 'taluk' && (
          <FlatList
            data={talukItems}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = selectedTaluk?.code === item.code;
              return (
                <Pressable
                  onPress={() => handleSelectTaluk(item)}
                  style={[styles.row, isSelected && styles.rowSelected]}
                >
                  <Text style={[styles.rowTitle, isTamil && styles.tamilMedium]}>
                    {getLocationDisplayName(item, language)}
                  </Text>
                </Pressable>
              );
            }}
          />
        )}

        {step === 'village' && !useUnlisted && (
          <FlatList
            data={villageItems}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={25}
            maxToRenderPerBatch={30}
            windowSize={7}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = selectedVillage?.code === item.code;
              return (
                <Pressable
                  onPress={() => handleSelectVillage(item)}
                  style={[styles.row, isSelected && styles.rowSelected]}
                >
                  <Text style={[styles.rowTitle, isTamil && styles.tamilMedium]}>
                    {getLocationDisplayName(item, language)}
                  </Text>
                  {isSelected && (
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M5 12.5L9.5 17L19 7.5"
                        stroke={colors.onboardingForest}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  )}
                </Pressable>
              );
            }}
          />
        )}

        <View style={styles.footer}>
          <Pressable
            disabled={!canConfirm}
            onPress={handleConfirm}
            style={[styles.confirmBtn, !canConfirm && styles.confirmBtnDisabled]}
          >
            <Text style={[styles.confirmBtnText, isTamil && styles.tamilBold]}>
              {t.onboarding.confirmLocation}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.onboardingBg,
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: fontFamilies.outfitBold,
    fontSize: 18,
    color: colors.onboardingForest,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resetText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13,
    color: colors.onboardingForest,
  },
  stepBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  stepTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    alignItems: 'center',
  },
  stepTabActive: {
    backgroundColor: colors.onboardingSage,
    borderColor: colors.onboardingForest,
  },
  stepTabDisabled: {
    opacity: 0.5,
  },
  stepTabText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    color: colors.onboardingText,
  },
  stepTabTextActive: {
    color: colors.onboardingForest,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    minHeight: 48,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 15,
    color: colors.onboardingText,
  },
  unlistedBox: {
    marginBottom: 10,
    gap: 8,
  },
  unlistedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.onboardingForest,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxChecked: {
    backgroundColor: colors.onboardingForest,
  },
  unlistedLabel: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14,
    color: colors.onboardingForest,
  },
  unlistedInput: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.onboardingForest,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    minHeight: 48,
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 15,
    color: colors.onboardingText,
  },
  listContent: {
    paddingBottom: 16,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
  },
  rowSelected: {
    backgroundColor: colors.onboardingSage,
    borderColor: colors.onboardingForest,
  },
  rowTitle: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 15,
    color: colors.onboardingText,
  },
  rowSub: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    color: colors.onboardingTextMuted,
  },
  footer: {
    paddingTop: 10,
  },
  confirmBtn: {
    minHeight: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.45,
  },
  confirmBtnText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 16,
    color: colors.white,
  },
  tamilBold: {
    fontFamily: fontFamilies.tamilBold,
  },
  tamilMedium: {
    fontFamily: fontFamilies.tamilMedium,
  },
});
