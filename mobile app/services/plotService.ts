import { apiRequest } from './api/client';
import {
  getLocalPlots,
  replaceSyncedLocalPlots,
  saveLocalPlotAndEnqueueOp,
  type FarmOutboxEntry,
} from './sync/farmSyncDb';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';
import type { FarmRecord } from '../types/location';
import type {
  GeoPolygonBoundary,
  LandAreaUnit,
  PhysicalPlotRecord,
  PlotAllocationSummary,
  PlotIrrigationConfig,
} from '../types/plot';

const ACRES_TO_CENTS = 100;
const ACRES_TO_HECTARES = 0.40468564224;
const SQ_METERS_PER_ACRE = 4046.8564224;
const EARTH_RADIUS_M = 6378137;

/**
 * Estimates geodesic polygon area in acres from [lng, lat] vertices.
 */
export function calculatePolygonAreaAcres(vertices: [number, number][]): number {
  if (!Array.isArray(vertices) || vertices.length < 3) return 0;
  const ring =
    vertices[0][0] === vertices[vertices.length - 1][0] &&
    vertices[0][1] === vertices[vertices.length - 1][1]
      ? vertices
      : [...vertices, vertices[0]];

  let total = 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[i + 1];
    total +=
      toRad(lng2 - lng1) *
      (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  const sqMeters = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  return Math.round((sqMeters / SQ_METERS_PER_ACRE) * 100) / 100;
}

function segmentsIntersect(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number]
): boolean {
  const ccw = (p1: [number, number], p2: [number, number], p3: [number, number]) =>
    (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

export function validatePolygonVertices(vertices: [number, number][]): {
  valid: boolean;
  reason?: 'need_three' | 'collinear' | 'self_intersecting';
} {
  if (!Array.isArray(vertices) || vertices.length < 3) {
    return { valid: false, reason: 'need_three' };
  }
  const n = vertices.length;
  for (let i = 0; i < n; i += 1) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    for (let j = i + 1; j < n; j += 1) {
      // Skip adjacent edges (including closing edge sharing vertex 0)
      if (j === i || j === (i + 1) % n || (i === 0 && j === n - 1)) continue;
      const c = vertices[j];
      const d = vertices[(j + 1) % n];
      if (segmentsIntersect(a, b, c, d)) {
        return { valid: false, reason: 'self_intersecting' };
      }
    }
  }
  const areaAcres = calculatePolygonAreaAcres(vertices);
  if (areaAcres <= 0) {
    return { valid: false, reason: 'collinear' };
  }
  return { valid: true };
}

export function toCanonicalAcres(area: number, unit: LandAreaUnit = 'acres'): number {
  if (!Number.isFinite(area) || area <= 0) return 0;
  if (unit === 'cents') return Math.round((area / ACRES_TO_CENTS) * 1e6) / 1e6;
  if (unit === 'hectares') return Math.round((area / ACRES_TO_HECTARES) * 1e6) / 1e6;
  return Math.round(area * 1e6) / 1e6;
}

export function getFarmCanonicalAcres(farm: FarmRecord | null): number | null {
  if (!farm) return null;
  if (
    typeof farm.standardizedAreaAcres === 'number' &&
    Number.isFinite(farm.standardizedAreaAcres) &&
    farm.standardizedAreaAcres > 0
  ) {
    return farm.standardizedAreaAcres;
  }
  if (typeof farm.area === 'number' && Number.isFinite(farm.area) && farm.area > 0) {
    return toCanonicalAcres(farm.area, farm.areaUnit || 'acres');
  }
  return null;
}

export function computeAllocationSummary(
  farm: FarmRecord | null,
  plots: PhysicalPlotRecord[]
): PlotAllocationSummary {
  const active = plots.filter((p) => p.status === 'active');
  const allocatedAcres =
    Math.round(
      active.reduce((sum, p) => sum + (Number.isFinite(p.canonicalAreaAcres) ? p.canonicalAreaAcres : 0), 0) *
        1e6
    ) / 1e6;
  const farmAreaAcres = getFarmCanonicalAcres(farm);
  const availableAcres =
    farmAreaAcres !== null
      ? Math.round(Math.max(0, farmAreaAcres - allocatedAcres) * 1e6) / 1e6
      : null;
  return {
    farmAreaAcres,
    allocatedAcres,
    availableAcres,
    activePlotCount: active.length,
  };
}

export interface PlotApiResult<T = PhysicalPlotRecord> {
  ok: boolean;
  data?: T;
  allocationSummary?: PlotAllocationSummary;
  pendingSync?: boolean;
  fromCache?: boolean;
  errorCode?:
    | 'offline'
    | 'session_expired'
    | 'exceeds_farm_area'
    | 'edit_conflict'
    | 'validation'
    | 'server_error';
  message?: string;
}

export interface CreatePlotPayload {
  plotId?: string;
  name?: string;
  area: number;
  areaUnit: LandAreaUnit;
  boundary?: GeoPolygonBoundary | null;
  soilType?: string;
  irrigationConfig?: PlotIrrigationConfig | null;
  notes?: string;
  idempotencyKey?: string;
}

export interface UpdatePlotPayload extends Partial<CreatePlotPayload> {
  expectedVersion?: number;
  expectedUpdatedAt?: string | null;
}

export async function fetchFarmPlotsApi(
  session: AuthSession,
  farmId: string,
  options?: { includeArchived?: boolean }
): Promise<PlotApiResult<PhysicalPlotRecord[]>> {
  const query = options?.includeArchived ? '?includeArchived=true' : '?status=active';
  const res = await apiRequest<{
    success: boolean;
    plots: PhysicalPlotRecord[];
    allocationSummary?: PlotAllocationSummary;
  }>(`/api/farms/${encodeURIComponent(farmId)}/plots${query}`, {
    method: 'GET',
    token: session.token,
  });

  if (res.ok && res.data?.plots) {
    if (options?.includeArchived) {
      await replaceSyncedLocalPlots(session.user.id, farmId, res.data.plots);
    }
    return {
      ok: true,
      data: res.data.plots,
      allocationSummary: res.data.allocationSummary,
    };
  }

  if (res.status === 401) {
    return { ok: false, errorCode: 'session_expired' };
  }

  const cached = await getLocalPlots(session.user.id, farmId);
  if (cached.length > 0 || res.errorKind === 'network' || res.errorKind === 'timeout') {
    const filtered = options?.includeArchived
      ? cached
      : cached.filter((p) => p.status === 'active');
    return {
      ok: true,
      data: filtered,
      fromCache: true,
    };
  }

  return { ok: false, errorCode: 'server_error', message: res.message };
}

export async function createPlotApi(
  session: AuthSession,
  farmId: string,
  payload: CreatePlotPayload
): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const res = await apiRequest<{
    success: boolean;
    plot: PhysicalPlotRecord;
    allocationSummary?: PlotAllocationSummary;
    code?: string;
  }>(`/api/farms/${encodeURIComponent(farmId)}/plots`, {
    method: 'POST',
    token: session.token,
    body: payload,
  });

  if (res.ok && res.data?.plot) {
    return {
      ok: true,
      data: res.data.plot,
      allocationSummary: res.data.allocationSummary,
    };
  }
  if (res.status === 401) return { ok: false, errorCode: 'session_expired' };
  if (res.status === 409) {
    return { ok: false, errorCode: 'exceeds_farm_area', message: res.message };
  }
  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    return { ok: false, errorCode: 'offline', message: res.message };
  }
  return { ok: false, errorCode: 'server_error', message: res.message };
}

export async function updatePlotApi(
  session: AuthSession,
  farmId: string,
  plotId: string,
  payload: UpdatePlotPayload
): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const res = await apiRequest<{
    success: boolean;
    plot: PhysicalPlotRecord;
    code?: string;
  }>(
    `/api/farms/${encodeURIComponent(farmId)}/plots/${encodeURIComponent(plotId)}`,
    {
      method: 'PUT',
      token: session.token,
      body: payload,
    }
  );

  if (res.ok && res.data?.plot) {
    return { ok: true, data: res.data.plot };
  }
  if (res.status === 401) return { ok: false, errorCode: 'session_expired' };
  if (res.status === 409) {
    const code = (res.data as any)?.code === 'exceeds_farm_area' ? 'exceeds_farm_area' : 'edit_conflict';
    return {
      ok: false,
      errorCode: code,
      data: (res.data as any)?.plot,
      message: res.message,
    };
  }
  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    return { ok: false, errorCode: 'offline', message: res.message };
  }
  return { ok: false, errorCode: 'server_error', message: res.message };
}

export async function archivePlotApi(
  session: AuthSession,
  farmId: string,
  plotId: string
): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const res = await apiRequest<{ success: boolean; plot: PhysicalPlotRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}/plots/${encodeURIComponent(plotId)}/archive`,
    {
      method: 'PUT',
      token: session.token,
    }
  );
  if (res.ok && res.data?.plot) return { ok: true, data: res.data.plot };
  if (res.status === 401) return { ok: false, errorCode: 'session_expired' };
  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    return { ok: false, errorCode: 'offline' };
  }
  return { ok: false, errorCode: 'server_error', message: res.message };
}

export async function restorePlotApi(
  session: AuthSession,
  farmId: string,
  plotId: string
): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const res = await apiRequest<{ success: boolean; plot: PhysicalPlotRecord }>(
    `/api/farms/${encodeURIComponent(farmId)}/plots/${encodeURIComponent(plotId)}/restore`,
    {
      method: 'PUT',
      token: session.token,
    }
  );
  if (res.ok && res.data?.plot) return { ok: true, data: res.data.plot };
  if (res.status === 401) return { ok: false, errorCode: 'session_expired' };
  if (res.status === 409) return { ok: false, errorCode: 'exceeds_farm_area', message: res.message };
  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    return { ok: false, errorCode: 'offline' };
  }
  return { ok: false, errorCode: 'server_error', message: res.message };
}

export async function savePlotOfflineAware(params: {
  session: AuthSession;
  farmId: string;
  plotId?: string;
  payload: CreatePlotPayload | UpdatePlotPayload;
  currentPlot?: PhysicalPlotRecord | null;
}): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const { session, farmId, plotId, payload, currentPlot } = params;
  const isEdit = Boolean(plotId);
  const online = await checkIsOnline();

  if (online) {
    const res = isEdit
      ? await updatePlotApi(session, farmId, plotId!, payload)
      : await createPlotApi(session, farmId, payload as CreatePlotPayload);
    if (res.ok || res.errorCode !== 'offline') {
      return res;
    }
  }

  const nowIso = new Date().toISOString();
  const resolvedPlotId = plotId || `temp-plot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const area = Number(payload.area ?? currentPlot?.area ?? 0);
  const areaUnit = (payload.areaUnit ?? currentPlot?.areaUnit ?? 'acres') as LandAreaUnit;

  const existingLocal = await getLocalPlots(session.user.id, farmId);
  let maxLocalNum = 0;
  for (const p of existingLocal) {
    const m = /^Plot\s+(\d+)$/i.exec(String(p.name || '').trim());
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxLocalNum) maxLocalNum = n;
    }
  }
  const fallbackPlotName = `Plot ${Math.max(maxLocalNum + 1, existingLocal.length + 1)}`;

  const optimisticPlot: PhysicalPlotRecord = {
    plotId: resolvedPlotId,
    farmId,
    userId: session.user.id,
    name: (payload.name ?? currentPlot?.name ?? fallbackPlotName).trim(),
    area,
    areaUnit,
    canonicalAreaAcres: toCanonicalAcres(area, areaUnit),
    boundary: payload.boundary !== undefined ? payload.boundary : currentPlot?.boundary ?? null,
    soilType: payload.soilType !== undefined ? payload.soilType : currentPlot?.soilType ?? '',
    irrigationConfig:
      payload.irrigationConfig !== undefined
        ? payload.irrigationConfig
        : currentPlot?.irrigationConfig ?? null,
    notes: payload.notes !== undefined ? payload.notes : currentPlot?.notes ?? '',
    status: currentPlot?.status ?? 'active',
    archivedAt: currentPlot?.archivedAt ?? null,
    version: (currentPlot?.version ?? 0) + 1,
    createdAt: currentPlot?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const entry: FarmOutboxEntry = {
    opId: `op-plot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId: session.user.id,
    farmId,
    opType: isEdit ? 'update_plot' : 'create_plot',
    payload: JSON.stringify({ ...payload, plotId: resolvedPlotId }),
    idempotencyKey:
      payload.idempotencyKey || `idem-plot-${resolvedPlotId}-${Date.now()}`,
    expectedUpdatedAt: currentPlot?.updatedAt ?? null,
    dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
    createdAt: nowIso,
    retryCount: 0,
    nextRetryAt: null,
    status: 'pending',
    lastError: null,
  };

  await saveLocalPlotAndEnqueueOp({
    userId: session.user.id,
    plot: optimisticPlot,
    isPending: true,
    entry,
  });

  return { ok: true, data: optimisticPlot, pendingSync: true };
}

export async function archiveOrRestorePlotOfflineAware(params: {
  session: AuthSession;
  farmId: string;
  plotId: string;
  action: 'archive' | 'restore';
}): Promise<PlotApiResult<PhysicalPlotRecord>> {
  const { session, farmId, plotId, action } = params;
  const online = await checkIsOnline();
  if (online) {
    const res =
      action === 'archive'
        ? await archivePlotApi(session, farmId, plotId)
        : await restorePlotApi(session, farmId, plotId);
    if (res.ok || res.errorCode !== 'offline') return res;
  }

  const nowIso = new Date().toISOString();
  const entry: FarmOutboxEntry = {
    opId: `op-plot-${action}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId: session.user.id,
    farmId,
    opType: action === 'archive' ? 'archive_plot' : 'restore_plot',
    payload: JSON.stringify({ plotId }),
    idempotencyKey: `idem-plot-${action}-${plotId}-${Date.now()}`,
    expectedUpdatedAt: null,
    dependsOnFarmId: farmId.startsWith('temp-') ? farmId : null,
    createdAt: nowIso,
    retryCount: 0,
    nextRetryAt: null,
    status: 'pending',
    lastError: null,
  };

  await saveLocalPlotAndEnqueueOp({
    userId: session.user.id,
    plot: null,
    isPending: false,
    entry,
  });

  return { ok: true, pendingSync: true };
}
