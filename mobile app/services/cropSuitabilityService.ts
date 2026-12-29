import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import {
  SCORING_CONFIG_VERSION,
  evaluateCropSuitability,
} from './cropSuitabilityCore';
import { loadActiveCropKnowledgeBase } from './cropSuitabilityKnowledgeStore';
import { fetchCultivations, type CultivationCycle } from './farmModulesService';
import { fetchFarmPreferences } from './farmPreferencesService';
import { computeFarmLandUtilization } from './landUtilizationService';
import { listFarmSoilAdvisories, listFarmSoilTests } from './soilHealthService';
import { enqueueFarmOperation } from './sync/farmOutboxService';
import { checkIsOnline } from './sync/syncService';
import {
  getCachedFarmWeather,
  isWeatherSnapshotStale,
} from './weather/weatherCache';
import type { AuthSession } from '../types';
import type { FarmRecord } from '../types/location';
import type { SoilAdvisoryRecord, SoilTestInput } from '../types/soilHealth';

const SUITABILITY_HISTORY_PREFIX = '@krishiguard/crop_suitability_history:';

export type SuitabilityCategory =
  | 'SUITABLE'
  | 'CONDITIONALLY_SUITABLE'
  | 'NOT_SUITABLE'
  | 'INSUFFICIENT_DATA';

export type CultivationSeason = 'kharif' | 'rabi' | 'summer' | 'perennial';
export type WaterAvailabilityLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type SuitabilityFarmingMethod = 'organic' | 'chemical' | 'integrated';

export type ExecutionMode = 'ONLINE_SERVER' | 'OFFLINE_LOCAL';
export type SuitabilitySyncStatus = 'synced' | 'pending_sync' | 'sync_failed' | 'local_only';

export interface CropRecommendationItem {
  cropId: string;
  englishName: string;
  tamilName: string;
  scientificName: string;
  suitabilityCategory: SuitabilityCategory;
  recommendationGroup?: string;
  suitabilityScore?: number | null;
  dataCoveragePct?: number;
  heuristicScore?: number;
  reasons: string[];
  limitingFactors: string[];
  missingFactors?: string[];
  durationDays: string;
  sowingMonths: number[];
  waterNeed: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  sourceUrl?: string;
}

export interface SuitabilityAssessmentInput {
  farmId: string;
  farmName: string;
  district: string;
  soilType: string;
  soilPh: number | null;
  organicCarbon: number | null;
  drainageCondition: string;
  nValue: number | null;
  pValue: number | null;
  kValue: number | null;
  npkUnit: string;
  nRating: string | null;
  pRating: string | null;
  kRating: string | null;
  season: CultivationSeason | '';
  sowingDate: string;
  sowingMonth: number | null;
  irrigated: boolean;
  waterSource: string;
  irrigationMethod: string;
  waterAvailability: WaterAvailabilityLevel;
  proposedArea: string;
  areaUnit: 'acre' | 'hectare' | 'cent';
  availableAcres: number | null;
  totalAcres: number | null;
  previousCropName: string | null;
  previousCropId: string | null;
  previousCropPeriod: string | null;
  previousCropStatus: string | null;
  farmingMethod: SuitabilityFarmingMethod;
}

export interface CropSuitabilityResult {
  assessmentId: string;
  userId?: string;
  success: boolean;
  status: string;
  executionMode?: ExecutionMode;
  syncStatus?: SuitabilitySyncStatus;
  syncError?: string | null;
  farmId: string;
  farmName: string;
  district: string;
  zone: string | null;
  districtConflict?: boolean;
  seasonMonthConflict?: boolean;
  knowledgeBaseVersion?: string;
  scoringConfigVersion?: string;
  weatherFreshness?: {
    available: boolean;
    stale: boolean;
    fetchedAt: string | null;
    source: string | null;
  };
  regionalCoverage?: {
    supported: boolean;
    zone: string | null;
    district: string | null;
    availableCropCount: number;
    message?: string;
  };
  missingInformation: string[];
  warnings?: string[];
  unsupportedFactors?: string[];
  dataSources?: string[];
  provenance?: Record<string, string>;
  heuristicWeightsNote: string;
  recommendations: CropRecommendationItem[];
  input: SuitabilityAssessmentInput;
  evaluatedFactors: {
    soilCompatibility: boolean;
    seasonCompatibility: boolean;
    waterAvailability: boolean;
    agroClimaticZone: boolean;
    previousCropScored: boolean;
    npkScored: boolean;
    farmingMethodScored: boolean;
  };
  createdAt: string;
}

export interface FarmSuitabilityContext {
  soilType: string;
  drainageCondition: string;
  soilTest: SoilTestInput | null;
  soilAdvisory: SoilAdvisoryRecord | null;
  availableAcres: number | null;
  totalAcres: number | null;
  previousCrop: CultivationCycle | null;
  preferredFarmingMethod: SuitabilityFarmingMethod;
  preferredIrrigationMethod: string;
}

function findEvalRating(
  advisory: SoilAdvisoryRecord | null,
  test: SoilTestInput | null,
  key: string
): string | null {
  const fromAdv = advisory?.evaluation?.parameterEvaluations?.find(
    (p) => p.parameter?.toLowerCase() === key.toLowerCase()
  );
  if (fromAdv?.labelEn) return fromAdv.labelEn;
  if (fromAdv?.rating) return fromAdv.rating;
  const fromLab = (test?.labInterpretation as Record<string, string> | undefined)?.[key];
  return fromLab || null;
}

export async function loadFarmSuitabilityContext(
  session: AuthSession | null,
  farm: FarmRecord | null
): Promise<FarmSuitabilityContext> {
  const userId = session?.user?.id || '';
  const token = session?.token || null;
  if (!farm?.farmId || !userId || !session) {
    return {
      soilType: '',
      drainageCondition: '',
      soilTest: null,
      soilAdvisory: null,
      availableAcres: null,
      totalAcres: null,
      previousCrop: null,
      preferredFarmingMethod: 'integrated',
      preferredIrrigationMethod: '',
    };
  }

  const [testsRes, advRes, cyclesRes, prefsRes] = await Promise.all([
    listFarmSoilTests(token, userId, farm.farmId).catch(() => ({ tests: [] as SoilTestInput[] })),
    listFarmSoilAdvisories(token, userId, farm.farmId).catch(() => ({
      advisories: [] as SoilAdvisoryRecord[],
    })),
    fetchCultivations(session, farm.farmId).catch(() => null),
    fetchFarmPreferences(session, farm.farmId).catch(() => null),
  ]);

  const cycles: CultivationCycle[] = Array.isArray(cyclesRes?.data?.cycles)
    ? cyclesRes.data.cycles
    : [];
  const land = computeFarmLandUtilization(farm, cycles);
  const pastCycles = cycles
    .filter((c) => c.status === 'completed' || c.status === 'failed')
    .sort((a, b) => {
      const da = new Date(a.actualHarvestDate || a.plantingDate || 0).getTime();
      const db = new Date(b.actualHarvestDate || b.plantingDate || 0).getTime();
      return db - da;
    });

  const prefMethod =
    prefsRes?.data?.farmPreferences?.farmingMethod ||
    farm.farmingPreferences?.farmingMethod;
  const preferredFarmingMethod: SuitabilityFarmingMethod =
    prefMethod === 'organic' || prefMethod === 'natural'
      ? 'organic'
      : prefMethod === 'conventional'
        ? 'chemical'
        : 'integrated';

  const latestTest = testsRes.tests[0] || null;
  const inferredSoilType =
    (farm as FarmRecord & { soilType?: string }).soilType ||
    (latestTest as (SoilTestInput & { soilType?: string }) | null)?.soilType ||
    '';

  return {
    soilType: inferredSoilType,
    drainageCondition: (farm as FarmRecord & { drainageCondition?: string }).drainageCondition || '',
    soilTest: latestTest,
    soilAdvisory: advRes.advisories[0] || null,
    availableAcres: land.availableAcres,
    totalAcres: land.totalAcres,
    previousCrop: pastCycles[0] || null,
    preferredFarmingMethod,
    preferredIrrigationMethod:
      prefsRes?.data?.farmPreferences?.irrigationMethod ||
      farm.waterResources?.irrigationMethods?.[0] ||
      '',
  };
}

export function extractNutrientSummary(
  advisory: SoilAdvisoryRecord | null,
  test: SoilTestInput | null
) {
  return {
    nValue: test?.n ?? null,
    pValue: test?.p ?? null,
    kValue: test?.k ?? null,
    npkUnit: test?.npkUnit || 'kg/ha',
    nRating: findEvalRating(advisory, test, 'n'),
    pRating: findEvalRating(advisory, test, 'p'),
    kRating: findEvalRating(advisory, test, 'k'),
  };
}

function buildRequestPayload(input: SuitabilityAssessmentInput, assessmentId: string) {
  return {
    clientAssessmentId: assessmentId,
    district: input.district || undefined,
    soilType: input.soilType || undefined,
    soilPh: input.soilPh ?? undefined,
    drainageCondition: input.drainageCondition || undefined,
    sowingDate: input.sowingDate || undefined,
    sowingMonth: input.sowingMonth ?? undefined,
    season: input.season || undefined,
    proposedArea: input.proposedArea ? Number(input.proposedArea) : undefined,
    areaUnit: input.areaUnit || undefined,
    waterAvailability: input.waterAvailability,
  };
}

function mapRecommendations(rawList: unknown): CropRecommendationItem[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((r: Record<string, unknown>) => ({
    cropId: String(r.cropId || ''),
    englishName: String(r.englishName || ''),
    tamilName: String(r.tamilName || ''),
    scientificName: String(r.scientificName || ''),
    suitabilityCategory:
      r.suitabilityCategory === 'SUITABLE'
        ? 'SUITABLE'
        : r.suitabilityCategory === 'NOT_SUITABLE'
          ? 'NOT_SUITABLE'
          : r.suitabilityCategory === 'INSUFFICIENT_DATA'
            ? 'INSUFFICIENT_DATA'
            : 'CONDITIONALLY_SUITABLE',
    recommendationGroup:
      typeof r.recommendationGroup === 'string' ? r.recommendationGroup : undefined,
    suitabilityScore: typeof r.suitabilityScore === 'number' ? r.suitabilityScore : null,
    dataCoveragePct: typeof r.dataCoveragePct === 'number' ? r.dataCoveragePct : undefined,
    heuristicScore: typeof r.heuristicScore === 'number' ? r.heuristicScore : undefined,
    reasons: Array.isArray(r.reasons) ? (r.reasons as string[]) : [],
    limitingFactors: Array.isArray(r.limitingFactors) ? (r.limitingFactors as string[]) : [],
    missingFactors: Array.isArray(r.missingFactors) ? (r.missingFactors as string[]) : [],
    durationDays: String(r.durationDays || ''),
    sowingMonths: Array.isArray(r.sowingMonths) ? (r.sowingMonths as number[]) : [],
    waterNeed: String(r.waterNeed || 'MEDIUM'),
    sourceUrl: typeof r.sourceUrl === 'string' ? r.sourceUrl : undefined,
  }));
}

async function saveAssessmentLocally(userId: string, result: CropSuitabilityResult) {
  if (!userId) return;
  const existing = await getSavedSuitabilityAssessments(userId);
  const filtered = existing.filter((x) => x.assessmentId !== result.assessmentId);
  await AsyncStorage.setItem(
    `${SUITABILITY_HISTORY_PREFIX}${userId}`,
    JSON.stringify([result, ...filtered].slice(0, 25))
  ).catch(() => {});
}

export async function runCropSuitabilityAssessment(params: {
  token: string | null;
  userId: string;
  input: SuitabilityAssessmentInput;
  weatherContext?: { tempC?: number | null; fetchedAt?: string | null } | null;
}): Promise<CropSuitabilityResult> {
  const { token, userId, input } = params;
  if (!input.farmId) {
    throw new Error('Please select a farm from My Farm before running suitability analysis.');
  }

  const assessmentId = `cs-${input.farmId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const reqBody = buildRequestPayload(input, assessmentId);

  let cachedWeather = null;
  try {
    cachedWeather = await getCachedFarmWeather(input.farmId);
  } catch {
    cachedWeather = null;
  }
  const effectiveWeather = params.weatherContext ?? (
    cachedWeather
      ? {
          tempC: cachedWeather.current?.tempC ?? null,
          fetchedAt: cachedWeather.fetchedAt || null,
        }
      : null
  );
  const weatherFreshness = {
    available: Boolean(effectiveWeather && typeof effectiveWeather.tempC === 'number'),
    stale: cachedWeather ? isWeatherSnapshotStale(cachedWeather) : false,
    fetchedAt: effectiveWeather?.fetchedAt || null,
    source: cachedWeather ? 'cached_weather' : params.weatherContext ? 'passed_context' : null,
  };

  const isOnline = await checkIsOnline().catch(() => false);

  if (isOnline && token) {
    const res = await apiRequest<{
      success: boolean;
      status?: string;
      zone?: string | null;
      districtConflict?: boolean;
      seasonMonthConflict?: boolean;
      knowledgeBaseVersion?: string;
      scoringConfigVersion?: string;
      regionalCoverage?: CropSuitabilityResult['regionalCoverage'];
      missingInformation?: string[];
      warnings?: string[];
      evaluatedFactors?: string[];
      unsupportedFactors?: string[];
      dataSources?: string[];
      provenance?: Record<string, string>;
      heuristicWeightsNote?: string;
      recommendations?: CropRecommendationItem[];
      message?: string;
    }>(`/api/farms/${encodeURIComponent(input.farmId)}/crop-recommendation`, {
      method: 'POST',
      token,
      body: {
        ...reqBody,
        weather: effectiveWeather || undefined,
      },
    });

    if (res.ok && res.data?.success) {
      const evalSet = new Set(res.data.evaluatedFactors || []);
      const onlineResult: CropSuitabilityResult = {
        assessmentId,
        userId,
        success: true,
        status: res.data.status || 'RECOMMENDATIONS_AVAILABLE',
        executionMode: 'ONLINE_SERVER',
        syncStatus: 'synced',
        farmId: input.farmId,
        farmName: input.farmName,
        district: input.district,
        zone: res.data.zone ?? null,
        districtConflict: Boolean(res.data.districtConflict),
        seasonMonthConflict: Boolean(res.data.seasonMonthConflict),
        knowledgeBaseVersion: res.data.knowledgeBaseVersion,
        scoringConfigVersion: res.data.scoringConfigVersion || SCORING_CONFIG_VERSION,
        weatherFreshness,
        regionalCoverage: res.data.regionalCoverage,
        missingInformation: Array.isArray(res.data.missingInformation)
          ? res.data.missingInformation
          : [],
        warnings: Array.isArray(res.data.warnings) ? res.data.warnings : [],
        unsupportedFactors: Array.isArray(res.data.unsupportedFactors)
          ? res.data.unsupportedFactors
          : [],
        dataSources: Array.isArray(res.data.dataSources) ? res.data.dataSources : [],
        provenance: res.data.provenance,
        heuristicWeightsNote:
          res.data.heuristicWeightsNote ||
          'Initial ranking weights are heuristic and not scientifically validated.',
        recommendations: mapRecommendations(res.data.recommendations),
        input,
        evaluatedFactors: {
          soilCompatibility: evalSet.has('soilType') || evalSet.has('soilPh'),
          seasonCompatibility: evalSet.has('sowingMonth'),
          waterAvailability: evalSet.has('waterAvailability'),
          agroClimaticZone: Boolean(res.data.zone) && evalSet.has('agroClimaticZone'),
          previousCropScored: false,
          npkScored: false,
          farmingMethodScored: false,
        },
        createdAt: new Date().toISOString(),
      };
      await saveAssessmentLocally(userId, onlineResult);
      return onlineResult;
    }

    // Never bypass auth, ownership, or validation errors via offline fallback
    if (
      res.status === 400 ||
      res.status === 401 ||
      res.status === 403 ||
      res.status === 404 ||
      res.status === 422
    ) {
      throw new Error(
        res.data?.message || res.message || 'Unable to generate crop suitability recommendations.'
      );
    }
  }

  // OFFLINE_LOCAL execution (network/offline/timeout/5xx)
  const kbState = await loadActiveCropKnowledgeBase();
  const offlineSoilContext = {
    availableMeasurements: {
      ...(input.soilPh !== null ? { ph: { value: input.soilPh, unit: 'pH' } } : {}),
      ...(input.nValue !== null ? { n: { value: input.nValue, unit: input.npkUnit } } : {}),
      ...(input.pValue !== null ? { p: { value: input.pValue, unit: input.npkUnit } } : {}),
      ...(input.kValue !== null ? { k: { value: input.kValue, unit: input.npkUnit } } : {}),
    },
    soilTexture: input.soilType || '',
    sourceModel: input.soilPh !== null ? 'cached_or_manual_local' : null,
    dataQualityWarnings: [] as string[],
    unitWarnings:
      input.npkUnit && input.npkUnit !== 'kg/ha'
        ? [`NPK unit "${input.npkUnit}" cannot be converted to kg/ha.`]
        : [],
  };

  const localEval = evaluateCropSuitability({
    farm: {
      farmId: input.farmId,
      district: input.district || null,
      soilType: input.soilType || 'unknown',
      drainageCondition: input.drainageCondition || 'unknown',
    },
    soilContext: offlineSoilContext,
    weatherContext: effectiveWeather,
    sowingMonth: input.sowingMonth,
    waterAvailability: input.waterAvailability,
    overrides: reqBody,
    knowledgeBaseOverride: kbState.knowledgeBase,
  });

  if (userId) {
    await enqueueFarmOperation({
      userId,
      farmId: input.farmId,
      opType: 'module_request',
      payload: {
        path: `/api/farms/${encodeURIComponent(input.farmId)}/crop-recommendation`,
        method: 'POST',
        body: reqBody,
      },
      dependsOnFarmId: input.farmId.startsWith('temp-') ? input.farmId : null,
    }).catch(() => {});
  }

  const evalSet = new Set(localEval.evaluatedFactors || []);
  const offlineResult: CropSuitabilityResult = {
    assessmentId,
    userId,
    success: true,
    status: localEval.status || 'RECOMMENDATIONS_AVAILABLE',
    executionMode: 'OFFLINE_LOCAL',
    syncStatus: userId ? 'pending_sync' : 'local_only',
    farmId: input.farmId,
    farmName: input.farmName,
    district: input.district,
    zone: localEval.zone ?? null,
    districtConflict: Boolean(localEval.districtConflict),
    seasonMonthConflict: Boolean(localEval.seasonMonthConflict),
    knowledgeBaseVersion: localEval.knowledgeBaseVersion || kbState.version,
    scoringConfigVersion: localEval.scoringConfigVersion || SCORING_CONFIG_VERSION,
    weatherFreshness,
    regionalCoverage: localEval.regionalCoverage,
    missingInformation: localEval.missingInformation || [],
    warnings: localEval.warnings || [],
    unsupportedFactors: localEval.unsupportedFactors || [],
    dataSources: localEval.dataSources || [],
    provenance: localEval.provenance,
    heuristicWeightsNote: localEval.heuristicWeightsNote,
    recommendations: mapRecommendations(localEval.recommendations),
    input,
    evaluatedFactors: {
      soilCompatibility: evalSet.has('soilType') || evalSet.has('soilPh'),
      seasonCompatibility: evalSet.has('sowingMonth'),
      waterAvailability: evalSet.has('waterAvailability'),
      agroClimaticZone: Boolean(localEval.zone) && evalSet.has('agroClimaticZone'),
      previousCropScored: false,
      npkScored: false,
      farmingMethodScored: false,
    },
    createdAt: new Date().toISOString(),
  };

  await saveAssessmentLocally(userId, offlineResult);
  return offlineResult;
}

export async function syncPendingSuitabilityAssessments(
  token: string | null,
  userId: string
): Promise<{ syncedCount: number; failedCount: number }> {
  if (!token || !userId) return { syncedCount: 0, failedCount: 0 };
  const online = await checkIsOnline().catch(() => false);
  if (!online) return { syncedCount: 0, failedCount: 0 };

  const saved = await getSavedSuitabilityAssessments(userId);
  let syncedCount = 0;
  let failedCount = 0;

  const updated = await Promise.all(
    saved.map(async (item) => {
      if (item.syncStatus !== 'pending_sync') return item;
      const body = buildRequestPayload(item.input, item.assessmentId);
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/farms/${encodeURIComponent(item.farmId)}/crop-recommendation`,
        { method: 'POST', token, body }
      );
      if (res.ok && res.data?.success) {
        syncedCount += 1;
        return { ...item, syncStatus: 'synced' as const, syncError: null };
      }
      if (res.status >= 400 && res.status < 500) {
        failedCount += 1;
        return {
          ...item,
          syncStatus: 'sync_failed' as const,
          syncError: res.data?.message || res.message || 'Validation error',
        };
      }
      return item;
    })
  );

  await AsyncStorage.setItem(
    `${SUITABILITY_HISTORY_PREFIX}${userId}`,
    JSON.stringify(updated)
  ).catch(() => {});

  return { syncedCount, failedCount };
}

export async function getSavedSuitabilityAssessments(
  userId: string
): Promise<CropSuitabilityResult[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${SUITABILITY_HISTORY_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function formatSowingMonths(months: number[], isTamil: boolean): string {
  if (!Array.isArray(months) || months.length === 0) {
    return isTamil ? 'குறிப்பிடப்படவில்லை' : 'Not specified';
  }
  const enNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const taNames = [
    'ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்',
    'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச',
  ];
  const names = isTamil ? taNames : enNames;
  return months
    .filter((m) => m >= 1 && m <= 12)
    .map((m) => names[m - 1])
    .join(', ');
}
