import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';
import { apiRequest, type ApiResponse } from './api/client';
import {
  enqueueFarmOperation,
  readImageAsPersistentDataUrl,
} from './sync/farmOutboxService';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

async function offlineAwareModuleMutation<T>(params: {
  session: AuthSession;
  farmId: string;
  path: string;
  method: 'POST' | 'PUT' | 'DELETE';
  body?: Record<string, unknown>;
}): Promise<ApiResponse<T> & { pendingSync?: boolean }> {
  const { session, farmId, path, method, body } = params;
  const online = await checkIsOnline();
  if (online) {
    const res = await apiRequest<T>(path, {
      method,
      token: session.token,
      body,
    });
    if (res.ok || (res.errorKind !== 'network' && res.errorKind !== 'timeout')) {
      return res;
    }
  }

  await enqueueFarmOperation({
    userId: session.user.id,
    farmId,
    opType: 'module_request',
    payload: { path, method, body },
    dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
  });

  return { ok: true, status: 202, pendingSync: true };
}

export interface FarmPassport {
  farmId: string;
  name: string;
  state?: string | null;
  district: string | null;
  taluk: string | null;
  village: string | null;
  latitude: number | null;
  longitude: number | null;
  elevationMeters: number | null;
  coverImage?: string | null;
  farmAreaAcres: number | null;
  allocatedAcres: number;
  cultivatedAcres?: number;
  availableAcres: number | null;
  isOverAllocated?: boolean;
  activePlotCount: number;
  activeCropCount: number;
  completedCycleCount: number;
  landOwnership: string | null;
  farmingMethod: string | null;
  cultivationPatterns?: string[];
  waterSources: string[];
  irrigationMethods: string[];
  waterAvailability?: string | null;
  cropPreferences?: {
    farmingIntent?: string | null;
    preferredCropIds?: string[];
    needsCropSuggestions?: boolean;
  };
  livestockDetails?: {
    ownershipStatus?: string | null;
    selectedTypes?: string[];
    counts?: Record<string, number | null>;
  };
  profileVersion?: number;
  latestSoilTest: SoilTestRecord | null;
  completenessPercent: number;
}

export interface HarvestRecord {
  harvestId: string;
  harvestDate: string;
  yieldQty: number;
  yieldUnit: string;
  quality: string;
  soldQty?: number;
  sellingPricePerUnit?: number;
  marketValueInr: number;
  buyerOrChannel?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface CultivationStageHistoryItem {
  stage: string;
  confirmedByFarmer: boolean;
  recordedAt: string;
  notes?: string;
}

export interface CultivationSummary {
  total: number;
  active: number;
  completed: number;
  failed: number;
  cancelled: number;
}

export interface LandUtilizationSummary {
  totalAcres: number | null;
  occupiedAcres: number;
  reservedAcres: number;
  availableAcres: number | null;
  isOverAllocated: boolean;
  overAllocatedAcres: number;
}

export interface CultivationCycle {
  cycleId: string;
  farmId: string;
  plotId: string | null;
  cropName: string;
  variety?: string;
  plantingDate: string;
  expectedHarvestDate?: string | null;
  actualHarvestDate?: string | null;
  area?: number | null;
  areaUnit?: string;
  canonicalAreaAcres?: number;
  cultivationPattern?: 'sole' | 'intercrop' | 'mixed';
  stage: string;
  stageConfirmedByFarmer?: boolean;
  stageHistory?: CultivationStageHistoryItem[];
  status: 'active' | 'harvesting' | 'completed' | 'failed' | 'cancelled';
  landReleased?: boolean;
  failureReason?: string;
  outcomeNotes?: string;
  harvestRecords: HarvestRecord[];
  totalYieldQty: number;
  totalRevenueInr: number;
  notes?: string;
  updatedAt?: string;
}

export interface SoilTrend {
  phDelta: number | null;
  nitrogenDelta: number | null;
  phosphorusDelta: number | null;
  potassiumDelta: number | null;
}

export interface FertilizerApplication {
  appId: string;
  farmId: string;
  cycleId?: string | null;
  cropName?: string;
  date: string;
  productName: string;
  nutrientType: string;
  quantity: number;
  unit: string;
  appliedArea?: number | null;
  appliedAreaUnit?: string;
  applicationMethod: string;
  costInr?: number | null;
  linkedFinanceEntryId?: string | null;
  notes?: string;
  idempotencyKey?: string;
}

export interface SoilMicronutrients {
  zincPpm?: number | null;
  boronPpm?: number | null;
  ironPpm?: number | null;
  sulphurPpm?: number | null;
  manganesePpm?: number | null;
  copperPpm?: number | null;
}

export interface SoilTestRecord {
  testId: string;
  farmId: string;
  plotId?: string | null;
  cycleId?: string | null;
  cropName?: string;
  sampleDate: string;
  sampleLocation?: string;
  sampleDepthCm?: number | null;
  ph?: number | null;
  moisturePercent?: number | null;
  ec?: number | null;
  ecUnit?: 'dS/m' | 'mS/cm';
  organicCarbon?: number | null;
  nitrogenKgHa?: number | null;
  phosphorusKgHa?: number | null;
  potassiumKgHa?: number | null;
  npkUnit?: 'kg/ha' | 'ppm' | 'mg/kg';
  micronutrients?: SoilMicronutrients;
  soilTexture?: string;
  labName?: string;
  measurementMethod?:
    | 'lab_standard'
    | 'soil_health_card'
    | 'kit_colorimetric'
    | 'iot_probe'
    | 'manual_estimate';
  source?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface SoilAdvisoryResponse {
  success: boolean;
  planAvailable?: boolean;
  status?: string;
  code?: string;
  mode?: 'ORGANIC' | 'CHEMICAL' | 'INTEGRATED';
  cropId?: string;
  areaHectares?: number | null;
  educationalNote?: string;
  organicInputs?: string[];
  warnings?: string[];
  sources?: string[];
  message?: string;
}

export interface SoilSensorStatus {
  success: boolean;
  connected: boolean;
  status: 'ONLINE' | 'OFFLINE' | 'TEST';
  deviceId: string | null;
  source: string;
  lastSeen: string | null;
  isLive: boolean;
  data: {
    nitrogen: number | null;
    phosphorus: number | null;
    potassium: number | null;
    soilMoisture: number | null;
    ph: number | null;
    waterDetected: boolean;
  } | null;
  message?: string;
}

export interface IrrigationLog {
  logId: string;
  farmId: string;
  plotId?: string | null;
  cycleId?: string | null;
  cropName?: string;
  date: string;
  method: string;
  source?: string;
  irrigatedArea?: number | null;
  irrigatedAreaUnit?: 'acres' | 'cents' | 'hectares';
  durationMinutes?: number | null;
  flowRateLitersPerMin?: number | null;
  waterVolumeLiters?: number | null;
  measurementType?: 'measured' | 'estimated' | 'unrecorded';
  costInr?: number | null;
  linkedFinanceEntryId?: string | null;
  notes?: string;
  idempotencyKey?: string;
}

export interface FarmFinanceEntry {
  entryId: string;
  farmId: string;
  cycleId?: string | null;
  type: 'income' | 'expense' | 'labour';
  category: string;
  customCategory?: string;
  workerId?: string | null;
  workerName?: string;
  wageRecordId?: string | null;
  amountInr: number;
  date: string;
  workerCount?: number | null;
  hoursWorked?: number | null;
  description?: string;
  sourceModule?: string | null;
  sourceMovementId?: string | null;
  sourceIngredientId?: string | null;
  sourceIngredientName?: string;
  sourceQuantity?: number | null;
  sourceUnit?: string;
  supplier?: string;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  billNumber?: string;
  isLockedFromInventory?: boolean;
}

export interface FarmWorker {
  workerId: string;
  farmId: string;
  name: string;
  phone?: string;
  employmentType: 'daily_wage' | 'permanent' | 'contract_seasonal';
  defaultWage?: number | null;
  wageUnit?: 'per_day' | 'per_week' | 'per_month' | 'per_task';
  workType: string;
  customWorkType?: string;
  notes?: string;
  status: 'active' | 'archived';
  paymentStatus?: 'none' | 'paid' | 'partial' | 'pending';
  wageSummary?: {
    totalAgreed: number;
    totalPaid: number;
    totalPending: number;
  };
}

export interface WorkerAttendanceRecord {
  attendanceId: string;
  farmId: string;
  workerId: string;
  workerName?: string;
  date: string;
  status: 'present' | 'absent' | 'half_day';
  activity?: string;
  cycleId?: string | null;
  notes?: string;
}

export interface WagePaymentRecord {
  paymentId: string;
  amount: number;
  paymentDate: string;
  notes?: string;
  linkedFinanceEntryId?: string | null;
}

export interface WorkerWageRecord {
  wageId: string;
  farmId: string;
  workerId?: string | null;
  workerName: string;
  cycleId?: string | null;
  cropName?: string;
  workDate: string;
  activity?: string;
  agreedWage: number;
  amountPaid: number;
  pendingAmount: number;
  paymentStatus: 'paid' | 'partial' | 'pending';
  payments: WagePaymentRecord[];
  notes?: string;
}

export interface FinanceSummary {
  totalRevenue: number;
  totalExpenses: number;
  labourCost: number;
  netProfit: number;
}

export interface InventoryBatch {
  batchId?: string;
  batchNumber?: string;
  quantity: number;
  unitPriceInr?: number | null;
  expiryDate?: string | null;
  purchaseDate?: string | null;
  supplierName?: string;
}

export interface FarmInventoryItem {
  itemId: string;
  farmId: string;
  category:
    | 'seed'
    | 'fertilizer'
    | 'pesticide'
    | 'organic'
    | 'equipment'
    | 'harvest_stock'
    | 'other'
    | string;
  customCategory?: string;
  name: string;
  brand?: string;
  variety?: string;
  quantity: number;
  unit: string;
  customUnit?: string;
  minStockThreshold?: number | null;
  unitPriceInr?: number | null;
  supplierName?: string;
  supplierPhone?: string;
  batchNumber?: string;
  expiryDate?: string | null;
  storageLocation?: string;
  equipmentCondition?: '' | 'good' | 'needs_repair' | 'retired';
  cycleId?: string | null;
  harvestDate?: string | null;
  soldQuantity?: number;
  consumedOrLostQuantity?: number;
  pendingReceivableInr?: number;
  status?: 'active' | 'archived';
  batches?: InventoryBatch[];
  notes?: string;
  updatedAt?: string;
  createdAt?: string;
}

export type StockMovementType =
  | 'opening_stock'
  | 'stock_in'
  | 'usage'
  | 'harvest_received'
  | 'sale'
  | 'personal_consumption'
  | 'loss_damage'
  | 'adjustment';

export interface StockMovementRecord {
  movementId: string;
  farmId: string;
  itemId: string;
  itemName: string;
  category: string;
  movementType: StockMovementType;
  quantityDelta: number;
  quantityAfter: number;
  unit: string;
  date: string;
  cycleId?: string | null;
  cropName?: string;
  purpose?: string;
  unitPriceInr?: number | null;
  totalAmountInr?: number | null;
  paymentStatus?: 'received' | 'pending' | 'na';
  buyerOrSupplierName?: string;
  buyerOrSupplierPhone?: string;
  batchNumber?: string;
  expiryDate?: string | null;
  linkedFinanceEntryId?: string | null;
  linkedFertilizerAppId?: string | null;
  notes?: string;
}

export interface InventorySummary {
  totalItems: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  expiredCount: number;
  recordedStockValueInr: number | null;
  valuedItemCount: number;
  unvaluedItemCount: number;
  expiryReminderDays: number;
}

export interface InventoryAlert {
  type: 'low_stock' | 'out_of_stock' | 'expiring_soon' | 'expired';
  itemId: string;
  itemName: string;
  category: string;
  quantity?: number;
  unit?: string;
  minStockThreshold?: number;
  expiryDate?: string;
  message: string;
}

export type DiaryCategory =
  | 'observation'
  | 'activity'
  | 'issue'
  | 'memory'
  | 'irrigation'
  | 'fertilizer'
  | 'planting'
  | 'harvest'
  | 'other';

export interface FarmDiaryEntry {
  diaryId: string;
  farmId: string;
  cycleId?: string | null;
  cropName?: string;
  date: string;
  category?: DiaryCategory;
  customCategory?: string;
  title: string;
  observation: string;
  weatherNote?: string;
  photos?: string[];
  sourceType?: 'manual' | 'voice';
  voiceLanguage?: 'en' | 'ta' | null;
  version?: number;
}

export interface UnifiedDiaryEvent {
  eventId: string;
  diaryId?: string;
  isAutomatic: boolean;
  sourceModule:
    | 'diary'
    | 'cultivation'
    | 'harvest'
    | 'irrigation'
    | 'fertilizer'
    | 'soil'
    | 'inventory';
  sourceRecordId: string;
  farmId: string;
  cycleId?: string | null;
  cropName?: string;
  category: DiaryCategory;
  customCategory?: string;
  title: string;
  description: string;
  date: string;
  photos: string[];
  sourceType?: 'manual' | 'voice';
  voiceLanguage?: 'en' | 'ta' | null;
  version?: number;
  pendingSync?: boolean;
}

export interface DiarySummary {
  totalEntries: number;
  entriesThisMonth: number;
  cropsTracked: number;
  savedPhotos: number;
}

export interface DiaryTimelineResponse {
  success: boolean;
  entries: FarmDiaryEntry[];
  timeline: UnifiedDiaryEvent[];
  summary: DiarySummary;
}

export interface FarmMemoryPlot {
  plotId: string;
  plotName: string;
  canonicalAreaAcres: number;
  lastCropName: string | null;
  cycleCount: number;
  cropHistory: Array<{
    cycleId: string;
    cropName: string;
    status: string;
    plantingDate: string;
    actualHarvestDate?: string | null;
    totalYieldQty: number;
  }>;
  rotationNote: string;
}

export interface MemoryCultivationItem {
  cycleId: string;
  cropName: string;
  variety?: string;
  botanicalFamily: string;
  status: string;
  plantingDate: string;
  actualHarvestDate?: string | null;
  area?: number | null;
  areaUnit?: string;
  canonicalAreaAcres?: number | null;
  stage?: string;
  harvestCount: number;
  totalYieldQty: number;
  totalRevenueInr: number;
  diaryEntryCount: number;
  harvestRecords: HarvestRecord[];
}

export interface MemoryDiseaseRecord {
  recordId: string;
  sourceType: 'farmer_observation' | 'ai_prediction';
  cropName: string;
  cycleId: string | null;
  label: string;
  labelTamil?: string;
  description: string;
  date: string;
  photos: string[];
  confidence: number | null;
  confirmedByFarmer: boolean;
  treatment: string;
  outcome: string;
}

export interface FarmMemoryResponse {
  farmId: string;
  farmName: string;
  farmAreaAcres?: number | null;
  totalRecordedCycles: number;
  latestSoilTest: SoilTestRecord | null;
  diaryEntryCount: number;
  plotMemories: FarmMemoryPlot[];
  summary?: {
    totalRecordedCycles: number;
    diaryEntryCount: number;
    soilTestCount: number;
    harvestRecordCount: number;
    irrigationLogCount: number;
    fertilizerLogCount: number;
    diseaseRecordCount: number;
    inventoryUsageCount: number;
  };
  currentCrops?: MemoryCultivationItem[];
  lastCompletedCrop?: MemoryCultivationItem | null;
  cultivationTimeline?: MemoryCultivationItem[];
  soilHistory?: SoilTestRecord[];
  diseaseMemory?: {
    totalDiagnoses: number;
    affectedCrops: string[];
    records: MemoryDiseaseRecord[];
  };
  seasonalComparison?: {
    harvest: Array<{
      cycleId: string;
      cropName: string;
      status: string;
      plantingDate: string;
      actualHarvestDate?: string | null;
      canonicalAreaAcres?: number | null;
      totalYieldQty: number;
      yieldPerAcre?: number | null;
      harvestCount: number;
      incomeInr: number;
      expenseInr: number;
      netCashSurplusInr: number;
      cashSurplusPerAcreInr?: number | null;
    }>;
    finances: {
      totalIncomeInr: number;
      totalExpenseInr: number;
      netCashSurplusInr: number;
      cashSurplusPerAcreInr?: number | null;
      byCycle: Array<{
        cycleId: string;
        cropName: string;
        incomeInr: number;
        expenseInr: number;
        netCashSurplusInr: number;
        cashSurplusPerAcreInr?: number | null;
      }>;
    };
    water: {
      totalEvents: number;
      totalDurationMinutes: number;
      measuredWaterLiters: number;
      estimatedWaterLiters: number;
    };
    activities: {
      fertilizerApplications: number;
      soilTests: number;
      diaryEntries: number;
      diseaseObservations: number;
    };
  };
  plannerContext?: {
    previousCrop: MemoryCultivationItem | null;
    latestSoilSummary: {
      ph: number | null;
      nitrogen: number | null;
      phosphorus: number | null;
      potassium: number | null;
      sampleDate: string;
      source: string;
    } | null;
    waterAvailability: string | null;
    waterSources: string[];
    district: string | null;
    agroClimaticZone: string | null;
    diseaseCount: number;
    farmingMethod: string | null;
  };
}

export interface RotationRecommendationItem {
  cropId: string;
  englishName: string;
  tamilName: string;
  scientificName: string;
  botanicalFamily: string;
  category: string;
  assessmentLabel:
    | 'Supported Candidate'
    | 'Potential Candidate'
    | 'More Information Required'
    | 'Not Recommended';
  reasons: string[];
  supportingFarmRecords: string[];
  evidenceReferences: Array<{ source: string; ruleVersion: string; url?: string | null }>;
  missingInformation: string[];
  potentialRisks: string[];
  waterNeed: string;
  durationDays: number;
  sowingMonths: number[];
  limitationNote?: string | null;
}

export interface RotationRecommendationsResponse {
  success: boolean;
  farmId: string;
  generatedAt: string;
  ruleVersion: string;
  zone: string | null;
  missingInformation: string[];
  recommendations: RotationRecommendationItem[];
}

export interface FarmAdvisorResponse {
  success: boolean;
  farmId: string;
  answer: string;
  supportingRecords: string[];
  links: Array<{ label: string; screen: string }>;
}

export type TaskUiCategory =
  | 'irrigation'
  | 'nutrition'
  | 'crop_protection'
  | 'field_work'
  | 'harvest'
  | 'personal';

export interface FarmTaskItem {
  taskId: string;
  _id?: string;
  farmId: string;
  cycleId?: string | null;
  cropName?: string;
  title: string;
  description: string;
  category: string;
  uiCategory: TaskUiCategory;
  customCategory?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dueDate: string;
  dueTime?: string;
  originalDueDate?: string | null;
  followUpDate?: string | null;
  postponedCount?: number;
  reasonCode?: string;
  remarks?: string;
  status:
    | 'pending'
    | 'in_progress'
    | 'done'
    | 'skipped'
    | 'postponed'
    | 'cancelled'
    | 'unconfirmed';
  taskSource:
    | 'auto_lifecycle'
    | 'adaptive_assessment'
    | 'farmer_created'
    | 'recurring_reminder'
    | 'cattle_auto_care'
    | 'cattle_farmer_configured'
    | 'cattle_event_review'
    | 'cattle_vet_confirmed';
  taskDomain?: 'crop' | 'cattle_care' | 'cattle_feeding' | 'general';
  animalId?: string | null;
  animalName?: string;
  careTemplateId?: string;
  careCategory?: string;
  session?: 'morning' | 'afternoon' | 'evening' | 'custom' | null;
  scheduledLocalDate?: string;
  safetyWarning?: string;
  titleTa?: string;
  descriptionTa?: string;
  safetyWarningTa?: string;
  ruleRef?: string;
  ruleVersion?: string;
  generationReason?: string;
  isOverdue?: boolean;
  isPreviousPending?: boolean;
  isWindowClosed?: boolean;
  isDueToday?: boolean;
  completedDate?: string | null;
  completionOutcome?: string;
  completionNotes?: string;
  linkedRecordType?: string;
  linkedRecordId?: string;
  taskHistory?: Array<{
    eventType: string;
    fromStatus: string;
    toStatus: string;
    originalDueDate?: string | null;
    followUpDate?: string | null;
    reasonCode?: string;
    remarks?: string;
    actualActivityDate?: string | null;
    linkedRecordId?: string;
    recordedAt: string;
  }>;
  generationFactors?: {
    cropStage?: string;
    irrigationHistoryState?: string;
  };
}

export interface FarmTasksSummary {
  totalToday: number;
  completedToday: number;
  pendingToday: number;
  overdueCount: number;
  previousPendingCount?: number;
  completionPercent: number | null;
}

export interface FarmTasksResponse {
  success: boolean;
  farmId: string;
  tasks: FarmTaskItem[];
  summary: FarmTasksSummary;
}

export interface FarmBriefingResponse {
  success: boolean;
  briefing: {
    generatedAt: string;
    farmId: string;
    farmName: string;
    summary: FarmTasksSummary;
    highlights: string[];
    recommendations: string[];
  };
}

import {
  PASSPORT_CACHE_PREFIX,
  inFlightPassportRequests,
  invalidateFarmPassportCache,
} from './sync/farmPassportCache';

export { PASSPORT_CACHE_PREFIX, invalidateFarmPassportCache };

export function fetchFarmPassport(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightPassportRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{ success: boolean; passport: FarmPassport }>(
    `/api/farms/${encodeURIComponent(farmId)}/passport`,
    { method: 'GET', token: session.token }
  ).finally(() => {
    inFlightPassportRequests.delete(key);
  });

  inFlightPassportRequests.set(key, req);
  return req;
}

const CULTIVATIONS_CACHE_PREFIX = '@krishiguard/cultivations_cache_v1:';

export async function getCachedCultivations(
  userId: string,
  farmId: string
): Promise<{
  cycles: CultivationCycle[];
  summary?: CultivationSummary;
  landUtilization?: LandUtilizationSummary;
} | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CULTIVATIONS_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.cycles)) return parsed;
    return null;
  } catch {
    return null;
  }
}

const inFlightCultivationsRequests = new Map<
  string,
  ReturnType<
    typeof apiRequest<{
      success: boolean;
      cycles: CultivationCycle[];
      summary?: CultivationSummary;
      landUtilization?: LandUtilizationSummary;
    }>
  >
>();

export function fetchCultivations(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightCultivationsRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{
    success: boolean;
    cycles: CultivationCycle[];
    summary?: CultivationSummary;
    landUtilization?: LandUtilizationSummary;
  }>(`/api/farms/${encodeURIComponent(farmId)}/cultivations`, {
    method: 'GET',
    token: session.token,
  })
    .then(async (res) => {
      if (res.ok && res.data?.cycles) {
        try {
          await AsyncStorage.setItem(
            `${CULTIVATIONS_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify({
              cycles: res.data.cycles,
              summary: res.data.summary,
              landUtilization: res.data.landUtilization,
            })
          );
        } catch {
          // Non-fatal cache write error
        }
      }
      return res;
    })
    .finally(() => {
      inFlightCultivationsRequests.delete(key);
    });

  inFlightCultivationsRequests.set(key, req);
  return req;
}

export function createCultivation(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; cycle: CultivationCycle }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/cultivations`,
    method: 'POST',
    body: payload,
  });
}

export function updateCultivationStage(
  session: AuthSession,
  farmId: string,
  cycleId: string,
  stage: string,
  stageConfirmedByFarmer = true
) {
  return offlineAwareModuleMutation<{ success: boolean; cycle: CultivationCycle }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/cultivations/${encodeURIComponent(cycleId)}`,
    method: 'PUT',
    body: { stage, stageConfirmedByFarmer },
  });
}

export function updateCultivation(
  session: AuthSession,
  farmId: string,
  cycleId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; cycle: CultivationCycle }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/cultivations/${encodeURIComponent(cycleId)}`,
    method: 'PUT',
    body: payload,
  });
}

export function fetchCultivationDetail(
  session: AuthSession,
  farmId: string,
  cycleId: string
) {
  return apiRequest<{
    success: boolean;
    cycle: CultivationCycle;
    linkedRecords?: {
      soilTests?: SoilTestRecord[];
      irrigationLogs?: Array<Record<string, unknown>>;
      fertilizerLogs?: FertilizerApplication[];
      financeEntries?: Array<Record<string, unknown>>;
    };
  }>(
    `/api/farms/${encodeURIComponent(farmId)}/cultivations/${encodeURIComponent(cycleId)}`,
    { method: 'GET', token: session.token }
  );
}

export function recordHarvest(
  session: AuthSession,
  farmId: string,
  cycleId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; cycle: CultivationCycle }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/cultivations/${encodeURIComponent(cycleId)}/harvests`,
    method: 'POST',
    body: payload,
  });
}

const SOIL_CACHE_PREFIX = '@krishiguard/soil_tests_cache_v1:';
const FERT_CACHE_PREFIX = '@krishiguard/fert_logs_cache_v1:';

export async function getCachedSoilTests(
  userId: string,
  farmId: string
): Promise<{ tests: SoilTestRecord[]; trend?: SoilTrend | null } | null> {
  try {
    const raw = await AsyncStorage.getItem(`${SOIL_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.tests)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function getCachedFertilizerLogs(
  userId: string,
  farmId: string
): Promise<FertilizerApplication[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${FERT_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return null;
  } catch {
    return null;
  }
}

const inFlightSoilRequests = new Map<
  string,
  ReturnType<typeof apiRequest<{ success: boolean; tests: SoilTestRecord[]; trend?: SoilTrend | null }>>
>();

export function fetchSoilTests(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightSoilRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{ success: boolean; tests: SoilTestRecord[]; trend?: SoilTrend | null }>(
    `/api/farms/${encodeURIComponent(farmId)}/soil-tests`,
    { method: 'GET', token: session.token }
  )
    .then(async (res) => {
      if (res.ok && res.data?.tests) {
        try {
          await AsyncStorage.setItem(
            `${SOIL_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify({ tests: res.data.tests, trend: res.data.trend || null })
          );
        } catch {
          // Non-fatal cache write
        }
      }
      return res;
    })
    .finally(() => {
      inFlightSoilRequests.delete(key);
    });

  inFlightSoilRequests.set(key, req);
  return req;
}

export function createSoilTest(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; test: SoilTestRecord }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/soil-tests`,
    method: 'POST',
    body: payload,
  });
}

const inFlightFertRequests = new Map<
  string,
  ReturnType<typeof apiRequest<{ success: boolean; logs: FertilizerApplication[] }>>
>();

export function fetchFertilizerLogs(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightFertRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{ success: boolean; logs: FertilizerApplication[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/fertilizer-logs`,
    { method: 'GET', token: session.token }
  )
    .then(async (res) => {
      if (res.ok && res.data?.logs) {
        try {
          await AsyncStorage.setItem(
            `${FERT_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify(res.data.logs)
          );
        } catch {
          // Non-fatal cache write
        }
      }
      return res;
    })
    .finally(() => {
      inFlightFertRequests.delete(key);
    });

  inFlightFertRequests.set(key, req);
  return req;
}

export function createFertilizerLog(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; log: FertilizerApplication }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/fertilizer-logs`,
    method: 'POST',
    body: payload,
  });
}

export function fetchSoilAdvisory(
  session: AuthSession,
  farmId: string,
  payload: { cropId?: string; mode: 'ORGANIC' | 'CHEMICAL' | 'INTEGRATED' }
) {
  return apiRequest<SoilAdvisoryResponse>(
    `/api/farms/${encodeURIComponent(farmId)}/fertilizer-recommendation`,
    {
      method: 'POST',
      token: session.token,
      body: payload,
    }
  );
}

export function fetchLatestSoilSensor(session: AuthSession, deviceId?: string) {
  const query = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
  return apiRequest<SoilSensorStatus>(`/api/sensor/latest${query}`, {
    method: 'GET',
    token: session.token,
  });
}

const IRRIGATION_CACHE_PREFIX = '@krishiguard/irrigation_logs_cache_v1:';

export async function getCachedIrrigationLogs(
  userId: string,
  farmId: string
): Promise<IrrigationLog[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${IRRIGATION_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return null;
  } catch {
    return null;
  }
}

const inFlightIrrigationRequests = new Map<
  string,
  ReturnType<typeof apiRequest<{ success: boolean; logs: IrrigationLog[] }>>
>();

export function fetchIrrigationLogs(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightIrrigationRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{ success: boolean; logs: IrrigationLog[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/irrigation-logs`,
    { method: 'GET', token: session.token }
  )
    .then(async (res) => {
      if (res.ok && res.data?.logs) {
        try {
          await AsyncStorage.setItem(
            `${IRRIGATION_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify(res.data.logs)
          );
        } catch {
          // Non-fatal cache write
        }
      }
      return res;
    })
    .finally(() => {
      inFlightIrrigationRequests.delete(key);
    });

  inFlightIrrigationRequests.set(key, req);
  return req;
}

export function createIrrigationLog(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; log: IrrigationLog }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/irrigation-logs`,
    method: 'POST',
    body: payload,
  });
}

export function updateIrrigationLog(
  session: AuthSession,
  farmId: string,
  logId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; log: IrrigationLog }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/irrigation-logs/${encodeURIComponent(logId)}`,
    method: 'PUT',
    body: payload,
  });
}

const FINANCES_CACHE_PREFIX = '@krishiguard/finances_cache_v1:';
const WORKERS_CACHE_PREFIX = '@krishiguard/workers_cache_v1:';
const WAGES_CACHE_PREFIX = '@krishiguard/wages_cache_v1:';

export async function getCachedFinances(
  userId: string,
  farmId: string
): Promise<{
  entries: FarmFinanceEntry[];
  customCategories?: string[];
  summary: FinanceSummary;
} | null> {
  try {
    const raw = await AsyncStorage.getItem(`${FINANCES_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.entries) && parsed?.summary) return parsed;
    return null;
  } catch {
    return null;
  }
}

const inFlightFinanceRequests = new Map<
  string,
  ReturnType<
    typeof apiRequest<{
      success: boolean;
      entries: FarmFinanceEntry[];
      customCategories?: string[];
      summary: FinanceSummary;
    }>
  >
>();

export function fetchFinances(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightFinanceRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{
    success: boolean;
    entries: FarmFinanceEntry[];
    customCategories?: string[];
    summary: FinanceSummary;
  }>(`/api/farms/${encodeURIComponent(farmId)}/finances`, {
    method: 'GET',
    token: session.token,
  })
    .then(async (res) => {
      if (res.ok && res.data?.entries) {
        try {
          await AsyncStorage.setItem(
            `${FINANCES_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify({
              entries: res.data.entries,
              customCategories: res.data.customCategories || [],
              summary: res.data.summary,
            })
          );
        } catch {
          // Non-fatal cache write
        }
      }
      return res;
    })
    .finally(() => {
      inFlightFinanceRequests.delete(key);
    });

  inFlightFinanceRequests.set(key, req);
  return req;
}

export function createFinanceEntry(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; entry: FarmFinanceEntry }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/finances`,
    method: 'POST',
    body: payload,
  });
}

export function updateFinanceEntry(
  session: AuthSession,
  farmId: string,
  entryId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; entry: FarmFinanceEntry }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/finances/${encodeURIComponent(entryId)}`,
    method: 'PUT',
    body: payload,
  });
}

export async function getCachedWorkers(
  userId: string,
  farmId: string
): Promise<FarmWorker[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${WORKERS_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function getCachedWages(
  userId: string,
  farmId: string
): Promise<WorkerWageRecord[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${WAGES_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function fetchWorkers(session: AuthSession, farmId: string, includeArchived = false) {
  const qs = includeArchived ? '?includeArchived=1' : '';
  return apiRequest<{ success: boolean; workers: FarmWorker[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/workers${qs}`,
    { method: 'GET', token: session.token }
  ).then(async (res) => {
    if (res.ok && res.data?.workers && !includeArchived) {
      try {
        await AsyncStorage.setItem(
          `${WORKERS_CACHE_PREFIX}${session.user.id}:${farmId}`,
          JSON.stringify(res.data.workers)
        );
      } catch {
        // Non-fatal
      }
    }
    return res;
  });
}

export function createWorker(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; worker: FarmWorker }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/workers`,
    method: 'POST',
    body: payload,
  });
}

export function fetchWorkerDetail(session: AuthSession, farmId: string, workerId: string) {
  return apiRequest<{
    success: boolean;
    worker: FarmWorker;
    attendance: WorkerAttendanceRecord[];
    wages: WorkerWageRecord[];
    totals: { totalWages: number; totalPaid: number; totalPending: number };
  }>(
    `/api/farms/${encodeURIComponent(farmId)}/workers/${encodeURIComponent(workerId)}`,
    { method: 'GET', token: session.token }
  );
}

export function updateWorker(
  session: AuthSession,
  farmId: string,
  workerId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; worker: FarmWorker }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/workers/${encodeURIComponent(workerId)}`,
    method: 'PUT',
    body: payload,
  });
}

export function archiveWorker(session: AuthSession, farmId: string, workerId: string) {
  return offlineAwareModuleMutation<{ success: boolean; worker: FarmWorker }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/workers/${encodeURIComponent(workerId)}/archive`,
    method: 'POST',
    body: {},
  });
}

export function restoreWorker(session: AuthSession, farmId: string, workerId: string) {
  return offlineAwareModuleMutation<{ success: boolean; worker: FarmWorker }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/workers/${encodeURIComponent(workerId)}/restore`,
    method: 'POST',
    body: {},
  });
}

export function fetchAttendance(
  session: AuthSession,
  farmId: string,
  params?: { date?: string; workerId?: string }
) {
  const qs = new URLSearchParams();
  if (params?.date) qs.set('date', params.date);
  if (params?.workerId) qs.set('workerId', params.workerId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ success: boolean; records: WorkerAttendanceRecord[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/attendance${suffix}`,
    { method: 'GET', token: session.token }
  );
}

export function recordAttendance(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; record: WorkerAttendanceRecord }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/attendance`,
    method: 'POST',
    body: payload,
  });
}

export function fetchWages(session: AuthSession, farmId: string) {
  return apiRequest<{ success: boolean; wages: WorkerWageRecord[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/wages`,
    { method: 'GET', token: session.token }
  ).then(async (res) => {
    if (res.ok && res.data?.wages) {
      try {
        await AsyncStorage.setItem(
          `${WAGES_CACHE_PREFIX}${session.user.id}:${farmId}`,
          JSON.stringify(res.data.wages)
        );
      } catch {
        // Non-fatal
      }
    }
    return res;
  });
}

export function createWageRecord(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; wage: WorkerWageRecord }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/wages`,
    method: 'POST',
    body: payload,
  });
}

export function payPendingWage(
  session: AuthSession,
  farmId: string,
  wageId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; wage: WorkerWageRecord }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/wages/${encodeURIComponent(wageId)}/pay`,
    method: 'POST',
    body: payload,
  });
}

const INVENTORY_CACHE_PREFIX = '@krishiguard/inventory_cache_v1:';
const INVENTORY_MOVES_CACHE_PREFIX = '@krishiguard/inventory_moves_cache_v1:';

export async function getCachedInventory(
  userId: string,
  farmId: string
): Promise<{
  items: FarmInventoryItem[];
  summary?: InventorySummary;
  alerts?: InventoryAlert[];
} | null> {
  try {
    const raw = await AsyncStorage.getItem(`${INVENTORY_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.items) ? parsed : null;
  } catch {
    return null;
  }
}

export async function getCachedInventoryMovements(
  userId: string,
  farmId: string
): Promise<StockMovementRecord[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${INVENTORY_MOVES_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const inFlightInventoryRequests = new Map<
  string,
  ReturnType<
    typeof apiRequest<{
      success: boolean;
      items: FarmInventoryItem[];
      summary?: InventorySummary;
      alerts?: InventoryAlert[];
    }>
  >
>();

export function fetchInventory(session: AuthSession, farmId: string, includeArchived = false) {
  const key = `${session.user.id}:${farmId}:${includeArchived ? '1' : '0'}`;
  const existing = inFlightInventoryRequests.get(key);
  if (existing) return existing;

  const qs = includeArchived ? '?includeArchived=1' : '';
  const req = apiRequest<{
    success: boolean;
    items: FarmInventoryItem[];
    summary?: InventorySummary;
    alerts?: InventoryAlert[];
  }>(`/api/farms/${encodeURIComponent(farmId)}/inventory${qs}`, {
    method: 'GET',
    token: session.token,
  })
    .then(async (res) => {
      if (res.ok && res.data?.items && !includeArchived) {
        try {
          await AsyncStorage.setItem(
            `${INVENTORY_CACHE_PREFIX}${session.user.id}:${farmId}`,
            JSON.stringify({
              items: res.data.items,
              summary: res.data.summary,
              alerts: res.data.alerts || [],
            })
          );
        } catch {
          // Non-fatal
        }
      }
      return res;
    })
    .finally(() => {
      inFlightInventoryRequests.delete(key);
    });

  inFlightInventoryRequests.set(key, req);
  return req;
}

export function fetchInventoryItemDetail(session: AuthSession, farmId: string, itemId: string) {
  return apiRequest<{
    success: boolean;
    item: FarmInventoryItem;
    movements: StockMovementRecord[];
  }>(
    `/api/farms/${encodeURIComponent(farmId)}/inventory/${encodeURIComponent(itemId)}`,
    { method: 'GET', token: session.token }
  );
}

export function createInventoryItem(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; item: FarmInventoryItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/inventory`,
    method: 'POST',
    body: payload,
  });
}

export function updateInventoryItem(
  session: AuthSession,
  farmId: string,
  itemId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; item: FarmInventoryItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/inventory/${encodeURIComponent(itemId)}`,
    method: 'PUT',
    body: payload,
  });
}

export function archiveInventoryItem(session: AuthSession, farmId: string, itemId: string) {
  return offlineAwareModuleMutation<{ success: boolean; item: FarmInventoryItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/inventory/${encodeURIComponent(itemId)}/archive`,
    method: 'POST',
    body: {},
  });
}

export function restoreInventoryItem(session: AuthSession, farmId: string, itemId: string) {
  return offlineAwareModuleMutation<{ success: boolean; item: FarmInventoryItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/inventory/${encodeURIComponent(itemId)}/restore`,
    method: 'POST',
    body: {},
  });
}

export function moveInventoryStock(
  session: AuthSession,
  farmId: string,
  itemId: string,
  typeOrPayload: 'in' | 'out' | Record<string, unknown>,
  quantity?: number
) {
  const body: Record<string, unknown> =
    typeof typeOrPayload === 'string'
      ? { type: typeOrPayload, quantity: quantity ?? 0 }
      : typeOrPayload;

  return offlineAwareModuleMutation<{
    success: boolean;
    item: FarmInventoryItem;
    movement?: StockMovementRecord;
  }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/inventory/${encodeURIComponent(itemId)}/move`,
    method: 'POST',
    body,
  });
}

export function fetchInventoryMovements(
  session: AuthSession,
  farmId: string,
  params?: { itemId?: string; category?: string; movementType?: string }
) {
  const qs = new URLSearchParams();
  if (params?.itemId) qs.set('itemId', params.itemId);
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.movementType && params.movementType !== 'all') qs.set('movementType', params.movementType);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';

  return apiRequest<{ success: boolean; movements: StockMovementRecord[] }>(
    `/api/farms/${encodeURIComponent(farmId)}/inventory-movements${suffix}`,
    { method: 'GET', token: session.token }
  ).then(async (res) => {
    if (res.ok && res.data?.movements && !suffix) {
      try {
        await AsyncStorage.setItem(
          `${INVENTORY_MOVES_CACHE_PREFIX}${session.user.id}:${farmId}`,
          JSON.stringify(res.data.movements)
        );
      } catch {
        // Non-fatal
      }
    }
    return res;
  });
}

const DIARY_CACHE_PREFIX = '@krishiguard/diary_cache_v1:';
const inFlightDiaryRequests = new Map<
  string,
  ReturnType<typeof apiRequest<DiaryTimelineResponse>>
>();

export async function getCachedDiaryTimeline(
  userId: string,
  farmId: string
): Promise<DiaryTimelineResponse | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${DIARY_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DiaryTimelineResponse;
    if (Array.isArray(parsed?.timeline)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function setCachedDiaryTimeline(
  userId: string,
  farmId: string,
  data: DiaryTimelineResponse
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.setItem(
      `${DIARY_CACHE_PREFIX}${userId}:${farmId}`,
      JSON.stringify(data)
    );
  } catch {}
}

export async function invalidateDiaryCache(
  userId: string,
  farmId: string
): Promise<void> {
  if (!userId || !farmId) return;
  inFlightDiaryRequests.delete(`${userId}:${farmId}`);
  try {
    await AsyncStorage.removeItem(`${DIARY_CACHE_PREFIX}${userId}:${farmId}`);
  } catch {}
}

export function fetchDiaryEntries(
  session: AuthSession,
  farmId: string,
  params?: { category?: string; cycleId?: string; search?: string }
) {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.cycleId) qs.set('cycleId', params.cycleId);
  if (params?.search) qs.set('search', params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const path = `/api/farms/${encodeURIComponent(farmId)}/diary${suffix}`;

  if (!suffix) {
    const key = `${session.user.id}:${farmId}`;
    const existing = inFlightDiaryRequests.get(key);
    if (existing) return existing;
    const req = apiRequest<DiaryTimelineResponse>(path, {
      method: 'GET',
      token: session.token,
    })
      .then((res) => {
        if (res.ok && res.data?.timeline) {
          setCachedDiaryTimeline(session.user.id, farmId, res.data).catch(() => {});
        }
        return res;
      })
      .finally(() => {
        inFlightDiaryRequests.delete(key);
      });
    inFlightDiaryRequests.set(key, req);
    return req;
  }

  return apiRequest<DiaryTimelineResponse>(path, {
    method: 'GET',
    token: session.token,
  });
}

export function createDiaryEntry(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; entry: FarmDiaryEntry }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/diary`,
    method: 'POST',
    body: payload,
  });
}

export function updateDiaryEntry(
  session: AuthSession,
  farmId: string,
  diaryId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; entry: FarmDiaryEntry }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/diary/${encodeURIComponent(diaryId)}`,
    method: 'PUT',
    body: payload,
  });
}

export function deleteDiaryEntry(
  session: AuthSession,
  farmId: string,
  diaryId: string
) {
  return offlineAwareModuleMutation<{ success: boolean; deletedDiaryId: string }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/diary/${encodeURIComponent(diaryId)}`,
    method: 'DELETE',
    body: {},
  });
}

export async function uploadDiaryPhoto(
  session: AuthSession,
  farmId: string,
  diaryId: string,
  uri: string
): Promise<{
  ok: boolean;
  pendingSync?: boolean;
  photoUrl?: string;
  entry?: FarmDiaryEntry;
  message?: string;
}> {
  const path = `/api/farms/${encodeURIComponent(farmId)}/diary/${encodeURIComponent(diaryId)}/photo`;
  const online = await checkIsOnline();
  if (online) {
    try {
      const formData = new FormData();
      if (uri.startsWith('data:') || uri.startsWith('blob:') || uri.startsWith('http')) {
        const blobRes = await fetch(uri);
        const blob = await blobRes.blob();
        const ext = blob.type.includes('png')
          ? 'png'
          : blob.type.includes('webp')
          ? 'webp'
          : 'jpg';
        formData.append('photo', blob, `diary-photo.${ext}`);
      } else {
        const name = uri.split('/').pop() || 'diary-photo.jpg';
        const ext = name.split('.').pop()?.toLowerCase() || 'jpg';
        const mime =
          ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        formData.append('photo', { uri, name, type: mime } as unknown as Blob);
      }

      const res = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { ok: true, photoUrl: data.photoUrl, entry: data.entry };
      }
      if (res.status >= 400 && res.status < 500) {
        return { ok: false, message: data?.message || 'Failed to upload photo' };
      }
    } catch {
      // Fall through to durable offline photo queueing on network failure
    }
  }

  const dataUrl = await readImageAsPersistentDataUrl(uri);
  await enqueueFarmOperation({
    userId: session.user.id,
    farmId,
    opType: 'module_request',
    payload: {
      path,
      method: 'POST',
      isDiaryPhoto: true,
      dataUrl,
    },
    dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
  });
  return { ok: true, pendingSync: true, photoUrl: dataUrl };
}

const MEMORY_CACHE_PREFIX = '@krishiguard/memory_cache_v1:';
const ROTATION_REC_CACHE_PREFIX = '@krishiguard/rotation_recs_v1:';
const inFlightMemoryRequests = new Map<
  string,
  ReturnType<typeof apiRequest<{ success: boolean; memory: FarmMemoryResponse }>>
>();

export async function getCachedFarmMemory(
  userId: string,
  farmId: string
): Promise<{ memory: FarmMemoryResponse; cachedAt: string } | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${MEMORY_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.memory?.farmId === farmId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function getCachedRotationRecommendations(
  userId: string,
  farmId: string
): Promise<RotationRecommendationsResponse | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${ROTATION_REC_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RotationRecommendationsResponse;
    if (parsed?.farmId === farmId && Array.isArray(parsed?.recommendations)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function fetchFarmMemory(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightMemoryRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<{ success: boolean; memory: FarmMemoryResponse }>(
    `/api/farms/${encodeURIComponent(farmId)}/memory`,
    { method: 'GET', token: session.token }
  )
    .then((res) => {
      if (res.ok && res.data?.memory) {
        AsyncStorage.setItem(
          `${MEMORY_CACHE_PREFIX}${session.user.id}:${farmId}`,
          JSON.stringify({ memory: res.data.memory, cachedAt: new Date().toISOString() })
        ).catch(() => {});
      }
      return res;
    })
    .finally(() => {
      inFlightMemoryRequests.delete(key);
    });
  inFlightMemoryRequests.set(key, req);
  return req;
}

export async function fetchRotationRecommendations(
  session: AuthSession,
  farmId: string,
  payload: {
    sowingMonth?: number;
    intendedAreaAcres?: number | null;
    waterAvailability?: string;
    preferredCategory?: string;
    farmingMethod?: string | null;
  }
) {
  const res = await apiRequest<RotationRecommendationsResponse>(
    `/api/farms/${encodeURIComponent(farmId)}/rotation-recommendations`,
    { method: 'POST', token: session.token, body: payload }
  );
  if (res.ok && res.data?.recommendations) {
    AsyncStorage.setItem(
      `${ROTATION_REC_CACHE_PREFIX}${session.user.id}:${farmId}`,
      JSON.stringify(res.data)
    ).catch(() => {});
  }
  return res;
}

export function askFarmAdvisor(
  session: AuthSession,
  farmId: string,
  question: string,
  language: 'en' | 'ta'
) {
  return apiRequest<FarmAdvisorResponse>(
    `/api/farms/${encodeURIComponent(farmId)}/advisor`,
    { method: 'POST', token: session.token, body: { question, language } }
  );
}

const TASKS_CACHE_PREFIX = '@krishiguard/tasks_cache_v1:';
const inFlightTasksRequests = new Map<
  string,
  ReturnType<typeof apiRequest<FarmTasksResponse>>
>();

export async function getCachedFarmTasks(
  userId: string,
  farmId: string
): Promise<{ data: FarmTasksResponse; cachedAt: string } | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${TASKS_CACHE_PREFIX}${userId}:${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.data?.farmId === farmId && Array.isArray(parsed?.data?.tasks)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function fetchFarmTasks(session: AuthSession, farmId: string) {
  const key = `${session.user.id}:${farmId}`;
  const existing = inFlightTasksRequests.get(key);
  if (existing) return existing;

  const req = apiRequest<FarmTasksResponse>(
    `/api/farms/${encodeURIComponent(farmId)}/tasks`,
    { method: 'GET', token: session.token }
  )
    .then((res) => {
      if (res.ok && res.data?.tasks) {
        AsyncStorage.setItem(
          `${TASKS_CACHE_PREFIX}${session.user.id}:${farmId}`,
          JSON.stringify({ data: res.data, cachedAt: new Date().toISOString() })
        ).catch(() => {});
      }
      return res;
    })
    .finally(() => {
      inFlightTasksRequests.delete(key);
    });
  inFlightTasksRequests.set(key, req);
  return req;
}

export function createCustomFarmTask(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; task: FarmTaskItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks`,
    method: 'POST',
    body: payload,
  });
}

export function updateCustomFarmTask(
  session: AuthSession,
  farmId: string,
  taskId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{ success: boolean; task: FarmTaskItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks/${encodeURIComponent(taskId)}`,
    method: 'PUT',
    body: payload,
  });
}

export function postponeFarmTask(
  session: AuthSession,
  farmId: string,
  taskId: string,
  revisedOrPayload:
    | string
    | {
        mode: 'later_today' | 'tomorrow' | 'custom_date' | 'not_sure_yet';
        revisedDueDate?: string | null;
        reasonCode?: string;
        remarks?: string;
      },
  reason = ''
) {
  const body =
    typeof revisedOrPayload === 'string'
      ? { mode: 'custom_date', revisedDueDate: revisedOrPayload, remarks: reason }
      : revisedOrPayload;

  return offlineAwareModuleMutation<{ success: boolean; task: FarmTaskItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks/${encodeURIComponent(taskId)}/postpone`,
    method: 'POST',
    body,
  });
}

export function markTaskNotCompleted(
  session: AuthSession,
  farmId: string,
  taskId: string,
  payload: { reasonCode?: string; remarks?: string }
) {
  return offlineAwareModuleMutation<{ success: boolean; task: FarmTaskItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks/${encodeURIComponent(taskId)}/not-completed`,
    method: 'POST',
    body: payload,
  });
}

export function skipFarmTask(
  session: AuthSession,
  farmId: string,
  taskId: string,
  reason = ''
) {
  return offlineAwareModuleMutation<{ success: boolean; task: FarmTaskItem }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks/${encodeURIComponent(taskId)}/skip`,
    method: 'POST',
    body: { reason },
  });
}

export function confirmTaskActivity(
  session: AuthSession,
  farmId: string,
  taskId: string,
  payload: Record<string, unknown>
) {
  return offlineAwareModuleMutation<{
    success: boolean;
    task: FarmTaskItem;
    linkedRecordType: string;
    linkedRecordId: string;
  }>({
    session,
    farmId,
    path: `/api/farms/${encodeURIComponent(farmId)}/tasks/${encodeURIComponent(taskId)}/confirm-activity`,
    method: 'POST',
    body: payload,
  });
}

export function fetchSmartFarmBriefing(
  session: AuthSession,
  farmId: string,
  language: 'en' | 'ta'
) {
  return apiRequest<FarmBriefingResponse>(
    `/api/farms/${encodeURIComponent(farmId)}/tasks/briefing?language=${language}`,
    { method: 'GET', token: session.token }
  );
}
