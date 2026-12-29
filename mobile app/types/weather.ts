export type WeatherProviderId = 'weatherapi' | 'open_meteo';

export type WeatherConditionIcon =
  | 'sunny'
  | 'partly_cloudy'
  | 'cloudy'
  | 'rain'
  | 'storm';

export type SyncStatus =
  | 'all_synced'
  | 'syncing'
  | 'offline'
  | 'pending_changes'
  | 'sync_failed'
  | 'conflict';

export interface WeatherCurrentConditions {
  tempC: number | null;
  conditionText: string | null;
  conditionIcon: WeatherConditionIcon;
  humidity: number | null;
  windKph: number | null;
  windDir: string | null;
  gustKph: number | null;
}

export interface WeatherTodayForecast {
  rainChancePct: number | null;
  rainPeriod: string;
  precipMm: number | null;
  precipInterval: string;
}

export interface WeatherHourlyPoint {
  time: string;
  tempC: number | null;
  humidity: number | null;
  rainChancePct: number | null;
  precipMm: number | null;
  windKph: number | null;
  weatherCode: number | null;
}

export interface WeatherDailyPoint {
  date: string;
  tempMaxC: number | null;
  tempMinC: number | null;
  rainChancePct: number | null;
  precipMm: number | null;
  weatherCode: number | null;
}

export interface FarmWeatherSnapshot {
  farmId: string;
  latitude: number;
  longitude: number;
  provider: WeatherProviderId;
  current: WeatherCurrentConditions;
  todayForecast: WeatherTodayForecast;
  hourlyForecast: WeatherHourlyPoint[];
  dailyForecast: WeatherDailyPoint[];
  elevationMeters: number | null;
  fetchedAt: string;
  validUntil: string;
  isOfflineCache?: boolean;
  isStale?: boolean;
}
