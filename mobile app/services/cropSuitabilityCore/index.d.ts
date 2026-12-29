    export const KNOWLEDGE_BASE_VERSION: string;
export const SCORING_CONFIG_VERSION: string;

export function getAllCrops(kb?: unknown): Array<{
  crop_id: string;
  name: { en: string; ta: string };
  scientific_name: string;
}>;

export function validateKnowledgeBase(kb?: unknown): {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: { cropCount: number; sourceCount: number };
};

export function evaluateCropSuitability(params: {
  farm: Record<string, unknown> | null;
  soilContext: Record<string, unknown> | null;
  weatherContext?: { tempC?: number | null; fetchedAt?: string | null } | null;
  sowingMonth?: number | null;
  waterAvailability?: 'LOW' | 'MEDIUM' | 'HIGH';
  overrides?: Record<string, unknown>;
  selectedCropId?: string | null;
  knowledgeBaseOverride?: unknown;
  scoringConfigOverride?: unknown;
}): {
  status: string;
  zone: string | null;
  district: string | null;
  districtConflict: boolean;
  seasonMonthConflict: boolean;
  knowledgeBaseVersion: string;
  scoringConfigVersion: string;
  regionalCoverage: {
    supported: boolean;
    zone: string | null;
    district: string | null;
    availableCropCount: number;
    message?: string;
  };
  missingInformation: string[];
  warnings: string[];
  evaluatedFactors: string[];
  unsupportedFactors: string[];
  provenance: Record<string, string>;
  dataSources: string[];
  heuristicWeightsNote: string;
  allEvaluations: Array<Record<string, unknown>>;
  recommendations: Array<Record<string, unknown>>;
};
