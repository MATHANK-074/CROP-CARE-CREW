import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage, useModuleNavigation } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useFarmWeather } from '../../hooks/useFarmWeather';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';
import { WaterTrendChart, type WaterChartMode } from '../../components/water/WaterTrendChart';
import { getCropImageSource } from '../../data/cropCatalogue';
import { getLifecycleForCrop, getStageDisplayLabel } from '../../data/cropLifecycle';
import {
  fetchCultivations,
  fetchIrrigationLogs,
  fetchLatestSoilSensor,
  fetchSoilTests,
  getCachedCultivations,
  getCachedIrrigationLogs,
  getCachedSoilTests,
  type CultivationCycle,
  type IrrigationLog,
  type SoilSensorStatus,
  type SoilTestRecord,
} from '../../services/farmModulesService';
import { assessCropIrrigation } from '../../services/irrigationAdvisoryService';
import { toCanonicalAcres } from '../../services/plotService';

const HERO_BG = require('../../assets/images/water/irrigation-hero.webp');
const SENSOR_BG = require('../../assets/images/water/irrigation-sensor.webp');

type WaterTab = 'overview' | 'records' | 'sources' | 'advisory' | 'trends';
type SummaryPeriod = 'today' | 'week' | 'month' | 'current';

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDuration(totalMins: number): string {
  if (totalMins <= 0) return '0 min';
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

export default function WaterIrrigationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();
  const { weather, isOnline } = useFarmWeather();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const {
    activeTab,
    navigateToTab: setActiveTab,
    handleBack,
  } = useModuleNavigation<WaterTab>({
    initialTab: 'overview',
    fallbackRoute: '/my-farm',
  });
  const [summaryPeriod, setSummaryPeriod] = useState<SummaryPeriod>('month');
  const [chartMode, setChartMode] = useState<WaterChartMode>('daily');
  const [recordMethodFilter, setRecordMethodFilter] = useState<string>('all');
  const [farmSelectorOpen, setFarmSelectorOpen] = useState(false);
  const [sensorModalOpen, setSensorModalOpen] = useState(false);

  const [logs, setLogs] = useState<IrrigationLog[]>([]);
  const [activeCycles, setActiveCycles] = useState<CultivationCycle[]>([]);
  const [latestSoil, setLatestSoil] = useState<SoilTestRecord | null>(null);
  const [sensorStatus, setSensorStatus] = useState<SoilSensorStatus | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadFarmWaterData = useCallback(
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

      const [cachedLogs, cachedCycles, cachedSoil] = await Promise.all([
        getCachedIrrigationLogs(userId, farmId),
        getCachedCultivations(userId, farmId),
        getCachedSoilTests(userId, farmId),
      ]);
      if (seq !== loadSeqRef.current) return;

      if (cachedLogs) setLogs(cachedLogs);
      if (cachedCycles?.cycles) {
        setActiveCycles(
          cachedCycles.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting')
        );
      }
      if (cachedSoil?.tests?.[0]) setLatestSoil(cachedSoil.tests[0]);

      try {
        const [logsRes, cyclesRes, soilRes, sensorRes] = await Promise.all([
          fetchIrrigationLogs(session, farmId),
          fetchCultivations(session, farmId),
          fetchSoilTests(session, farmId),
          fetchLatestSoilSensor(session),
        ]);
        if (seq !== loadSeqRef.current) return;

        if (logsRes.ok && logsRes.data?.logs) {
          setLogs(logsRes.data.logs);
        } else if (!cachedLogs) {
          setLoadError(logsRes.message || 'Could not load irrigation records.');
        }

        if (cyclesRes.ok && cyclesRes.data?.cycles) {
          setActiveCycles(
            cyclesRes.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting')
          );
        }

        if (soilRes.ok && soilRes.data?.tests) {
          setLatestSoil(soilRes.data.tests[0] || null);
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
      loadFarmWaterData();
    }, [loadFarmWaterData])
  );

  const assessments = useMemo(
    () =>
      activeCycles.map((cycle) => ({
        cycle,
        assessment: assessCropIrrigation({
          cycle,
          farm: targetFarm,
          logs,
          latestSoil,
          weather,
        }),
      })),
    [activeCycles, latestSoil, logs, targetFarm, weather]
  );

  const summaryStats = useMemo(() => {
    const now = Date.now();
    const filtered = logs.filter((l) => {
      if (summaryPeriod === 'current') {
        return l.cycleId ? activeCycles.some((c) => c.cycleId === l.cycleId) : true;
      }
      const tMs = new Date(l.date).getTime();
      if (Number.isNaN(tMs)) return false;
      const diffDays = (now - tMs) / 86_400_000;
      if (summaryPeriod === 'today') return diffDays < 1;
      if (summaryPeriod === 'week') return diffDays <= 7;
      return diffDays <= 30;
    });

    let totalLiters = 0;
    let hasRecordedVolume = false;
    let totalDuration = 0;
    let cumulativeAcres = 0;
    const uniqueTargetKeys = new Set<string>();
    let uniqueAcres = 0;

    for (const l of filtered) {
      if (typeof l.waterVolumeLiters === 'number' && l.waterVolumeLiters > 0) {
        totalLiters += l.waterVolumeLiters;
        hasRecordedVolume = true;
      }
      if (typeof l.durationMinutes === 'number' && l.durationMinutes > 0) {
        totalDuration += l.durationMinutes;
      }
      if (typeof l.irrigatedArea === 'number' && l.irrigatedArea > 0) {
        const ac = toCanonicalAcres(l.irrigatedArea, l.irrigatedAreaUnit || 'acres');
        cumulativeAcres += ac;
        const uKey = l.cycleId || l.cropName || 'farm';
        if (!uniqueTargetKeys.has(uKey)) {
          uniqueTargetKeys.add(uKey);
          uniqueAcres += ac;
        }
      }
    }

    return {
      events: filtered.length,
      hasRecordedVolume,
      totalLiters: Math.round(totalLiters),
      totalDuration,
      cumulativeAcres: Math.round(cumulativeAcres * 100) / 100,
      uniqueAcres: Math.round(uniqueAcres * 100) / 100,
    };
  }, [activeCycles, logs, summaryPeriod]);

  const sensorBadge = useMemo(() => {
    if (!isOnline) {
      return { label: isTamil ? 'ஆஃப்லைன்' : 'Offline', bg: '#FCECEC', fg: '#B42318' };
    }
    if (!sensorStatus || !sensorStatus.lastSeen) {
      return { label: isTamil ? 'இணைக்கப்படவில்லை' : 'Not Connected', bg: '#F2F5F0', fg: '#536052' };
    }
    if (sensorStatus.isLive && sensorStatus.status === 'ONLINE') {
      return { label: isTamil ? 'ஆன்லைன்' : 'Online', bg: '#EDF6E5', fg: '#08752B' };
    }
    const ageMin = Math.round((Date.now() - new Date(sensorStatus.lastSeen).getTime()) / 60000);
    if (ageMin > 60) {
      return { label: isTamil ? 'பழைய தரவு' : 'Stale Data', bg: '#FEF6E2', fg: '#8A5A00' };
    }
    return { label: isTamil ? 'ஆஃப்லைன்' : 'Offline', bg: '#FCECEC', fg: '#B42318' };
  }, [isOnline, isTamil, sensorStatus]);

  const openRecordIrrigation = (cycleId?: string) => {
    if (!targetFarm) return;
    const qs = cycleId
      ? `farmId=${encodeURIComponent(targetFarm.farmId)}&cycleId=${encodeURIComponent(cycleId)}`
      : `farmId=${encodeURIComponent(targetFarm.farmId)}`;
    router.push(`/my-farm/record-irrigation?${qs}` as never);
  };

  const openEditIrrigation = (logId: string) => {
    if (!targetFarm) return;
    router.push(
      `/my-farm/record-irrigation?farmId=${encodeURIComponent(targetFarm.farmId)}&logId=${encodeURIComponent(logId)}` as never
    );
  };

  const openEditWaterProfile = () => {
    if (!targetFarm) return;
    router.push(`/my-farms/edit?farmId=${encodeURIComponent(targetFarm.farmId)}` as never);
  };

  if (!isAuthenticated) return null;

  const tabs: Array<{ key: WaterTab; icon: string; en: string; ta: string }> = [
    { key: 'overview', icon: '💧', en: 'Overview', ta: 'சுருக்கம்' },
    { key: 'records', icon: '📋', en: 'Irrigation Records', ta: 'பதிவுகள்' },
    { key: 'sources', icon: '⛲', en: 'Water Sources', ta: 'நீர் ஆதாரங்கள்' },
    { key: 'advisory', icon: '✦', en: 'Advisory', ta: 'ஆலோசனை' },
    { key: 'trends', icon: '📈', en: 'Usage Trends', ta: 'பயன்பாட்டுப் போக்கு' },
  ];

  const waterSourcesList = targetFarm?.waterResources?.waterSources || [];
  const methodsList = targetFarm?.waterResources?.irrigationMethods || [];
  const availabilityLabel = targetFarm?.waterResources?.waterAvailability || null;

  const renderWaterAvailabilityCard = () => (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'நீர் இருப்பு & ஆதாரங்கள்' : 'Water Availability & Sources'}
        </Text>
        <Pressable onPress={openEditWaterProfile} style={styles.inlineLinkBtn}>
          <Text style={styles.inlineLinkText}>
            {isTamil ? 'திருத்து' : 'Edit Water Resources'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.kvList}>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>{isTamil ? 'நீர் ஆதாரங்கள்' : 'Water Sources'}</Text>
          <Text style={styles.kvVal}>
            {waterSourcesList.length > 0
              ? waterSourcesList.join(', ')
              : isTamil
                ? 'பதிவு இல்லை'
                : 'Not recorded'}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>{isTamil ? 'பாசன முறைகள்' : 'Irrigation Methods'}</Text>
          <Text style={styles.kvVal}>
            {methodsList.length > 0
              ? methodsList.join(', ')
              : isTamil
                ? 'பதிவு இல்லை'
                : 'Not recorded'}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>{isTamil ? 'நீர் இருப்பு' : 'Availability'}</Text>
          <Text style={styles.kvVal}>
            {availabilityLabel || (isTamil ? 'பதிவு இல்லை' : 'Not recorded')}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderTodaysIrrigation = () => (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'இன்றைய நீர்ப்பாசன மதிப்பீடு' : "Today's Irrigation"}
      </Text>

      {assessments.length === 0 ? (
        <Text style={styles.emptyMuted}>
          {isTamil
            ? 'தற்போது செயலில் உள்ள பயிர்கள் இல்லை. பயிர் சாகுபடியைச் சேர்த்தால் பயிர் வாரியான பாசன மதிப்பீடு தோன்றும்.'
            : 'No active crops on this farm yet. Add a cultivation to see crop-specific irrigation assessments.'}
        </Text>
      ) : (
        assessments.map(({ cycle, assessment }) => {
          const stages = getLifecycleForCrop(cycle.cropName);
          const stageLabel = getStageDisplayLabel(stages, cycle.stage, isTamil);
          const pillColors =
            assessment.state === 'recommended'
              ? { bg: '#EDF6E5', fg: '#164521' }
              : assessment.state === 'rain_expected'
                ? { bg: '#EBF4FE', fg: '#17549A' }
                : assessment.state === 'not_required'
                  ? { bg: '#F2F5F0', fg: '#465742' }
                  : { bg: '#FEF6E2', fg: '#8A5A00' };

          return (
            <View key={cycle.cycleId} style={styles.cropAssessCard}>
              <View style={styles.cropTopRow}>
                <Image
                  source={getCropImageSource(cycle.cropName)}
                  style={styles.cropThumb}
                  contentFit="cover"
                />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Text style={styles.cropName}>{cycle.cropName}</Text>
                  <Text style={styles.cropMeta}>
                    {stageLabel}
                    {cycle.stageConfirmedByFarmer ? ' ✓' : ' (Est.)'}
                    {cycle.area ? ` • ${cycle.area} ${cycle.areaUnit || 'acres'}` : ''}
                  </Text>
                  <Text style={styles.cropMeta}>
                    {isTamil ? 'கடைசி பாசனம்: ' : 'Last irrigation: '}
                    {assessment.lastIrrigationDate ? formatDate(assessment.lastIrrigationDate) : isTamil ? 'பதிவு இல்லை' : 'None recorded'}
                  </Text>
                </View>
              </View>

              <View style={[styles.assessBadge, { backgroundColor: pillColors.bg }]}>
                <Text style={[styles.assessBadgeText, { color: pillColors.fg }]}>
                  {isTamil ? assessment.labelTa : assessment.labelEn}
                </Text>
              </View>

              <View style={styles.cropActionRow}>
                <Pressable
                  onPress={() => openRecordIrrigation(cycle.cycleId)}
                  style={styles.cropPrimaryBtn}
                >
                  <Text style={styles.cropPrimaryText}>
                    + {isTamil ? 'பாசனம் பதிவு' : 'Record Irrigation'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setActiveTab('advisory')}
                  style={styles.cropSecondaryBtn}
                >
                  <Text style={styles.cropSecondaryText}>
                    {isTamil ? 'ஆலோசனை பார்' : 'View Advisory'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </View>
  );

  const renderSummaryGrid = () => (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'நீர்ப்பாசனச் சுருக்கம்' : 'Irrigation Summary'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'today', en: 'Today', ta: 'இன்று' },
            { key: 'week', en: 'This Week', ta: 'இந்த வாரம்' },
            { key: 'month', en: 'This Month', ta: 'இந்த மாதம்' },
            { key: 'current', en: 'Current Crops', ta: 'தற்போதைய பயிர்' },
          ] as const
        ).map((p) => {
          const sel = summaryPeriod === p.key;
          return (
            <Pressable
              key={p.key}
              onPress={() => setSummaryPeriod(p.key)}
              style={[styles.filterChip, sel && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, sel && styles.filterChipTextActive]}>
                {isTamil ? p.ta : p.en}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.summaryGrid}>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryVal}>{summaryStats.events}</Text>
          <Text style={styles.summaryLbl}>{isTamil ? 'மொத்த பாசனங்கள்' : 'Irrigation Events'}</Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryVal}>
            {summaryStats.hasRecordedVolume
              ? `${summaryStats.totalLiters.toLocaleString('en-IN')} L`
              : isTamil
                ? 'பதிவு இல்லை'
                : 'Not Recorded'}
          </Text>
          <Text style={styles.summaryLbl}>{isTamil ? 'பதிவான நீர் அளவு' : 'Recorded Water'}</Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryVal}>
            {summaryStats.uniqueAcres > 0 ? `${summaryStats.uniqueAcres} ac` : '—'}
          </Text>
          <Text style={styles.summaryLbl}>
            {summaryStats.cumulativeAcres > summaryStats.uniqueAcres
              ? isTamil
                ? `தனி பரப்பு (${summaryStats.cumulativeAcres} ac மொத்தம்)`
                : `Unique (${summaryStats.cumulativeAcres} ac cum.)`
              : isTamil
                ? 'பாசனப் பரப்பு'
                : 'Area Irrigated'}
          </Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryVal}>{formatDuration(summaryStats.totalDuration)}</Text>
          <Text style={styles.summaryLbl}>{isTamil ? 'மொத்த நேரம்' : 'Total Duration'}</Text>
        </View>
      </View>
    </View>
  );

  const renderRecordsList = () => {
    const filtered =
      recordMethodFilter === 'all'
        ? logs
        : logs.filter((l) => l.method === recordMethodFilter);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'நீர்ப்பாசன வரலாறு' : 'Irrigation Records'}
          </Text>
          <Pressable onPress={() => openRecordIrrigation()} style={styles.inlineLinkBtn}>
            <Text style={styles.inlineLinkText}>+ {isTamil ? 'சேர்க்க' : 'Record'}</Text>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {(['all', 'drip', 'sprinkler', 'surface', 'manual'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setRecordMethodFilter(m)}
              style={[styles.filterChip, recordMethodFilter === m && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  recordMethodFilter === m && styles.filterChipTextActive,
                ]}
              >
                {m === 'all' ? (isTamil ? 'அனைத்தும்' : 'All') : m}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {filtered.length === 0 ? (
          <Text style={styles.emptyMuted}>
            {isTamil ? 'பொருந்தும் பதிவுகள் இல்லை.' : 'No irrigation records match this filter.'}
          </Text>
        ) : (
          filtered.map((log) => (
            <View key={log.logId} style={styles.recordItem}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.recordTitle}>
                  {log.cropName || (isTamil ? 'பண்ணை பாசனம்' : 'Farm Irrigation')} • {log.method}
                </Text>
                <Text style={styles.recordMeta}>
                  {formatDate(log.date)}
                  {log.source ? ` • ${log.source}` : ''}
                  {log.durationMinutes ? ` • ${formatDuration(log.durationMinutes)}` : ''}
                </Text>
                <Text style={styles.recordMeta}>
                  {log.waterVolumeLiters != null
                    ? `${log.waterVolumeLiters.toLocaleString('en-IN')} L (${log.measurementType || 'estimated'})`
                    : isTamil
                      ? 'நீர் அளவு பதிவு இல்லை'
                      : 'Water volume: Not recorded'}
                  {typeof log.costInr === 'number' && log.costInr > 0 ? ` • ₹${log.costInr}` : ''}
                </Text>
                {log.notes ? <Text style={styles.recordNotes}>{log.notes}</Text> : null}
              </View>
              <Pressable onPress={() => openEditIrrigation(log.logId)} style={styles.editLogBtn}>
                <Text style={styles.editLogText}>{isTamil ? 'திருத்து' : 'Edit'}</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    );
  };

  const renderTrendsCard = () => (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'நீர் பயன்பாட்டுப் போக்கு' : 'Water Usage Trends'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'daily', en: 'Daily', ta: 'தினசரி' },
            { key: 'weekly', en: 'Weekly', ta: 'வாரம்' },
            { key: 'monthly', en: 'Monthly', ta: 'மாதம்' },
            { key: 'duration', en: 'Duration', ta: 'நேரம்' },
            { key: 'by_crop', en: 'By Crop', ta: 'பயிர் வாரியாக' },
          ] as const
        ).map((m) => (
          <Pressable
            key={m.key}
            onPress={() => setChartMode(m.key)}
            style={[styles.filterChip, chartMode === m.key && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, chartMode === m.key && styles.filterChipTextActive]}>
              {isTamil ? m.ta : m.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <WaterTrendChart logs={logs} mode={chartMode} isTamil={isTamil} />
    </View>
  );

  const renderIotCard = () => (
    <View style={styles.iotCard}>
      <Image source={SENSOR_BG} style={styles.iotBg} contentFit="cover" />
      <LinearGradient
        colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.9)', '#FFFFFF']}
        locations={[0, 0.35, 0.72]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.iotContent}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.iotTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'சென்சார் கண்காணிப்பு' : 'IoT Irrigation Sensor'}
          </Text>
          <View style={[styles.iotStatusPill, { backgroundColor: sensorBadge.bg }]}>
            <Text style={[styles.iotStatusText, { color: sensorBadge.fg }]}>{sensorBadge.label}</Text>
          </View>
        </View>
        <Text style={styles.iotDesc}>
          {sensorStatus?.lastSeen
            ? `${isTamil ? 'கடைசி தரவு: ' : 'Last telemetry: '}${formatDate(sensorStatus.lastSeen)}`
            : isTamil
              ? 'சென்சார் இல்லாமலும் நீர்ப்பாசனத்தை முழுமையாகப் பதிவு செய்யலாம்.'
              : 'Optional ESP32 field moisture monitoring. Manual irrigation tracking works independently.'}
        </Text>
        <Pressable onPress={() => setSensorModalOpen(true)} style={styles.iotBtn}>
          <Text style={styles.iotBtnText}>
            {sensorStatus?.lastSeen
              ? isTamil
                ? 'சென்சார் தரவு →'
                : 'View Telemetry →'
              : isTamil
                ? 'சென்சார் விவரம் →'
                : 'Sensor Status →'}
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
              loadFarmWaterData(true);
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
            colors={['rgba(255,255,255,0.94)', 'rgba(255,255,255,0.52)', 'rgba(255,255,255,0.06)']}
            start={{ x: 0, y: 0.45 }}
            end={{ x: 1, y: 0.45 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.78)', '#FFFFFF']}
            locations={[0.5, 0.82, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topActionBar}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
            >
              <Text style={styles.backBtnText}>← {t.common.back}</Text>
            </Pressable>
            <Pressable onPress={() => openRecordIrrigation()} style={styles.recordBtn}>
              <Text style={styles.recordBtnText}>
                + {isTamil ? 'பாசனம் பதிவு' : 'Record Irrigation'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.heroTitleRow}>
            <View style={styles.heroBadge}>
              <Text style={{ fontSize: 22 }}>💧</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.heroHeading, isTamil && styles.tamilBold]}>
                {isTamil ? 'நீர் & நீர்ப்பாசன மேலாண்மை' : 'Water & Irrigation Management'}
              </Text>
              <Pressable onPress={() => setFarmSelectorOpen(true)} style={styles.farmPill}>
                <Text style={styles.farmPillText} numberOfLines={1}>
                  {targetFarm?.name || (isTamil ? 'பண்ணை தேர்வு' : 'Select Farm')} ▾
                </Text>
              </Pressable>
              <Text style={[styles.heroSubtitle, isTamil && styles.tamilRegular]}>
                {isTamil ? 'ஒவ்வொரு துளி நீரும் மதிப்புமிக்கது.' : 'Every drop matters.'}
              </Text>
            </View>
          </View>
        </View>

        {/* Horizontal Tab Bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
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

        <View style={styles.body}>
          {loadError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
            </View>
          ) : null}

          {isLoading && logs.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={styles.loadingText}>
                {isTamil ? 'நீர்ப்பாசன விவரங்கள் ஏற்றப்படுகிறது...' : 'Loading irrigation records...'}
              </Text>
            </View>
          ) : activeTab === 'overview' ? (
            <>
              {logs.length === 0 ? (
                <View style={styles.emptyHeroCard}>
                  <Image source={HERO_BG} style={styles.emptyHeroImg} contentFit="cover" />
                  <View style={styles.emptyHeroBody}>
                    <Text style={[styles.emptyHeroTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'உங்கள் நீர்ப்பாசனத்தைக் கண்காணிக்கத் தொடங்குங்கள்' : 'Start Tracking Your Irrigation'}
                    </Text>
                    <Text style={styles.emptyHeroDesc}>
                      {isTamil
                        ? 'பண்ணையைச் சிறப்பாக நிர்வகிக்க பயிர்களுக்கு எப்போது, எவ்வளவு நீர் பாய்ச்சுகிறீர்கள் என்பதைப் பதிவு செய்யவும்.'
                        : 'Record when and how you water your crops to manage your farm more effectively.'}
                    </Text>
                    <View style={styles.emptyBtnRow}>
                      <Pressable onPress={() => openRecordIrrigation()} style={styles.emptyPrimaryBtn}>
                        <Text style={styles.emptyPrimaryText}>
                          {isTamil ? 'முதல் பாசனத்தைப் பதிவு செய்' : 'Record First Irrigation'}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => setActiveTab('sources')} style={styles.emptySecondaryBtn}>
                        <Text style={styles.emptySecondaryText}>
                          {isTamil ? 'நீர் ஆதாரங்கள்' : 'View Water Resources'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}
              {renderTodaysIrrigation()}
              {renderSummaryGrid()}
              {renderWaterAvailabilityCard()}
              {renderIotCard()}
            </>
          ) : activeTab === 'records' ? (
            renderRecordsList()
          ) : activeTab === 'sources' ? (
            renderWaterAvailabilityCard()
          ) : activeTab === 'advisory' ? (
            <View style={{ gap: 12 }}>
              {assessments.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyMuted}>
                    {isTamil
                      ? 'பயிர் சார்ந்த நீர்ப்பாசன ஆலோசனையைப் பெற முதலில் ஒரு பயிரைச் சேர்க்கவும்.'
                      : 'Add an active cultivation to receive crop-specific irrigation advisory.'}
                  </Text>
                </View>
              ) : (
                assessments.map(({ cycle, assessment }) => (
                  <View key={cycle.cycleId} style={styles.card}>
                    <Text style={styles.cardTitle}>{cycle.cropName}</Text>
                    <Text style={styles.advisoryState}>{isTamil ? assessment.labelTa : assessment.labelEn}</Text>
                    <Text style={styles.advisoryReason}>{isTamil ? assessment.reasonTa : assessment.reasonEn}</Text>
                    <Text style={styles.advisoryMeta}>
                      {isTamil ? assessment.weatherNoteTa : assessment.weatherNoteEn}
                    </Text>
                    {assessment.missingInfoEn ? (
                      <Text style={styles.advisoryMissing}>
                        {isTamil ? assessment.missingInfoTa : assessment.missingInfoEn}
                      </Text>
                    ) : null}
                    <Text style={styles.advisorySource}>{assessment.evidenceSource}</Text>
                  </View>
                ))
              )}
            </View>
          ) : (
            renderTrendsCard()
          )}
        </View>
      </ScrollView>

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

      <Modal
        visible={sensorModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSensorModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSensorModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                {isTamil ? 'ESP32 நீர்ப்பாசன சென்சார்' : 'ESP32 Irrigation Sensor'}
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
                <Text style={styles.recordTitle}>
                  Soil Moisture: {sensorStatus.data.soilMoisture ?? '—'}% • Water Detected:{' '}
                  {sensorStatus.data.waterDetected ? 'Yes' : 'No'}
                </Text>
              </View>
            ) : (
              <Text style={styles.cardSub}>
                {isTamil
                  ? 'இணைக்கப்பட்ட சென்சாரிலிருந்து இன்னும் தரவு பெறப்படவில்லை.'
                  : 'No live telemetry received from an ESP32 sensor yet. Manual irrigation recording remains fully supported.'}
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
  hero: { paddingHorizontal: 16, paddingBottom: 16, position: 'relative', overflow: 'hidden' },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topActionBar: {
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
  recordBtn: {
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    minHeight: 40,
    justifyContent: 'center',
  },
  recordBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  heroTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#268BB8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  heroHeading: { fontFamily: 'Sora_800ExtraBold', fontSize: 22, color: '#142A10', lineHeight: 28 },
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
  tabBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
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
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  cardSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  inlineLinkBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  inlineLinkText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  kvList: { gap: 8 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  kvLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  kvVal: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10', flex: 1, textAlign: 'right' },
  emptyMuted: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#6A7866', fontStyle: 'italic' },
  cropAssessCard: {
    backgroundColor: '#F9FBF7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3ECE0',
    padding: 12,
    gap: 10,
  },
  cropTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cropThumb: { width: 58, height: 58, borderRadius: 12, backgroundColor: '#EDF6E5' },
  cropName: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  cropMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  assessBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  assessBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 12 },
  cropActionRow: { flexDirection: 'row', gap: 8 },
  cropPrimaryBtn: {
    flex: 1,
    backgroundColor: '#164521',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 42,
    justifyContent: 'center',
  },
  cropPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  cropSecondaryBtn: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 42,
    justifyContent: 'center',
  },
  cropSecondaryText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#F3F7F0',
  },
  filterChipActive: { backgroundColor: '#164521' },
  filterChipText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#2B3E26' },
  filterChipTextActive: { color: '#FFFFFF' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCell: {
    width: '48.2%',
    backgroundColor: '#F8FAF6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5ECE0',
    padding: 12,
    gap: 3,
  },
  summaryVal: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  summaryLbl: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  recordItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EB',
  },
  recordTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  recordMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  recordNotes: { fontFamily: 'Manrope_400Regular', fontSize: 12, color: '#6A7866', marginTop: 2 },
  editLogBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editLogText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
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
  advisoryState: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  advisoryReason: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#2B3E26', lineHeight: 18 },
  advisoryMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#268BB8' },
  advisoryMissing: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#8A5A00' },
  advisorySource: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#08752B' },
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
