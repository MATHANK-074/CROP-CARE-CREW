import type { FarmWeatherSnapshot } from '../../types/weather';

export function isWeatherSnapshotStale(
  snapshot: FarmWeatherSnapshot | null | undefined,
  maxAgeMinutes?: number
): boolean;

export function getCachedFarmWeather(
  farmId: string
): Promise<FarmWeatherSnapshot | null>;

export function saveCachedFarmWeather(
  snapshot: FarmWeatherSnapshot
): Promise<void>;

export function clearCachedFarmWeather(farmId: string): Promise<void>;
