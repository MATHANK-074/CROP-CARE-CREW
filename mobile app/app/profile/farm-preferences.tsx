import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import { CROP_CATALOGUE } from '../../data/cropCatalogue';
import { fetchFarmPlotsApi } from '../../services/plotService';
import {
  fetchFarmPreferences,
  formatCanonicalAcres,
  updateFarmPreferences,
  type FarmingMethodCode,
  type IrrigationMethodCode,
  type LandMeasurementUnit,
} from '../../services/farmPreferencesService';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import { LocationPinIcon } from '../../components/home/HomeIcons';
import type { FarmRecord } from '../../types/location';
import type { PhysicalPlotRecord } from '../../types/plot';

const FARM_THUMB_IMG = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

export interface FarmPreferencesDraft {
  defaultFarmId: string | null;
  preferredCropId: string | null;
  defaultFieldId: string | null;
  farmingMethod: string | null;
  irrigationMethod: string | null;
  landMeasurement: string;
  rememberLastActiveFarm: boolean;
}

interface PickerOption {
  value: string;
  label: string;
  subLabel?: string;
}

type ActivePickerKey =
  | 'defaultFarm'
  | 'preferredCrop'
  | 'defaultField'
  | 'farmingMethod'
  | 'irrigationMethod'
  | 'landMeasurement'
  | null;

function SproutIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21V11M12 11C12 7.5 15 5 19 5C19 9 16.5 11.5 12 11.5M12 13C12 9.5 9 7 5 7C5 11 7.5 13.5 12 13.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function LayersIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3L3 8L12 13L21 8L12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3 12.5L12 17.5L21 12.5M3 17L12 22L21 17"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DropletIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3C12 3 6 10.2 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.2 12 3 12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function RulerIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={3}
        y={7}
        width={18}
        height={10}
        rx={2}
        stroke={color}
        strokeWidth={2}
      />
      <Path
        d="M7 7V11M11 7V10M15 7V11M19 7V10"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function HistoryRefreshIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 12A9 9 0 1 0 6 5.3L3 8M3 3V8H8M12 7V12L15.5 14"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckIcon({ size = 16, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13L9 17L19 7"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChevronDownIcon({ size = 16, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9L12 15L18 9"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function FarmBarnIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 11L12 4L21 11V20H15V14H9V20H3V11Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={9.5} r={1.2} fill={color} />
    </Svg>
  );
}

function formatFarmLocation(farm: FarmRecord | null, fallback: string): string {
  if (!farm) return fallback;
  const parts = [
    farm.village || farm.administrativeLocation?.villageName,
    farm.taluk || farm.administrativeLocation?.talukName,
    farm.district || farm.administrativeLocation?.districtName,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return Array.from(new Set(parts)).slice(0, 2).join(', ');
  }
  return farm.state || fallback;
}

function buildInitialDraft(
  farms: FarmRecord[],
  activeFarm: FarmRecord | null,
  contextDefaultFarmId: string | null
): FarmPreferencesDraft {
  const nonArchived = farms.filter((f) => f.cultivationStatus !== 'archived');
  const chosenFarm =
    nonArchived.find((f) => f.farmId === contextDefaultFarmId) ||
    activeFarm ||
    nonArchived[0] ||
    null;

  const prefCrop = chosenFarm?.cropPreferences?.preferredCropIds?.[0] || null;
  const method = chosenFarm?.farmingPreferences?.farmingMethod || null;
  const irr = chosenFarm?.waterResources?.irrigationMethods?.[0] || null;
  const unit = chosenFarm?.areaUnit === 'hectares'
    ? 'hectare'
    : chosenFarm?.areaUnit === 'cents'
      ? 'cent'
      : 'acre';

  return {
    defaultFarmId: chosenFarm?.farmId || null,
    preferredCropId: prefCrop,
    defaultFieldId: null,
    farmingMethod: method && method !== 'undecided' ? method : null,
    irrigationMethod:
      irr && irr !== 'not_sure'
        ? irr === 'surface'
          ? 'flood'
          : irr === 'rain_dependent'
            ? 'rainfed'
            : irr
        : null,
    landMeasurement: unit,
    rememberLastActiveFarm: true,
  };
}

function areDraftsEqual(a: FarmPreferencesDraft, b: FarmPreferencesDraft): boolean {
  return (
    a.defaultFarmId === b.defaultFarmId &&
    a.preferredCropId === b.preferredCropId &&
    a.defaultFieldId === b.defaultFieldId &&
    a.farmingMethod === b.farmingMethod &&
    a.irrigationMethod === b.irrigationMethod &&
    a.landMeasurement === b.landMeasurement &&
    a.rememberLastActiveFarm === b.rememberLastActiveFarm
  );
}

export default function FarmPreferencesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session } = useAuth();
  const { t, language } = useLanguage();
  const { syncLandAreaLocally } = useUnitsFormat();
  const isTamil = language === 'ta';
  const fp = t.farmPreferences;
  const { farms, activeFarm, defaultFarmId: contextDefaultFarmId, isLoadingFarms } = useFarm();

  const nonArchivedFarms = useMemo(
    () => farms.filter((f) => f.cultivationStatus !== 'archived'),
    [farms]
  );

  const initialBaseline = useMemo(
    () => buildInitialDraft(nonArchivedFarms, activeFarm, contextDefaultFarmId),
    [nonArchivedFarms, activeFarm, contextDefaultFarmId]
  );

  const [draft, setDraft] = useState<FarmPreferencesDraft>(initialBaseline);
  const [savedPreview, setSavedPreview] = useState<FarmPreferencesDraft>(initialBaseline);
  const [activePicker, setActivePicker] = useState<ActivePickerKey>(null);
  const [plots, setPlots] = useState<PhysicalPlotRecord[]>([]);
  const [loadingPlots, setLoadingPlots] = useState(false);
  const [loadingPrefs, setLoadingPrefs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [userVersion, setUserVersion] = useState<number>(1);
  const [farmVersion, setFarmVersion] = useState<number>(1);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  const isDirty = !areDraftsEqual(draft, savedPreview);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const targetFarmIdForFields = draft.defaultFarmId || activeFarm?.farmId || null;

  // Load saved preferences from backend (or offline cache) for current user & active/target farm
  useEffect(() => {
    let cancelled = false;
    async function loadSaved() {
      if (!session) return;
      setLoadingPrefs(true);
      const res = await fetchFarmPreferences(session, targetFarmIdForFields);
      if (cancelled) return;
      setLoadingPrefs(false);
      setPendingSyncCount(res.pendingCount || 0);
      if (res.ok && res.data) {
        const u = res.data.userPreferences;
        const f = res.data.farmPreferences;
        setUserVersion(u.version || 1);
        setFarmVersion(f?.version || 1);
        const loaded: FarmPreferencesDraft = {
          defaultFarmId: u.defaultFarmId ?? null,
          preferredCropId: f?.preferredCropId ?? null,
          defaultFieldId: f?.defaultFieldId ?? null,
          farmingMethod: f?.farmingMethod ?? null,
          irrigationMethod: f?.irrigationMethod ?? null,
          landMeasurement: u.landMeasurement || 'acre',
          rememberLastActiveFarm: u.rememberLastActiveFarm !== false,
        };
        setDraft(loaded);
        setSavedPreview(loaded);
        setValidationError(null);
      } else if (res.errorCode !== 'OFFLINE') {
        setValidationError(res.message || fp.loadError);
      }
    }
    loadSaved();
    return () => {
      cancelled = true;
    };
  }, [session, targetFarmIdForFields, fp.loadError]);

  useEffect(() => {
    let cancelled = false;
    async function loadPlots() {
      if (!session || !targetFarmIdForFields) {
        setPlots([]);
        return;
      }
      setLoadingPlots(true);
      const res = await fetchFarmPlotsApi(session, targetFarmIdForFields);
      if (cancelled) return;
      setLoadingPlots(false);
      if (res.ok && Array.isArray(res.data)) {
        const activeOnly = res.data.filter((p) => p.status === 'active');
        setPlots(activeOnly);
        setDraft((prev) =>
          prev.defaultFieldId && !activeOnly.some((p) => p.plotId === prev.defaultFieldId)
            ? { ...prev, defaultFieldId: null }
            : prev
        );
      } else {
        setPlots([]);
      }
    }
    loadPlots();
    return () => {
      cancelled = true;
    };
  }, [session, targetFarmIdForFields]);

  const stackRowControls = width < 395 || isTamil;

  const selectedDefaultFarm = useMemo(
    () => nonArchivedFarms.find((f) => f.farmId === draft.defaultFarmId) || null,
    [nonArchivedFarms, draft.defaultFarmId]
  );

  const cropOptions = useMemo<PickerOption[]>(() => {
    const catalogueItems = CROP_CATALOGUE.map((c) => ({
      value: c.cropId,
      label: isTamil ? c.tamilName : c.englishName,
      subLabel: isTamil ? c.englishName : c.tamilName,
    }));
    return [
      { value: '__none__', label: fp.notSelected },
      ...catalogueItems,
      { value: 'other', label: fp.otherOption },
    ];
  }, [fp.notSelected, fp.otherOption, isTamil]);

  const fieldOptions = useMemo<PickerOption[]>(() => {
    const unit = (draft.landMeasurement || 'acre') as LandMeasurementUnit;
    const mapped = plots.map((p) => {
      const areaAcres = Number(p.canonicalAreaAcres ?? p.area ?? 0);
      const areaStr = Number.isFinite(areaAcres) && areaAcres > 0
        ? formatCanonicalAcres(areaAcres, unit, isTamil)
        : '';
      return {
        value: p.plotId,
        label: areaStr ? `${p.name} — ${areaStr}` : p.name,
      };
    });
    return [{ value: '__none__', label: fp.notSelected }, ...mapped];
  }, [plots, fp.notSelected, draft.landMeasurement, isTamil]);

  const farmingMethodOptions = useMemo<PickerOption[]>(
    () => [
      { value: '__none__', label: fp.notSelected },
      { value: 'conventional', label: fp.methodConventional },
      { value: 'organic', label: fp.methodOrganic },
      { value: 'natural', label: fp.methodNatural },
      { value: 'integrated', label: fp.methodIntegrated },
      { value: 'other', label: fp.otherOption },
    ],
    [fp]
  );

  const irrigationMethodOptions = useMemo<PickerOption[]>(
    () => [
      { value: '__none__', label: fp.notSelected },
      { value: 'drip', label: fp.irrDrip },
      { value: 'sprinkler', label: fp.irrSprinkler },
      { value: 'flood', label: fp.irrFlood },
      { value: 'furrow', label: fp.irrFurrow },
      { value: 'rainfed', label: fp.irrRainfed },
      { value: 'other', label: fp.otherOption },
    ],
    [fp]
  );

  const landMeasurementOptions = useMemo<PickerOption[]>(
    () => [
      { value: 'acre', label: fp.unitAcre },
      { value: 'cent', label: fp.unitCent },
      { value: 'hectare', label: fp.unitHectare },
      { value: 'sqft', label: fp.unitSqFt },
      { value: 'sqm', label: fp.unitSqM },
    ],
    [fp]
  );

  const farmOptions = useMemo<PickerOption[]>(
    () =>
      nonArchivedFarms.map((f) => ({
        value: f.farmId,
        label: f.name,
        subLabel: formatFarmLocation(f, t.profile.notAvailable),
      })),
    [nonArchivedFarms, t.profile.notAvailable]
  );

  const resolveLabel = useCallback(
    (options: PickerOption[], val: string | null, fallback: string) => {
      if (!val) return fallback;
      return options.find((o) => o.value === val)?.label || fallback;
    },
    []
  );

  const handleBack = () => {
    if (isDirty) {
      if (Platform.OS === 'web') {
        setShowUnsavedModal(true);
      } else {
        Alert.alert(fp.unsavedTitle, fp.unsavedDesc, [
          { text: fp.unsavedKeepEditing, style: 'cancel' },
          {
            text: fp.unsavedDiscard,
            style: 'destructive',
            onPress: () => {
              setDraft(savedPreview);
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            },
          },
          {
            text: fp.unsavedSaveChanges,
            onPress: () => {
              void persistDraft(true);
            },
          },
        ]);
      }
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const persistDraft = async (navigateAfterSave = false) => {
    if (isSaving || !session) return false;
    setValidationError(null);
    if (nonArchivedFarms.length > 0 && !draft.defaultFarmId && (draft.preferredCropId || draft.defaultFieldId || draft.farmingMethod || draft.irrigationMethod)) {
      setValidationError(fp.validationSelectFarm);
      return false;
    }

    setIsSaving(true);
    const res = await updateFarmPreferences(session, {
      farmId: targetFarmIdForFields,
      defaultFarmId: draft.defaultFarmId,
      rememberLastActiveFarm: draft.rememberLastActiveFarm,
      landMeasurement: (draft.landMeasurement || 'acre') as LandMeasurementUnit,
      ...(targetFarmIdForFields
        ? {
            preferredCropId: draft.preferredCropId,
            defaultFieldId: draft.defaultFieldId,
            farmingMethod: (draft.farmingMethod || null) as FarmingMethodCode | null,
            irrigationMethod: (draft.irrigationMethod || null) as IrrigationMethodCode | null,
            farmVersion,
          }
        : {}),
      userVersion,
    });
    setIsSaving(false);

    if (res.ok && res.offlineQueued) {
      syncLandAreaLocally((draft.landMeasurement || 'acre') as LandMeasurementUnit);
      setPendingSyncCount((c) => c + 1);
      setSavedPreview(draft);
      setToastMessage(fp.offlineQueuedBanner);
      if (navigateAfterSave) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
      return true;
    }

    if (res.ok && res.data) {
      const u = res.data.userPreferences;
      syncLandAreaLocally(u.landMeasurement);
      const f = res.data.farmPreferences;
      setUserVersion(u.version || userVersion + 1);
      setFarmVersion(f?.version || farmVersion + 1);
      const confirmed: FarmPreferencesDraft = {
        defaultFarmId: u.defaultFarmId ?? null,
        preferredCropId: f?.preferredCropId ?? null,
        defaultFieldId: f?.defaultFieldId ?? null,
        farmingMethod: f?.farmingMethod ?? null,
        irrigationMethod: f?.irrigationMethod ?? null,
        landMeasurement: u.landMeasurement || 'acre',
        rememberLastActiveFarm: u.rememberLastActiveFarm !== false,
      };
      setDraft(confirmed);
      setSavedPreview(confirmed);
      setToastMessage(fp.previewSavedBanner);
      if (navigateAfterSave) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
      return true;
    }

    if (res.errorCode === 'PREFERENCES_VERSION_CONFLICT' && res.latest) {
      const u = res.latest.userPreferences;
      const f = res.latest.farmPreferences;
      setUserVersion(u.version || 1);
      setFarmVersion(f?.version || 1);
      setValidationError(fp.conflictError);
      return false;
    }

    setValidationError(res.message || fp.saveError);
    return false;
  };

  const handleSavePreview = () => {
    void persistDraft(false);
  };

  const handleConfirmReset = () => {
    const cleanDefault: FarmPreferencesDraft = {
      defaultFarmId: null,
      preferredCropId: null,
      defaultFieldId: null,
      farmingMethod: null,
      irrigationMethod: null,
      landMeasurement: draft.landMeasurement || 'acre',
      rememberLastActiveFarm: true,
    };
    setDraft(cleanDefault);
    setValidationError(null);
    setShowResetModal(false);
  };

  const activePickerConfig = useMemo(() => {
    if (activePicker === 'defaultFarm') {
      return {
        title: fp.defaultFarmSelectionTitle,
        options: farmOptions,
        selectedValue: draft.defaultFarmId || '',
        onSelect: (val: string) => {
          setDraft((prev) => ({
            ...prev,
            defaultFarmId: val,
            defaultFieldId: prev.defaultFarmId === val ? prev.defaultFieldId : null,
          }));
          setValidationError(null);
        },
      };
    }
    if (activePicker === 'preferredCrop') {
      return {
        title: fp.preferredCropTitle,
        options: cropOptions,
        selectedValue: draft.preferredCropId || '__none__',
        onSelect: (val: string) => {
          setDraft((prev) => ({ ...prev, preferredCropId: val === '__none__' ? null : val }));
        },
      };
    }
    if (activePicker === 'defaultField') {
      return {
        title: fp.defaultFieldTitle,
        options: fieldOptions,
        selectedValue: draft.defaultFieldId || '__none__',
        onSelect: (val: string) => {
          setDraft((prev) => ({ ...prev, defaultFieldId: val === '__none__' ? null : val }));
        },
      };
    }
    if (activePicker === 'farmingMethod') {
      return {
        title: fp.farmingMethodTitle,
        options: farmingMethodOptions,
        selectedValue: draft.farmingMethod || '__none__',
        onSelect: (val: string) => {
          setDraft((prev) => ({ ...prev, farmingMethod: val === '__none__' ? null : val }));
        },
      };
    }
    if (activePicker === 'irrigationMethod') {
      return {
        title: fp.irrigationMethodTitle,
        options: irrigationMethodOptions,
        selectedValue: draft.irrigationMethod || '__none__',
        onSelect: (val: string) => {
          setDraft((prev) => ({ ...prev, irrigationMethod: val === '__none__' ? null : val }));
        },
      };
    }
    if (activePicker === 'landMeasurement') {
      return {
        title: fp.landMeasurementTitle,
        options: landMeasurementOptions,
        selectedValue: draft.landMeasurement,
        onSelect: (val: string) => {
          setDraft((prev) => ({ ...prev, landMeasurement: val }));
        },
      };
    }
    return null;
  }, [
    activePicker,
    cropOptions,
    draft,
    farmOptions,
    farmingMethodOptions,
    fieldOptions,
    fp,
    irrigationMethodOptions,
    landMeasurementOptions,
  ]);

  const activeFarmLocation = formatFarmLocation(activeFarm, t.profile.notAvailable);
  const isActiveAlsoDefault =
    Boolean(activeFarm?.farmId) && activeFarm?.farmId === draft.defaultFarmId;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + (isDirty ? 28 : 12) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader
          title={fp.title}
          subtitle={fp.subtitle}
          onBack={handleBack}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          {loadingPrefs && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>
                {fp.loadingPreferences}
              </Text>
            </View>
          )}

          {pendingSyncCount > 0 && (
            <View style={styles.syncNoticeBanner}>
              <Text style={[styles.syncNoticeText, isTamil && styles.tamilBody]}>
                {fp.offlineQueuedBanner} ({pendingSyncCount})
              </Text>
            </View>
          )}

          {/* Active Farm Card */}
          <View style={styles.activeFarmCard}>
            <Image source={FARM_THUMB_IMG} style={styles.activeFarmThumb} contentFit="cover" />
            <View style={styles.activeFarmInfo}>
              <Text style={[styles.activeFarmLabel, isTamil && styles.tamilBody]}>
                {fp.activeFarmLabel}
              </Text>
              {activeFarm ? (
                <>
                  <Text
                    style={[styles.activeFarmName, isTamil && styles.tamilBold]}
                    numberOfLines={1}
                  >
                    {activeFarm.name}
                  </Text>
                  <View style={styles.activeFarmLocRow}>
                    <LocationPinIcon size={13} color="#A3D95C" />
                    <Text
                      style={[styles.activeFarmLocText, isTamil && styles.tamilBody]}
                      numberOfLines={1}
                    >
                      {activeFarmLocation}
                    </Text>
                  </View>
                  {isActiveAlsoDefault && (
                    <View style={styles.defaultBadge}>
                      <CheckIcon size={12} color="#142A10" />
                      <Text style={[styles.defaultBadgeText, isTamil && styles.tamilBody]}>
                        {fp.defaultFarmBadge}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <>
                  <Text style={[styles.activeFarmName, isTamil && styles.tamilBold, isTamil && styles.activeFarmNameTa]}>
                    {fp.noActiveFarmTitle}
                  </Text>
                  <Text style={[styles.activeFarmLocText, isTamil && styles.tamilBody]}>
                    {fp.noActiveFarmDesc}
                  </Text>
                </>
              )}
            </View>
          </View>

          {/* Default Farm Selection Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.iconCircle}>
                <FarmBarnIcon size={18} color="#164521" />
              </View>
              <View style={styles.cardHeaderText}>
                <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                  {fp.defaultFarmSelectionTitle}
                </Text>
                <Text style={[styles.cardSubtitle, isTamil && styles.tamilBody]}>
                  {fp.defaultFarmSelectionDesc}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                if (nonArchivedFarms.length > 0) setActivePicker('defaultFarm');
              }}
              disabled={isLoadingFarms || nonArchivedFarms.length === 0}
              style={[
                styles.farmDropdown,
                (isLoadingFarms || nonArchivedFarms.length === 0) && styles.disabledControl,
              ]}
              accessibilityRole="button"
              accessibilityLabel={fp.defaultFarmSelectionTitle}
            >
              <View style={styles.farmDropdownLeft}>
                <FarmBarnIcon size={16} color="#164521" />
                <View style={styles.farmDropdownTextCol}>
                  {isLoadingFarms ? (
                    <ActivityIndicator size="small" color="#164521" />
                  ) : selectedDefaultFarm ? (
                    <>
                      <Text
                        style={[styles.farmDropdownTitle, isTamil && styles.tamilBold]}
                        numberOfLines={1}
                      >
                        {selectedDefaultFarm.name}
                      </Text>
                      <Text
                        style={[styles.farmDropdownSub, isTamil && styles.tamilBody]}
                        numberOfLines={1}
                      >
                        {formatFarmLocation(selectedDefaultFarm, t.profile.notAvailable)}
                      </Text>
                    </>
                  ) : (
                    <Text style={[styles.farmDropdownTitle, isTamil && styles.tamilBody]}>
                      {nonArchivedFarms.length === 0 ? fp.noFarmsAvailable : fp.selectFarmPlaceholder}
                    </Text>
                  )}
                </View>
              </View>
              <ChevronDownIcon size={16} color="#142A10" />
            </Pressable>
          </View>

          {/* Crop & Field Defaults Grouped Card */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {fp.cropFieldDefaultsTitle}
          </Text>
          <View style={styles.groupedCard}>
            <PreferenceSelectRow
              icon={<SproutIcon size={18} color="#164521" />}
              title={fp.preferredCropTitle}
              subtitle={fp.preferredCropDesc}
              valueLabel={resolveLabel(cropOptions, draft.preferredCropId, fp.notSelected)}
              onPress={() => setActivePicker('preferredCrop')}
              stack={stackRowControls}
              isTamil={isTamil}
            />
            <View style={styles.divider} />

            <PreferenceSelectRow
              icon={<LocationPinIcon size={18} color="#164521" />}
              title={fp.defaultFieldTitle}
              subtitle={fp.defaultFieldDesc}
              valueLabel={
                loadingPlots
                  ? fp.loadingFields
                  : plots.length === 0
                    ? fp.noFieldsForFarm
                    : resolveLabel(fieldOptions, draft.defaultFieldId, fp.selectFieldPlaceholder)
              }
              disabled={loadingPlots || plots.length === 0}
              onPress={() => setActivePicker('defaultField')}
              stack={stackRowControls}
              isTamil={isTamil}
            />
            <View style={styles.divider} />

            <PreferenceSelectRow
              icon={<LayersIcon size={18} color="#164521" />}
              title={fp.farmingMethodTitle}
              subtitle={fp.farmingMethodDesc}
              valueLabel={resolveLabel(farmingMethodOptions, draft.farmingMethod, fp.notSelected)}
              onPress={() => setActivePicker('farmingMethod')}
              stack={stackRowControls}
              isTamil={isTamil}
            />
            <View style={styles.divider} />

            <PreferenceSelectRow
              icon={<DropletIcon size={18} color="#164521" />}
              title={fp.irrigationMethodTitle}
              subtitle={fp.irrigationMethodDesc}
              valueLabel={resolveLabel(
                irrigationMethodOptions,
                draft.irrigationMethod,
                fp.notSelected
              )}
              onPress={() => setActivePicker('irrigationMethod')}
              stack={stackRowControls}
              isTamil={isTamil}
            />
            <View style={styles.divider} />

            <PreferenceSelectRow
              icon={<RulerIcon size={18} color="#164521" />}
              title={fp.landMeasurementTitle}
              subtitle={fp.landMeasurementDesc}
              valueLabel={resolveLabel(landMeasurementOptions, draft.landMeasurement, fp.unitAcre)}
              onPress={() => setActivePicker('landMeasurement')}
              stack={stackRowControls}
              isTamil={isTamil}
            />
          </View>

          {/* Farm Behavior Card */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {fp.farmBehaviorTitle}
          </Text>
          <View style={styles.card}>
            <View style={styles.behaviorRow}>
              <View style={styles.iconCircle}>
                <HistoryRefreshIcon size={18} color="#164521" />
              </View>
              <View style={styles.behaviorTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {fp.rememberLastActiveTitle}
                </Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>
                  {fp.rememberLastActiveDesc}
                </Text>
              </View>
              <Switch
                value={draft.rememberLastActiveFarm}
                onValueChange={(val) => {
                  setDraft((prev) => ({ ...prev, rememberLastActiveFarm: val }));
                }}
                trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                thumbColor={draft.rememberLastActiveFarm ? '#164521' : '#FFFFFF'}
                accessibilityLabel={fp.rememberLastActiveTitle}
              />
            </View>
          </View>

          {validationError && (
            <View style={styles.errorBanner}>
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {validationError}
              </Text>
            </View>
          )}

          {isDirty && (
            <>
              {/* Save Preferences Button */}
              <Pressable
                onPress={handleSavePreview}
                disabled={isSaving}
                style={[styles.saveButton, isSaving && styles.disabledControl]}
                accessibilityRole="button"
                accessibilityLabel={fp.savePreferencesButton}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckIcon size={18} color="#FFFFFF" />
                )}
                <Text style={[styles.saveButtonText, isTamil && styles.tamilBold]}>
                  {fp.savePreferencesButton}
                </Text>
              </Pressable>

              {/* Reset to Default */}
              <Pressable
                onPress={() => setShowResetModal(true)}
                style={styles.resetButton}
                accessibilityRole="button"
                accessibilityLabel={fp.resetToDefaultButton}
              >
                <HistoryRefreshIcon size={16} color="#164521" />
                <Text style={[styles.resetButtonText, isTamil && styles.tamilBold]}>
                  {fp.resetToDefaultButton}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      {toastMessage && (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { bottom: Math.max(insets.bottom, 16) + 12 }]}
        >
          <View style={styles.toastCard}>
            <CheckIcon size={15} color="#A3D95C" />
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}

      {/* Dropdown Options Bottom-Sheet Modal */}
      <Modal
        visible={Boolean(activePickerConfig)}
        transparent
        animationType="slide"
        onRequestClose={() => setActivePicker(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActivePicker(null)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {activePickerConfig?.title}
            </Text>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {(activePickerConfig?.options || []).map((opt) => {
                const isSelected = opt.value === activePickerConfig?.selectedValue;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      activePickerConfig?.onSelect(opt.value);
                      setActivePicker(null);
                    }}
                    style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  >
                    <View style={styles.optionTextCol}>
                      <Text
                        style={[
                          styles.optionLabel,
                          isSelected && styles.optionLabelSelected,
                          isTamil && styles.tamilBody,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {opt.subLabel ? (
                        <Text style={[styles.optionSubLabel, isTamil && styles.tamilBody]}>
                          {opt.subLabel}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected && (
                      <View style={styles.optionCheck}>
                        <CheckIcon size={14} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {fp.resetDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {fp.resetDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable
                onPress={() => setShowResetModal(false)}
                style={styles.dialogCancelBtn}
              >
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {fp.resetCancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmReset} style={styles.dialogConfirmBtn}>
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {fp.resetConfirm}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unsaved Changes Confirmation Modal (Web-safe) */}
      <Modal
        visible={showUnsavedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnsavedModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {fp.unsavedTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {fp.unsavedDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable
                onPress={() => setShowUnsavedModal(false)}
                style={styles.dialogCancelBtn}
              >
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {fp.unsavedKeepEditing}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  setDraft(savedPreview);
                  if (router.canGoBack()) router.back();
                  else router.replace('/profile');
                }}
                style={styles.dialogCancelBtn}
              >
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {fp.unsavedDiscard}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  void persistDraft(true);
                }}
                style={styles.dialogConfirmBtn}
              >
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {fp.unsavedSaveChanges}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

interface PreferenceSelectRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  valueLabel: string;
  onPress: () => void;
  disabled?: boolean;
  stack?: boolean;
  isTamil?: boolean;
}

function PreferenceSelectRow({
  icon,
  title,
  subtitle,
  valueLabel,
  onPress,
  disabled = false,
  stack = false,
  isTamil = false,
}: PreferenceSelectRowProps) {
  return (
    <View style={[styles.prefRow, stack && styles.prefRowStacked]}>
      <View style={[styles.prefLabelRow, stack && styles.prefLabelRowStacked]}>
        <View style={styles.iconCircle}>{icon}</View>
        <View style={styles.prefTextCol}>
          <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{title}</Text>
          <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{subtitle}</Text>
        </View>
      </View>

      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.selectPill,
          stack && styles.selectPillStacked,
          disabled && styles.disabledControl,
        ]}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Text
          style={[styles.selectPillText, isTamil && styles.tamilBody]}
          numberOfLines={1}
        >
          {valueLabel}
        </Text>
        <ChevronDownIcon size={15} color="#142A10" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#F7FAF5',
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    width: '100%',
    maxWidth: '100%',
  },
  body: {
    width: '100%',
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 14,
  },
  activeFarmCard: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#142A10',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
  },
  activeFarmThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#25471D',
    flexShrink: 0,
  },
  activeFarmInfo: {
    flex: 1,
    minWidth: 0,
  },
  activeFarmLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#CBE4BA',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  activeFarmName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#FFFFFF',
    marginTop: 2,
    flexShrink: 1,
  },
  activeFarmNameTa: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  activeFarmLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  activeFarmLocText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#E1EEDB',
    flexShrink: 1,
  },
  defaultBadge: {
    alignSelf: 'flex-start',
    marginTop: 7,
    backgroundColor: '#A3D95C',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  defaultBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#142A10',
  },
  card: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    padding: 14,
    gap: 12,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  cardHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  cardSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
    marginTop: 2,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmDropdown: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  farmDropdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  farmDropdownTextCol: {
    flex: 1,
    minWidth: 0,
  },
  farmDropdownTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  farmDropdownSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#4B5E48',
    marginTop: 1,
  },
  sectionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
    marginTop: 2,
    marginBottom: -4,
    paddingHorizontal: 2,
  },
  groupedCard: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    paddingHorizontal: 14,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  prefRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  prefRowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
  },
  prefLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  prefLabelRowStacked: {
    flex: 0,
    width: '100%',
  },
  prefTextCol: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  rowSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 2,
  },
  selectPill: {
    minHeight: 48,
    maxWidth: 165,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectPillStacked: {
    maxWidth: '100%',
    width: '100%',
  },
  selectPillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#142A10',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#ECF2E9',
  },
  behaviorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  behaviorTextCol: {
    flex: 1,
    minWidth: 0,
  },
  disabledControl: {
    opacity: 0.55,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  syncNoticeBanner: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 10,
  },
  syncNoticeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#92400E',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  errorBannerText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#991B1B',
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toastCard: {
    backgroundColor: '#142A10',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 5,
  },
  toastText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  saveButton: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: '#164521',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveButtonText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  resetButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  resetButtonText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.42)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '70%',
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4E0D0',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
    marginBottom: 10,
  },
  sheetList: {
    maxHeight: 360,
  },
  optionRow: {
    minHeight: 50,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 4,
  },
  optionRowSelected: {
    backgroundColor: '#EDF6E5',
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
  },
  optionLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
  },
  optionLabelSelected: {
    fontFamily: 'Manrope_700Bold',
    color: '#164521',
  },
  optionSubLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 1,
  },
  optionCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  dialogTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  dialogDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#536052',
    lineHeight: 20,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  dialogCancelBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogCancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  dialogConfirmBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogConfirmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
