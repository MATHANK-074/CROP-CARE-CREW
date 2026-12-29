# Adaptive Crop Engine — Repository Audit (Phase A)

**Scope:** Turmeric, Tomato, Potato, Carrot, Garlic, Onion  
**Mode:** Online-first (MongoDB authoritative; existing offline infrastructure preserved untouched)

## 1. Existing Architecture & Verified Paths
- **Frontend Today's Tasks:** `app/src/components/home/HomeTodayTasks.jsx` — fetches `GET /api/tasks/daily`, previews up to 3 tasks, supports `PATCH /api/tasks/:id/complete` and `PATCH /api/tasks/:id/status`.
- **Backend Daily Generator:** `server/services/dailyGeneration.js` (326 lines) — `generateDailyTasksForCrop` (lines 6–90) queries 30-day `Activity` records, computes `cropAge` from `crop.plantingDate`, and defaults `daysSinceWater` to `5` when no watering record exists (line 49), triggering `URGENT - Water <Crop>` when `daysSinceWater > waterInterval + 2`.
- **Backend Recommendation Generator:** `server/services/taskRecommendationGenerator.js` (line 169: seedling watering template).
- **Backend Routes (`server/routes/`):** `tasks.js`, `crops.js`, `activities.js`, `soil.js`, `soilHealth.js`, `sensor.js`, `hardware.js`, `disease.js`, `intelligence.js`.

## 2. Hardcoded Logic & Gaps
- **Irrigation:** No live weather/rainfall or soil moisture/IoT check in `dailyGeneration.js`; missing watering records default to `5` days → false `URGENT`.
- **Crop Coverage:** No dedicated profiles for Turmeric, Potato, Carrot, Garlic, or Onion in `dailyGeneration.js`.
- **Lifecycle:** Estimated solely from `plantingDate` without farmer-confirmed stage overrides.
- **Database & Safety:** No versioned `CultivationPlan` or `PlanRevision` audit trail; no idempotent `occurrenceKey` across schedulers.
