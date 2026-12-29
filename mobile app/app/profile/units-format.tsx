import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useLanguage } from '../../hooks';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import type { LandMeasurementUnit } from '../../services/farmPreferencesService';
import {
  DEFAULT_UNITS_FORMAT_DRAFT,
  areUnitsFormatDraftsEqual,
  buildLiveFormatPreview,
  type DateFormatOption,
  type DecimalPrecisionOption,
  type LiquidVolumeUnit,
  type NumberFormatOption,
  type TemperatureUnit,
  type TimeFormatOption,
  type UnitsFormatDraft,
  type WeightUnit,
} from '../../services/unitsFormatService';
import { ProfileHeader } from '../../components/profile/ProfileComponents';

type ActivePicker =
  | 'landArea'
  | 'weight'
  | 'liquidVolume'
  | 'temperature'
  | 'dateFormat'
  | 'timeFormat'
  | 'numberFormat'
  | 'decimalPrecision'
  | null;

interface PickerOption {
  value: string;
  label: string;
}

function RulerIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={7} width={18} height={10} rx={2} stroke={color} strokeWidth={2} />
      <Path d="M7 7V11M11 7V10M15 7V11M19 7V10" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ScaleIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 4V20M5 8H19M3 20H21" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M5 8L3 14H7L5 8ZM19 8L17 14H21L19 8Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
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
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ThermometerIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 14.76V5A2 2 0 1 0 10 5V14.76A4 4 0 1 0 14 14.76Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CalendarIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={5} width={18} height={16} rx={2.5} stroke={color} strokeWidth={2} />
      <Path d="M8 3V7M16 3V7M3 10H21" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ClockIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M12 7V12L15.5 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function HashIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 9H20M4 15H20M10 3L8 21M16 3L14 21" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function RupeeIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 5H18M6 10H18M11 5A4.5 4.5 0 0 1 11 14H6L14.5 20" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function EyeIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z" stroke={color} strokeWidth={2} />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function ChevronDownIcon({ size = 15, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9L12 15L18 9" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CheckIcon({ size = 16, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13L9 17L19 7" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ResetIcon({ size = 16, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 12A9 9 0 1 0 6 5.3L3 8M3 3V8H8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function UnitsFormatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const uf = t.unitsFormat;
  const fp = t.farmPreferences;
  const {
    preferences: savedPreferences,
    saving,
    savePreferences,
    resetPreferences,
  } = useUnitsFormat();

  const [draft, setDraft] = useState<UnitsFormatDraft>(savedPreferences);
  const [savedPreview, setSavedPreview] = useState<UnitsFormatDraft>(savedPreferences);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  const isDirty = !areUnitsFormatDraftsEqual(draft, savedPreview);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const stackRow = width < 395 || isTamil;

  useEffect(() => {
    setSavedPreview(savedPreferences);
    if (!isDirtyRef.current) {
      setDraft(savedPreferences);
    }
  }, [savedPreferences]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const pickerOptions = useMemo<Record<Exclude<ActivePicker, null>, { title: string; options: PickerOption[] }>>(
    () => ({
      landArea: {
        title: uf.landAreaTitle,
        options: [
          { value: 'acre', label: fp.unitAcre },
          { value: 'cent', label: fp.unitCent },
          { value: 'hectare', label: fp.unitHectare },
          { value: 'sqft', label: fp.unitSqFt },
          { value: 'sqm', label: fp.unitSqM },
        ],
      },
      weight: {
        title: uf.weightTitle,
        options: [
          { value: 'kg', label: uf.optKg },
          { value: 'g', label: uf.optGram },
          { value: 't', label: uf.optTonne },
        ],
      },
      liquidVolume: {
        title: uf.liquidVolumeTitle,
        options: [
          { value: 'L', label: uf.optLitre },
          { value: 'mL', label: uf.optMillilitre },
        ],
      },
      temperature: {
        title: uf.temperatureTitle,
        options: [
          { value: 'C', label: uf.optCelsius },
          { value: 'F', label: uf.optFahrenheit },
        ],
      },
      dateFormat: {
        title: uf.dateFormatTitle,
        options: [
          { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
          { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
          { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
        ],
      },
      timeFormat: {
        title: uf.timeFormatTitle,
        options: [
          { value: '12h', label: uf.optTime12h },
          { value: '24h', label: uf.optTime24h },
        ],
      },
      numberFormat: {
        title: uf.numberFormatTitle,
        options: [
          { value: 'indian', label: uf.optNumIndian },
          { value: 'international', label: uf.optNumIntl },
        ],
      },
      decimalPrecision: {
        title: uf.decimalPrecisionTitle,
        options: [
          { value: '0', label: uf.optDec0 },
          { value: '1', label: uf.optDec1 },
          { value: '2', label: uf.optDec2 },
          { value: '3', label: uf.optDec3 },
        ],
      },
    }),
    [uf, fp]
  );

  const preview = useMemo(() => buildLiveFormatPreview(draft, isTamil), [draft, isTamil]);

  const labelFor = (key: Exclude<ActivePicker, null>, val: string) =>
    pickerOptions[key].options.find((o) => o.value === val)?.label || val;

  const handleSavePreview = async (navigateAfter = false) => {
    if (saving) return;
    try {
      const result = await savePreferences(draft);
      setDraft(result.bundle.preferences);
      setSavedPreview(result.bundle.preferences);
      if (result.conflict) {
        setToastMessage(
          isTamil
            ? 'மற்றொரு சாதனத்தில் மாற்றப்பட்டதால் புதிய அமைப்புகள் ஏற்றப்பட்டன.'
            : 'Updated from latest server settings due to a conflict.'
        );
        return;
      }
      setToastMessage(
        result.pendingSync
          ? isTamil
            ? 'ஆஃப்லைனில் சேமிக்கப்பட்டது. இணைப்பு வந்ததும் ஒத்திசைக்கப்படும்.'
            : 'Saved offline. Will sync when online.'
          : uf.previewUpdatedToast
      );
      if (navigateAfter) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
    } catch (err) {
      setToastMessage(
        err instanceof Error
          ? err.message
          : isTamil
            ? 'அமைப்புகளைச் சேமிக்க முடியவில்லை.'
            : 'Unable to save preferences.'
      );
    }
  };

  const handleConfirmReset = async () => {
    if (saving) return;
    setShowResetModal(false);
    try {
      const bundle = await resetPreferences();
      setDraft(bundle.preferences);
      setSavedPreview(bundle.preferences);
      setToastMessage(uf.previewUpdatedToast);
    } catch {
      setDraft(DEFAULT_UNITS_FORMAT_DRAFT);
      setToastMessage(
        isTamil
          ? 'இயல்புநிலை வரைவு மீட்டமைக்கப்பட்டது. சேமிக்க இணையம் தேவை.'
          : 'Reset to defaults locally. Connect online to sync reset.'
      );
    }
  };

  const handleBack = () => {
    if (isDirty) {
      if (Platform.OS === 'web') {
        setShowUnsavedModal(true);
      } else {
        Alert.alert(uf.unsavedTitle, uf.unsavedDesc, [
          { text: uf.unsavedKeepEditing, style: 'cancel' },
          {
            text: uf.unsavedDiscard,
            style: 'destructive',
            onPress: () => {
              setDraft(savedPreview);
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            },
          },
          {
            text: uf.unsavedSavePreview,
            onPress: () => handleSavePreview(true),
          },
        ]);
      }
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const handleSelectOption = (key: Exclude<ActivePicker, null>, value: string) => {
    setDraft((prev) => {
      if (key === 'landArea') return { ...prev, landArea: value as LandMeasurementUnit };
      if (key === 'weight') return { ...prev, weight: value as WeightUnit };
      if (key === 'liquidVolume') return { ...prev, liquidVolume: value as LiquidVolumeUnit };
      if (key === 'temperature') return { ...prev, temperature: value as TemperatureUnit };
      if (key === 'dateFormat') return { ...prev, dateFormat: value as DateFormatOption };
      if (key === 'timeFormat') return { ...prev, timeFormat: value as TimeFormatOption };
      if (key === 'numberFormat') return { ...prev, numberFormat: value as NumberFormatOption };
      return { ...prev, decimalPrecision: Number(value) as DecimalPrecisionOption };
    });
    setActivePicker(null);
  };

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
          title={uf.title}
          subtitle={uf.subtitle}
          onBack={handleBack}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          {/* Measurement Units */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {uf.measurementUnitsTitle}
          </Text>
          <View style={styles.groupedCard}>
            <UnitSelectRow
              icon={<RulerIcon />}
              title={uf.landAreaTitle}
              subtitle={uf.landAreaDesc}
              valueLabel={labelFor('landArea', draft.landArea)}
              onPress={() => setActivePicker('landArea')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <UnitSelectRow
              icon={<ScaleIcon />}
              title={uf.weightTitle}
              subtitle={uf.weightDesc}
              valueLabel={labelFor('weight', draft.weight)}
              onPress={() => setActivePicker('weight')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <UnitSelectRow
              icon={<DropletIcon />}
              title={uf.liquidVolumeTitle}
              subtitle={uf.liquidVolumeDesc}
              valueLabel={labelFor('liquidVolume', draft.liquidVolume)}
              onPress={() => setActivePicker('liquidVolume')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <UnitSelectRow
              icon={<ThermometerIcon />}
              title={uf.temperatureTitle}
              subtitle={uf.temperatureDesc}
              valueLabel={labelFor('temperature', draft.temperature)}
              onPress={() => setActivePicker('temperature')}
              stack={stackRow}
              isTamil={isTamil}
            />
          </View>

          {/* Date & Time */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {uf.dateTimeTitle}
          </Text>
          <View style={styles.groupedCard}>
            <UnitSelectRow
              icon={<CalendarIcon />}
              title={uf.dateFormatTitle}
              subtitle={uf.dateFormatDesc}
              valueLabel={labelFor('dateFormat', draft.dateFormat)}
              onPress={() => setActivePicker('dateFormat')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <UnitSelectRow
              icon={<ClockIcon />}
              title={uf.timeFormatTitle}
              subtitle={uf.timeFormatDesc}
              valueLabel={labelFor('timeFormat', draft.timeFormat)}
              onPress={() => setActivePicker('timeFormat')}
              stack={stackRow}
              isTamil={isTamil}
            />
          </View>

          {/* Number & Currency */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {uf.numberCurrencyTitle}
          </Text>
          <View style={styles.groupedCard}>
            <UnitSelectRow
              icon={<HashIcon />}
              title={uf.numberFormatTitle}
              subtitle={uf.numberFormatDesc}
              valueLabel={labelFor('numberFormat', draft.numberFormat)}
              onPress={() => setActivePicker('numberFormat')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <UnitSelectRow
              icon={<HashIcon />}
              title={uf.decimalPrecisionTitle}
              subtitle={uf.decimalPrecisionDesc}
              valueLabel={labelFor('decimalPrecision', String(draft.decimalPrecision))}
              onPress={() => setActivePicker('decimalPrecision')}
              stack={stackRow}
              isTamil={isTamil}
            />
            <View style={styles.divider} />
            <View style={[styles.prefRow, stackRow && styles.prefRowStacked]}>
              <View style={[styles.prefLabelRow, stackRow && styles.prefLabelRowStacked]}>
                <View style={styles.iconCircle}>
                  <RupeeIcon />
                </View>
                <View style={styles.prefTextCol}>
                  <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{uf.currencyTitle}</Text>
                  <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{uf.currencyDesc}</Text>
                </View>
              </View>
              <View style={[styles.readOnlyPill, stackRow && styles.selectPillStacked]}>
                <Text style={[styles.readOnlyPillText, isTamil && styles.tamilBody]}>
                  {uf.currencyValue}
                </Text>
              </View>
            </View>
          </View>

          {/* Live Format Preview */}
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View style={styles.previewIconBox}>
                <EyeIcon size={18} color="#164521" />
              </View>
              <View style={styles.prefTextCol}>
                <Text style={[styles.previewTitle, isTamil && styles.tamilBold]}>
                  {uf.livePreviewTitle}
                </Text>
                <Text style={[styles.previewNote, isTamil && styles.tamilBody]}>
                  {uf.livePreviewNote}
                </Text>
              </View>
            </View>

            <View style={styles.previewGrid}>
              <PreviewItem label={uf.landAreaTitle} value={preview.landArea} isTamil={isTamil} />
              <PreviewItem label={uf.weightTitle} value={preview.weight} isTamil={isTamil} />
              <PreviewItem label={uf.liquidVolumeTitle} value={preview.liquidVolume} isTamil={isTamil} />
              <PreviewItem label={uf.temperatureTitle} value={preview.temperature} isTamil={isTamil} />
              <PreviewItem label={uf.dateFormatTitle} value={preview.date} isTamil={isTamil} />
              <PreviewItem label={uf.timeFormatTitle} value={preview.time} isTamil={isTamil} />
              <PreviewItem label={uf.previewAmountLabel} value={preview.amount} isTamil={isTamil} />
            </View>
          </View>

          {isDirty && (
            <>
              <Pressable
                onPress={() => {
                  void handleSavePreview(false);
                }}
                disabled={saving}
                style={[styles.saveButton, saving && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={uf.savePreferencesButton}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckIcon size={18} color="#FFFFFF" />
                )}
                <Text style={[styles.saveButtonText, isTamil && styles.tamilBold]}>
                  {uf.savePreferencesButton}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowResetModal(true)}
                disabled={saving}
                style={styles.resetButton}
                accessibilityRole="button"
                accessibilityLabel={uf.resetToDefaultButton}
              >
                <ResetIcon size={16} color="#164521" />
                <Text style={[styles.resetButtonText, isTamil && styles.tamilBold]}>
                  {uf.resetToDefaultButton}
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

      {/* Picker Sheet Modal */}
      <Modal
        visible={Boolean(activePicker)}
        transparent
        animationType="slide"
        onRequestClose={() => setActivePicker(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActivePicker(null)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {activePicker ? pickerOptions[activePicker].title : ''}
            </Text>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {activePicker &&
                pickerOptions[activePicker].options.map((opt) => {
                  const curVal =
                    activePicker === 'decimalPrecision'
                      ? String(draft.decimalPrecision)
                      : String(draft[activePicker]);
                  const sel = opt.value === curVal;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => handleSelectOption(activePicker, opt.value)}
                      style={[styles.optionRow, sel && styles.optionRowSelected]}
                    >
                      <Text
                        style={[
                          styles.optionLabel,
                          sel && styles.optionLabelSelected,
                          isTamil && styles.tamilBody,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {sel && (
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
              {uf.resetDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {uf.resetDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowResetModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {uf.resetCancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmReset} style={styles.dialogConfirmBtn}>
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {uf.resetConfirm}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unsaved Changes Modal */}
      <Modal
        visible={showUnsavedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnsavedModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {uf.unsavedTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {uf.unsavedDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowUnsavedModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {uf.unsavedKeepEditing}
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
                  {uf.unsavedDiscard}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  handleSavePreview(true);
                }}
                style={styles.dialogConfirmBtn}
              >
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {uf.unsavedSavePreview}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function UnitSelectRow({
  icon,
  title,
  subtitle,
  valueLabel,
  onPress,
  stack,
  isTamil,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  valueLabel: string;
  onPress: () => void;
  stack: boolean;
  isTamil: boolean;
}) {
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
        style={[styles.selectPill, stack && styles.selectPillStacked]}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Text style={[styles.selectPillText, isTamil && styles.tamilBody]} numberOfLines={1}>
          {valueLabel}
        </Text>
        <ChevronDownIcon size={15} color="#142A10" />
      </Pressable>
    </View>
  );
}

function PreviewItem({
  label,
  value,
  isTamil,
}: {
  label: string;
  value: string;
  isTamil: boolean;
}) {
  return (
    <View style={styles.previewRow}>
      <Text style={[styles.previewLabel, isTamil && styles.tamilBody]}>{label}</Text>
      <Text style={[styles.previewValue, isTamil && styles.tamilBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: '100%', backgroundColor: '#F7FAF5', overflow: 'hidden' },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { width: '100%', maxWidth: '100%' },
  body: { width: '100%', maxWidth: '100%', paddingHorizontal: 16, paddingTop: 10, gap: 14 },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 2, marginBottom: -4, paddingHorizontal: 2 },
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
  prefRow: { paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  prefRowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  prefLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 },
  prefLabelRowStacked: { flex: 0, width: '100%' },
  prefTextCol: { flex: 1, minWidth: 0 },
  iconCircle: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EDF6E5', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowSubtitle: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 2 },
  selectPill: {
    minHeight: 48,
    maxWidth: 168,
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
  selectPillStacked: { maxWidth: '100%', width: '100%' },
  selectPillText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10', flexShrink: 1 },
  readOnlyPill: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#F3F6F1',
    borderWidth: 1,
    borderColor: '#E1E9DD',
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  readOnlyPillText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#536052' },
  divider: { height: 1, backgroundColor: '#ECF2E9' },
  previewCard: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C5DFB4',
    padding: 14,
    gap: 10,
  },
  previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  previewIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  previewTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  previewNote: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#4B5E48', marginTop: 1 },
  previewGrid: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, gap: 8 },
  previewLabel: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', flexShrink: 1 },
  previewValue: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  saveButton: { minHeight: 52, borderRadius: 15, backgroundColor: '#164521', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  saveButtonText: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#FFFFFF' },
  resetButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, alignSelf: 'center', paddingHorizontal: 16 },
  resetButtonText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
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
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#FFFFFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20, 42, 16, 0.42)', justifyContent: 'flex-end' },
  sheetContainer: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24, maxHeight: '70%' },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#D4E0D0', alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10', marginBottom: 10 },
  sheetList: { maxHeight: 360 },
  optionRow: { minHeight: 50, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
  optionRowSelected: { backgroundColor: '#EDF6E5' },
  optionLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#142A10', flex: 1 },
  optionLabelSelected: { fontFamily: 'Manrope_700Bold', color: '#164521' },
  optionCheck: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#164521', alignItems: 'center', justifyContent: 'center' },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(20, 42, 16, 0.48)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialogCard: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, gap: 10 },
  dialogTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  dialogDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052', lineHeight: 20 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  dialogCancelBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#EDF6E5', alignItems: 'center', justifyContent: 'center' },
  dialogCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  dialogConfirmBtn: { minHeight: 48, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#164521', alignItems: 'center', justifyContent: 'center' },
  dialogConfirmText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
