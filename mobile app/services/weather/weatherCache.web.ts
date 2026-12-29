import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FarmWeatherSnapshot } from '../../types/weather';

const CACHE_KEY_PREFIX = 'krishiguard_weather_cache_v1_';
const DEFAULT_REFRESH_MINUTES = 120;

export function isWeatherSnapshotStale(
  snapshot: FarmWeatherSnapshot | null | undefined,
  maxAgeMinutes = DEFAULT_REFRESH_MINUTES
): boolean {
  if (!snapshot?.fetchedAt) return true;
  const fetchedMs = Date.parse(snapshot.fetchedAt);
  if (!Number.isFinite(fetchedMs)) return true;
  return Date.now() - fetchedMs > maxAgeMinutes * 60 * 1000;
}

export async function getCachedFarmWeather(
  farmId: string
): Promise<FarmWeatherSnapshot | null> {
  if (!farmId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}${farmId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FarmWeatherSnapshot;
    if (!parsed || parsed.farmId !== farmId) return null;

    return {
      ...parsed,
      isOfflineCache: true,
      isStale: isWeatherSnapshotStale(parsed),
    };
  } catch {
    return null;
  }
}

export async function saveCachedFarmWeather(
  snapshot: FarmWeatherSnapshot
): Promise<void> {
  if (!snapshot?.farmId) return;
  try {
    const clean: FarmWeatherSnapshot = {
      farmId: snapshot.farmId,
      latitude: snapshot.latitude,
      longitude: snapshot.longitude,
      provider: snapshot.provider,
      current: snapshot.current,
      todayForecast: snapshot.todayForecast,
      hourlyForecast: Array.isArray(snapshot.hourlyForecast)
        ? snapshot.hourlyForecast.slice(0, 72)
        : [],
      dailyForecast: Array.isArray(snapshot.dailyForecast)
        ? snapshot.dailyForecast.slice(0, 7)
        : [],
      elevationMeters: snapshot.elevationMeters ?? null,
      fetchedAt: snapshot.fetchedAt,
      validUntil: snapshot.validUntil,
    };
    const serialized = JSON.stringify(clean);
    await AsyncStorage.setItem(`${CACHE_KEY_PREFIX}${clean.farmId}`, serialized);
  } catch {
    // Non-fatal storage failure
  }
}

export async function clearCachedFarmWeather(farmId: string): Promise<void> {
  if (!farmId) return;
  try {
    await AsyncStorage.removeItem(`${CACHE_KEY_PREFIX}${farmId}`);
  } catch {
    // Non-fatal cache cleanup
  }
}
