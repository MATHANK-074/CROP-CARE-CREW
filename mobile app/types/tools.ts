export type ToolCategoryId =
  | 'ai_smart'
  | 'treatment_recovery'
  | 'farm_calculators'
  | 'farmer_resources';

export interface ToolCategory {
  id: ToolCategoryId;
  titleEn: string;
  titleTa: string;
  subtitleEn: string;
  subtitleTa: string;
  accentColor: string;
  softBg: string;
}

export type ToolServiceAvailability =
  | 'offline_ready'
  | 'uses_existing_service'
  | 'backend_pending';

export interface ToolDefinition {
  id: string;
  categoryId: ToolCategoryId;
  titleEn: string;
  titleTa: string;
  descriptionEn: string;
  descriptionTa: string;
  route: string;
  imageKey: string;
  keywordsEn: string[];
  keywordsTa: string[];
  availability: ToolServiceAvailability;
}

export interface CropDiagnosisInput {
  farmId?: string;
  cropId: string;
  cultivationRecordId?: string;
  cropName: string;
  cropStage?: string;
  growthStage?: string;
  affectedPlantPart?: string;
  affectedPart?: string;
  symptomDescription?: string;
  symptomNotes?: string;
  imageUri?: string | null;
}

export interface CropDiagnosisResult {
  status: 'idle' | 'loading' | 'unavailable' | 'inconclusive' | 'unsupported_crop' | 'error' | 'success';
  cropName: string;
  predictedDisease?: string;
  scientificName?: string;
  confidencePercent?: number;
  severityLabel?: string;
  symptoms: string[];
  possibleCauses: string[];
  alternativePredictions: Array<{ name: string; confidencePercent: number }>;
  immediateGuidance: string[];
  organicOptions: string[];
  chemicalOptions: string[];
  nutritionAdvisory: string[];
  preventionMeasures: string[];
  message?: string;
}

export interface NutrientAssessment {
  nutrient:
    | 'Nitrogen'
    | 'Phosphorus'
    | 'Potassium'
    | 'Calcium'
    | 'Magnesium'
    | 'Sulphur'
    | 'Zinc'
    | 'Iron'
    | 'Boron'
    | 'Manganese';
  nutrientTa: string;
  commonVisualCluesEn: string;
  commonVisualCluesTa: string;
  noteEn: string;
  noteTa: string;
}

export interface PestDetectionResult {
  status: 'idle' | 'unavailable' | 'error' | 'success';
  pestName?: string;
  scientificName?: string;
  confidencePercent?: number;
  affectedCrops: string[];
  commonDamage: string[];
  ipmGuidance: string[];
  biologicalControls: string[];
  verifiedProtectionOptions: string[];
  message?: string;
}

export interface SoilAssessmentInput {
  farmId?: string;
  fieldName: string;
  soilType: string;
  ph: string;
  ec: string;
  organicCarbon: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  micronutrients: string;
  unitSystem: 'kg_ha' | 'ppm';
  testDate: string;
  notes: string;
}

export interface CropSuitabilityInput {
  farmId?: string;
  district: string;
  soilType: string;
  season: 'kharif' | 'rabi' | 'summer' | 'perennial';
  landArea: string;
  areaUnit: 'acre' | 'hectare' | 'cent';
  irrigationAvailable: boolean;
  waterSource: string;
  ph: string;
  nutrientsSummary: string;
}

export type FertilizerGroup =
  | 'nitrogen'
  | 'phosphorus'
  | 'potassium'
  | 'compound_specialty'
  | 'secondary'
  | 'micronutrient'
  | 'organic_manure'
  | 'oil_cake'
  | 'green_manure'
  | 'biofertilizer';

export interface FertilizerCatalogueItem {
  id: string;
  kind: 'chemical' | 'organic';
  group: FertilizerGroup;
  nameEn: string;
  nameTa: string;
  nutrientComposition: string;
  npkRatio?: { n: number; p: number; k: number } | null;
  purposeEn: string;
  purposeTa: string;
  suitableConditionsEn: string;
  suitableConditionsTa: string;
  applicationMethodsEn: string;
  applicationMethodsTa: string;
  precautionsEn: string;
  precautionsTa: string;
  verificationStatus: 'verified_standard_grade' | 'variable_organic_composition';
  sourceNote: string;
  imageKey: string;
}

export interface FertilizerRecommendationInput {
  farmId?: string;
  cropName: string;
  variety: string;
  growthStage: string;
  landArea: string;
  areaUnit: 'acre' | 'hectare' | 'cent';
  hasSoilTest: boolean;
  soilN: string;
  soilP: string;
  soilK: string;
  previousApplications: string;
  irrigationMethod: string;
  expectedYield: string;
  budgetInr: string;
}

export interface DiseaseAdvisory {
  id: string;
  cropId: string;
  cropNameEn: string;
  cropNameTa: string;
  diseaseNameEn: string;
  diseaseNameTa: string;
  category: 'fungal' | 'bacterial' | 'viral' | 'physiological';
  symptomsEn: string[];
  symptomsTa: string[];
  precautionsEn: string[];
  precautionsTa: string[];
  culturalControlsEn: string[];
  culturalControlsTa: string[];
  biologicalOptionsEn: string[];
  biologicalOptionsTa: string[];
  chemicalGuidanceStatus: 'verified_pending_label_review';
  preventionEn: string[];
  preventionTa: string[];
  referenceSource: string;
}

export interface CropProtectionReference {
  id: string;
  category:
    | 'fungicides'
    | 'insecticides'
    | 'bactericides'
    | 'herbicides'
    | 'biological_controls'
    | 'cultural_controls';
  titleEn: string;
  titleTa: string;
  summaryEn: string;
  summaryTa: string;
  activeIngredient?: string;
  formulation?: string;
  approvedCrops: string[];
  targetPestsOrDiseases: string[];
  ppeGuidanceEn: string;
  ppeGuidanceTa: string;
  preHarvestIntervalNoteEn: string;
  preHarvestIntervalNoteTa: string;
  officialReference: string;
}

export type RecoveryStatus =
  | 'not_started'
  | 'under_treatment'
  | 'improving'
  | 'no_improvement'
  | 'worsening'
  | 'recovered';

export interface RecoveryObservation {
  id: string;
  observedAt: string;
  status: RecoveryStatus;
  notes: string;
  photoUri?: string | null;
}

export interface RecoveryPlan {
  id: string;
  farmId: string;
  farmName: string;
  cropName: string;
  diseaseName: string;
  initialObservationDate: string;
  lastFollowUpDate: string;
  status: RecoveryStatus;
  initialImageUri?: string | null;
  observations: RecoveryObservation[];
  isLocalDraft: true;
}

export interface CalculatorInput {
  [key: string]: string | number | boolean | undefined;
}

export interface CalculatorResult<T = Record<string, number | string | null>> {
  ok: boolean;
  error?: string;
  errorTa?: string;
  formulaEn?: string;
  formulaTa?: string;
  data?: T;
}

export interface GovernmentScheme {
  id: string;
  category: 'income_support' | 'crop_insurance' | 'credit' | 'irrigation_soil' | 'infrastructure' | 'tamil_nadu';
  nameEn: string;
  nameTa: string;
  departmentEn: string;
  departmentTa: string;
  overviewEn: string;
  overviewTa: string;
  benefitsEn: string;
  benefitsTa: string;
  eligibilityEn: string;
  eligibilityTa: string;
  documentsEn: string[];
  documentsTa: string[];
  applicationProcessEn: string;
  applicationProcessTa: string;
  officialUrl: string;
  lastVerifiedNote: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant' | 'system_notice';
  text: string;
  imageUri?: string | null;
  createdAt: string;
}

export type SavedAdvisoryCategory = 'disease' | 'fertilizer' | 'protection' | 'calculation' | 'scheme';

export interface SavedAdvisory {
  id: string;
  userId: string;
  category: SavedAdvisoryCategory;
  farmId?: string;
  cropId?: string;
  knowledgeVersion?: string;
  title: string;
  subtitle: string;
  summary: string;
  route?: string;
  savedAt: string;
}

export type DiseasePredictionStatus =
  | 'possible_disease'
  | 'no_obvious_disease'
  | 'inconclusive'
  | 'success'
  | 'healthy'
  | 'uncertain'
  | 'crop_mismatch'
  | 'unsupported_crop'
  | 'invalid_image'
  | 'model_unavailable'
  | 'service_unavailable'
  | 'error';

export interface DiseaseAdvisoryPayload {
  knowledgeStatus:
    | 'KNOWLEDGE_AVAILABLE'
    | 'KNOWLEDGE_UNAVAILABLE'
    | 'WITHHELD_UNSAFE_PREDICTION';
  diseaseInformation?: {
    diseaseId: string;
    canonicalName: string;
    tamilName?: string | null;
    diseaseType: string;
    causalOrganism: string;
  } | null;
  symptoms?: string | null;
  riskConditions?: string | null;
  prevention?: string | null;
  culturalManagement?: string | null;
  organicManagement?: string | null;
  chemicalManagement?: string | null;
  integratedManagement?: string | null;
  expertReferralConditions?: string | null;
  expertReferralRequired?: boolean;
  evidenceStatus?: string;
  sources?: Array<{ name: string; url: string; authority: string }>;
  warnings?: string[];
}

export interface DiseaseDiagnosisRecord {
  diagnosisId: string;
  requestId?: string | null;
  farmId: string;
  farmName?: string;
  cultivationId: string;
  cropId: string;
  cropName: string;
  cropStage?: string;
  hasImage: boolean;
  imageUrl?: string | null;
  affectedPlantPart?: string | null;
  symptomDescription?: string | null;
  predictedDisease?: string | null;
  canonicalDiseaseId?: string | null;
  detectionType?: string | null;
  modelId?: string | null;
  provider?: 'gemini' | 'local_fastapi' | 'mesabo_local_resnet50';
  modelName?: string | null;
  assessmentCertainty?: 'low' | 'medium' | 'high' | null;
  cachedResponse?: boolean;
  fallbackUsed?: boolean;
  bilingualAnalysis?: {
    status?: string;
    selectedCrop?: string;
    observedCrop?: string;
    cropMismatch?: boolean;
    diseaseName?: { en: string; ta: string };
    scientificName?: string | null;
    diseaseCategory?: string;
    assessmentCertainty?: 'low' | 'medium' | 'high';
    visibleSymptoms?: { en: string[]; ta: string[] };
    alternativeConditions?: Array<{ en: string; ta: string }>;
    visibleDamageExtent?: string;
    recommendedNextSteps?: { en: string[]; ta: string[] };
    additionalInformationRequired?: { en: string[]; ta: string[] };
    requiresExpertConfirmation?: boolean;
  } | null;
  primaryModelId?: string | null;
  fallbackModelIds?: string[];
  modelVersion?: string | null;
  rawModelScore?: number | null;
  originalModelScore?: number | null;
  topPredictions: Array<{
    classIndex: number;
    disease: string;
    rawScore: number;
  }>;
  cropSpecificCandidates?: Array<{
    classIndex: number;
    disease: string;
    rawScore: number;
  }>;
  cropMismatch?: boolean;
  selectedCrop?: string | null;
  rawPredictedCrop?: string | null;
  rawPredictedDisease?: string | null;
  candidateDisease?: string | null;
  recognitionMethod?: string | null;
  crossCropMappingApplied?: boolean;
  compatibilityRuleId?: string | null;
  compatibleDiseaseEvidence?: number | null;
  predictionMargin?: number | null;
  screeningStatus?: string | null;
  decisionReason?: string | null;
  compatibilityRegistryVersion?: string | null;
  uncertaintyReason?: string | null;
  modelAgreement?: string | null;
  predictionStatus: DiseasePredictionStatus;
  uncertaintyStatus?: string | null;
  validationStatus: string;
  expertReferralRequired: boolean;
  warnings: string[];
  advisory?: DiseaseAdvisoryPayload | null;
  symptomVerificationEligible?: boolean;
  symptomAssessment?: {
    assessmentStatus: 'symptom_assisted_possible_condition' | 'inconclusive' | 'unsupported_crop' | 'feature_disabled';
    decisionReason: string;
    supportedCandidates: Array<{
      diseaseId: string;
      canonicalNameEn: string;
      canonicalNameTa: string;
      pathogen?: string;
      matchCount: number;
      conflictCount: number;
    }>;
    matchingSymptoms: Array<{ symptomKey: string; labelEn: string; labelTa: string }>;
    conflictingSymptoms: Array<{ symptomKey: string; labelEn: string; labelTa: string }>;
    missingObservations: string[];
    alternativeExplanations: string[];
    sourceReferences: string[];
    ruleVersion?: string | null;
    assessedAt?: string;
  } | null;
  inferenceTimeMs?: number;
  createdAt: string;
}

export type PestIdentificationStatus =
  | 'possible_pest'
  | 'beneficial_insect'
  | 'non_pest'
  | 'possible_pest_damage'
  | 'inconclusive'
  | 'invalid_image';

export interface PestIdentificationRecord {
  pestRecordId: string;
  requestId?: string | null;
  farmId: string;
  farmName?: string;
  cultivationId?: string | null;
  cropId?: string | null;
  cropName?: string | null;
  cropStage?: string;
  assessmentMethod?: 'gemini' | 'symptom_based';
  canonicalPestId?: string | null;
  knowledgeBaseVersion?: string | null;
  cropCompatibility?: 'compatible' | 'incompatible' | 'unknown' | 'not_applicable';
  regionalStatus?: string | null;
  regionalNotice?: { en: string; ta: string } | null;
  localManagementEligible?: boolean;
  overview?: { en: string; ta: string } | null;
  possibleImpact?: { en: string; ta: string } | null;
  kbSymptoms?: { en: string[]; ta: string[] } | null;
  updatedV2Reference?: {
    version: string;
    overview?: { en: string; ta: string } | null;
    possibleImpact?: { en: string; ta: string } | null;
    regionalStatus?: string | null;
    regionalNotice?: { en: string; ta: string } | null;
  } | null;
  referenceOnly?: boolean;
  verifiedGuidanceAvailable?: boolean;
  hasImage: boolean;
  imageUrl?: string | null;
  affectedPlantPart?: string | null;
  damageType?: string | null;
  symptomNotes?: string | null;
  status: PestIdentificationStatus;
  pestName: { en: string; ta: string };
  scientificName?: string | null;
  organismCategory:
    | 'harmful_pest'
    | 'beneficial_insect'
    | 'pollinator'
    | 'natural_predator'
    | 'non_pest'
    | 'unknown';
  assessmentCertainty: 'low' | 'medium' | 'high';
  visibleCharacteristics: { en: string[]; ta: string[] };
  observedCropDamage: { en: string[]; ta: string[] };
  alternativeIdentifications: Array<{ en: string; ta: string }>;
  recommendedNextSteps: { en: string[]; ta: string[] };
  ipmGuidance?: {
    protectBeneficial?: boolean;
    guidanceEn?: string[];
    guidanceTa?: string[];
  } | null;
  managementGuidance?: PestManagementGuidance | null;
  sourceReferences?: PestSourceReference[];
  provider?: string;
  modelName?: string | null;
  cachedResponse?: boolean;
  requiresExpertConfirmation: boolean;
  createdAt: string;
}

export interface PestManagementGuidance {
  organic: {
    available: boolean;
    itemsEn: string[];
    itemsTa: string[];
    noteEn?: string;
    noteTa?: string;
  };
  chemical: {
    available: boolean;
    status?: string;
    messageEn: string;
    messageTa: string;
    safetyNoteEn?: string;
    safetyNoteTa?: string;
  };
  ipm: {
    available: boolean;
    itemsEn: string[];
    itemsTa: string[];
  };
}

export interface PestSourceReference {
  sourceId: string;
  publisher: string;
  url: string;
  scope?: string;
  reviewedDate?: string;
  localApplicability?: string | null;
}

export interface PestSupportedCrop {
  cropId: string;
  name: { en: string; ta: string };
  screeningCount: number;
  referenceOnlyCount: number;
}

export interface PestLibraryItem {
  entryType?: 'pest' | 'beneficial';
  id: string;
  cropId: string;
  cropName: { en: string; ta: string };
  name: { en: string; ta: string };
  scientificName: string;
  affectedParts: string[];
  overview?: { en: string; ta: string } | null;
  possibleImpact?: { en: string; ta: string } | null;
  symptoms: Array<{ en: string; ta: string }>;
  inspection: { en: string; ta: string };
  status: 'SOURCE_BACKED_SCREENING' | 'REFERENCE_ONLY_LOCAL_REVIEW' | 'BENEFICIAL_REFERENCE_ONLY';
  regionalStatus?: string | null;
  regionalNotice?: { en: string; ta: string } | null;
  localManagementEligible?: boolean;
  referenceOnly: boolean;
  managementGuidance: PestManagementGuidance;
  sourceReferences: PestSourceReference[];
}

export interface PestSymptomQuestion {
  id: string;
  question: { en: string; ta: string };
  options: Array<{ id: string; label: { en: string; ta: string } }>;
}
