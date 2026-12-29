import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FarmRecord, SelectedFarmLocation } from '../types/location';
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

export type EditFarmSectionKey =
  | 'farmLocation'
  | 'landDetails'
  | 'farmingPreferences'
  | 'waterResources'
  | 'cropPreferences'
  | 'livestockDetails';

export interface EditFarmEditableFields {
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

export interface EditFarmDraft {
  userId: string;
  farmId: string;
  originalFarm: FarmRecord;
  editable: EditFarmEditableFields;
  changedSections: EditFarmSectionKey[];
  expectedProfileVersion?: number;
  expectedUpdatedAt?: string;
  updatedAt: string;
}

export interface EditFieldConflict {
  key: string;
  section: EditFarmSectionKey;
  localSummary: string;
  serverSummary: string;
  localSectionValue: EditFarmEditableFields[EditFarmSectionKey];
  serverSectionValue: EditFarmEditableFields[EditFarmSectionKey];
}

const EDIT_DRAFT_PREFIX = '@krishiguard/edit_farm_draft:';

function getEditDraftKey(userId: string, farmId: string): string {
  return `${EDIT_DRAFT_PREFIX}${userId}:${farmId}`;
}

export function buildSelectedLocationFromFarm(
  farm: FarmRecord
): SelectedFarmLocation | null {
  const admin = farm.administrativeLocation;
  const hasCoords =
    typeof farm.latitude === 'number' &&
    Number.isFinite(farm.latitude) &&
    typeof farm.longitude === 'number' &&
    Number.isFinite(farm.longitude);
  const hasDistrict = Boolean(farm.district || admin?.districtName);

  if (!hasCoords && !hasDistrict) return null;

  const displayParts = [
    farm.village || admin?.villageName || admin?.unlistedLocality,
    farm.taluk || admin?.talukName,
    farm.district || admin?.districtName,
  ].filter(Boolean);

  return {
    source: farm.locationMetadata?.source || 'manual_lgd',
    precision: farm.locationMetadata?.precision || (hasCoords ? 'point' : 'village'),
    coordinates: hasCoords
      ? { latitude: farm.latitude!, longitude: farm.longitude! }
      : null,
    accuracyMeters: farm.locationMetadata?.accuracyMeters ?? null,
    confirmedByFarmer: Boolean(farm.locationMetadata?.confirmedByFarmer),
    capturedAt: farm.locationMetadata?.capturedAt || new Date().toISOString(),
    administrative:
      admin ||
      (hasDistrict
        ? {
            stateCode: '33',
            stateName: 'Tamil Nadu',
            districtCode: '',
            districtName: farm.district || '',
            talukName: farm.taluk || null,
            villageName: farm.village || null,
          }
        : null),
    displayLabel:
      displayParts.length > 0
        ? displayParts.join(', ')
        : hasCoords
        ? `${farm.latitude!.toFixed(5)}, ${farm.longitude!.toFixed(5)}`
        : '',
  };
}

export function createEditFarmDraftFromFarm(
  userId: string,
  farm: FarmRecord
): EditFarmDraft {
  return {
    userId,
    farmId: farm.farmId,
    originalFarm: farm,
    expectedProfileVersion: farm.profileVersion ?? 1,
    expectedUpdatedAt: farm.updatedAt,
    updatedAt: new Date().toISOString(),
    changedSections: [],
    editable: {
      farmLocation: {
        farmName: farm.name || '',
        selectedLocation: buildSelectedLocationFromFarm(farm),
      },
      landDetails: {
        areaInput:
          typeof farm.area === 'number' && Number.isFinite(farm.area)
            ? String(farm.area)
            : '',
        areaUnit: farm.areaUnit || 'acres',
        ownership: farm.landOwnership ?? null,
      },
      farmingPreferences: {
        farmingMethod: farm.farmingPreferences?.farmingMethod ?? null,
        cultivationPatterns: farm.farmingPreferences?.cultivationPatterns ?? [],
      },
      waterResources: {
        waterSources: farm.waterResources?.waterSources ?? [],
        otherSourceDescription: farm.waterResources?.otherSourceDescription ?? '',
        irrigationMethods: farm.waterResources?.irrigationMethods ?? [],
        waterAvailability: farm.waterResources?.waterAvailability ?? null,
      },
      cropPreferences: {
        farmingIntent: farm.cropPreferences?.farmingIntent ?? null,
        preferredCropIds: farm.cropPreferences?.preferredCropIds ?? [],
        needsCropSuggestions: Boolean(farm.cropPreferences?.needsCropSuggestions),
      },
      livestockDetails: {
        ownershipStatus: farm.livestockDetails?.ownershipStatus ?? null,
        selectedTypes: (farm.livestockDetails?.selectedTypes ?? []) as LivestockTypeId[],
        counts: (farm.livestockDetails?.counts ?? {}) as Partial<
          Record<LivestockTypeId, number | null>
        >,
      },
    },
  };
}

export async function loadEditFarmDraft(
  userId: string,
  farmId: string
): Promise<EditFarmDraft | null> {
  if (!userId || !farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(getEditDraftKey(userId, farmId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EditFarmDraft;
    if (!parsed || parsed.userId !== userId || parsed.farmId !== farmId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveEditFarmDraft(draft: EditFarmDraft): Promise<void> {
  if (!draft?.userId || !draft?.farmId) return;
  try {
    const next: EditFarmDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(
      getEditDraftKey(draft.userId, draft.farmId),
      JSON.stringify(next)
    );
  } catch {
    // Non-fatal storage error
  }
}

export async function clearEditFarmDraft(
  userId: string,
  farmId: string
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    await AsyncStorage.removeItem(getEditDraftKey(userId, farmId));
  } catch {
    // Non-fatal storage cleanup
  }
}

function sortStrArr(arr: readonly string[]): string[] {
  return [...arr].map((s) => String(s)).sort();
}

export function computeGenuineChangedSections(
  userId: string,
  originalFarm: FarmRecord,
  editable: EditFarmEditableFields
): EditFarmSectionKey[] {
  const baseline = createEditFarmDraftFromFarm(userId, originalFarm).editable;
  const changed: EditFarmSectionKey[] = [];

  // 1. farmLocation
  const locA = baseline.farmLocation;
  const locB = editable.farmLocation;
  const locChanged =
    locA.farmName.trim() !== locB.farmName.trim() ||
    (locA.selectedLocation?.displayLabel || '') !==
      (locB.selectedLocation?.displayLabel || '') ||
    (locA.selectedLocation?.coordinates?.latitude ?? null) !==
      (locB.selectedLocation?.coordinates?.latitude ?? null) ||
    (locA.selectedLocation?.coordinates?.longitude ?? null) !==
      (locB.selectedLocation?.coordinates?.longitude ?? null);
  if (locChanged) changed.push('farmLocation');

  // 2. landDetails
  const ldA = baseline.landDetails;
  const ldB = editable.landDetails;
  if (
    ldA.areaInput.trim() !== ldB.areaInput.trim() ||
    ldA.areaUnit !== ldB.areaUnit ||
    (ldA.ownership ?? null) !== (ldB.ownership ?? null)
  ) {
    changed.push('landDetails');
  }

  // 3. farmingPreferences
  const fpA = baseline.farmingPreferences;
  const fpB = editable.farmingPreferences;
  if (
    (fpA.farmingMethod ?? null) !== (fpB.farmingMethod ?? null) ||
    JSON.stringify(sortStrArr(fpA.cultivationPatterns)) !==
      JSON.stringify(sortStrArr(fpB.cultivationPatterns))
  ) {
    changed.push('farmingPreferences');
  }

  // 4. waterResources
  const wrA = baseline.waterResources;
  const wrB = editable.waterResources;
  if (
    JSON.stringify(sortStrArr(wrA.waterSources)) !==
      JSON.stringify(sortStrArr(wrB.waterSources)) ||
    wrA.otherSourceDescription.trim() !== wrB.otherSourceDescription.trim() ||
    JSON.stringify(sortStrArr(wrA.irrigationMethods)) !==
      JSON.stringify(sortStrArr(wrB.irrigationMethods)) ||
    (wrA.waterAvailability ?? null) !== (wrB.waterAvailability ?? null)
  ) {
    changed.push('waterResources');
  }

  // 5. cropPreferences
  const cpA = baseline.cropPreferences;
  const cpB = editable.cropPreferences;
  if (
    (cpA.farmingIntent ?? null) !== (cpB.farmingIntent ?? null) ||
    JSON.stringify(sortStrArr(cpA.preferredCropIds)) !==
      JSON.stringify(sortStrArr(cpB.preferredCropIds)) ||
    Boolean(cpA.needsCropSuggestions) !== Boolean(cpB.needsCropSuggestions)
  ) {
    changed.push('cropPreferences');
  }

  // 6. livestockDetails
  const lsA = baseline.livestockDetails;
  const lsB = editable.livestockDetails;
  if (
    (lsA.ownershipStatus ?? null) !== (lsB.ownershipStatus ?? null) ||
    JSON.stringify(sortStrArr(lsA.selectedTypes)) !==
      JSON.stringify(sortStrArr(lsB.selectedTypes)) ||
    JSON.stringify(lsA.counts ?? {}) !== JSON.stringify(lsB.counts ?? {})
  ) {
    changed.push('livestockDetails');
  }

  return changed;
}

function summarizeSectionForConflict(
  section: EditFarmSectionKey,
  editable: EditFarmEditableFields
): string {
  switch (section) {
    case 'farmLocation':
      return `${editable.farmLocation.farmName || '—'} · ${
        editable.farmLocation.selectedLocation?.displayLabel || '—'
      }`;
    case 'landDetails':
      return `${editable.landDetails.areaInput || '—'} ${editable.landDetails.areaUnit} · ${
        editable.landDetails.ownership?.replace(/_/g, ' ') || '—'
      }`;
    case 'farmingPreferences':
      return `${
        editable.farmingPreferences.farmingMethod?.replace(/_/g, ' ') || '—'
      } · ${
        editable.farmingPreferences.cultivationPatterns
          .map((p) => p.replace(/_/g, ' '))
          .join(', ') || '—'
      }`;
    case 'waterResources':
      return `${
        editable.waterResources.waterSources
          .map((w) => w.replace(/_/g, ' '))
          .join(', ') || '—'
      } · ${
        editable.waterResources.irrigationMethods
          .map((m) => m.replace(/_/g, ' '))
          .join(', ') || '—'
      }`;
    case 'cropPreferences':
      return `${
        editable.cropPreferences.preferredCropIds.join(', ') ||
        (editable.cropPreferences.needsCropSuggestions ? 'Suggestions requested' : '—')
      }`;
    case 'livestockDetails':
      return `${
        editable.livestockDetails.ownershipStatus?.replace(/_/g, ' ') || '—'
      } · ${editable.livestockDetails.selectedTypes.join(', ') || '—'}`;
  }
}

function sectionsEqual(
  section: EditFarmSectionKey,
  a: EditFarmEditableFields,
  b: EditFarmEditableFields
): boolean {
  switch (section) {
    case 'farmLocation':
      return (
        a.farmLocation.farmName.trim() === b.farmLocation.farmName.trim() &&
        (a.farmLocation.selectedLocation?.displayLabel || '') ===
          (b.farmLocation.selectedLocation?.displayLabel || '') &&
        (a.farmLocation.selectedLocation?.coordinates?.latitude ?? null) ===
          (b.farmLocation.selectedLocation?.coordinates?.latitude ?? null) &&
        (a.farmLocation.selectedLocation?.coordinates?.longitude ?? null) ===
          (b.farmLocation.selectedLocation?.coordinates?.longitude ?? null)
      );
    case 'landDetails':
      return (
        a.landDetails.areaInput.trim() === b.landDetails.areaInput.trim() &&
        a.landDetails.areaUnit === b.landDetails.areaUnit &&
        (a.landDetails.ownership ?? null) === (b.landDetails.ownership ?? null)
      );
    case 'farmingPreferences':
      return (
        (a.farmingPreferences.farmingMethod ?? null) ===
          (b.farmingPreferences.farmingMethod ?? null) &&
        JSON.stringify(sortStrArr(a.farmingPreferences.cultivationPatterns)) ===
          JSON.stringify(sortStrArr(b.farmingPreferences.cultivationPatterns))
      );
    case 'waterResources':
      return (
        JSON.stringify(sortStrArr(a.waterResources.waterSources)) ===
          JSON.stringify(sortStrArr(b.waterResources.waterSources)) &&
        a.waterResources.otherSourceDescription.trim() ===
          b.waterResources.otherSourceDescription.trim() &&
        JSON.stringify(sortStrArr(a.waterResources.irrigationMethods)) ===
          JSON.stringify(sortStrArr(b.waterResources.irrigationMethods)) &&
        (a.waterResources.waterAvailability ?? null) ===
          (b.waterResources.waterAvailability ?? null)
      );
    case 'cropPreferences':
      return (
        (a.cropPreferences.farmingIntent ?? null) ===
          (b.cropPreferences.farmingIntent ?? null) &&
        JSON.stringify(sortStrArr(a.cropPreferences.preferredCropIds)) ===
          JSON.stringify(sortStrArr(b.cropPreferences.preferredCropIds)) &&
        Boolean(a.cropPreferences.needsCropSuggestions) ===
          Boolean(b.cropPreferences.needsCropSuggestions)
      );
    case 'livestockDetails':
      return (
        (a.livestockDetails.ownershipStatus ?? null) ===
          (b.livestockDetails.ownershipStatus ?? null) &&
        JSON.stringify(sortStrArr(a.livestockDetails.selectedTypes)) ===
          JSON.stringify(sortStrArr(b.livestockDetails.selectedTypes)) &&
        JSON.stringify(a.livestockDetails.counts ?? {}) ===
          JSON.stringify(b.livestockDetails.counts ?? {})
      );
  }
}

export function reconcileEditFarmDraft(
  userId: string,
  baseFarm: FarmRecord,
  localEditable: EditFarmEditableFields,
  serverFarm: FarmRecord
): {
  mergedDraft: EditFarmDraft;
  conflicts: EditFieldConflict[];
  autoMergedCount: number;
} {
  const baseEditable = createEditFarmDraftFromFarm(userId, baseFarm).editable;
  const serverEditable = createEditFarmDraftFromFarm(userId, serverFarm).editable;
  const mergedEditable: EditFarmEditableFields = {
    farmLocation: localEditable.farmLocation,
    landDetails: localEditable.landDetails,
    farmingPreferences: localEditable.farmingPreferences,
    waterResources: localEditable.waterResources,
    cropPreferences: localEditable.cropPreferences,
    livestockDetails: localEditable.livestockDetails,
  };

  const allSections: EditFarmSectionKey[] = [
    'farmLocation',
    'landDetails',
    'farmingPreferences',
    'waterResources',
    'cropPreferences',
    'livestockDetails',
  ];

  const conflicts: EditFieldConflict[] = [];
  let autoMergedCount = 0;

  for (const sec of allSections) {
    const localChanged = !sectionsEqual(sec, { ...baseEditable, [sec]: localEditable[sec] }, baseEditable);
    const serverChanged = !sectionsEqual(sec, { ...baseEditable, [sec]: serverEditable[sec] }, baseEditable);

    if (!localChanged && serverChanged) {
      (mergedEditable as any)[sec] = serverEditable[sec];
      autoMergedCount += 1;
    } else if (localChanged && !serverChanged) {
      (mergedEditable as any)[sec] = localEditable[sec];
    } else if (localChanged && serverChanged) {
      const bothSame = sectionsEqual(
        sec,
        { ...baseEditable, [sec]: localEditable[sec] },
        { ...baseEditable, [sec]: serverEditable[sec] }
      );
      if (bothSame) {
        (mergedEditable as any)[sec] = serverEditable[sec];
      } else {
        (mergedEditable as any)[sec] = localEditable[sec];
        conflicts.push({
          key: sec,
          section: sec,
          localSummary: summarizeSectionForConflict(sec, localEditable),
          serverSummary: summarizeSectionForConflict(sec, serverEditable),
          localSectionValue: localEditable[sec],
          serverSectionValue: serverEditable[sec],
        });
      }
    } else {
      (mergedEditable as any)[sec] = serverEditable[sec];
    }
  }

  const changedSections = computeGenuineChangedSections(
    userId,
    serverFarm,
    mergedEditable
  );

  const mergedDraft: EditFarmDraft = {
    userId,
    farmId: serverFarm.farmId,
    originalFarm: serverFarm,
    editable: mergedEditable,
    changedSections,
    expectedProfileVersion: serverFarm.profileVersion ?? 1,
    expectedUpdatedAt: serverFarm.updatedAt,
    updatedAt: new Date().toISOString(),
  };

  return { mergedDraft, conflicts, autoMergedCount };
}
