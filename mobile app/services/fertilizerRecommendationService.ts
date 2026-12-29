import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import {
  listFarmSoilAdvisories,
  listFarmSoilTests,
} from './soilHealthService';
import type { SoilAdvisoryRecord, SoilTestInput } from '../types/soilHealth';

const SAVED_PLANS_PREFIX = '@krishiguard/fertilizer_saved_plans:';

export type FarmingMethodMode = 'ORGANIC' | 'CHEMICAL' | 'INTEGRATED';

export interface SoilNutrientReading {
  value: number | null;
  unit: string;
  rating: string | null;
}

export interface FarmSoilSummary {
  hasSoilTest: boolean;
  sampleDate: string | null;
  sourceLabel: string | null;
  n: SoilNutrientReading;
  p: SoilNutrientReading;
  k: SoilNutrientReading;
  ph: SoilNutrientReading;
  ec: SoilNutrientReading;
  oc: SoilNutrientReading;
  rawTest: SoilTestInput | null;
  rawAdvisory: SoilAdvisoryRecord | null;
}

export interface FertilizerStageItem {
  stage: string;
  fertilizerName: string;
  quantityText: string;
  method?: string;
  scheduledDate?: string | null;
  status: 'applied' | 'planned' | 'upcoming' | 'requires_review';
}

export interface FertilizerRecommendationResult {
  id?: string;
  success: boolean;
  planAvailable: boolean;
  status: string;
  mode: FarmingMethodMode;
  farmId: string;
  farmName?: string;
  cultivationId?: string | null;
  cropId: string;
  cropName: string;
  growthStage?: string;
  cropAgeDays?: number | null;
  areaText?: string;
  areaHectares?: number | null;
  educationalNote?: string;
  organicInputs?: string[];
  nutrientRequirements?: {
    basisLabel: string;
    nText: string;
    p2o5Text: string;
    k2oText: string;
    numericSupported: boolean;
  };
  stages?: FertilizerStageItem[];
  message?: string;
  warnings: string[];
  sources: string[];
  soilSummary?: FarmSoilSummary | null;
  createdAt: string;
}

export interface SavedFertilizerPlan {
  planId: string;
  farmId: string;
  farmName: string;
  cultivationId?: string | null;
  cropId: string;
  cropName: string;
  growthStage?: string;
  mode: FarmingMethodMode;
  status: string;
  planAvailable: boolean;
  summaryText: string;
  result: FertilizerRecommendationResult;
  createdAt: string;
}

function formatSourceLabel(source?: string): string | null {
  if (!source) return null;
  const map: Record<string, string> = {
    lab_report: 'Lab Report',
    govt_soil_health_card: 'Soil Health Card',
    field_kit: 'Field Kit',
    iot_sensor: 'IoT Sensor',
    farmer_estimate: 'Farmer Estimate',
  };
  return map[source] || source;
}

function findRating(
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

export async function getLatestFarmSoilSummary(
  token: string | null,
  userId: string,
  farmId: string
): Promise<FarmSoilSummary> {
  const emptyReading = (unit: string): SoilNutrientReading => ({
    value: null,
    unit,
    rating: null,
  });

  if (!userId || !farmId) {
    return {
      hasSoilTest: false,
      sampleDate: null,
      sourceLabel: null,
      n: emptyReading('kg/ha'),
      p: emptyReading('kg/ha'),
      k: emptyReading('kg/ha'),
      ph: emptyReading('pH'),
      ec: emptyReading('dS/m'),
      oc: emptyReading('%'),
      rawTest: null,
      rawAdvisory: null,
    };
  }

  const [testsRes, advRes] = await Promise.all([
    listFarmSoilTests(token, userId, farmId),
    listFarmSoilAdvisories(token, userId, farmId),
  ]);

  const latestTest = testsRes.tests[0] || null;
  const latestAdv = advRes.advisories[0] || null;
  const npkUnit = latestTest?.npkUnit || 'kg/ha';
  const ecUnit = latestTest?.ecUnit || 'dS/m';

  return {
    hasSoilTest: Boolean(latestTest),
    sampleDate: latestTest?.sampleDate || null,
    sourceLabel: formatSourceLabel(latestTest?.source),
    n: {
      value: latestTest?.n ?? null,
      unit: npkUnit,
      rating: findRating(latestAdv, latestTest, 'n'),
    },
    p: {
      value: latestTest?.p ?? null,
      unit: npkUnit,
      rating: findRating(latestAdv, latestTest, 'p'),
    },
    k: {
      value: latestTest?.k ?? null,
      unit: npkUnit,
      rating: findRating(latestAdv, latestTest, 'k'),
    },
    ph: {
      value: latestTest?.ph ?? null,
      unit: 'pH',
      rating: findRating(latestAdv, latestTest, 'ph'),
    },
    ec: {
      value: latestTest?.ec ?? null,
      unit: ecUnit,
      rating: findRating(latestAdv, latestTest, 'ec'),
    },
    oc: {
      value: latestTest?.oc ?? null,
      unit: '%',
      rating: findRating(latestAdv, latestTest, 'oc'),
    },
    rawTest: latestTest,
    rawAdvisory: latestAdv,
  };
}

export async function requestFertilizerRecommendation(params: {
  token: string | null;
  farmId: string;
  farmName?: string;
  cultivationId?: string | null;
  cropId: string;
  cropName: string;
  growthStage?: string;
  cropAgeDays?: number | null;
  areaText?: string;
  mode: FarmingMethodMode;
  targetYieldQHa?: number | null;
  soilSummary?: FarmSoilSummary | null;
}): Promise<FertilizerRecommendationResult> {
  const res = await apiRequest<{
    success: boolean;
    planAvailable?: boolean;
    status?: string;
    mode?: FarmingMethodMode;
    areaHectares?: number | null;
    educationalNote?: string;
    organicInputs?: string[];
    message?: string;
    warnings?: string[];
    sources?: string[];
  }>(`/api/farms/${encodeURIComponent(params.farmId)}/fertilizer-recommendation`, {
    method: 'POST',
    token: params.token || undefined,
    body: {
      cropId: params.cropId,
      mode: params.mode,
      targetYieldQHa: params.targetYieldQHa ?? undefined,
    },
  });

  const data = res.data;
  const status = data?.status || (res.ok ? 'GENERAL_GUIDANCE_ONLY' : 'UNAVAILABLE');
  const message =
    data?.message ||
    res.message ||
    (params.mode === 'ORGANIC'
      ? 'General organic nutrient guidance available.'
      : 'Verified crop and soil STCR calculation is unavailable for this pathway.');

  return {
    success: Boolean(data?.success),
    planAvailable: Boolean(data?.planAvailable),
    status,
    mode: data?.mode || params.mode,
    farmId: params.farmId,
    farmName: params.farmName,
    cultivationId: params.cultivationId || null,
    cropId: params.cropId,
    cropName: params.cropName,
    growthStage: params.growthStage,
    cropAgeDays: params.cropAgeDays ?? null,
    areaText: params.areaText,
    areaHectares: data?.areaHectares ?? null,
    educationalNote: data?.educationalNote,
    organicInputs: Array.isArray(data?.organicInputs) ? data?.organicInputs : [],
    nutrientRequirements: {
      basisLabel: 'Calculation unavailable',
      nText: 'Unavailable',
      p2o5Text: 'Unavailable',
      k2oText: 'Unavailable',
      numericSupported: false,
    },
    stages: [],
    message,
    warnings: Array.isArray(data?.warnings) ? data.warnings : message ? [message] : [],
    sources: Array.isArray(data?.sources) ? data.sources : [],
    soilSummary: params.soilSummary || null,
    createdAt: new Date().toISOString(),
  };
}

export async function getSavedFertilizerPlans(userId: string): Promise<SavedFertilizerPlan[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${SAVED_PLANS_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveFertilizerPlan(
  userId: string,
  result: FertilizerRecommendationResult
): Promise<SavedFertilizerPlan> {
  const existing = await getSavedFertilizerPlans(userId);
  const plan: SavedFertilizerPlan = {
    planId: `fert-plan-${Date.now()}`,
    farmId: result.farmId,
    farmName: result.farmName || '',
    cultivationId: result.cultivationId || null,
    cropId: result.cropId,
    cropName: result.cropName,
    growthStage: result.growthStage,
    mode: result.mode,
    status: result.status,
    planAvailable: result.planAvailable,
    summaryText: result.educationalNote || result.message || '',
    result,
    createdAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(
    `${SAVED_PLANS_PREFIX}${userId}`,
    JSON.stringify([plan, ...existing].slice(0, 30))
  ).catch(() => {});
  return plan;
}

export async function fetchBackendFertilizerHistory(
  token: string | null,
  userId: string
): Promise<SavedFertilizerPlan[]> {
  const local = await getSavedFertilizerPlans(userId);
  const res = await apiRequest<{
    success: boolean;
    history?: Array<{
      _id: string;
      crop?: string;
      growthStage?: string;
      preference?: string;
      approach?: string;
      createdAt: string;
    }>;
  }>('/api/fertilizer/history', {
    method: 'GET',
    token: token || undefined,
  });

  if (!res.ok || !Array.isArray(res.data?.history)) {
    return local;
  }

  const remoteMapped: SavedFertilizerPlan[] = res.data.history.map((h) => {
    const modeStr = String(h.preference || h.approach || 'INTEGRATED').toUpperCase();
    const mode: FarmingMethodMode =
      modeStr === 'ORGANIC'
        ? 'ORGANIC'
        : modeStr === 'CHEMICAL'
          ? 'CHEMICAL'
          : 'INTEGRATED';
    const cropName = h.crop || 'Crop';
    return {
      planId: String(h._id),
      farmId: '',
      farmName: '',
      cropId: cropName.toLowerCase(),
      cropName,
      growthStage: h.growthStage,
      mode,
      status: 'SAVED_RECOMMENDATION',
      planAvailable: false,
      summaryText: '',
      result: {
        success: true,
        planAvailable: false,
        status: 'SAVED_RECOMMENDATION',
        mode,
        farmId: '',
        cropId: cropName.toLowerCase(),
        cropName,
        growthStage: h.growthStage,
        warnings: [],
        sources: [],
        createdAt: h.createdAt,
      },
      createdAt: h.createdAt,
    };
  });

  const seen = new Set(local.map((l) => l.planId));
  return [...local, ...remoteMapped.filter((r) => !seen.has(r.planId))].slice(0, 30);
}
