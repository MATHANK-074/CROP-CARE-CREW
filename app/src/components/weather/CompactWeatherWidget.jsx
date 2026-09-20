import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCloudSun, FaWind, FaTint } from 'react-icons/fa';

import { formatHour, formatDay, getWeatherIcon, getWeatherDesc, fetchWeatherData } from '../../utils/weatherUtils';

const CompactWeatherWidget = ({
  className = "",
  showCurrent = true,
  showHourly = true,
  showDaily = true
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
    if (!navigator.geolocation) {
      setWeatherError("Geolocation not supported");
      setWeatherLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        fetchWeatherData(latitude, longitude, import.meta.env.VITE_TOMORROW_API_KEY)
          .then(({ weather, hourly, daily }) => {
            setWeather(weather);
            setHourly(hourly);
            setDaily(daily);
            setWeatherLoading(false);
          })
          .catch(() => {
            setWeatherError("Failed to fetch weather");
            setWeatherLoading(false);
          });
      },
      () => {
        setWeatherError("Location access denied");
        setWeatherLoading(false);
      }
    );
  }, []);

  if (weatherLoading) {
    return (
      <div className={`bg-white rounded-lg p-4 shadow-sm ${className}`}>
        <div className="flex items-center justify-center">
          <div className="animate-pulse text-gray-400">Loading weather...</div>
        </div>
      </div>
    );
  }

  if (weatherError) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-lg p-4 ${className}`}>
        <div className="text-red-600 text-sm">{weatherError}</div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg p-4 shadow-sm ${className}`}>
      {/* Current Weather */}
      {showCurrent && weather && (
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <img
              src={`https://openweathermap.org/img/wn/${weather.icon}.png`}
              alt={weather.desc}
              className="w-10 h-10"
            />
            <div>
              <div className="text-2xl font-bold">{Math.round(weather.temp)}°C</div>
              <div className="text-sm text-gray-600">{weather.desc}</div>
            </div>
          </div>
          <div className="text-right text-sm text-gray-500">
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <FaTint className="text-blue-500 mr-1" />
                <span>Humidity</span>
              </div>
              <div className="flex items-center">
                <FaWind className="text-gray-500 mr-1" />
                <span>Wind</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hourly Forecast */}
      {showHourly && hourly.length > 0 && (
        <div className="mb-4">
          <div className="text-sm font-semibold text-gray-600 mb-2">Next 6 Hours</div>
          <div className="flex space-x-2 overflow-x-auto">
            {hourly.map((h, idx) => (
              <div key={idx} className="flex flex-col items-center bg-gray-50 rounded-lg p-2 min-w-[60px] text-center">
                <span className="text-xs text-gray-600">{formatHour(h.time)}</span>
                <img
                  src={`https://openweathermap.org/img/wn/${getWeatherIcon(h.values.weatherCode)}.png`}
                  alt=""
                  className="w-6 h-6 my-1"
                />
                <span className="text-sm font-medium">{Math.round(h.values.temperature)}°</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Forecast */}
      {showDaily && daily.length > 0 && (
        <div>
          <div className="text-sm font-semibold text-gray-600 mb-2">Next 3 Days</div>
          <div className="space-y-2">
            {daily.map((d, idx) => (
              <div key={idx} className="flex items-center justify-between py-1">
                <div className="flex items-center space-x-2">
                  <img
                    src={`https://openweathermap.org/img/wn/${getWeatherIcon(d.values.weatherCodeMax)}.png`}
                    alt=""
                    className="w-6 h-6"
                  />
                  <span className="text-sm font-medium">
                    {new Date(d.time).toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <span className="font-medium">{Math.round(d.values.temperatureMax)}°</span>
                  <span className="text-gray-400">{Math.round(d.values.temperatureMin)}°</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CompactWeatherWidget;
