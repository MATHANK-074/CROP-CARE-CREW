import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SelectedFarmLocation } from '../types/location';
import type { LandAreaUnit } from './location/landAreaService';
import type {
  CultivationPatternId,
  FarmingIntentId,
  FarmingMethodId,
  IrrigationMethodId,
  LandOwnershipId,
  LivestockOwnershipStatus,
  LivestockTypeId,
  WaterAvailabilityId,
  WaterSourceId,
} from '../types/onboarding';

export type AddFarmStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface AddFarmDraft {
  draftId: string;
  userId: string;
  currentStep: AddFarmStepNumber;
  idempotencyKey: string;
  updatedAt: string;
  completedSteps: AddFarmStepNumber[];
  skippedSteps: AddFarmStepNumber[];
  farmLocation: {
    farmName: string;
    selectedLocation: SelectedFarmLocation | null;
  };
  landDetails: {
    areaInput: string;
    areaUnit: LandAreaUnit;
    ownership: LandOwnershipId | null;
  };
  farmingPreferences: {
    farmingMethod: FarmingMethodId | null;
    cultivationPatterns: CultivationPatternId[];
  };
  waterResources: {
    waterSources: WaterSourceId[];
    otherSourceDescription: string;
    irrigationMethods: IrrigationMethodId[];
    waterAvailability: WaterAvailabilityId | null;
  };
  cropPreferences: {
    farmingIntent: FarmingIntentId | null;
    preferredCropIds: string[];
    needsCropSuggestions: boolean;
  };
  livestockDetails: {
    ownershipStatus: LivestockOwnershipStatus | null;
    selectedTypes: LivestockTypeId[];
    counts: Partial<Record<LivestockTypeId, number | null>>;
  };
}

const ACTIVE_ID_PREFIX = '@krishiguard/add_farm_active_id:';
const DRAFT_PREFIX = '@krishiguard/add_farm_draft:';

function getDraftKey(userId: string, draftId: string): string {
  return `${DRAFT_PREFIX}${userId}:${draftId}`;
}

function getActivePointerKey(userId: string): string {
  return `${ACTIVE_ID_PREFIX}${userId}`;
}

export function createInitialAddFarmDraft(userId: string): AddFarmDraft {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const draftId = `draft-${Date.now()}-${randomSuffix}`;
  return {
    draftId,
    userId,
    currentStep: 1,
    idempotencyKey: `addfarm-${userId}-${Date.now()}-${randomSuffix}`,
    updatedAt: new Date().toISOString(),
    completedSteps: [],
    skippedSteps: [],
    farmLocation: {
      farmName: '',
      selectedLocation: null,
    },
    landDetails: {
      areaInput: '',
      areaUnit: 'acres',
      ownership: null,
    },
    farmingPreferences: {
      farmingMethod: null,
      cultivationPatterns: [],
    },
    waterResources: {
      waterSources: [],
      otherSourceDescription: '',
      irrigationMethods: [],
      waterAvailability: null,
    },
    cropPreferences: {
      farmingIntent: null,
      preferredCropIds: [],
      needsCropSuggestions: false,
    },
    livestockDetails: {
      ownershipStatus: null,
      selectedTypes: [],
      counts: {},
    },
  };
}

export async function loadActiveAddFarmDraft(
  userId: string
): Promise<AddFarmDraft | null> {
  if (!userId) return null;
  try {
    const activeDraftId = await AsyncStorage.getItem(getActivePointerKey(userId));
    if (!activeDraftId) return null;
    const raw = await AsyncStorage.getItem(getDraftKey(userId, activeDraftId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AddFarmDraft;
    if (!parsed || parsed.userId !== userId || !parsed.draftId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveAddFarmDraft(draft: AddFarmDraft): Promise<void> {
  if (!draft?.userId || !draft?.draftId) return;
  try {
    const next: AddFarmDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(
      getDraftKey(draft.userId, draft.draftId),
      JSON.stringify(next)
    );
    await AsyncStorage.setItem(getActivePointerKey(draft.userId), draft.draftId);
  } catch {
    // Non-fatal local storage write failure
  }
}

export async function clearAddFarmDraft(
  userId: string,
  draftId?: string | null
): Promise<void> {
  if (!userId) return;
  try {
    const targetId =
      draftId || (await AsyncStorage.getItem(getActivePointerKey(userId)));
    if (targetId) {
      await AsyncStorage.removeItem(getDraftKey(userId, targetId));
    }
    await AsyncStorage.removeItem(getActivePointerKey(userId));
  } catch {
    // Non-fatal local storage cleanup failure
  }
}
