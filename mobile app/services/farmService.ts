import { apiRequest } from './api/client';
import type { AuthErrorCode, AuthResult, AuthSession } from '../types';
import type { FarmRecord, SelectedFarmLocation } from '../types/location';
import { getDatasetVersion, mapLgdDistrictToFarmEnum } from './location/locationDataService';

function mapFarmErrorCode(status: number, errorKind?: string): AuthErrorCode {
  if (errorKind === 'timeout') return 'timeout';
  if (errorKind === 'network') return 'network_error';
  if (status === 401) return 'session_expired';
  if (status >= 500) return 'server_error';
  return 'unknown';
}

export function generateDefaultFarmName(existingFarms: FarmRecord[]): string {
  const existingNames = new Set(
    existingFarms.map((f) => f.name.trim().toLowerCase())
  );
  let counter = existingFarms.length + 1;
  while (existingNames.has(`farm ${counter}`)) {
    counter += 1;
  }
  return `Farm ${counter}`;
}

export function buildFarmPayload(
  farmName: string,
  isDefaultName: boolean,
  selected: SelectedFarmLocation,
  idempotencyKey?: string
) {
  const admin = selected.administrative;
  const district = admin?.districtName
    ? mapLgdDistrictToFarmEnum(admin.districtName)
    : null;

  return {
    name: farmName.trim(),
    isDefaultName,
    district,
    taluk: admin?.talukName || '',
    village: admin?.villageName || admin?.unlistedLocality || '',
    latitude: selected.coordinates ? selected.coordinates.latitude : null,
    longitude: selected.coordinates ? selected.coordinates.longitude : null,
    administrativeLocation: admin
      ? {
          stateCode: admin.stateCode,
          stateName: admin.stateName,
          districtCode: admin.districtCode,
          districtName: admin.districtName,
          talukCode: admin.talukCode || null,
          talukName: admin.talukName || null,
          villageCode: admin.villageCode || null,
          villageName: admin.villageName || null,
          unlistedLocality: admin.unlistedLocality || null,
        }
      : undefined,
    locationMetadata: {
      source: selected.source,
      precision: selected.precision,
      accuracyMeters: selected.accuracyMeters,
      confirmedByFarmer: selected.confirmedByFarmer,
      capturedAt: selected.capturedAt,
      datasetVersion: getDatasetVersion(),
      verificationStatus:
        selected.source === 'gps' && selected.confirmedByFarmer
          ? 'gps_confirmed'
          : selected.source === 'map_pin'
          ? 'map_selected'
          : 'administrative_only',
    },
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };
}

export async function listUserFarms(
  session: AuthSession
): Promise<AuthResult<FarmRecord[]>> {
  const res = await apiRequest<{ success?: boolean; farms?: FarmRecord[] }>('/api/farms', {
    method: 'GET',
    token: session.token,
  });

  if (!res.ok) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data?.farms || [] };
}

export async function saveFarmLocation(
  session: AuthSession,
  params: {
    existingFarmId?: string | null;
    farmName: string;
    isDefaultName: boolean;
    selectedLocation: SelectedFarmLocation;
    idempotencyKey?: string;
  }
): Promise<AuthResult<FarmRecord>> {
  const payload = buildFarmPayload(
    params.farmName,
    params.isDefaultName,
    params.selectedLocation,
    params.idempotencyKey
  );

  const path = params.existingFarmId
    ? `/api/farms/${encodeURIComponent(params.existingFarmId)}`
    : '/api/farms';
  const method = params.existingFarmId ? 'PUT' : 'POST';

  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(path, {
    method,
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

export async function getUserFarmById(
  session: AuthSession,
  farmId: string
): Promise<AuthResult<FarmRecord>> {
  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}`,
    { method: 'GET', token: session.token }
  );

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

/**
 * Reusable farm creation helper for both onboarding and future
 * My Farm -> Add Another Farm workflows.
 */
export async function createAdditionalFarm(
  session: AuthSession,
  params: {
    farmName?: string;
    selectedLocation: SelectedFarmLocation;
    idempotencyKey?: string;
    area?: number | null;
    areaUnit?: 'acres' | 'hectares' | 'cents';
    standardizedAreaAcres?: number | null;
    landOwnership?: 'own_land' | 'leased_land' | 'own_and_leased' | 'planning_to_farm' | null;
    farmingPreferences?: {
      farmingMethod: 'organic' | 'natural' | 'conventional' | 'integrated' | 'undecided' | null;
      cultivationPatterns: Array<
        'single_crop' | 'multiple_crop_plots' | 'intercropping' | 'mixed_cropping' | 'undecided'
      >;
    };
    waterResources?: {
      waterSources: Array<
        'open_well' | 'borewell' | 'canal' | 'rainfed' | 'lake_tank' | 'other' | 'not_sure'
      >;
      otherSourceDescription?: string;
      irrigationMethods: Array<'drip' | 'sprinkler' | 'surface' | 'rain_dependent' | 'not_sure'>;
      waterAvailability: 'year_round' | 'seasonal' | 'limited' | 'unknown' | null;
    };
    cropPreferences?: {
      farmingIntent: 'currently_growing' | 'planning_to_grow' | 'land_empty' | null;
      preferredCropIds: string[];
      needsCropSuggestions: boolean;
    };
    livestockDetails?: {
      ownershipStatus: 'currently_raising' | 'planning_to_raise' | 'no_livestock' | null;
      selectedTypes: string[];
      counts: Record<string, number | null>;
    };
  }
): Promise<AuthResult<FarmRecord>> {
  const trimmedName = (params.farmName || '').trim();
  let resolvedName = trimmedName;
  let isDefaultName = false;

  if (!resolvedName) {
    isDefaultName = true;
    const existingRes = await listUserFarms(session);
    resolvedName = generateDefaultFarmName(
      existingRes.ok && existingRes.data ? existingRes.data : []
    );
  }

  const key =
    params.idempotencyKey ||
    `farm-${session.user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const payload = {
    ...buildFarmPayload(resolvedName, isDefaultName, params.selectedLocation, key),
    ...(params.area !== undefined && params.area !== null
      ? { area: params.area, areaUnit: params.areaUnit || 'acres' }
      : {}),
    ...(params.standardizedAreaAcres !== undefined
      ? { standardizedAreaAcres: params.standardizedAreaAcres }
      : {}),
    ...(params.landOwnership !== undefined ? { landOwnership: params.landOwnership } : {}),
    ...(params.farmingPreferences ? { farmingPreferences: params.farmingPreferences } : {}),
    ...(params.waterResources ? { waterResources: params.waterResources } : {}),
    ...(params.cropPreferences ? { cropPreferences: params.cropPreferences } : {}),
    ...(params.livestockDetails ? { livestockDetails: params.livestockDetails } : {}),
  };

  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>('/api/farms', {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

/**
 * Evaluates farm location readiness independently of user onboarding completion.
 */
export function isFarmLocationReady(farm: FarmRecord | null | undefined): boolean {
  if (!farm) return false;
  const hasCoords =
    typeof farm.latitude === 'number' &&
    typeof farm.longitude === 'number' &&
    !(farm.latitude === 0 && farm.longitude === 0);
  const hasAdmin = Boolean(farm.district?.trim() || farm.administrativeLocation?.districtCode);
  return hasCoords || hasAdmin;
}

export async function saveFarmLandDetails(
  session: AuthSession,
  farmId: string,
  params: {
    area: number | null;
    areaUnit: 'acres' | 'cents' | 'hectares';
    standardizedAreaAcres: number | null;
    landOwnership: 'own_land' | 'leased_land' | 'own_and_leased' | 'planning_to_farm' | null;
  }
): Promise<AuthResult<FarmRecord>> {
  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}`,
    {
      method: 'PUT',
      token: session.token,
      body: {
        ...(params.area !== null ? { area: params.area, areaUnit: params.areaUnit } : {}),
        standardizedAreaAcres: params.standardizedAreaAcres,
        landOwnership: params.landOwnership,
      },
    }
  );

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

export async function saveFarmPreferences(
  session: AuthSession,
  farmId: string,
  farmingPreferences: {
    farmingMethod: 'organic' | 'natural' | 'conventional' | 'integrated' | 'undecided' | null;
    cultivationPatterns: Array<
      'single_crop' | 'multiple_crop_plots' | 'intercropping' | 'mixed_cropping' | 'undecided'
    >;
  }
): Promise<AuthResult<FarmRecord>> {
  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}`,
    {
      method: 'PUT',
      token: session.token,
      body: { farmingPreferences },
    }
  );

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

export async function saveFarmWaterResources(
  session: AuthSession,
  farmId: string,
  waterResources: {
    waterSources: Array<
      'open_well' | 'borewell' | 'canal' | 'rainfed' | 'lake_tank' | 'other' | 'not_sure'
    >;
    otherSourceDescription?: string;
    irrigationMethods: Array<'drip' | 'sprinkler' | 'surface' | 'rain_dependent' | 'not_sure'>;
    waterAvailability: 'year_round' | 'seasonal' | 'limited' | 'unknown' | null;
  }
): Promise<AuthResult<FarmRecord>> {
  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}`,
    {
      method: 'PUT',
      token: session.token,
      body: { waterResources },
    }
  );

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}


export async function updateFarmPartial(
  session: AuthSession,
  farmId: string,
  payload: Record<string, unknown>
): Promise<
  AuthResult<FarmRecord> & {
    conflict?: boolean;
    allocationConflict?: boolean;
    archivedConflict?: boolean;
    allocationBusy?: boolean;
    latestFarm?: FarmRecord;
  }
> {
  const res = await apiRequest<{
    success?: boolean;
    code?: string;
    farm?: FarmRecord;
  }>(`/api/farms/${encodeURIComponent(farmId)}`, {
    method: 'PUT',
    token: session.token,
    body: payload,
  });

  if (res.status === 409) {
    const code = res.data?.code;
    if (code === 'farm_area_below_allocated_plots') {
      return {
        ok: false,
        errorCode: 'unknown',
        allocationConflict: true,
      };
    }
    if (code === 'archived_farm') {
      return {
        ok: false,
        errorCode: 'unknown',
        archivedConflict: true,
        latestFarm: res.data?.farm,
      };
    }
    if (code === 'allocation_busy') {
      return {
        ok: false,
        errorCode: 'unknown',
        allocationBusy: true,
      };
    }
    return {
      ok: false,
      errorCode: 'unknown',
      conflict: true,
      latestFarm: res.data?.farm,
    };
  }

  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: res.data.farm };
}

export async function setDefaultFarmApi(
  session: AuthSession,
  farmId: string
): Promise<AuthResult<{ defaultFarmId: string }>> {
  const res = await apiRequest<{
    success?: boolean;
    defaultFarmId?: string;
  }>(`/api/farms/${encodeURIComponent(farmId)}/default`, {
    method: 'PUT',
    token: session.token,
  });

  if (!res.ok || !res.data?.defaultFarmId) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }

  return { ok: true, data: { defaultFarmId: res.data.defaultFarmId } };
}

export async function listArchivedFarmsApi(
  session: AuthSession
): Promise<AuthResult<FarmRecord[]>> {
  const res = await apiRequest<{ success?: boolean; farms?: FarmRecord[] }>(
    '/api/farms/archived',
    {
      method: 'GET',
      token: session.token,
    }
  );
  if (!res.ok) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }
  return { ok: true, data: res.data?.farms || [] };
}

export async function archiveFarmApi(
  session: AuthSession,
  farmId: string
): Promise<
  AuthResult<{ farm: FarmRecord; fallbackDefaultFarmId?: string | null }> & {
    activeCultivationConflict?: boolean;
  }
> {
  const res = await apiRequest<{
    success?: boolean;
    code?: string;
    farm?: FarmRecord;
    fallbackDefaultFarmId?: string | null;
  }>(`/api/farms/${encodeURIComponent(farmId)}/archive`, {
    method: 'PUT',
    token: session.token,
  });

  if (res.status === 409 || res.data?.code === 'active_cultivation_exists') {
    return { ok: false, errorCode: 'unknown', activeCultivationConflict: true };
  }
  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }
  return {
    ok: true,
    data: {
      farm: res.data.farm,
      fallbackDefaultFarmId: res.data.fallbackDefaultFarmId,
    },
  };
}

export async function restoreFarmApi(
  session: AuthSession,
  farmId: string
): Promise<AuthResult<FarmRecord>> {
  const res = await apiRequest<{ success?: boolean; farm?: FarmRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}/restore`,
    {
      method: 'PUT',
      token: session.token,
    }
  );
  if (!res.ok || !res.data?.farm) {
    return { ok: false, errorCode: mapFarmErrorCode(res.status, res.errorKind) };
  }
  return { ok: true, data: res.data.farm };
}
