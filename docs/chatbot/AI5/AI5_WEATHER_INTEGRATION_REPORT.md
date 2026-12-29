# AI5 Weather Integration Report

## 1. Implementation (`get_farm_weather`)
- Reuses farm coordinates (`latitude`, `longitude`) from `FarmPlot` via `resolveFarmForUser`.
- Queries Open-Meteo (`https://api.open-meteo.com/v1/forecast`) with `current` (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`) and `daily` (`temperature_2m_max`, `temperature_2m_min`, `precipitation_probability_max`, `precipitation_sum`) in `Asia/Kolkata` / `timezone=auto`.

## 2. Guardrails & Failure Modes
- **Missing Coordinates**: Returns `MISSING_FARM_COORDINATES` without fabricating location or weather values.
- **Forecast Missing for Target Date**: When `intent === 'weather_forecast'` or `relativeDate.label === 'tomorrow'` and `daily.time` lacks `reqDate.isoDate`, returns `FORECAST_UNAVAILABLE` and explicitly states current conditions are not extrapolated.
- **Provider Timeout / Offline**: Catches fetch/network errors (`fetchJsonTimeout(..., 6000)`) and returns `WEATHER_PROVIDER_UNAVAILABLE` in English and Tamil.
