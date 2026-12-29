/**
 * Geospatial, administrative (Tamil Nadu LGD), and multi-farm location types.
 */

export type LocationSource = 'gps' | 'map_pin' | 'manual_lgd';

export type LocationPrecision = 'point' | 'village' | 'unknown';

export type LocationVerificationStatus =
  | 'gps_confirmed'
  | 'map_selected'
  | 'administrative_only'
  | 'unverified';

export interface DistrictRecord {
  code: string;
  name: string;
  nameTa: string | null;
  version?: string;
}

export interface TalukRecord {
  code: string;
  districtCode: string;
  name: string;
  nameTa: string | null;
  version?: string;
}

export interface VillageRecord {
  code: string;
  districtCode: string;
  talukCode: string;
  name: string;
  nameTa: string | null;
  status?: string;
  version?: string;
}

export interface AdministrativeLocation {
  stateCode: '33';
  stateName: 'Tamil Nadu';
  districtCode: string;
  districtName: string;
  districtNameTa?: string | null;
  talukCode?: string | null;
  talukName?: string | null;
  talukNameTa?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
  villageNameTa?: string | null;
  unlistedLocality?: string | null;
}

export interface FarmCoordinates {
  latitude: number;
  longitude: number;
}

export interface LocationMetadata {
  source: LocationSource;
  precision: LocationPrecision;
  accuracyMeters: number | null;
  confirmedByFarmer: boolean;
  capturedAt: string;
  datasetVersion?: string;
  verificationStatus?: LocationVerificationStatus;
}

export interface SelectedFarmLocation {
  source: LocationSource;
  precision: LocationPrecision;
  coordinates: FarmCoordinates | null;
  accuracyMeters: number | null;
  confirmedByFarmer: boolean;
  capturedAt: string;
  administrative: AdministrativeLocation | null;
  displayLabel: string;
  secondaryLabel?: string;
}

export interface FarmRecord {
  farmId: string;
  name: string;
  isDefaultName?: boolean;
  state: string;
  district?: string | null;
  taluk?: string | null;
  village?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  elevationMeters?: number | null;
  area?: number | null;
  areaUnit?: 'acres' | 'hectares' | 'cents';
  standardizedAreaAcres?: number | null;
  landOwnership?: 'own_land' | 'leased_land' | 'own_and_leased' | 'planning_to_farm' | null;
  farmingPreferences?: {
    farmingMethod?: 'organic' | 'natural' | 'conventional' | 'integrated' | 'undecided' | null;
    cultivationPatterns?: Array<
      'single_crop' | 'multiple_crop_plots' | 'intercropping' | 'mixed_cropping' | 'undecided'
    >;
  } | null;
  waterResources?: {
    waterSources?: Array<
      'open_well' | 'borewell' | 'canal' | 'rainfed' | 'lake_tank' | 'other' | 'not_sure'
    >;
    otherSourceDescription?: string;
    irrigationMethods?: Array<'drip' | 'sprinkler' | 'surface' | 'rain_dependent' | 'not_sure'>;
    waterAvailability?: 'year_round' | 'seasonal' | 'limited' | 'unknown' | null;
  } | null;
  cropPreferences?: {
    farmingIntent?: 'currently_growing' | 'planning_to_grow' | 'land_empty' | null;
    preferredCropIds?: string[];
    needsCropSuggestions?: boolean;
  } | null;
  livestockDetails?: {
    ownershipStatus?: 'currently_raising' | 'planning_to_raise' | 'no_livestock' | null;
    selectedTypes?: string[];
    counts?: Record<string, number | null>;
  } | null;
  profileVersion?: number;
  cultivationStatus?: 'active' | 'fallow' | 'archived';
  coverImage?: string | null;
  archivedAt?: string | null;
  administrativeLocation?: AdministrativeLocation | null;
  locationMetadata?: LocationMetadata | null;
  createdAt?: string;
  updatedAt?: string;
}
