// Weather utility functions (Open-Meteo WMO Codes)
export const getWeatherDesc = (code) => {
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
}

// Weather code to icon (use openweathermap icons as fallback)
export const getWeatherIcon = (code) => {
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
}

// Format hour
export const formatHour = (iso) => {
  const date = new Date(iso)
  return date.getHours() + ":00"
}

// Format day
export const formatDay = (iso) => {
  const date = new Date(iso)
  return date.toLocaleDateString(undefined, { weekday: 'short' })
}

// Fetch weather data based on location (Open-Meteo)
export const fetchWeatherData = async (latitude, longitude) => {
  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code&hourly=temperature_2m,weather_code,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
    );

    if (!response.ok) {
      throw new Error(`Weather API error: ${response.status}`);
    }

    const data = await response.json();

    // Process data to match previous format
    const weather = {
      temp: data.current.temperature_2m,
      desc: getWeatherDesc(data.current.weather_code),
      icon: getWeatherIcon(data.current.weather_code),
      time: data.current.time,
      humidity: data.current.relative_humidity_2m || null,
    };

    // Construct hourly array
    const hourly = [];
    for (let i = 0; i < 6; i++) {
      hourly.push({
        time: data.hourly.time[i],
        values: {
          temperature: data.hourly.temperature_2m[i],
          weatherCode: data.hourly.weather_code[i]
        }
      });
    }

    // Construct daily array
    const daily = [];
    for (let i = 0; i < 7; i++) {
      daily.push({
        time: data.daily.time[i],
        values: {
          temperatureMax: data.daily.temperature_2m_max[i],
          temperatureMin: data.daily.temperature_2m_min[i],
          weatherCodeMax: data.daily.weather_code[i]
        }
      });
    }

    return { weather, hourly, daily };
  } catch (error) {
    console.error("Error fetching weather data:", error);
    throw error;
  }
};