import { getFarmCanonicalAcres, toCanonicalAcres } from './plotService';
import type { FarmRecord } from '../types/location';
import type { LandAreaUnit } from '../types/plot';

export interface LandUtilizationCycleInput {
  status?: string;
  landReleased?: boolean;
  cultivationPattern?: string;
  canonicalAreaAcres?: number | null;
  area?: number | null;
  areaUnit?: string | null;
}

export interface LandUtilizationResult {
  totalAcres: number | null;
  occupiedAcres: number;
  reservedAcres: number;
  availableAcres: number | null;
  isOverAllocated: boolean;
  overAllocatedAcres: number;
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Authoritative shared farm land utilization calculation:
 * Available Land = Total Usable Farm Area - Currently Occupied Land - Other Reserved Land.
 * - Counts active & harvesting cycles, plus failed cycles whose land has not been released.
 * - Excludes intercrop and mixed cultivation cycles to avoid double-counting shared physical land.
 * - Flags over-allocation when occupied land exceeds registered farm area without silently clamping.
 */
export function computeFarmLandUtilization(
  farm: FarmRecord | null | undefined,
  cycles: LandUtilizationCycleInput[] = []
): LandUtilizationResult {
  const totalAcres = getFarmCanonicalAcres(farm ?? null);

  let occupiedAcres = 0;
  for (const cycle of cycles) {
    if (!cycle) continue;
    const isOccupyingStatus =
      cycle.status === 'active' ||
      cycle.status === 'harvesting' ||
      (cycle.status === 'failed' && cycle.landReleased !== true);
    if (!isOccupyingStatus) continue;

    if (cycle.cultivationPattern === 'intercrop' || cycle.cultivationPattern === 'mixed') {
      continue;
    }

    const cycleAcres =
      typeof cycle.canonicalAreaAcres === 'number' &&
      Number.isFinite(cycle.canonicalAreaAcres) &&
      cycle.canonicalAreaAcres > 0
        ? cycle.canonicalAreaAcres
        : typeof cycle.area === 'number' && Number.isFinite(cycle.area) && cycle.area > 0
          ? toCanonicalAcres(cycle.area, (cycle.areaUnit as LandAreaUnit) || 'acres')
          : 0;

    occupiedAcres += cycleAcres;
  }

  occupiedAcres = round6(occupiedAcres);
  const reservedAcres = 0;

  if (totalAcres === null) {
    return {
      totalAcres: null,
      occupiedAcres,
      reservedAcres,
      availableAcres: null,
      isOverAllocated: false,
      overAllocatedAcres: 0,
    };
  }

  const rawAvailable = round6(totalAcres - occupiedAcres - reservedAcres);
  const isOverAllocated = rawAvailable < 0;
  const availableAcres = isOverAllocated ? 0 : rawAvailable;
  const overAllocatedAcres = isOverAllocated ? round6(Math.abs(rawAvailable)) : 0;

  return {
    totalAcres: round6(totalAcres),
    occupiedAcres,
    reservedAcres,
    availableAcres,
    isOverAllocated,
    overAllocatedAcres,
  };
}

export function formatAreaValue(acres: number | null | undefined): string {
  if (acres === null || acres === undefined || !Number.isFinite(acres)) {
    return 'Unavailable';
  }
  return acres.toFixed(2);
}
