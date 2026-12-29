export type SoilParameterKey =
  | 'ph'
  | 'ec'
  | 'oc'
  | 'n'
  | 'p'
  | 'k'
  | 's'
  | 'zn'
  | 'b'
  | 'fe'
  | 'mn'
  | 'cu';

export type SoilInputMode = 'existing_test' | 'manual_entry' | 'no_soil_test';

export interface SoilTestInput {
  testId?: string;
  farmId: string;
  plotId?: string | null;
  cycleId?: string | null;
  cropName?: string;
  sampleDate?: string;
  sampleLocation?: string;
  sampleDepthCm?: number | null;
  ph?: number | null;
  ec?: number | null;
  ecUnit?: 'dS/m' | 'mS/cm';
  oc?: number | null;
  n?: number | null;
  p?: number | null;
  k?: number | null;
  npkUnit?: 'kg/ha' | 'ppm' | 'mg/kg';
  s?: number | null;
  zn?: number | null;
  b?: number | null;
  fe?: number | null;
  mn?: number | null;
  cu?: number | null;
  soilTexture?: string;
  labName?: string;
  soilHealthCardNumber?: string;
  measurementMethod?:
    | 'lab_standard'
    | 'soil_health_card'
    | 'kit_colorimetric'
    | 'iot_probe'
    | 'manual_estimate';
  source?:
    | 'lab_report'
    | 'govt_soil_health_card'
    | 'field_kit'
    | 'iot_sensor'
    | 'farmer_estimate';
  labInterpretation?: Partial<Record<SoilParameterKey, string>>;
  labFertilizerPrescription?: string;
  notes?: string;
  mode?: 'soil_test' | 'no_soil_test';
  idempotencyKey?: string;
}

export interface SoilParameterEvaluation {
  parameter: SoilParameterKey;
  nameEn: string;
  nameTa: string;
  value: number | null;
  unit: string;
  rating: string | null;
  ratingStatus:
    | 'evaluated'
    | 'missing'
    | 'unverified_rule_pending_review'
    | 'unit_mismatch_not_evaluated'
    | 'no_rule'
    | 'out_of_band';
  labelEn: string;
  labelTa: string;
  labRating: string | null;
  discrepancyWithLab: boolean;
  ruleId: string | null;
  sourceId: string | null;
  sourceName?: string;
  noteEn?: string;
  noteTa?: string;
}

export interface SoilAdvisoryItem {
  id: string;
  triggerCondition: string;
  category: string;
  priority: 'high' | 'medium' | 'low';
  titleEn: string;
  titleTa: string;
  summaryEn: string;
  summaryTa: string;
  actionStepsEn: string[];
  actionStepsTa: string[];
  precautionsEn: string;
  precautionsTa: string;
  sourceId: string;
  sourceName?: string;
  sourceUrl?: string | null;
}

export interface SoilSourceCitation {
  id: string;
  nameEn: string;
  nameTa: string;
  shortName: string;
  url: string;
  scope: string;
  verified: boolean;
}

export interface SoilEvaluationResult {
  valid: boolean;
  mode: 'soil_test' | 'no_soil_test';
  ruleBundleVersion: string;
  completenessStatus: 'complete' | 'partial' | 'no_test';
  providedParameterCount: number;
  totalStandardParameters: number;
  evaluatedCount: number;
  parameterEvaluations: SoilParameterEvaluation[];
  activeConditions: string[];
  pendingReviewNotices: Array<{
    parameter: SoilParameterKey;
    ruleId: string;
    reviewStatus: string;
    reasonEn: string;
    reasonTa: string;
  }>;
  discrepancies: Array<{
    parameter: SoilParameterKey;
    labRating: string;
    engineRating: string;
    messageEn: string;
    messageTa: string;
  }>;
  plausibilityWarnings: Array<{
    field: SoilParameterKey;
    value: number;
    unit: string;
    messageEn: string;
    messageTa: string;
  }>;
  labFertilizerPrescription: string | null;
  errors?: Array<{ field: string; messageEn: string; messageTa: string }>;
}

export interface SoilRecommendationsResult {
  advisories: SoilAdvisoryItem[];
  organicCandidateIds: string[];
  chemicalCandidateIds: string[];
  fertilizerNotes: Array<{
    condition: string;
    guidanceEn: string;
    guidanceTa: string;
  }>;
  excludedCandidates: Array<{
    condition: string;
    blockedBy: string[];
    chemicalCandidateIds: string[];
    reasonEn: string;
    reasonTa: string;
  }>;
  stcrStatus: {
    automaticDosageGenerationEnabled: boolean;
    status: string;
    descriptionEn: string;
    descriptionTa: string;
    preservedLabPrescription: string | null;
  };
  retrieval: {
    used: boolean;
    mode: string;
    matches: Array<{ id: string; title?: string; score?: number }>;
  };
  citations: SoilSourceCitation[];
}

export interface SoilAdvisoryRecord {
  advisoryId: string;
  farmId: string;
  testId?: string | null;
  cropName?: string;
  mode: 'soil_test' | 'no_soil_test';
  ruleBundleVersion: string;
  evaluation: SoilEvaluationResult;
  recommendations: SoilRecommendationsResult;
  createdAt: string;
  offlinePending?: boolean;
}

export interface SoilImprovementStep {
  stepId: string;
  titleEn: string;
  titleTa: string;
  category: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  completedAt?: string | null;
  notes?: string;
}

export interface SoilImprovementPlanRecord {
  planId: string;
  farmId: string;
  advisoryId?: string | null;
  testId?: string | null;
  cropName?: string;
  titleEn: string;
  titleTa: string;
  status: 'active' | 'completed' | 'paused';
  steps: SoilImprovementStep[];
  progressLogs: Array<{
    logId: string;
    date: string;
    note: string;
    completedCount: number;
  }>;
  createdAt: string;
  updatedAt: string;
  offlinePending?: boolean;
}

