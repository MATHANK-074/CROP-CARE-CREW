import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getMapTilerStyleUrl } from '../../config/maptiler';
import {
  calculatePolygonAreaAcres,
  computeAllocationSummary,
  fetchFarmPlotsApi,
  savePlotOfflineAware,
  toCanonicalAcres,
  validatePolygonVertices,
} from '../../services/plotService';
import {
  PlotBoundaryMap,
  type PlotBoundaryMapRef,
} from '../../components/map/PlotBoundaryMap';
import type {
  GeoPolygonBoundary,
  LandAreaUnit,
  PhysicalPlotRecord,
  PlotIrrigationConfig,
} from '../../types/plot';

const IRRIGATION_METHODS: NonNullable<PlotIrrigationConfig['method']>[] = [
  'drip',
  'sprinkler',
  'surface',
  'rain_dependent',
  'manual',
  'other',
];

const SOIL_OPTIONS = [
  { value: 'Red Loam', en: 'Red Loam', ta: 'செம்மண்' },
  { value: 'Black Clay', en: 'Black Clay', ta: 'கரிசல் மண்' },
  { value: 'Sandy Loam', en: 'Sandy Loam', ta: 'மணல் கலந்த களிமண்' },
  { value: 'Alluvial', en: 'Alluvial Soil', ta: 'வண்டல் மண்' },
  { value: 'Clay Loam', en: 'Clay Loam', ta: 'களிமண்' },
  { value: 'Laterite', en: 'Laterite Soil', ta: 'சரளை மண்' },
];

const WATER_SOURCE_OPTIONS = [
  { value: 'Borewell', en: 'Borewell', ta: 'ஆழ்துளைக் கிணறு' },
  { value: 'Open Well', en: 'Open Well', ta: 'திறந்த கிணறு' },
  { value: 'Canal', en: 'Canal', ta: 'கால்வாய்' },
  { value: 'Rainfed', en: 'Rainfed', ta: 'மழை நீர்' },
  { value: 'Lake / Tank', en: 'Lake / Tank', ta: 'ஏரி / குளம்' },
  { value: 'Other', en: 'Other', ta: 'பிற' },
];

const QUICK_AREAS: Record<LandAreaUnit, number[]> = {
  acres: [0.25, 0.5, 1, 2],
  cents: [25, 50, 75, 100],
  hectares: [0.25, 0.5, 1, 2],
};

export default function PlotFormScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string; plotId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(() => {
    if (params.farmId) return farms.find((f) => f.farmId === params.farmId) || activeFarm;
    return activeFarm;
  }, [activeFarm, farms, params.farmId]);

  const isEdit = Boolean(params.plotId);

  const [plots, setPlots] = useState<PhysicalPlotRecord[]>([]);
  const [currentPlot, setCurrentPlot] = useState<PhysicalPlotRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  const [areaInput, setAreaInput] = useState('');
  const [customAreaMode, setCustomAreaMode] = useState(false);
  const [areaUnit, setAreaUnit] = useState<LandAreaUnit>('acres');
  const [soilType, setSoilType] = useState('');
  const [irrigationMethod, setIrrigationMethod] = useState<PlotIrrigationConfig['method']>(null);
  const [irrigationSource, setIrrigationSource] = useState('');
  const [notes, setNotes] = useState('');
  const [boundary, setBoundary] = useState<GeoPolygonBoundary | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<'soil' | 'water' | null>(null);

  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [draftVertices, setDraftVertices] = useState<[number, number][]>([]);
  const mapRef = useRef<PlotBoundaryMapRef | null>(null);

  const draftValidation = useMemo(
    () => validatePolygonVertices(draftVertices),
    [draftVertices]
  );
  const draftEstAcres = useMemo(
    () => (draftValidation.valid ? calculatePolygonAreaAcres(draftVertices) : 0),
    [draftValidation.valid, draftVertices]
  );
  const savedEstAcres = useMemo(() => {
    const ring = boundary?.coordinates?.[0];
    if (!ring || ring.length < 4) return 0;
    return calculatePolygonAreaAcres(ring.slice(0, -1) as [number, number][]);
  }, [boundary]);

  const loadData = useCallback(async () => {
    if (!session || !targetFarm) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const res = await fetchFarmPlotsApi(session, targetFarm.farmId, {
      includeArchived: true,
    });
    if (res.ok && res.data) {
      setPlots(res.data);
      if (params.plotId) {
        const found = res.data.find((p) => p.plotId === params.plotId) || null;
        setCurrentPlot(found);
        if (found) {
          setAreaInput(String(found.area));
          setCustomAreaMode(
            !QUICK_AREAS[found.areaUnit].includes(found.area)
          );
          setAreaUnit(found.areaUnit);
          setSoilType(found.soilType || '');
          setIrrigationMethod(found.irrigationConfig?.method ?? null);
          setIrrigationSource(found.irrigationConfig?.source || '');
          setNotes(found.notes || '');
          setBoundary(found.boundary ?? null);
        }
      }
    }
    setIsLoading(false);
  }, [params.plotId, session, targetFarm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allocation = useMemo(() => {
    const others = plots.filter((p) => p.plotId !== params.plotId);
    return computeAllocationSummary(targetFarm, others);
  }, [params.plotId, plots, targetFarm]);

  const handleOpenMap = () => {
    if (boundary?.coordinates?.[0]?.length) {
      const ring = boundary.coordinates[0];
      setDraftVertices(ring.slice(0, -1) as [number, number][]);
    } else {
      setDraftVertices([]);
    }
    setMapModalVisible(true);
  };

  const handleConfirmBoundary = () => {
    if (draftVertices.length < 3) {
      Alert.alert(t.plots.boundaryTitle, t.plots.needThreePoints);
      return;
    }
    const closedRing = [...draftVertices, draftVertices[0]];
    setBoundary({ type: 'Polygon', coordinates: [closedRing] });
    setMapModalVisible(false);
  };

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);
    setIsConflict(false);

    const numericArea = Number(areaInput);
    if (!Number.isFinite(numericArea) || numericArea < 0.01) {
      setErrorMsg(t.plots.invalidAreaError);
      return;
    }

    const requestedAcres = toCanonicalAcres(numericArea, areaUnit);
    if (
      allocation.availableAcres !== null &&
      requestedAcres > allocation.availableAcres + 1e-6
    ) {
      setErrorMsg(t.plots.exceedsFarmAreaError);
      return;
    }

    setIsSaving(true);
    const res = await savePlotOfflineAware({
      session,
      farmId: targetFarm.farmId,
      plotId: params.plotId,
      currentPlot,
      payload: {
        area: numericArea,
        areaUnit,
        boundary,
        soilType: soilType.trim(),
        irrigationConfig:
          irrigationMethod || irrigationSource.trim()
            ? { method: irrigationMethod, source: irrigationSource.trim() }
            : null,
        notes: notes.trim(),
        ...(isEdit && currentPlot
          ? {
              expectedVersion: currentPlot.version,
              expectedUpdatedAt: currentPlot.updatedAt ?? null,
            }
          : {}),
      },
    });
    setIsSaving(false);

    if (!res.ok) {
      if (res.errorCode === 'exceeds_farm_area') {
        setErrorMsg(t.plots.exceedsFarmAreaError);
      } else if (res.errorCode === 'edit_conflict') {
        setIsConflict(true);
        setErrorMsg(t.plots.editConflictError);
      } else {
        setErrorMsg(res.message || t.myFarms.apiErrorNotice);
      }
      return;
    }

    Alert.alert(
      t.plots.title,
      res.pendingSync ? t.home.syncPending : t.plots.saveSuccess
    );
    router.back();
  };

  if (!isAuthenticated) return null;

  const initialCenter: [number, number] =
    targetFarm &&
    typeof targetFarm.longitude === 'number' &&
    typeof targetFarm.latitude === 'number'
      ? [targetFarm.longitude, targetFarm.latitude]
      : [78.0766, 10.9601];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backBtnText, isTamil && styles.tamilBold]}>
            ← {t.common.back}
          </Text>
        </Pressable>
        <Text style={[styles.title, isTamil && styles.tamilBold]}>
          {isEdit
            ? `${t.plots.editPlot}${currentPlot ? ` — ${currentPlot.name}` : ''}`
            : t.plots.addPlot}
        </Text>
        {!isEdit ? (
          <Text style={[styles.autoNameHint, isTamil && styles.tamilBody]}>
            {isTamil
              ? 'பிரிவு பெயர் தானாக வழங்கப்படும் (Plot 1, Plot 2...)'
              : 'Plot name is assigned automatically (Plot 1, Plot 2…)'}
          </Text>
        ) : null}
        {allocation.availableAcres !== null ? (
          <Text style={[styles.availSub, isTamil && styles.tamilBody]}>
            {`${t.plots.availableLabel}: ${allocation.availableAcres.toFixed(2)} ${t.myFarm.unitAcres}`}
          </Text>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#164521" />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {errorMsg ? (
            <View style={styles.errorCard}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>
                {errorMsg}
              </Text>
              {isConflict ? (
                <Pressable style={styles.reloadBtn} onPress={loadData}>
                  <Text style={[styles.reloadBtnText, isTamil && styles.tamilBold]}>
                    {t.plots.reloadLatest}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.unitLabel}
            </Text>
            <View style={styles.pillRow}>
              {(['acres', 'cents', 'hectares'] as LandAreaUnit[]).map((u) => {
                const selected = areaUnit === u;
                const label =
                  u === 'cents'
                    ? t.myFarm.unitCents
                    : u === 'hectares'
                    ? t.myFarm.unitHectares
                    : t.myFarm.unitAcres;
                return (
                  <Pressable
                    key={u}
                    onPress={() => setAreaUnit(u)}
                    style={[styles.choicePill, selected && styles.choicePillSelected]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        selected && styles.choicePillTextSelected,
                        isTamil && styles.tamilBold,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.areaLabel}
            </Text>
            <View style={styles.pillRow}>
              {QUICK_AREAS[areaUnit].map((val) => {
                const valAcres = toCanonicalAcres(val, areaUnit);
                const disabled =
                  allocation.availableAcres !== null &&
                  valAcres > allocation.availableAcres + 1e-6;
                const selected = !customAreaMode && Number(areaInput) === val;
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
                      selected && styles.choicePillSelected,
                      disabled && styles.choicePillDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        selected && styles.choicePillTextSelected,
                        disabled && styles.choicePillTextDisabled,
                      ]}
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
                    styles.choicePillText,
                    customAreaMode && styles.choicePillTextSelected,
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
                placeholder={t.plots.areaPlaceholder}
                placeholderTextColor="#7B8A79"
                keyboardType="decimal-pad"
              />
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.soilLabel}
            </Text>
            <Pressable
              style={styles.dropdownTrigger}
              onPress={() => setActiveDropdown('soil')}
            >
              <Text
                style={[
                  styles.dropdownText,
                  !soilType && { color: '#7B8A79' },
                  isTamil && styles.tamilBody,
                ]}
              >
                {soilType
                  ? (() => {
                      const opt = SOIL_OPTIONS.find((o) => o.value === soilType);
                      return opt ? (isTamil ? opt.ta : opt.en) : soilType;
                    })()
                  : isTamil
                  ? 'மண் வகையைத் தேர்ந்தெடுக்கவும்'
                  : 'Select soil type'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.irrigationMethodLabel}
            </Text>
            <View style={styles.pillRow}>
              {IRRIGATION_METHODS.map((m) => {
                const selected = irrigationMethod === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setIrrigationMethod(selected ? null : m)}
                    style={[styles.choicePill, selected && styles.choicePillSelected]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        selected && styles.choicePillTextSelected,
                      ]}
                    >
                      {m.replace('_', ' ')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.irrigationSourceLabel}
            </Text>
            <Pressable
              style={styles.dropdownTrigger}
              onPress={() => setActiveDropdown('water')}
            >
              <Text
                style={[
                  styles.dropdownText,
                  !irrigationSource && { color: '#7B8A79' },
                  isTamil && styles.tamilBody,
                ]}
              >
                {irrigationSource
                  ? (() => {
                      const opt = WATER_SOURCE_OPTIONS.find(
                        (o) => o.value === irrigationSource
                      );
                      return opt ? (isTamil ? opt.ta : opt.en) : irrigationSource;
                    })()
                  : isTamil
                  ? 'நீர் ஆதாரத்தைத் தேர்ந்தெடுக்கவும்'
                  : 'Select water source'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.boundaryTitle}
            </Text>
            <View style={styles.boundaryRow}>
              <Pressable style={styles.secondaryBtn} onPress={handleOpenMap}>
                <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                  {boundary ? t.plots.editBoundary : t.plots.drawBoundary}
                </Text>
              </Pressable>
              {boundary ? (
                <Pressable
                  style={styles.clearBtn}
                  onPress={() => setBoundary(null)}
                >
                  <Text style={[styles.clearBtnText, isTamil && styles.tamilBold]}>
                    {t.plots.clearBoundary}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {boundary?.coordinates?.[0] ? (
              <Text style={[styles.boundaryMeta, isTamil && styles.tamilBody]}>
                {`${Math.max(0, boundary.coordinates[0].length - 1)} ${t.plots.boundaryPointsCount}${
                  savedEstAcres > 0
                    ? ` • Estimated Boundary Area: ${savedEstAcres.toFixed(2)} ac (${(
                        savedEstAcres * 100
                      ).toFixed(0)} cents, ${(savedEstAcres * 0.40468564224).toFixed(2)} ha)`
                    : ''
                }`}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {t.plots.notesLabel}
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder={t.plots.notesPlaceholder}
              placeholderTextColor="#7B8A79"
              multiline
              maxLength={500}
            />
          </View>

          <Pressable
            style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
            onPress={handleSave}
            disabled={isSaving}
          >
            <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
              {isSaving ? t.plots.savingPlot : t.plots.savePlot}
            </Text>
          </Pressable>
        </ScrollView>
      )}

      <Modal
        visible={activeDropdown !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveDropdown(null)}
      >
        <Pressable
          style={styles.dropdownBackdrop}
          onPress={() => setActiveDropdown(null)}
        >
          <View style={styles.dropdownSheet}>
            <Text style={[styles.dropdownSheetTitle, isTamil && styles.tamilBold]}>
              {activeDropdown === 'soil'
                ? t.plots.soilLabel
                : t.plots.irrigationSourceLabel}
            </Text>
            {(activeDropdown === 'soil' ? SOIL_OPTIONS : WATER_SOURCE_OPTIONS).map(
              (opt) => {
                const selected =
                  activeDropdown === 'soil'
                    ? soilType === opt.value
                    : irrigationSource === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      if (activeDropdown === 'soil') {
                        setSoilType(opt.value);
                      } else {
                        setIrrigationSource(opt.value);
                      }
                      setActiveDropdown(null);
                    }}
                    style={[
                      styles.dropdownOption,
                      selected && styles.dropdownOptionSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        selected && { color: '#164521', fontFamily: 'Manrope_700Bold' },
                        isTamil && styles.tamilBody,
                      ]}
                    >
                      {isTamil ? opt.ta : opt.en}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={mapModalVisible} animationType="slide" onRequestClose={() => setMapModalVisible(false)}>
        <View style={styles.root}>
          <View style={[styles.modalTop, { paddingTop: Math.max(insets.top + 8, 16) }]}>
            <Pressable onPress={() => setMapModalVisible(false)} style={styles.backBtn}>
              <Text style={[styles.backBtnText, isTamil && styles.tamilBold]}>
                {t.common.back}
              </Text>
            </Pressable>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {t.plots.boundaryTitle}
            </Text>
            <Pressable
              onPress={handleConfirmBoundary}
              disabled={!draftValidation.valid}
              style={[
                styles.confirmBtn,
                !draftValidation.valid && { opacity: 0.45 },
              ]}
            >
              <Text style={[styles.confirmBtnText, isTamil && styles.tamilBold]}>
                {t.plots.confirmBoundary}
              </Text>
            </Pressable>
          </View>
          <View style={{ flex: 1, position: 'relative' }}>
            <PlotBoundaryMap
              ref={mapRef}
              styleUrl={getMapTilerStyleUrl('hybrid') || ''}
              initialCenter={initialCenter}
              initialZoom={16}
              plots={plots.filter((p) => p.plotId !== params.plotId)}
              draftVertices={draftVertices}
              isDrawing
              onAddVertex={(coord) => setDraftVertices((prev) => [...prev, coord])}
              onUpdateVertex={(idx, coord) =>
                setDraftVertices((prev) => prev.map((v, i) => (i === idx ? coord : v)))
              }
            />
            <View style={styles.mapControls}>
              <Pressable
                style={styles.mapCtrlBtn}
                onPress={() => mapRef.current?.zoomIn()}
              >
                <Text style={styles.mapCtrlText}>+</Text>
              </Pressable>
              <Pressable
                style={styles.mapCtrlBtn}
                onPress={() => mapRef.current?.zoomOut()}
              >
                <Text style={styles.mapCtrlText}>−</Text>
              </Pressable>
              <Pressable
                style={styles.mapCtrlBtn}
                onPress={() => mapRef.current?.flyTo(initialCenter, 16)}
              >
                <Text style={styles.mapCtrlText}>⌖</Text>
              </Pressable>
            </View>
          </View>
          <View style={[styles.modalBottom, { paddingBottom: Math.max(insets.bottom + 10, 16) }]}>
            <Text style={[styles.modalHint, isTamil && styles.tamilBody]}>
              {t.plots.tapToDrawHint} ({draftVertices.length})
              {draftValidation.reason === 'self_intersecting'
                ? ' • Polygon edges cannot cross each other.'
                : draftValidation.valid
                ? ` • Estimated Boundary Area: ${draftEstAcres.toFixed(2)} ac (${(
                    draftEstAcres * 100
                  ).toFixed(0)} cents, ${(draftEstAcres * 0.40468564224).toFixed(2)} ha)`
                : ''}
            </Text>
            <View style={styles.boundaryRow}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setDraftVertices((prev) => prev.slice(0, -1))}
              >
                <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                  {t.plots.undoPoint}
                </Text>
              </Pressable>
              <Pressable
                style={styles.clearBtn}
                onPress={() => setDraftVertices([])}
              >
                <Text style={[styles.clearBtnText, isTamil && styles.tamilBold]}>
                  {t.plots.clearBoundary}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#D8E4D2',
    gap: 6,
  },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  backBtnText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  title: { fontSize: 22, color: '#142A10', fontFamily: 'Sora_700Bold' },
  availSub: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 40, gap: 16 },
  errorCard: {
    backgroundColor: '#FDECEA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C6C4',
    gap: 8,
  },
  errorText: { fontSize: 13, color: '#9B2C2C', fontFamily: 'Manrope_500Medium' },
  reloadBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#9B2C2C',
  },
  reloadBtnText: { fontSize: 12, color: '#FFFFFF', fontFamily: 'Manrope_600SemiBold' },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_700Bold' },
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
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
  },
  choicePillSelected: { backgroundColor: '#164521', borderColor: '#164521' },
  choicePillDisabled: { backgroundColor: '#F3F5F2', borderColor: '#E4EAE2', opacity: 0.5 },
  choicePillText: {
    fontSize: 13,
    color: '#142A10',
    fontFamily: 'Manrope_600SemiBold',
    textTransform: 'capitalize',
  },
  choicePillTextSelected: { color: '#FFFFFF' },
  choicePillTextDisabled: { color: '#8A9688' },
  autoNameHint: { fontSize: 12, color: '#536052', fontFamily: 'Manrope_500Medium' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FAFDF8',
  },
  dropdownText: { fontSize: 14, color: '#142A10', fontFamily: 'Manrope_500Medium' },
  dropdownChevron: { fontSize: 14, color: '#536052' },
  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 24, 12, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  dropdownSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  dropdownSheetTitle: {
    fontSize: 16,
    color: '#142A10',
    fontFamily: 'Sora_700Bold',
    marginBottom: 6,
  },
  dropdownOption: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  dropdownOptionSelected: { backgroundColor: '#EDF6E5' },
  dropdownOptionText: { fontSize: 14, color: '#142A10', fontFamily: 'Manrope_500Medium' },
  boundaryRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  secondaryBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
  },
  secondaryBtnText: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  clearBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FDECEA',
  },
  clearBtnText: { fontSize: 13, color: '#9B2C2C', fontFamily: 'Manrope_600SemiBold' },
  boundaryMeta: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_500Medium' },
  saveBtn: {
    marginTop: 8,
    backgroundColor: '#164521',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 15, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  modalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: '#EDF6E5',
  },
  modalTitle: { fontSize: 15, color: '#142A10', fontFamily: 'Sora_700Bold' },
  confirmBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  confirmBtnText: { fontSize: 12, color: '#FFFFFF', fontFamily: 'Manrope_600SemiBold' },
  modalBottom: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#D8E4D2',
    gap: 8,
  },
  modalHint: { fontSize: 12, color: '#536052', fontFamily: 'Manrope_500Medium' },
  mapControls: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    gap: 8,
  },
  mapCtrlBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapCtrlText: {
    fontSize: 18,
    color: '#142A10',
    fontFamily: 'Sora_700Bold',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
