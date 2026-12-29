# AI5 Offline Behavior Report

## 1. Offline / Disconnected Guarantees
- **No External LLM Calls**: Intent classification, safety validation, hybrid retrieval, and response generation run locally in Node.js.
- **Database Disconnected (`isDbConnected() === false`)**: `list_user_farms`, `get_notifications`, and farm resolution return `OFFLINE_OR_DB_UNAVAILABLE` / `DB_UNAVAILABLE` cleanly without throwing unhandled exceptions or inventing farm data.
- **Weather Provider Timeout / Offline**: `fetchJsonTimeout(url, 6000)` catches network failures and returns `WEATHER_PROVIDER_UNAVAILABLE` without extrapolating weather values.
- **Market Cache Honesty**: When `MarketPrice` records exist from prior dates, `get_market_prices` returns `CACHED_DATED_OBSERVATION` with the exact observation date rather than claiming it is today's live price.
