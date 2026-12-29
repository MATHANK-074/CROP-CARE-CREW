const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');

async function fetchJsonWithTimeout(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function resolveElevationMeters(farm) {
  if (typeof farm.elevationMeters === 'number' && Number.isFinite(farm.elevationMeters)) {
    return farm.elevationMeters;
  }
  if (typeof farm.latitude !== 'number' || typeof farm.longitude !== 'number') {
    return null;
  }
  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${farm.latitude}&longitude=${farm.longitude}`;
    const data = await fetchJsonWithTimeout(url, 6000);
    const elev = Array.isArray(data?.elevation) ? data.elevation[0] : null;
    if (typeof elev === 'number' && Number.isFinite(elev)) {
      const rounded = Math.round(elev);
      await FarmPlot.updateOne(
        { farmId: farm.farmId, userId: farm.userId },
        { $set: { elevationMeters: rounded } },
        { timestamps: false }
      ).catch(() => {});
      return rounded;
    }
  } catch {
    // Non-fatal: return null rather than fabricating elevation
  }
  return null;
}

function mapWmoCodeToLabel(code) {
  if (code === 0) return { label: 'Clear Sky', icon: 'sunny' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy', icon: 'partly_cloudy' };
  if (code === 3) return { label: 'Overcast', icon: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Foggy', icon: 'cloudy' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain', icon: 'rain' };
  if (code >= 95) return { label: 'Thunderstorm', icon: 'storm' };
  return { label: 'Fair', icon: 'partly_cloudy' };
}

async function fetchRawOpenMeteo(lat, lng, options = {}) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m&daily=precipitation_sum&forecast_days=7&timezone=auto`;
  if (options.signal) {
    const res = await fetch(url, { signal: options.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }
  return fetchJsonWithTimeout(url, 4000);
}

async function fetchOpenMeteo(lat, lng) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
    `&forecast_days=7&timezone=auto`;

  const data = await fetchJsonWithTimeout(url, 9000);
  const cur = data?.current || {};
  const mapped = mapWmoCodeToLabel(cur.weather_code);
  const hourlyTimes = Array.isArray(data?.hourly?.time) ? data.hourly.time : [];
  const hourly = hourlyTimes.slice(0, 72).map((time, i) => ({
    time,
    tempC: data.hourly.temperature_2m?.[i] ?? null,
    humidity: data.hourly.relative_humidity_2m?.[i] ?? null,
    rainChancePct: data.hourly.precipitation_probability?.[i] ?? null,
    precipMm: data.hourly.precipitation?.[i] ?? null,
    windKph: data.hourly.wind_speed_10m?.[i] ?? null,
    weatherCode: data.hourly.weather_code?.[i] ?? null,
  }));

  const dailyTimes = Array.isArray(data?.daily?.time) ? data.daily.time : [];
  const daily = dailyTimes.slice(0, 7).map((date, i) => ({
    date,
    tempMaxC: data.daily.temperature_2m_max?.[i] ?? null,
    tempMinC: data.daily.temperature_2m_min?.[i] ?? null,
    rainChancePct: data.daily.precipitation_probability_max?.[i] ?? null,
    precipMm: data.daily.precipitation_sum?.[i] ?? null,
    weatherCode: data.daily.weather_code?.[i] ?? null,
  }));

  return {
    provider: 'open_meteo',
    current: {
      tempC: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
      conditionText: mapped.label,
      conditionIcon: mapped.icon,
      humidity: typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : null,
      windKph: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : null,
      windDir: cur.wind_direction_10m !== undefined ? `${cur.wind_direction_10m}°` : null,
      gustKph: typeof cur.wind_gusts_10m === 'number' ? cur.wind_gusts_10m : null,
    },
    todayForecast: {
      rainChancePct: daily[0]?.rainChancePct ?? null,
      rainPeriod: 'Today',
      precipMm: daily[0]?.precipMm ?? null,
      precipInterval: 'Today',
    },
    hourlyForecast: hourly,
    dailyForecast: daily,
  };
}

async function fetchWeatherApiPrimary(lat, lng) {
  const apiKey = (process.env.WEATHERAPI_KEY || '').trim();
  if (!apiKey) return null;
  const url = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(apiKey)}&q=${lat},${lng}&days=3&aqi=no&alerts=no`;
  const data = await fetchJsonWithTimeout(url, 8000);
  const cur = data?.current;
  const day0 = data?.forecast?.forecastday?.[0]?.day;
  if (!cur) return null;
  return {
    provider: 'weatherapi',
    current: {
      tempC: typeof cur.temp_c === 'number' ? cur.temp_c : null,
      conditionText: cur.condition?.text || null,
      conditionIcon: 'partly_cloudy',
      humidity: typeof cur.humidity === 'number' ? cur.humidity : null,
      windKph: typeof cur.wind_kph === 'number' ? cur.wind_kph : null,
      windDir: cur.wind_dir || null,
      gustKph: typeof cur.gust_kph === 'number' ? cur.gust_kph : null,
    },
    todayForecast: {
      rainChancePct: typeof day0?.daily_chance_of_rain === 'number' ? day0.daily_chance_of_rain : null,
      rainPeriod: 'Today',
      precipMm: typeof day0?.totalprecip_mm === 'number' ? day0.totalprecip_mm : null,
      precipInterval: 'Today',
    },
  };
}

async function fetchGoogleWeatherComparison(lat, lng) {
  const key = (process.env.GOOGLE_WEATHER_API_KEY || '').trim();
  if (!key) return null;
  try {
    const url = `https://weather.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(key)}&location.latitude=${lat}&location.longitude=${lng}`;
    const data = await fetchJsonWithTimeout(url, 6000);
    return {
      provider: 'google_weather',
      cacheable: false,
      tempC: data?.temperature?.degrees ?? null,
      humidity: data?.relativeHumidity ?? null,
    };
  } catch {
    return null;
  }
}

router.get('/farm/:farmId', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }
    if (typeof farm.latitude !== 'number' || typeof farm.longitude !== 'number') {
      return res.status(400).json({ success: false, message: 'Farm coordinates unavailable' });
    }

    const [elevationMeters, openMeteo, weatherApi, googleComparison] = await Promise.all([
      resolveElevationMeters(farm),
      fetchOpenMeteo(farm.latitude, farm.longitude).catch(() => null),
      fetchWeatherApiPrimary(farm.latitude, farm.longitude).catch(() => null),
      fetchGoogleWeatherComparison(farm.latitude, farm.longitude),
    ]);

    const primary = weatherApi || openMeteo;
    if (!primary) {
      return res.status(503).json({ success: false, message: 'Weather providers unavailable' });
    }

    const fetchedAt = new Date().toISOString();
    res.json({
      success: true,
      weather: {
        farmId: farm.farmId,
        latitude: farm.latitude,
        longitude: farm.longitude,
        provider: primary.provider,
        current: primary.current,
        todayForecast: primary.todayForecast,
        hourlyForecast: openMeteo?.hourlyForecast || [],
        dailyForecast: openMeteo?.dailyForecast || [],
        elevationMeters,
        fetchedAt,
        validUntil: new Date(Date.now() + 120 * 60 * 1000).toISOString(),
        comparison: googleComparison,
      },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to retrieve farm weather' });
  }
});

module.exports = router;
module.exports.fetchRawOpenMeteo = fetchRawOpenMeteo;
