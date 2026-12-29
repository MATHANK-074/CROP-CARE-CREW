import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { SoilTrendChart, type SoilMetricKey } from '../../components/soil/SoilTrendChart';
import { getCropImageSource } from '../../data/cropCatalogue';
import { getLifecycleForCrop, getStageDisplayLabel } from '../../data/cropLifecycle';
import {
  fetchCultivations,
  fetchFertilizerLogs,
  fetchLatestSoilSensor,
  fetchSoilAdvisory,
  fetchSoilTests,
  getCachedCultivations,
  getCachedFertilizerLogs,
  getCachedSoilTests,
  type CultivationCycle,
  type FertilizerApplication,
  type SoilAdvisoryResponse,
  type SoilSensorStatus,
  type SoilTestRecord,
} from '../../services/farmModulesService';

const HERO_BG = require('../../assets/images/soil/soil-hero.webp');
const IOT_BG = require('../../assets/images/soil/soil-iot-background.webp');

type SoilTab = 'overview' | 'records' | 'fertilizer' | 'advisory' | 'trends';
type AdvisoryMode = 'ORGANIC' | 'CHEMICAL' | 'INTEGRATED';

const SOURCE_LABELS: Record<string, { en: string; ta: string }> = {
  lab_report: { en: 'Lab Test', ta: 'ஆய்வக அறிக்கை' },
  govt_soil_health_card: { en: 'Soil Health Card', ta: 'மண் வள அட்டை' },
  field_kit: { en: 'Field Kit', ta: 'கள கருவி' },
  iot_sensor: { en: 'Soil Sensor', ta: 'மண் சென்சார்' },
  farmer_estimate: { en: 'Manual Entry', ta: 'கைமுறை' },
};

const METHOD_LABELS: Record<string, { en: string; ta: string }> = {
  lab_standard: { en: 'Standard Lab Analysis', ta: 'ஆய்வக பகுப்பாய்வு' },
  soil_health_card: { en: 'Govt Soil Health Card', ta: 'மண் வள அட்டை முறை' },
  kit_colorimetric: { en: 'Colorimetric Field Kit', ta: 'கள சோதனை கருவி' },
  iot_probe: { en: 'IoT Soil Probe', ta: 'IoT சென்சார்' },
  manual_estimate: { en: 'Farmer Entry', ta: 'விவசாயி பதிவு' },
};

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function SoilNutritionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const {
    activeTab,
    navigateToTab: setActiveTab,
    handleBack,
  } = useModuleNavigation<SoilTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [farmSelectorOpen, setFarmSelectorOpen] = useState(false);
  const [sensorModalOpen, setSensorModalOpen] = useState(false);
  const [showMicro, setShowMicro] = useState(false);

  const [tests, setTests] = useState<SoilTestRecord[]>([]);
  const [fertLogs, setFertLogs] = useState<FertilizerApplication[]>([]);
  const [activeCycles, setActiveCycles] = useState<CultivationCycle[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [advisoryMode, setAdvisoryMode] = useState<AdvisoryMode>('INTEGRATED');
  const [advisory, setAdvisory] = useState<SoilAdvisoryResponse | null>(null);
  const [isLoadingAdvisory, setIsLoadingAdvisory] = useState(false);

  const [sensorStatus, setSensorStatus] = useState<SoilSensorStatus | null>(null);
  const [trendMetric, setTrendMetric] = useState<SoilMetricKey>('nitrogen');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadFarmSoilData = useCallback(
    async (silent = false) => {
      if (!session || !targetFarm) {
        setIsLoading(false);
        return;
      }
      const seq = ++loadSeqRef.current;
      const farmId = targetFarm.farmId;
      const userId = session.user.id;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      // Hydrate from user+farm scoped cache immediately
      const [cachedSoil, cachedFert, cachedCycles] = await Promise.all([
        getCachedSoilTests(userId, farmId),
        getCachedFertilizerLogs(userId, farmId),
        getCachedCultivations(userId, farmId),
      ]);
      if (seq !== loadSeqRef.current) return;

      if (cachedSoil?.tests) setTests(cachedSoil.tests);
      if (cachedFert) setFertLogs(cachedFert);
      if (cachedCycles?.cycles) {
        const active = cachedCycles.cycles.filter(
          (c) => c.status === 'active' || c.status === 'harvesting'
        );
        setActiveCycles(active);
      }

      try {
        const [soilRes, fertRes, cyclesRes, sensorRes] = await Promise.all([
          fetchSoilTests(session, farmId),
          fetchFertilizerLogs(session, farmId),
          fetchCultivations(session, farmId),
          fetchLatestSoilSensor(session),
        ]);
        if (seq !== loadSeqRef.current) return;

        if (soilRes.ok && soilRes.data) {
          setTests(soilRes.data.tests || []);
        } else if (!cachedSoil) {
          setLoadError(soilRes.message || 'Could not load soil records.');
        }

        if (fertRes.ok && fertRes.data?.logs) {
          setFertLogs(fertRes.data.logs);
        }

        if (cyclesRes.ok && cyclesRes.data?.cycles) {
          const active = cyclesRes.data.cycles.filter(
            (c) => c.status === 'active' || c.status === 'harvesting'
          );
          setActiveCycles(active);
          setSelectedCycleId((prev) =>
            prev && active.some((c) => c.cycleId === prev) ? prev : active[0]?.cycleId || ''
          );
        }

        if (sensorRes.ok && sensorRes.data) {
          setSensorStatus(sensorRes.data);
        }
      } finally {
        if (seq === loadSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [session?.user.id, targetFarm?.farmId]
  );

  useFocusEffect(
    useCallback(() => {
      loadFarmSoilData();
    }, [loadFarmSoilData])
  );

  const selectedCycle = useMemo(
    () => activeCycles.find((c) => c.cycleId === selectedCycleId) || activeCycles[0] || null,
    [activeCycles, selectedCycleId]
  );

  // Fetch TNAU/STCR advisory only when crop or mode changes (not on tab switches)
  useEffect(() => {
    let active = true;
    if (!session || !targetFarm) {
      setAdvisory(null);
      return;
    }
    setIsLoadingAdvisory(true);
    fetchSoilAdvisory(session, targetFarm.farmId, {
      cropId: selectedCycle?.cropName?.toLowerCase(),
      mode: advisoryMode,
    })
      .then((res) => {
        if (!active) return;
        if (res.data) {
          setAdvisory(res.data);
        } else {
          setAdvisory({
            success: false,
            planAvailable: false,
            status: 'UNAVAILABLE',
            mode: advisoryMode,
            message: res.message || 'Advisory service is temporarily unavailable.',
          });
        }
      })
      .finally(() => {
        if (active) setIsLoadingAdvisory(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, targetFarm?.farmId, selectedCycle?.cropName, advisoryMode, tests.length]);

  const latestTest = tests[0] || null;
  const isNarrow = width < 360;

  const sensorBadge = useMemo(() => {
    if (!sensorStatus || !sensorStatus.lastSeen) {
      return {
        label: isTamil ? 'இணைக்கப்படவில்லை' : 'Not Connected',
        bg: '#F2F5F0',
        fg: '#536052',
      };
    }
    if (sensorStatus.isLive && sensorStatus.status === 'ONLINE') {
      return {
        label: isTamil ? 'ஆன்லைன்' : 'Online',
        bg: '#EDF6E5',
        fg: '#08752B',
      };
    }
    const ageMin = Math.round((Date.now() - new Date(sensorStatus.lastSeen).getTime()) / 60000);
    if (ageMin > 60) {
      return {
        label: isTamil ? 'பழைய தரவு' : 'Stale Data',
        bg: '#FEF6E2',
        fg: '#8A5A00',
      };
    }
    return {
      label: isTamil ? 'ஆஃப்லைன்' : 'Offline',
      bg: '#FCECEC',
      fg: '#B42318',
    };
  }, [isTamil, sensorStatus]);

  const openAddSoilTest = () => {
    if (!targetFarm) return;
    router.push(`/my-farm/add-soil-test?farmId=${encodeURIComponent(targetFarm.farmId)}` as never);
  };

  const openAddFertilizerLog = () => {
    if (!targetFarm) return;
    router.push(`/my-farm/add-fertilizer-log?farmId=${encodeURIComponent(targetFarm.farmId)}` as never);
  };

  if (!isAuthenticated) return null;

  const tabs: Array<{ key: SoilTab; icon: string; en: string; ta: string }> = [
    { key: 'overview', icon: '▦', en: 'Overview', ta: 'சுருக்கம்' },
    { key: 'records', icon: '🧪', en: 'Test Records', ta: 'பரிசோதனைகள்' },
    { key: 'fertilizer', icon: '🌿', en: 'Fertilizer Logs', ta: 'உரப் பதிவுகள்' },
    { key: 'advisory', icon: '✦', en: 'Advisory', ta: 'ஆலோசனை' },
    { key: 'trends', icon: '📈', en: 'Trends', ta: 'போக்கு' },
  ];

  const trendMetrics: Array<{ key: SoilMetricKey; label: string }> = [
    { key: 'nitrogen', label: 'N' },
    { key: 'phosphorus', label: 'P' },
    { key: 'potassium', label: 'K' },
    { key: 'ph', label: 'pH' },
    { key: 'moisture', label: isTamil ? 'ஈரம்' : 'Moisture' },
    { key: 'oc', label: 'OC' },
    { key: 'ec', label: 'EC' },
  ];

  const hasMicro =
    latestTest?.micronutrients &&
    Object.values(latestTest.micronutrients).some((v) => typeof v === 'number');

  const renderLatestSoilHealth = () => {
    if (!latestTest) {
      return (
        <View style={styles.emptyHeroCard}>
          <Image source={HERO_BG} style={styles.emptyHeroImg} contentFit="cover" />
          <View style={styles.emptyHeroBody}>
            <Text style={[styles.emptyHeroTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'உங்கள் மண்ணைப் புரிந்துகொள்ளுங்கள்' : 'Understand Your Soil'}
            </Text>
            <Text style={[styles.emptyHeroDesc, isTamil && styles.tamilRegular]}>
              {isTamil
                ? 'உங்கள் மண் ஊட்டச்சத்துக்களை அறிந்து சிறந்த பயிர் வழிகாட்டுதலைப் பெற முதல் மண் பரிசோதனையைச் சேர்க்கவும்.'
                : 'Add your first soil test to understand your soil nutrients and receive better crop guidance.'}
            </Text>
            <View style={styles.emptyBtnRow}>
              <Pressable onPress={openAddSoilTest} style={styles.emptyPrimaryBtn}>
                <Text style={[styles.emptyPrimaryText, isTamil && styles.tamilBold]}>
                  + {isTamil ? 'மண் பரிசோதனை சேர்க்க' : 'Add Soil Test'}
                </Text>
              </Pressable>
              <Pressable onPress={() => setSensorModalOpen(true)} style={styles.emptySecondaryBtn}>
                <Text style={[styles.emptySecondaryText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'சென்சார் இணைக்க' : 'Connect Soil Sensor'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    const npkUnit = latestTest.npkUnit || 'kg/ha';
    const srcInfo = SOURCE_LABELS[latestTest.source || 'lab_report'] || SOURCE_LABELS.lab_report;
    const methodInfo =
      METHOD_LABELS[latestTest.measurementMethod || 'lab_standard'] || METHOD_LABELS.lab_standard;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'சமீபத்திய மண் நிலை' : 'Latest Soil Health'}
            </Text>
            <Text style={styles.cardSub}>
              {isTamil ? 'பரிசோதனை தேதி: ' : 'Tested on '}
              {formatDate(latestTest.sampleDate)}
              {latestTest.sampleLocation ? ` • ${latestTest.sampleLocation}` : ''}
            </Text>
          </View>
          <View style={styles.sourceBadge}>
            <Text style={styles.sourceBadgeText}>{isTamil ? srcInfo.ta : srcInfo.en}</Text>
          </View>
        </View>

        {/* NPK Cards */}
        <View style={[styles.npkRow, isNarrow && styles.npkStack]}>
          <View style={[styles.npkCard, { backgroundColor: '#EDF6E5', borderColor: '#CFE4BE' }]}>
            <Text style={[styles.npkSymbol, { color: '#164521' }]}>N</Text>
            <Text style={styles.npkName}>{isTamil ? 'நைட்ரஜன்' : 'Nitrogen'}</Text>
            <Text style={styles.npkValue}>
              {latestTest.nitrogenKgHa != null ? latestTest.nitrogenKgHa : '—'}
            </Text>
            <Text style={styles.npkUnit}>
              {latestTest.nitrogenKgHa != null ? npkUnit : isTamil ? 'பதிவு இல்லை' : 'Not recorded'}
            </Text>
          </View>

          <View style={[styles.npkCard, { backgroundColor: '#FEF6E2', borderColor: '#F3DFAC' }]}>
            <Text style={[styles.npkSymbol, { color: '#946200' }]}>P</Text>
            <Text style={styles.npkName}>{isTamil ? 'பாஸ்பரஸ்' : 'Phosphorus'}</Text>
            <Text style={styles.npkValue}>
              {latestTest.phosphorusKgHa != null ? latestTest.phosphorusKgHa : '—'}
            </Text>
            <Text style={styles.npkUnit}>
              {latestTest.phosphorusKgHa != null ? npkUnit : isTamil ? 'பதிவு இல்லை' : 'Not recorded'}
            </Text>
          </View>

          <View style={[styles.npkCard, { backgroundColor: '#EBF4FE', borderColor: '#C9DDF6' }]}>
            <Text style={[styles.npkSymbol, { color: '#17549A' }]}>K</Text>
            <Text style={styles.npkName}>{isTamil ? 'பொட்டாசியம்' : 'Potassium'}</Text>
            <Text style={styles.npkValue}>
              {latestTest.potassiumKgHa != null ? latestTest.potassiumKgHa : '—'}
            </Text>
            <Text style={styles.npkUnit}>
              {latestTest.potassiumKgHa != null ? npkUnit : isTamil ? 'பதிவு இல்லை' : 'Not recorded'}
            </Text>
          </View>
        </View>

        {/* 2x2 Grid for pH, Moisture, OC, EC */}
        <View style={styles.propGrid}>
          <View style={styles.propCell}>
            <Text style={styles.propLabel}>{isTamil ? 'மண் pH' : 'Soil pH'}</Text>
            <Text style={styles.propValue}>
              {latestTest.ph != null ? latestTest.ph.toFixed(1) : isTamil ? 'இல்லை' : '—'}
            </Text>
          </View>
          <View style={styles.propCell}>
            <Text style={styles.propLabel}>{isTamil ? 'ஈரப்பதம்' : 'Soil Moisture'}</Text>
            <Text style={styles.propValue}>
              {latestTest.moisturePercent != null ? `${latestTest.moisturePercent}%` : '—'}
            </Text>
          </View>
          <View style={styles.propCell}>
            <Text style={styles.propLabel}>{isTamil ? 'அங்கக கரிமம்' : 'Organic Carbon'}</Text>
            <Text style={styles.propValue}>
              {latestTest.organicCarbon != null ? `${latestTest.organicCarbon}%` : '—'}
            </Text>
          </View>
          <View style={styles.propCell}>
            <Text style={styles.propLabel}>{isTamil ? 'உப்புத்தன்மை (EC)' : 'EC (Salinity)'}</Text>
            <Text style={styles.propValue}>
              {latestTest.ec != null
                ? `${latestTest.ec} ${latestTest.ecUnit || 'dS/m'}`
                : '—'}
            </Text>
          </View>
        </View>

        {/* Metadata line */}
        <Text style={styles.metaNote}>
          {isTamil ? 'முறை: ' : 'Method: '}
          {isTamil ? methodInfo.ta : methodInfo.en}
          {latestTest.labName ? ` • ${latestTest.labName}` : ''}
          {latestTest.sampleDepthCm ? ` • ${latestTest.sampleDepthCm} cm` : ''}
        </Text>

        {/* Expandable Micronutrients */}
        {hasMicro ? (
          <View style={styles.microBox}>
            <Pressable onPress={() => setShowMicro((p) => !p)} style={styles.cardHeaderRow}>
              <Text style={styles.microTitle}>
                {isTamil ? 'நுண்ணூட்டச்சத்துக்கள் (ppm)' : 'Micronutrients (ppm)'}
              </Text>
              <Text style={styles.microToggle}>{showMicro ? '▲' : '▼'}</Text>
            </Pressable>
            {showMicro ? (
              <View style={styles.microGrid}>
                {latestTest.micronutrients?.zincPpm != null ? (
                  <Text style={styles.microItem}>Zn: {latestTest.micronutrients.zincPpm} ppm</Text>
                ) : null}
                {latestTest.micronutrients?.boronPpm != null ? (
                  <Text style={styles.microItem}>B: {latestTest.micronutrients.boronPpm} ppm</Text>
                ) : null}
                {latestTest.micronutrients?.ironPpm != null ? (
                  <Text style={styles.microItem}>Fe: {latestTest.micronutrients.ironPpm} ppm</Text>
                ) : null}
                {latestTest.micronutrients?.sulphurPpm != null ? (
                  <Text style={styles.microItem}>S: {latestTest.micronutrients.sulphurPpm} ppm</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderAdvisoryCard = () => {
    const stages = getLifecycleForCrop(selectedCycle?.cropName);
    const stageLabel = selectedCycle
      ? getStageDisplayLabel(stages, selectedCycle.stage, isTamil)
      : '';

    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'பயிர் ஊட்டச்சத்து ஆலோசனை' : 'Nutrient Advisory'}
        </Text>

        {activeCycles.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cropChipRow}>
            {activeCycles.map((c) => {
              const sel = selectedCycle?.cycleId === c.cycleId;
              return (
                <Pressable
                  key={c.cycleId}
                  onPress={() => setSelectedCycleId(c.cycleId)}
                  style={[styles.cropChip, sel && styles.cropChipActive]}
                >
                  <Text style={[styles.cropChipText, sel && styles.cropChipTextActive]}>
                    {c.cropName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {selectedCycle ? (
          <View style={styles.advisoryCropRow}>
            <Image
              source={getCropImageSource(selectedCycle.cropName)}
              style={styles.advisoryCropImg}
              contentFit="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.advisoryCropName}>{selectedCycle.cropName}</Text>
              <Text style={styles.advisoryCropMeta}>
                {stageLabel}
                {selectedCycle.area ? ` • ${selectedCycle.area} ${selectedCycle.areaUnit || 'acres'}` : ''}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.cardSub}>
            {isTamil
              ? 'தற்போது செயலில் உள்ள பயிர் இல்லை; பொதுவான மண் வழிகாட்டுதல் காட்டப்படுகிறது.'
              : 'No active crop selected. Add a crop to receive crop-specific advisory.'}
          </Text>
        )}

        {/* Mode Selector */}
        <View style={styles.modeRow}>
          {(['ORGANIC', 'CHEMICAL', 'INTEGRATED'] as const).map((m) => {
            const sel = advisoryMode === m;
            const label =
              m === 'ORGANIC'
                ? isTamil
                  ? 'இயற்கை'
                  : 'Organic'
                : m === 'CHEMICAL'
                  ? isTamil
                    ? 'ரசாயனம்'
                    : 'Chemical'
                  : isTamil
                    ? 'ஒருங்கிணைந்த'
                    : 'Integrated';
            return (
              <Pressable
                key={m}
                onPress={() => setAdvisoryMode(m)}
                style={[styles.modePill, sel && styles.modePillActive]}
              >
                <Text style={[styles.modePillText, sel && styles.modePillTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {isLoadingAdvisory ? (
          <ActivityIndicator size="small" color="#164521" style={{ marginVertical: 10 }} />
        ) : advisory ? (
          <View style={styles.advisoryResultBox}>
            {advisory.educationalNote ? (
              <Text style={styles.advisoryNote}>{advisory.educationalNote}</Text>
            ) : null}
            {Array.isArray(advisory.organicInputs) && advisory.organicInputs.length > 0 ? (
              <View style={{ gap: 4 }}>
                {advisory.organicInputs.map((item) => (
                  <Text key={item} style={styles.advisoryBullet}>
                    • {item}
                  </Text>
                ))}
              </View>
            ) : null}
            {advisory.message ? (
              <Text style={styles.advisoryNotice}>{advisory.message}</Text>
            ) : null}
            {Array.isArray(advisory.warnings) && advisory.warnings.length > 0 ? (
              <Text style={styles.advisoryWarning}>{advisory.warnings[0]}</Text>
            ) : null}
            {Array.isArray(advisory.sources) && advisory.sources.length > 0 ? (
              <Text style={styles.advisorySource}>
                {isTamil ? 'ஆதாரம்: ' : 'Source: '}
                {advisory.sources[0]}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderFertilizerSection = (limit?: number) => {
    const items = limit ? fertLogs.slice(0, limit) : fertLogs;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'உரப் பயன்பாட்டுப் பதிவுகள்' : 'Fertilizer Application Logs'}
          </Text>
          <Pressable onPress={openAddFertilizerLog} style={styles.inlineBtn}>
            <Text style={styles.inlineBtnText}>+ {isTamil ? 'சேர்க்க' : 'Log'}</Text>
          </Pressable>
        </View>

        {items.length === 0 ? (
          <Text style={styles.emptyMuted}>
            {isTamil
              ? 'உரப் பயன்பாட்டுப் பதிவுகள் இன்னும் இல்லை.'
              : 'No fertilizer applications recorded yet.'}
          </Text>
        ) : (
          items.map((log) => (
            <View key={log.appId} style={styles.logRow}>
              <View style={styles.logIcon}>
                <Text style={{ fontSize: 15 }}>🌿</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.logTitle} numberOfLines={1}>
                  {log.productName}
                </Text>
                <Text style={styles.logMeta}>
                  {formatDate(log.date)} • {log.quantity} {log.unit}
                  {log.appliedArea ? ` (${log.appliedArea} ${log.appliedAreaUnit || 'ac'})` : ''}
                  {log.cropName ? ` • ${log.cropName}` : ''}
                </Text>
              </View>
              {typeof log.costInr === 'number' && log.costInr > 0 ? (
                <Text style={styles.logCost}>₹{log.costInr.toLocaleString('en-IN')}</Text>
              ) : null}
            </View>
          ))
        )}

        {limit && fertLogs.length > limit ? (
          <Pressable onPress={() => setActiveTab('fertilizer')} style={styles.viewAllLink}>
            <Text style={styles.viewAllText}>
              {isTamil ? `அனைத்தையும் பார் (${fertLogs.length})` : `View All (${fertLogs.length}) →`}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const renderTrendsCard = () => (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'மண் ஊட்டச்சத்துப் போக்கு' : 'Soil Nutrient Trend'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metricRow}>
        {trendMetrics.map((m) => {
          const sel = trendMetric === m.key;
          return (
            <Pressable
              key={m.key}
              onPress={() => setTrendMetric(m.key)}
              style={[styles.metricPill, sel && styles.metricPillActive]}
            >
              <Text style={[styles.metricPillText, sel && styles.metricPillTextActive]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <SoilTrendChart tests={tests} metric={trendMetric} isTamil={isTamil} />
    </View>
  );

  const renderIotCard = () => (
    <View style={styles.iotCard}>
      <Image source={IOT_BG} style={styles.iotBg} contentFit="cover" />
      <LinearGradient
        colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.92)', '#FFFFFF']}
        locations={[0, 0.35, 0.72]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.iotContent}>
        <View style={styles.iotTopRow}>
          <Text style={[styles.iotTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'நேரடி மண் கண்காணிப்பு (IoT)' : 'Live Soil Monitoring (IoT)'}
          </Text>
          <View style={[styles.iotStatusPill, { backgroundColor: sensorBadge.bg }]}>
            <Text style={[styles.iotStatusText, { color: sensorBadge.fg }]}>{sensorBadge.label}</Text>
          </View>
        </View>
        <Text style={styles.iotDesc}>
          {sensorStatus?.lastSeen
            ? `${isTamil ? 'கடைசி தரவு: ' : 'Last received: '}${formatDate(sensorStatus.lastSeen)}`
            : isTamil
              ? 'உங்கள் பண்ணையிலிருந்து நேரடி மண் ஈரப்பதம் & pH தரவைப் பெற ESP32 சென்சாரை இணைக்கவும்.'
              : 'Connect an ESP32 soil sensor to monitor field moisture and pH.'}
        </Text>
        <Pressable onPress={() => setSensorModalOpen(true)} style={styles.iotBtn}>
          <Text style={styles.iotBtnText}>
            {sensorStatus?.lastSeen
              ? isTamil
                ? 'சென்சார் தரவைப் பார் →'
                : 'View Sensor Data →'
              : isTamil
                ? 'சென்சார் இணைக்க →'
                : 'Connect Sensor →'}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 36) }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadFarmSoilData(true);
            }}
            tintColor="#164521"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Cinematic Hero */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top + 8, 18) }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.94)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.05)']}
            start={{ x: 0, y: 0.45 }}
            end={{ x: 1, y: 0.45 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.78)', '#FFFFFF']}
            locations={[0.5, 0.82, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topActionRow}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
            >
              <Text style={styles.backBtnText}>← {t.common.back}</Text>
            </Pressable>
            <Pressable onPress={openAddSoilTest} style={styles.addTestBtn}>
              <Text style={styles.addTestText}>+ {isTamil ? 'பரிசோதனை' : 'Add Test'}</Text>
            </Pressable>
          </View>

          <View style={styles.heroTitleRow}>
            <View style={styles.heroBadge}>
              <Text style={{ fontSize: 22 }}>🌱</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.heroHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'மண் & ஊட்டச்சத்து அறிவு' : 'Soil & Nutrient Intelligence'}
              </Text>
              <Pressable onPress={() => setFarmSelectorOpen(true)} style={styles.farmPill}>
                <Text style={styles.farmPillText} numberOfLines={1}>
                  {targetFarm?.name || (isTamil ? 'பண்ணை தேர்வு' : 'Select Farm')} ▾
                </Text>
              </Pressable>
              <Text style={[styles.heroSubtitle, isTamil && styles.tamilRegular]}>
                {isTamil
                  ? 'உங்கள் மண்ணை அறிந்து ஆரோக்கியமான பயிர்களை வளர்க்கவும்.'
                  : 'Know your soil. Grow healthier crops.'}
              </Text>
            </View>
          </View>
        </View>

        {/* Horizontal Navigation Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {tabs.map((tab) => {
            const sel = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.tabPill, sel && styles.tabPillActive]}
              >
                <Text style={[styles.tabIcon, sel && styles.tabTextActive]}>{tab.icon}</Text>
                <Text style={[styles.tabText, sel && styles.tabTextActive, isTamil && styles.tamilBold]}>
                  {isTamil ? tab.ta : tab.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Content */}
        <View style={styles.body}>
          {loadError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
            </View>
          ) : null}

          {isLoading && tests.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={styles.loadingText}>
                {isTamil ? 'மண் விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading soil records...'}
              </Text>
            </View>
          ) : activeTab === 'overview' ? (
            <>
              {renderLatestSoilHealth()}
              {renderAdvisoryCard()}
              {renderFertilizerSection(3)}
              {renderTrendsCard()}
              {renderIotCard()}
            </>
          ) : activeTab === 'records' ? (
            <View style={{ gap: 12 }}>
              <Pressable onPress={openAddSoilTest} style={styles.fullPrimaryBtn}>
                <Text style={styles.fullPrimaryText}>
                  + {isTamil ? 'புதிய மண் பரிசோதனை சேர்க்க' : 'Add New Soil Test'}
                </Text>
              </Pressable>
              {tests.length === 0 ? (
                renderLatestSoilHealth()
              ) : (
                tests.map((test) => {
                  const src = SOURCE_LABELS[test.source || 'lab_report'] || SOURCE_LABELS.lab_report;
                  return (
                    <View key={test.testId} style={styles.card}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle}>{formatDate(test.sampleDate)}</Text>
                        <View style={styles.sourceBadge}>
                          <Text style={styles.sourceBadgeText}>{isTamil ? src.ta : src.en}</Text>
                        </View>
                      </View>
                      <Text style={styles.cardSub}>
                        {test.sampleLocation ? `${test.sampleLocation} • ` : ''}
                        {test.labName || ''}
                      </Text>
                      <Text style={styles.recordMetrics}>
                        {`N: ${test.nitrogenKgHa ?? '—'} • P: ${test.phosphorusKgHa ?? '—'} • K: ${
                          test.potassiumKgHa ?? '—'
                        } ${test.npkUnit || 'kg/ha'}`}
                      </Text>
                      <Text style={styles.recordMetrics}>
                        {`pH: ${test.ph ?? '—'} • Moisture: ${
                          test.moisturePercent != null ? `${test.moisturePercent}%` : '—'
                        } • EC: ${test.ec ?? '—'} ${test.ecUnit || 'dS/m'}`}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          ) : activeTab === 'fertilizer' ? (
            renderFertilizerSection()
          ) : activeTab === 'advisory' ? (
            renderAdvisoryCard()
          ) : (
            renderTrendsCard()
          )}
        </View>
      </ScrollView>

      {/* Farm Selector Modal */}
      <FarmSelectorModal
        visible={farmSelectorOpen}
        onClose={() => setFarmSelectorOpen(false)}
        farms={farms}
        activeFarmId={targetFarm?.farmId ?? null}
        onSelectFarm={(nextFarmId) => {
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
          setFarmSelectorOpen(false);
        }}
        onAddFarm={() => {
          setFarmSelectorOpen(false);
          router.push('/onboarding/farm-location?mode=add' as never);
        }}
      />

      {/* Sensor Modal */}
      <Modal
        visible={sensorModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSensorModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSensorModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'ESP32 மண் சென்சார் நிலை' : 'ESP32 Soil Sensor Status'}
              </Text>
              <View style={[styles.iotStatusPill, { backgroundColor: sensorBadge.bg }]}>
                <Text style={[styles.iotStatusText, { color: sensorBadge.fg }]}>{sensorBadge.label}</Text>
              </View>
            </View>
            {sensorStatus?.data ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.cardSub}>
                  Device: {sensorStatus.deviceId || 'ESP32'} • {formatDate(sensorStatus.lastSeen)}
                </Text>
                <Text style={styles.recordMetrics}>
                  Moisture: {sensorStatus.data.soilMoisture ?? '—'}% • pH: {sensorStatus.data.ph ?? '—'}
                </Text>
                <Text style={styles.recordMetrics}>
                  Sensor N/P/K: {sensorStatus.data.nitrogen ?? '—'} / {sensorStatus.data.phosphorus ?? '—'} /{' '}
                  {sensorStatus.data.potassium ?? '—'}
                </Text>
                <Text style={styles.metaNote}>
                  {isTamil
                    ? 'குறிப்பு: குறைந்த விலை சென்சார் NPK மதிப்புகள் ஆய்வக சோதனைக்கு சமமானவை அல்ல.'
                    : 'Note: Low-cost field NPK sensor readings are indicative and not laboratory-grade.'}
                </Text>
              </View>
            ) : (
              <Text style={styles.cardSub}>
                {isTamil
                  ? 'இணைக்கப்பட்ட சென்சாரிலிருந்து இன்னும் தரவு பெறப்படவில்லை. சென்சார் இல்லாமலும் ஆய்வக மண் பரிசோதனைகளைப் பதிவு செய்யலாம்.'
                  : 'No live telemetry received from an ESP32 sensor yet. You can continue recording lab or manual soil tests anytime.'}
              </Text>
            )}
            <Pressable onPress={() => setSensorModalOpen(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>{isTamil ? 'மூடு' : 'Close'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backBtn: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    minHeight: 40,
    justifyContent: 'center',
  },
  backBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  addTestBtn: {
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    minHeight: 40,
    justifyContent: 'center',
  },
  addTestText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  heroTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  heroHeading: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 22,
    color: '#142A10',
    lineHeight: 28,
  },
  farmPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(237,246,229,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CFE0C6',
    marginTop: 6,
  },
  farmPillText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521' },
  heroSubtitle: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#465742', marginTop: 5 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F7F3',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E7DD',
    minHeight: 42,
  },
  tabPillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  tabIcon: { fontSize: 13, color: '#2B3E26' },
  tabText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#2B3E26' },
  tabTextActive: { color: '#FFFFFF' },
  body: { paddingHorizontal: 16, paddingTop: 6, gap: 14 },
  errorBox: {
    backgroundColor: '#FCECEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#B42318' },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 32,
    backgroundColor: '#F8FAF6',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  loadingText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 15,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  cardSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  sourceBadge: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sourceBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#164521' },
  npkRow: { flexDirection: 'row', gap: 8 },
  npkStack: { flexDirection: 'column' },
  npkCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 3,
  },
  npkSymbol: { fontFamily: 'Sora_800ExtraBold', fontSize: 20 },
  npkName: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#465742' },
  npkValue: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10', marginTop: 2 },
  npkUnit: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  propGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  propCell: {
    width: '48.2%',
    backgroundColor: '#F8FAF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6ECE2',
    padding: 11,
    gap: 3,
  },
  propLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  propValue: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  metaNote: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#6A7866', lineHeight: 17 },
  microBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  microTitle: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  microToggle: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  microGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  microItem: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#2B3E26' },
  emptyHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    overflow: 'hidden',
  },
  emptyHeroImg: { width: '100%', height: 130 },
  emptyHeroBody: { padding: 16, gap: 8 },
  emptyHeroTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  emptyHeroDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  emptyBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  emptyPrimaryBtn: {
    backgroundColor: '#164521',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  emptyPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  emptySecondaryBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  emptySecondaryText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  cropChipRow: { flexDirection: 'row', gap: 8 },
  cropChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#F3F7F0',
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  cropChipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  cropChipText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  cropChipTextActive: { color: '#FFFFFF' },
  advisoryCropRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  advisoryCropImg: { width: 52, height: 52, borderRadius: 12, backgroundColor: '#EDF6E5' },
  advisoryCropName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  advisoryCropMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  modeRow: { flexDirection: 'row', gap: 8 },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F5F7F3',
    borderWidth: 1,
    borderColor: '#E1E7DD',
    alignItems: 'center',
    minHeight: 42,
    justifyContent: 'center',
  },
  modePillActive: { backgroundColor: '#EDF6E5', borderColor: '#164521' },
  modePillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#465742' },
  modePillTextActive: { color: '#164521' },
  advisoryResultBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 12,
    gap: 6,
  },
  advisoryNote: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10', lineHeight: 18 },
  advisoryBullet: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#2B3E26' },
  advisoryNotice: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#7B5E1A', lineHeight: 18 },
  advisoryWarning: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  advisorySource: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#08752B' },
  inlineBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  inlineBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  emptyMuted: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#6A7866', fontStyle: 'italic' },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  logIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  logMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  logCost: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#164521' },
  viewAllLink: { alignSelf: 'flex-end', paddingTop: 4 },
  viewAllText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#08752B' },
  metricRow: { flexDirection: 'row', gap: 8 },
  metricPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#F3F7F0',
  },
  metricPillActive: { backgroundColor: '#164521' },
  metricPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  metricPillTextActive: { color: '#FFFFFF' },
  iotCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    overflow: 'hidden',
    minHeight: 130,
    justifyContent: 'center',
  },
  iotBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  iotContent: { padding: 15, paddingLeft: 108, gap: 8 },
  iotTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  iotTitle: { flex: 1, fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  iotStatusPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  iotStatusText: { fontFamily: 'Manrope_700Bold', fontSize: 11 },
  iotDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#344430', lineHeight: 17 },
  iotBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CFE0C6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  iotBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  fullPrimaryBtn: {
    backgroundColor: '#164521',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  fullPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  recordMetrics: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#2B3E26' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,28,12,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 12 },
  modalCloseBtn: {
    backgroundColor: '#164521',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCloseText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
