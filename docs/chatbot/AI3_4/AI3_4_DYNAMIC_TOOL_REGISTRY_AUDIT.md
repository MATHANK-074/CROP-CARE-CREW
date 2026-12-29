# AI3.4 — Dynamic Tool Registry Audit

All 13 tool candidates in `tool_routing_registry.json` have `chatbotDirectExecutionAllowed: false` and were audited against actual Express routes:

| Tool Name | HTTP & Endpoint | Route File | Auth / Ownership | Verified Notes |
|---|---|---|---|---|
| `get_farm_weather` | `GET /api/weather/farm/:farmId` | `server/routes/weather.js` | Auth + Farm | Returns `current`, `todayForecast`, `hourlyForecast`, and `openMeteo.dailyForecast` (empty `[]` if Open-Meteo unavailable) |
| `list_user_farms` | `GET /api/farms` | `server/routes/farms.js` | Auth + User | User-scoped farms |
| `list_active_crops` | `GET /api/farms/:farmId/cultivations` | `server/routes/farmModules.js` | Auth + Farm | Active cultivation cycles |
| `get_farm_tasks` | `GET /api/farms/:farmId/tasks` | `server/routes/farmModules.js` | Auth + Farm | Tasks + summary counts |
| `create_confirmed_followup_task` | `POST /api/tools/treatment-recovery/follow-up-task` | `server/routes/treatmentRecovery.js` | Auth + Farm | Mutation; requires `confirmed === true`, blocks chemical spray, deduplicates |
| `get_latest_soil_report` | `GET /api/farms/:farmId/soil-reports` | `server/routes/soilHealth.js` | Auth + Farm | Farm soil reports |
| `evaluate_crop_suitability` | `POST /api/tn-crop-recommendations` | `server/routes/tnCropRecommendations.js` | Auth | Deterministic; offline mobile core also exists |
| `get_treatment_recovery_advisory` | `POST /api/tools/treatment-recovery/advisory` | `server/routes/treatmentRecovery.js` | Auth + Farm | Chemical dosages withheld |
| `analyze_plant_disease` | `POST /api/tools/disease/predict` | `server/routes/toolsDisease.js` | Auth | Image screening only |
| `identify_crop_pest` | `POST /api/tools/pest/identify` | `server/routes/toolsPest.js` | Auth | Chemical guidance withheld |
| `get_livestock_summary` | `GET /api/livestock` | `server/routes/livestock.js` | Auth | Herd/milk summary; feed inventory is `/api/feed` (`feed.js`) and breeding is `/api/reproductive` (`reproductive.js`) |
| `get_market_prices` | `GET /api/market/prices` | `server/routes/market.js` | Public | `/api/market/prices` is unauthenticated; `/api/market/my-crops` requires auth |
| `get_notifications` | `GET /api/notifications` | `server/routes/notifications.js` | Auth | User-scoped alerts & unread count |
