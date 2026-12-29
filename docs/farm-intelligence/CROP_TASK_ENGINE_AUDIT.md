> **Phase C.0** The proposed phase sequence and JavaScript profile plan are superseded by [the approved roadmap](IMPLEMENTATION_ROADMAP.md). Historical audit retained.

# KrishiGuard — Crop-Specific Intelligent Task Engine: Phase A Architecture Audit

**Status:** Audit Only (No application source files modified)  
**Target Crops (Phase B+):** Turmeric, Tomato, Potato, Carrot, Garlic, Onion (extensible to future crops)

---

## 1. Current Architecture & Data Flow

1. **Frontend (`HomeTodayTasks.jsx`):**
   - Path: `app/src/components/home/HomeTodayTasks.jsx`
   - Fetches `GET /api/tasks/daily` with `Authorization: Bearer <token>`.
   - Counts pending tasks (`status !== 'completed' && status !== 'skipped'`), previews up to 3 rows, maps `task.category` via `getCategoryIcon` / `formatCategory`, and dispatches `PATCH /api/tasks/:id/complete` and `PATCH /api/tasks/:id/status`.
2. **Backend Daily Generator (`dailyGeneration.js`):**
   - Path: `server/services/dailyGeneration.js` (326 lines)
   - `generateDailyTasksForCrop(crop, today, dayOfWeek, maxTasksPerDay = 5)` (lines 6–90):
     - Queries `Activity` records for the last 30 days (`crop: crop._id, user: userId`).
     - Computes `cropAge` from `crop.plantingDate`.
     - **Irrigation (lines 39–90):** Only runs when `crop.status === 'Growing'`. Checks `Activity` (`watering`/`irrigation`) or `crop.lastIrrigation`. **Defaults `daysSinceWater` to `5`** when no watering record exists (line 49). Uses hardcoded `waterInterval` (`1` for rice/paddy/lettuce/spinach, `3` for wheat/corn/maize, `2` for tomato/pepper/default). Marks `URGENT` (`priority: 'high'`) when `daysSinceWater > waterInterval + 2` (`5 > 4` → `true`).
     - **Fertilization (lines 94–110+):** Rule-based checks on `cropAge` (e.g. `18–24` days, `42–48` days) and `daysSinceFertilizer`.
3. **Backend Recommendation Generator (`taskRecommendationGenerator.js`):**
   - Path: `server/services/taskRecommendationGenerator.js`
   - Contains crop-specific seedling watering templates (e.g., line 169: ``Water ${crop.name} seedlings carefully``).
4. **Related Backend Routes (`server/routes/`):**
   - `tasks.js`, `crops.js`, `activities.js`, `soil.js`, `soilHealth.js`, `sensor.js`, `hardware.js`, `disease.js`, `intelligence.js`.

---

## 2. Hardcoded Values & Implementation Gaps

- **No Live Weather/Rainfall Check:** `dailyGeneration.js` does not query live weather or rainfall forecasts before generating `URGENT` irrigation tasks; `generationFactors.weather` only stores `{ daysSinceWater }`.
- **No Soil Moisture / Soil Report Integration:** Neither IoT soil moisture readings (`/api/hardware/devices`, `/api/sensor`) nor manual soil health reports (`/api/soil-health/reports`) are consulted by `dailyGeneration.js`.
- **Missing Crop Profiles:** Onion, Turmeric, Potato, Carrot, and Garlic have no dedicated irrigation/lifecycle profiles in `dailyGeneration.js` and fall through to the generic `waterInterval = 2` default.
- **False `URGENT` Priority:** Any newly registered `Growing` crop without a logged watering `Activity` defaults to `daysSinceWater = 5`, immediately triggering `URGENT - Water <Crop>`.
- **Offline Task Queue:** `HomeTodayTasks.jsx` fetches directly from `/api/tasks/daily` without a local IndexedDB/localStorage cache or offline mutation queue.

---

## 3. Proposed Extensible Architecture

1. **Deterministic Rule Engine (`server/services/taskEngine/`):**
   - `TaskEngine.js`: Evaluates lifecycle-based, recurring, condition-based (weather/soil/IoT), and event-based (disease detection) rules against a normalized crop profile.
   - `PriorityCalculator.js`: Computes priority using verified soil moisture/rainfall/crop-stage rules instead of defaulting missing records to `URGENT`.
   - `Deduplicator.js`: Idempotent key (`userId + cropId + ruleId + dateBucket`) preventing duplicate generation on refresh or across schedulers.
   - `ExplainabilityFormatter.js`: Outputs English and Tamil (`ta`) explanations with source citations (TNAU / ICAR).
2. **Six Independent Crop Knowledge Profiles (`server/services/taskEngine/profiles/`):**
   - `turmeric.profile.js`, `tomato.profile.js`, `potato.profile.js`, `carrot.profile.js`, `garlic.profile.js`, `onion.profile.js` — each defining verified lifecycle stages, water intervals, and nutrient/pest rules.
3. **Migration & Implementation Plan (Awaiting Approval):**
   - **Phase B:** Create `TaskEngine` + 6 crop profile schemas (with verified TNAU/ICAR thresholds).
   - **Phase C:** Integrate weather, soil-health, and optional IoT sensor inputs into condition-based rules.
   - **Phase D:** Add offline task caching and sync queue in `HomeTodayTasks.jsx`.
