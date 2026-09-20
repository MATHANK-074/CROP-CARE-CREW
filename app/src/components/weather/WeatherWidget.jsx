import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCloudSun } from '@fortawesome/free-solid-svg-icons';
import { FaCloudSun } from 'react-icons/fa';
import WeatherAnalysis from '../WeatherAnalysis';

// Format date helper
const formatDate = (date) => {
  if (!date) return 'Not set';
  return new Date(date).toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric' 
  });
};

// Format hour helper
const formatHour = (timestamp) => {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    hour12: true 
  });
};

// Format day helper
const formatDay = (timestamp) => {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleDateString('en-US', { 
    weekday: 'short' 
  });
};

// Get weather icon helper (Open-Meteo codes to OpenWeatherMap icons)
const getWeatherIcon = (code) => {
  const map = {
    0: "01d",
    1: "02d",
    2: "03d",
    3: "04d",
    45: "50d",
    48: "50d",
    51: "09d",
    53: "09d",
    55: "09d",
    56: "09d",
    57: "09d",
    61: "10d",
    63: "10d",
    65: "10d",
    66: "13d",
    67: "13d",
    71: "13d",
    73: "13d",
    75: "13d",
    77: "13d",
    80: "09d",
    81: "09d",
    82: "09d",
    85: "13d",
    86: "13d",
    95: "11d",
    96: "11d",
    99: "11d"
  };
  return map[code] || "01d";
};

// Get weather description helper (Open-Meteo WMO codes)
const getWeatherDesc = (code) => {
  const map = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail"
  };
  return map[code] || "Unknown";
};

// Fetch weather data from Open-Meteo API
const fetchWeatherData = async (latitude, longitude) => {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code&hourly=temperature_2m,weather_code,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
    );

    if (!res.ok) {
      throw new Error('Weather API error');
    }

    const data = await res.json();

    // Construct hourly array (24 hours)
    const hourly = [];
    for (let i = 0; i < 24; i++) {
      hourly.push({
        time: data.hourly.time[i],
        values: {
          temperature: data.hourly.temperature_2m[i],
          weatherCode: data.hourly.weather_code[i],
          precipitation: data.hourly.precipitation[i]
        }
      });
    }

    // Construct daily array (7 days)
    const daily = [];
    for (let i = 0; i < 7; i++) {
      daily.push({
        time: data.daily.time[i],
        values: {
          temperatureMax: data.daily.temperature_2m_max[i],
          temperatureMin: data.daily.temperature_2m_min[i],
          weatherCodeMax: data.daily.weather_code[i],
          precipitation: data.daily.precipitation_sum[i]
        }
      });
    }

    return {
      weather: {
        temperature: data.current.temperature_2m,
        weathercode: data.current.weather_code,
        time: data.current.time,
        humidity: data.current.relative_humidity_2m
      },
      hourly,
      daily
    };
  } catch (error) {
    console.error('Weather fetch error:', error);
    throw error;
  }
};

const WeatherWidget = ({ 
  className = "", 
  showAnalysis = true, 
  compact = false,
  title = null,
  subtitle = null 
}) => {
  const { t } = useTranslation(['translation', 'tasks']);

  // Weather state
  const [weather, setWeather] = useState(null);
  const [hourly, setHourly] = useState([]);
  const [daily, setDaily] = useState([]);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState(null);

  // Fetch weather on mount
  useEffect(() => {
    // We strictly use Geolocation (GPS) instead of saved city names to be highly accurate
    if (!navigator.geolocation) {
      setWeatherError("Geolocation not supported by your browser");
      setWeatherLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        fetchWeatherData(latitude, longitude)
          .then(({ weather, hourly, daily }) => {
            setWeather(weather);
            setHourly(hourly);
            setDaily(daily);
            setWeatherLoading(false);
          })
          .catch(() => {
            setWeatherError("Failed to fetch accurate weather data");
            setWeatherLoading(false);
          });
      },
      (error) => {
        // Fallback to a default location (e.g. Erode, Tamil Nadu) if user denies GPS for SIH demo
        console.log("GPS denied, using fallback location", error);
        fetchWeatherData(11.3410, 77.7172)
          .then(({ weather, hourly, daily }) => {
            setWeather(weather);
            setHourly(hourly);
            setDaily(daily);
            setWeatherLoading(false);
          })
          .catch(() => {
            setWeatherError("Location access denied and fallback failed");
            setWeatherLoading(false);
          });
      }
    );
  }, []);

  // UI Styles
  const card = "bg-white sm:p-1 md:py-5 xl:py-6 rounded-md sm:px-1 md:px-3 xl:px-6 shadow shadow-sm shadow-gray-200 p-4 m-0";
  const sectionTitle = "text-xl font-bold text-gray-800 mb-2 tracking-tight";
  const subTitle = "text-md font-semibold text-gray-600 mb-2";
  const iconBox = "flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-green-50 to-green-100 shadow text-green-600 text-2xl";

  return (
    <div className={`${card} w-full ${className}`}>
      <div className="flex items-center gap-4 mb-4">
        <div className={iconBox}>
          <FaCloudSun />
        </div>
        <div>
          <h2 className={sectionTitle}>{title || t('weather')}</h2>
          <p className="text-gray-500 text-sm">{subtitle || t('local_forecast')}</p>
        </div>
      </div>

      {/* Weather Loading/Error States */}
      {weatherLoading && (
        <div className="flex justify-center items-center p-6">
          <div className="animate-pulse text-gray-400">Loading weather data...</div>
        </div>
      )}

      {weatherError && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4">
          <p>{weatherError}</p>
          <p className="text-sm mt-1">Please check your location settings and try again.</p>
        </div>
      )}

      {/* Hourly Forecast */}
      {!weatherLoading && !weatherError && !compact && (
        <div className="mb-4">
          <div className={subTitle}>{t('next_hours')}</div>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {hourly.map((h, idx) => (
              <div key={idx} className="flex flex-col items-center bg-gray-50 rounded-lg p-2 shadow-sm border border-gray-100 min-w-[64px] hover:shadow transition">
                <span className="font-medium text-gray-700 text-sm">{formatHour(h.time)}</span>
                <img src={`https://openweathermap.org/img/wn/${getWeatherIcon(h.values.weatherCode)}.png`} alt="" className="w-8 h-8" />
                <span className="text-sm font-bold text-gray-800">{Math.round(h.values.temperature)}°C</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Forecast */}
      {!weatherLoading && !weatherError && (
        <div>
          <div className={subTitle}>{t('next_7_days')}</div>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {daily.map((d, idx) => (
              <div key={idx} className="flex flex-col items-center bg-gray-50 rounded-lg p-2 shadow-sm border border-gray-100 min-w-[64px] hover:shadow transition">
                <span className="font-medium text-gray-700 text-sm">{formatDay(d.time)}</span>
                <img src={`https://openweathermap.org/img/wn/${getWeatherIcon(d.values.weatherCodeMax)}.png`} alt="" className="w-8 h-8" />
                <span className="text-sm font-bold text-gray-800">{Math.round(d.values.temperatureMax)}°C</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weather Analysis */}
      {showAnalysis && (
        <div className="mt-8">
          {!weatherLoading && !weatherError && weather && (
            <WeatherAnalysis
              weather={weather}
              daily={daily}
              formatDay={formatDay}
              getWeatherDesc={getWeatherDesc}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default WeatherWidget;
