import type { SelectedFarmLocation } from './location';
import type { LandAreaUnit } from '../services/location/landAreaService';

export type LandOwnershipId =
  | 'own_land'
  | 'leased_land'
  | 'own_and_leased'
  | 'planning_to_farm';

export const LAND_OWNERSHIP_IDS: readonly LandOwnershipId[] = [
  'own_land',
  'leased_land',
  'own_and_leased',
  'planning_to_farm',
] as const;

export function isValidLandOwnershipId(value: unknown): value is LandOwnershipId {
  return (
    typeof value === 'string' &&
    (LAND_OWNERSHIP_IDS as readonly string[]).includes(value)
  );
}

export interface LandDetailsDraft {
  farmId?: string | null;
  areaInput: string;
  areaUnit: LandAreaUnit;
  ownership: LandOwnershipId | null;
}

export type FarmingMethodId =
  | 'organic'
  | 'natural'
  | 'conventional'
  | 'integrated'
  | 'undecided';

export type CultivationPatternId =
  | 'single_crop'
  | 'multiple_crop_plots'
  | 'intercropping'
  | 'mixed_cropping'
  | 'undecided';

export interface FarmingPreferencesDraft {
  farmId?: string | null;
  farmingMethod: FarmingMethodId | null;
  cultivationPatterns: CultivationPatternId[];
}

export function toggleCultivationPatternSelection(
  current: readonly CultivationPatternId[],
  tapped: CultivationPatternId
): CultivationPatternId[] {
  return toggleExclusiveMultiSelection(current, tapped, 'undecided');
}

export type WaterSourceId =
  | 'open_well'
  | 'borewell'
  | 'canal'
  | 'rainfed'
  | 'lake_tank'
  | 'other'
  | 'not_sure';

export type IrrigationMethodId =
  | 'drip'
  | 'sprinkler'
  | 'surface'
  | 'rain_dependent'
  | 'not_sure';

export type WaterAvailabilityId = 'year_round' | 'seasonal' | 'limited' | 'unknown';

export interface WaterResourcesDraft {
  farmId?: string | null;
  waterSources: WaterSourceId[];
  otherSourceDescription: string;
  irrigationMethods: IrrigationMethodId[];
  waterAvailability: WaterAvailabilityId | null;
}

export type FarmingIntentId = 'currently_growing' | 'planning_to_grow' | 'land_empty';

export interface CropPreferencesDraft {
  farmId?: string | null;
  farmingIntent: FarmingIntentId | null;
  preferredCropIds: string[];
  needsCropSuggestions: boolean;
}

export function toggleExclusiveMultiSelection<T extends string>(
  current: readonly T[],
  tapped: T,
  exclusiveValue: T
): T[] {
  if (tapped === exclusiveValue) {
    return current.includes(exclusiveValue) ? [] : [exclusiveValue];
  }
  const withoutExclusive = current.filter((item) => item !== exclusiveValue);
  if (withoutExclusive.includes(tapped)) {
    return withoutExclusive.filter((item) => item !== tapped);
  }
  return [...withoutExclusive, tapped];
}

export type OnboardingStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const TOTAL_ONBOARDING_STEPS = 8;

export type OnboardingDraftStatus = 'idle' | 'local_draft' | 'saving' | 'saved' | 'error';

export type FarmingExperienceId =
  | 'new_to_farming'
  | 'less_than_5_years'
  | 'five_to_ten_years'
  | 'more_than_ten_years';

export const FARMING_EXPERIENCE_IDS: readonly FarmingExperienceId[] = [
  'new_to_farming',
  'less_than_5_years',
  'five_to_ten_years',
  'more_than_ten_years',
] as const;

export function isValidFarmingExperienceId(value: unknown): value is FarmingExperienceId {
  return (
    typeof value === 'string' &&
    (FARMING_EXPERIENCE_IDS as readonly string[]).includes(value)
  );
}

export interface PersonalDetailsDraft {
  fullName: string;
  preferredName: string;
  profilePhotoUri: string;
}

export interface FarmLocationDraft {
  farmId?: string | null;
  farmName: string;
  selectedLocation: SelectedFarmLocation | null;
  idempotencyKey?: string;
}

/**
 * Modular 8-stage farmer onboarding draft state.
 * Separates farmer identity (Stage 1) from future farm-specific data (Stages 2–8),
 * preparing the structure for multi-farm support without implementing it now.
 * Never store plaintext passwords, OAuth tokens, or sensitive IDs here.
 */
export type LivestockOwnershipStatus = 'currently_raising' | 'planning_to_raise' | 'no_livestock';

export type LivestockTypeId = 'cow' | 'buffalo' | 'goat' | 'sheep' | 'poultry' | 'duck';

export interface LivestockDetailsDraft {
  farmId?: string | null;
  ownershipStatus: LivestockOwnershipStatus | null;
  selectedTypes: LivestockTypeId[];
  counts: Partial<Record<LivestockTypeId, number | null>>;
}

export interface OnboardingDraft {
  userId: string;
  currentStep: OnboardingStepNumber;
  completedSteps: OnboardingStepNumber[];
  skippedSteps?: OnboardingStepNumber[];
  activeFarmId?: string | null;
  personalDetails: PersonalDetailsDraft;
  farmingExperience: FarmingExperienceId | null;
  farmLocation: FarmLocationDraft | null;
  landDetails: LandDetailsDraft | null;
  farmingPreferences: FarmingPreferencesDraft | null;
  waterResources: WaterResourcesDraft | null;
  cropPreferences: CropPreferencesDraft | null;
  livestockDetails: LivestockDetailsDraft | null;
  draftStatus: OnboardingDraftStatus;
  lastSavedAt: number | null;
  serverSyncedAt: number | null;
}

export function createInitialOnboardingDraft(
  userId: string,
  initialFullName = '',
  initialPhotoUri = ''
): OnboardingDraft {
  return {
    userId,
    currentStep: 1,
    completedSteps: [],
    skippedSteps: [],
    activeFarmId: null,
    personalDetails: {
      fullName: initialFullName,
      preferredName: '',
      profilePhotoUri: initialPhotoUri,
    },
    farmingExperience: null,
    farmLocation: null,
    landDetails: null,
    farmingPreferences: null,
    waterResources: null,
    cropPreferences: null,
    livestockDetails: null,
    draftStatus: 'idle',
    lastSavedAt: null,
    serverSyncedAt: null,
  };
}
