import { apiRequest } from '../api/client';
import type { AuthSession } from '../../types';
import type { FarmRecord } from '../../types/location';
import type {
  FarmWeatherSnapshot,
  WeatherConditionIcon,
} from '../../types/weather';
import { saveCachedFarmWeather } from './weatherCache';

export const WEATHER_REFRESH_INTERVAL_MINUTES = 120;

const inFlightRequests = new Map<string, Promise<FarmWeatherSnapshot | null>>();

function mapWmoCode(code: number | undefined): {
  label: string;
  icon: WeatherConditionIcon;
} {
  if (code === 0) return { label: 'Clear Sky', icon: 'sunny' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy', icon: 'partly_cloudy' };
  if (code === 3) return { label: 'Overcast', icon: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Foggy', icon: 'cloudy' };
  if (
    code !== undefined &&
    ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))
  ) {
    return { label: 'Rain', icon: 'rain' };
  }
  if (code !== undefined && code >= 95) return { label: 'Thunderstorm', icon: 'storm' };
  return { label: 'Fair', icon: 'partly_cloudy' };
}

async function fetchOpenMeteoFallback(
  farm: FarmRecord
): Promise<FarmWeatherSnapshot | null> {
  if (typeof farm.latitude !== 'number' || typeof farm.longitude !== 'number') {
    return null;
  }

  const lat = farm.latitude;
  const lng = farm.longitude;

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
    `&forecast_days=7&timezone=auto`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);

  try {
    const res = await fetch(forecastUrl, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      elevation?: number;
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        wind_gusts_10m?: number;
        weather_code?: number;
      };
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        relative_humidity_2m?: number[];
        precipitation_probability?: number[];
        precipitation?: number[];
        wind_speed_10m?: number[];
        weather_code?: number[];
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
        precipitation_sum?: number[];
        weather_code?: number[];
      };
    };

    let elevationMeters: number | null =
      typeof farm.elevationMeters === 'number'
        ? farm.elevationMeters
        : typeof data.elevation === 'number' && Number.isFinite(data.elevation)
        ? Math.round(data.elevation)
        : null;

    if (elevationMeters === null) {
      try {
        const elevRes = await fetch(
          `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`
        );
        if (elevRes.ok) {
          const elevData = (await elevRes.json()) as { elevation?: number[] };
          if (typeof elevData.elevation?.[0] === 'number') {
            elevationMeters = Math.round(elevData.elevation[0]);
          }
        }
      } catch {
        // Non-fatal
      }
    }

    const cur = data.current || {};
    const mapped = mapWmoCode(cur.weather_code);
    const hourlyTimes = Array.isArray(data.hourly?.time) ? data.hourly!.time : [];
    const hourlyForecast = hourlyTimes.slice(0, 72).map((time, i) => ({
      time,
      tempC: data.hourly?.temperature_2m?.[i] ?? null,
      humidity: data.hourly?.relative_humidity_2m?.[i] ?? null,
      rainChancePct: data.hourly?.precipitation_probability?.[i] ?? null,
      precipMm: data.hourly?.precipitation?.[i] ?? null,
      windKph: data.hourly?.wind_speed_10m?.[i] ?? null,
      weatherCode: data.hourly?.weather_code?.[i] ?? null,
    }));

    const dailyTimes = Array.isArray(data.daily?.time) ? data.daily!.time : [];
    const dailyForecast = dailyTimes.slice(0, 7).map((date, i) => ({
      date,
      tempMaxC: data.daily?.temperature_2m_max?.[i] ?? null,
      tempMinC: data.daily?.temperature_2m_min?.[i] ?? null,
      rainChancePct: data.daily?.precipitation_probability_max?.[i] ?? null,
      precipMm: data.daily?.precipitation_sum?.[i] ?? null,
      weatherCode: data.daily?.weather_code?.[i] ?? null,
    }));

    const fetchedAt = new Date().toISOString();
    return {
      farmId: farm.farmId,
      latitude: lat,
      longitude: lng,
      provider: 'open_meteo',
      current: {
        tempC: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
        conditionText: mapped.label,
        conditionIcon: mapped.icon,
        humidity: typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : null,
        windKph: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : null,
        windDir:
          typeof cur.wind_direction_10m === 'number' ? `${cur.wind_direction_10m}°` : null,
        gustKph: typeof cur.wind_gusts_10m === 'number' ? cur.wind_gusts_10m : null,
      },
      todayForecast: {
        rainChancePct: dailyForecast[0]?.rainChancePct ?? null,
        rainPeriod: 'Today',
        precipMm: dailyForecast[0]?.precipMm ?? null,
        precipInterval: 'Today',
      },
      hourlyForecast,
      dailyForecast,
      elevationMeters,
      fetchedAt,
      validUntil: new Date(
        Date.now() + WEATHER_REFRESH_INTERVAL_MINUTES * 60 * 1000
      ).toISOString(),
      isOfflineCache: false,
      isStale: false,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches normalized weather for a specific registered farm using request deduplication.
 * Never uses device GPS for a registered farm's weather.
 */
export async function fetchFarmWeatherLive(
  session: AuthSession | null,
  farm: FarmRecord
): Promise<FarmWeatherSnapshot | null> {
  if (
    !farm?.farmId ||
    typeof farm.latitude !== 'number' ||
    typeof farm.longitude !== 'number'
  ) {
    return null;
  }

  const existing = inFlightRequests.get(farm.farmId);
  if (existing) return existing;

  const task = (async (): Promise<FarmWeatherSnapshot | null> => {
    try {
      if (session?.token) {
        const res = await apiRequest<{
          success?: boolean;
          weather?: FarmWeatherSnapshot;
        }>(`/api/weather/farm/${encodeURIComponent(farm.farmId)}`, {
          method: 'GET',
          token: session.token,
          timeoutMs: 9000,
        });

        if (res.ok && res.data?.weather) {
          const snapshot: FarmWeatherSnapshot = {
            ...res.data.weather,
            isOfflineCache: false,
            isStale: false,
          };
          await saveCachedFarmWeather(snapshot);
          return snapshot;
        }
      }

      const fallback = await fetchOpenMeteoFallback(farm);
      if (fallback) {
        await saveCachedFarmWeather(fallback);
        return fallback;
      }
      return null;
    } finally {
      inFlightRequests.delete(farm.farmId);
    }
  })();

  inFlightRequests.set(farm.farmId, task);
  return task;
}
