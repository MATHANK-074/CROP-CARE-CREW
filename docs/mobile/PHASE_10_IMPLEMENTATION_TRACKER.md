# Phase 10 — Livestock Intelligence (Dairy Cattle Foundation)

Status: **Checkpoint Implemented (Dashboard Foundation)**

## 1. Scope Implemented

- **Cow-only Livestock Dashboard** (`/livestock` in `mobile app/app/livestock.tsx`):
  1. Livestock hero (`livestock-hero.webp`, KrishiGuard branding, notifications, profile avatar, farm selector).
  2. Compact livestock summary (`Total Cows`, `Milk Today`, `Care Tasks`, `Health Alerts` in responsive 2×2 / 4-column layout; distinguishes missing records `—` from confirmed `0`).
  3. My Cows section (horizontal cow cards when cows exist; photographic empty state `"Add your first cow"` otherwise; no fabricated cow names or breeds).
  4. Today's Activities (actual scheduled cow care activities or honest empty state, linked to `/tasks`).
  5. Quick Actions 2×2 grid (`Record Milk`, `Record Feed`, `Record Vaccination`, `Record Health`).
  6. Dairy Management 5-card photographic grid (`Milk Production`, `Feed & Nutrition`, `Health & Vaccination`, `Breeding & Calving`, full-width `Income & Expenses`).
  7. Existing 6-tab bottom navigation (`activeTab="livestock"`).
- **Upcoming Route Foundation** (`mobile app/app/livestock/[section].tsx`):
  - Cleanly handles `/livestock/add-cow`, `/livestock/milk`, `/livestock/feed`, `/livestock/health`, `/livestock/breeding`, and `/livestock/finances`, clearly identifying upcoming-phase status without fake forms or success messages.

## 2. Reused Backend Capabilities

- `GET /api/livestock` (`server/routes/livestock.js`, `server/models/Livestock.js`) — filtered strictly to `Cattle` / `Cow` in `mobile app/services/livestockService.ts`.
- `GET /api/livestock/dashboard/stats` (`server/routes/livestock.js`, `BreedingRecord.js`).
- Existing `FarmContext`, `useAuth`, `useLanguage`, `FarmSelectorModal`, and `KrishiBottomNav`.

## 3. Extracted Assets (`mobile app/assets/images/livestock/`)

- `livestock-hero.webp`
- `cow-placeholder-01.webp`, `cow-placeholder-02.webp`, `cow-placeholder-03.webp`
- `milk-production.webp`, `feed-nutrition.webp`, `health-vaccination.webp`, `breeding-calving.webp`, `income-expenses.webp`

## 4. Pending Routes & Remaining Limitations

- **Pending Phases (awaiting approval):** Add Cow registration workflow (`/livestock/add-cow`), Milk Production (`/livestock/milk`), Feed & Nutrition (`/livestock/feed`), Health & Vaccination (`/livestock/health`), Breeding & Calving (`/livestock/breeding`), Dairy Income & Expenses (`/livestock/finances`), and Poultry (separate future phase).
- **Backend Farm Scoping Limitation:** `server/models/Livestock.js` currently scopes records by `user` (`user: req.user.id`) without a `farmId` field. `livestockService.ts` filters by `farmId` when present on a record, and awaits backend `farmId` migration in the Add Cow registration phase.
- **Offline SQLite Cache:** Livestock records currently use in-memory per-farm caching (`cacheByFarmRef`); persistent SQLite livestock tables will be added with the cow registration & milk logging phases.

---

# Phase 10.3 — Add Cow Registration

Status: **Implemented**

## Implemented Features

- **5-Step Cow Registration Workflow** (`mobile app/app/livestock/add-cow.tsx`):
  - Intro overview + segmented 5-step progress indicator.
  - **Step 1 (Cow Identity):** Optional camera/gallery photo (`expo-image-picker` + `optimizeProfileImage`), required cow name/ID label, optional ear tag (with duplicate check), auto-generated `cowId`.
  - **Step 2 (Breed & Age):** 2-column breed grid (`Jersey`, `HF`, `Kangayam`, `Gir`, `Sahiwal`, `Crossbred`, `Other Breed`, `Not Sure`) + DOB / approximate age / unknown age with future-date & range validation.
  - **Step 3 (Milk Production):** Mutually exclusive lactation status (`Lactating`, `Dry`, `Heifer`, `Not sure`) + optional baseline morning/evening litres (cleared when switching away from `Lactating`).
  - **Step 4 (Breeding & Health):** All optional fields defaulting to `Not Recorded` (never defaulting health to `Healthy`).
  - **Step 5 (Review & Register):** Edit links per section, duplicate-submission guard, and automatic dashboard refresh on return.
- **Backend Cow Registration API** (`server/models/Livestock.js`, `server/routes/livestock.js`):
  - Added `POST /api/livestock/cows` with strict `user` + `farmId` (`FarmPlot`) ownership validation, `idempotencyKey` deduplication, `earTag` uniqueness (`409 DUPLICATE_EAR_TAG`), birth date & milk quantity validation, and `?farmId=` filtering on `GET /api/livestock`.
- **Draft & Offline Handling** (`mobile app/services/livestockService.ts`):
  - Persists drafts per `userId:farmId` in `AsyncStorage`, preserving progress on back navigation and saving offline submissions as `pending_sync` until connectivity returns.

---

# Phase 10.3.1 — Cow Registration Root-Cause Fix & Adaptive Cattle Lifecycle

Status: **Implemented & Verified**

## Root Cause Fixed (`POST /api/livestock/cows` HTTP 500)

- `apiRequest()` in `mobile app/services/api/client.ts` already calls `JSON.stringify(body)` internally; `livestockService.ts` previously passed `body: JSON.stringify(payload)`, double-stringifying the JSON payload (`"{\"farmId\":...}"`). Express `body-parser` threw `SyntaxError (entity.parse.failed)`, which the Express error handler turned into HTTP 500.
- Fixed `livestockService.ts` to pass the plain object `body: payload`, enforced a submission lock with stable `idempotencyKey`, preserved drafts on failure, and fixed `Livestock.js` compound `idempotencyKey` index from `sparse: true` to `partialFilterExpression: { idempotencyKey: { $type: 'string' } }` so multiple animals without an `idempotencyKey` never trigger false `409` duplicate-key errors.

## Adaptive 3-Stage Cattle Registration & Dashboard Updates

- **3-Stage Adaptive Workflow (`mobile app/app/livestock/add-cow.tsx`):**
  - **Step 0 (Life Stage):** `Newborn Calf` (3 steps), `Growing Calf` (3 steps), `Adult Cow` (5 steps).
  - **Newborn Calf:** Sex selection, optional Mother Cow link (suggests & confirms breed), DOB defaulting to today, optional birth weight (kg), and health status; hides all dairy/lactation/pregnancy fields.
  - **Growing Calf:** Sex selection, breed, age, optional current weight (kg), and health status; hides adult dairy/pregnancy fields.
  - **Adult Cow:** Full 5-step registration with lactation status, morning/evening milk litres, breeding, and health.
  - **Lifecycle Progression (`PATCH /api/livestock/cows/:id/life-stage`):** Progresses `newborn_calf -> growing_calf -> adult_cow` while preserving permanent `cowId` and `tagId`.
- **Breed Assets & Review Formatting:**
  - Re-extracted clean borderless WebP breed cards in `mobile app/assets/images/livestock/registration/` (`65-80 dp` image height) with compact `Other Breed` and `Not Sure` buttons.
  - Review screen displays human-readable English/Tamil labels (never raw enums) and separates DOB from calculated age (`Newborn (0 days old)` when DOB is today).
- **Dashboard (`mobile app/app/livestock.tsx`):**
  - Updated to `My Cattle` / `Total Cattle`, showing each animal's localized life-stage label and excluding calves/males from lactating cow counts and milk prompts.

## Verification

- `npx tsc --noEmit` (`mobile app`): passed (exit code 0).
- `node --test tests/cowRegistration.test.js` (`server`): 5/5 tests passing (adult cow + idempotency, minimal cow + `409 DUPLICATE_EAR_TAG`, future DOB/negative milk/cross-user farm rejection, newborn female/male calves without adult dairy/pregnancy fields, growing calf + `PATCH /api/livestock/cows/:id/life-stage`).

---

# Phase F2 — Intelligent Cattle Classification Engine

Status: **Implemented & Verified (Awaiting Approval for F3)**

- Implemented `server/services/livestock/cattleClassificationService.js` (`classifyCattle`, `calculateCattleAge`, `normalizeCattleProfile`, `validateCattleConditions`, `getApplicableFeedProfiles`, `getMissingFeedInputs`, `detectFeedProfileChanges`).
- Added additive `weaningStatus`, `malePurpose`, `dietaryRestriction`, and `classificationSnapshot` fields to `server/models/Livestock.js`.
- Added `GET /api/livestock/:id/classification`, `PATCH /api/livestock/:id/classification-inputs`, and `classification` enrichment on `GET /api/livestock` in `server/routes/livestock.js`.
- Added English/Tamil localization in `mobile app/services/cattleClassificationLabels.ts` and minimal **Feed Profile Summary** view in `mobile app/app/livestock.tsx`.
- Verified with `node --test tests/cattleClassification.test.js tests/cowRegistration.test.js` (11/11 passing) and `npx tsc --noEmit` (exit code 0). Report: `docs/livestock-feed/PHASE_F2_CLASSIFICATION_REPORT.md`.

---

# Phase F3 — Personalized Cattle Feed Recommendation Engine

Status: **Implemented & Verified (Awaiting Approval for F4)**

- Saved F1 dataset `server/data/livestock/tamil_nadu_cattle_feed_v1.json` (30 feeds) and created `server/data/livestock/cattle_feed_rules_v1.json`.
- Implemented `server/services/livestock/feedCatalogueService.js` and `server/services/livestock/feedRecommendationService.js` supporting Modes A/B/C (`available_feed`, `balanced_guidance`, `budget_comparison`), multi-profile merging, dietary restrictions, quantity/session validation, and cost comparison.
- Added `GET /api/livestock/feed-catalogue`, `GET /api/livestock/:id/feed-recommendation`, and `POST /api/livestock/:id/feed-recommendation/preview` in `server/routes/livestock.js`.
- Connected `/livestock/feed` (`mobile app/app/livestock/feed.tsx`) with `feedRecommendationService.ts` (AsyncStorage offline cache + staleness check) and `feedRecommendationLabels.ts` (EN/TA).
- Verified with `node --test tests/feedRecommendation.test.js tests/cattleClassification.test.js tests/cowRegistration.test.js` (15/15 passing). Report: `docs/livestock-feed/PHASE_F3_RECOMMENDATION_ENGINE_REPORT.md`.

---

# Phase F4 — Individual Cattle Feed Plan Management

Status: **Implemented & Verified (Awaiting Approval for F5)**

- Created `server/models/CattleFeedPlan.js` with partial unique active-plan index and `idempotencyKey` index.
- Implemented `server/services/livestock/cattleFeedPlanService.js` (create, draft, activate, revision history, pause/resume, copy with target revalidation, compatible unit & calendar-month cost calculation, lifecycle review marking, and combined farm requirements).
- Added 9 F4 endpoints and lifecycle review hooks in `server/routes/livestock.js`.
- Extended `mobile app/app/livestock/feed.tsx` with Overview, Details, Editor, History, and Copy modals using `cattleFeedPlanService.ts` and `feedPlanLabels.ts` (EN/TA).
- Verified with `node --test tests/cattleFeedPlan.test.js tests/feedRecommendation.test.js tests/cattleClassification.test.js tests/cowRegistration.test.js` (19/19 passing). Report: `docs/livestock-feed/PHASE_F4_INDIVIDUAL_FEED_PLANS_REPORT.md`.

---

# Phase F4.1 — Premium Feed & Nutrition Mobile UI

Status: **Implemented & TypeScript Verified (Awaiting Approval for F5)**

- Extracted 8 WebP assets into `mobile app/assets/images/livestock/feed/`.
- Implemented `FeedPlanFlowContext.tsx`, `FeedSharedComponents.tsx`, and all 8 modular Feed & Nutrition screens (`app/livestock/feed.tsx`, `select-cattle.tsx`, `select-feed.tsx`, `recommendations.tsx`, `create-plan.tsx`, `review.tsx`, `details.tsx`, `requirements.tsx`).
- Report: `docs/livestock-feed/PHASE_F4_1_UI_IMPLEMENTATION_REPORT.md`.

---

# Revised F1 V2 — Automatic Cattle Care Knowledge Foundation

Status: **Implemented & Verified (Awaiting Approval for F2 V2)**

- **Architecture Shift:** Primary workflow moves to `Register Cattle → Automatic Classification → Default Care Guidance → Today's Activities → Farmer Records Actual Work`, while preserving existing F1–F4 feed plans as an optional advanced feature.
- Created `server/data/livestock/cattle_care_knowledge_v1.json` (28 bilingual templates across 6 categories supporting all 11 F2 profiles, distinguishing low-risk daily observations from unverified review-only clinical/veterinary reminders).
- Created `server/services/livestock/cattleCareKnowledgeService.js` (`loadCattleCareKnowledge`, `validateCareTemplates`, `getCareTemplatesByProfile`, `getCareTemplateById`, `getApplicableCareCategories`, `getRequiredAnimalInputs`, `getAutomationEligibleTemplates`).
- Verified with `node --test tests/cattleCareKnowledge.test.js tests/cattleFeedPlan.test.js tests/feedRecommendation.test.js tests/cattleClassification.test.js tests/cowRegistration.test.js` (23/23 passing). Report: `docs/livestock-feed/PHASE_F1_V2_CATTLE_CARE_KNOWLEDGE_REPORT.md`.

---

# Phase F2 V2 — Automatic Cattle Care Profile

Status: **Implemented & Verified (Awaiting Approval for F3 V2)**

- Audited all 28 F1 V2 templates (`15` KB `automationEligible: true`, `3` `farmer_configured_recurring` gated as `farmer_configuration_required`, `11` `unverified_review_only`, `4` `veterinary_confirmed_reminder`).
- Created `server/services/livestock/cattleCareProfileService.js` (`buildCattleCareProfile`, `resolveApplicableCareTemplates`, `evaluateCareEligibility`, `mergeCareProfiles`, `resolveCareRestrictions`, `identifyMissingCareInputs`, `detectCareProfileChanges`) with `requiresFeedPlan: false`.
- Added `GET /api/livestock/care-profiles?farmId=...` and `GET /api/livestock/:id/care-profile` in `server/routes/livestock.js`.
- Added `cattleCareProfileLabels.ts`, `fetchCattleCareProfile()`, and compact Automatic Care Profile display in `mobile app/app/livestock.tsx`.
- Verified with `node --test` across all 6 suites (26/26 passing). Report: `docs/livestock-feed/PHASE_F2_V2_AUTOMATIC_CARE_PROFILE_REPORT.md`.

---

# Phase F3 V2 — Automatic Cattle Care Task Generation & Lifecycle Management

Status: **Implemented & Verified (Awaiting Approval for F4 V2)**

- Created `server/services/livestock/cattleCareTaskService.js` using existing `Task` model (`generationKey` unique index, `Asia/Kolkata` / farm timezone local dates, automatic cancellation of obsolete pending tasks, and preservation of completed `done` history).
- Hooked automatic reconciliation into `server/services/farmTaskEngine.js` (`ensureFarmTasksForFarm`) and `server/routes/livestock.js` (`POST /cows`, `PATCH /cows/:id/life-stage`, `PATCH /:id/classification-inputs`), plus added `POST /care-tasks/reconcile`, `PATCH /:id/care-routines`, and `POST /:id/archive`.
- Integrated `All` / `Crops` / `Cattle Care` / `Feeding` filters, bilingual titles/warnings, and cattle origin labels into `mobile app/components/tasks/TaskViews.tsx` and `farmModulesService.ts`.
- Verified with `node --test` across all 7 suites (29/29 passing) and `npx tsc --noEmit` (exit code 0). Report: `docs/livestock-feed/PHASE_F3_V2_AUTOMATIC_CARE_TASK_GENERATION_REPORT.md`.

---

# Phase F4 V2 — Complete Cattle Care Integration, Hardening & Production Readiness

Status: **Implemented & Automated-Test Verified (Physical Android Verification Pending)**

- Optimized `server/services/livestock/cattleCareTaskService.js` to batch-load feed plans & existing tasks and use `insertMany` + `bulkWrite` (50 cows / 475 tasks reconciled in `1,047 ms`, idempotent re-run in `211 ms`).
- Hardened `PATCH /api/livestock/:id/care-routines` with strict `ALLOWED_FARMER_ROUTINE_IDS` whitelist, `farmer_reported_veterinary_instruction` source tagging, and `cancelVeterinaryReminderId` support; added `GET /api/livestock/:id/care-summary`.
- Enhanced `mobile app/app/livestock.tsx` cattle summary modal with real pending/completed counts, routine enable/disable toggles, farmer-reported vet reminders, and care history; added individual cattle filter pills in `TaskViews.tsx`.
- Verified with `node --test` across all 8 suites (**32/32 passing**) and `npx tsc --noEmit` (exit code 0). Reports: `PHASE_F4_V2_COMPLETE_INTEGRATION_REPORT.md`, `CATTLE_CARE_V2_FINAL_VERIFICATION_REPORT.md`, and `CATTLE_CARE_ANDROID_TEST_CHECKLIST.md`.


## Livestock UI Redesign V1 (2026-12-24)

- **Status:** Implemented & TypeScript Verified (`npx tsc --noEmit` passed with exit code `0`); Live Expo Web Preview & Physical Android Verification Pending.
- **Scope:** Strictly UI/UX redesign preserving F1–F4 V2 backend, auth/farm isolation, offline-first behavior, and English/Tamil localization.
- **Report:** [PHASE_LIVESTOCK_UI_REDESIGN_V1_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_LIVESTOCK_UI_REDESIGN_V1_REPORT.md)
- **Deliverables:**
  - Shared V1 theme & components: `components/livestock/v1/LivestockV1Shared.tsx`
  - 10 optimized WebP assets in `assets/images/livestock/v1/` (`herd-inventory-bg.webp` generated via Nano Banana; remaining 9 sourced from local South Indian livestock WebPs due to Nano Banana HTTP 503 / subagent output read `PermissionError`)
  - 7 redesigned screens: `app/livestock.tsx`, `app/livestock/herd.tsx`, `app/livestock/cattle-profile.tsx`, `app/livestock/feed-inventory.tsx` (preview UI), `app/livestock/reproduction.tsx`, `app/livestock/care-activities.tsx`, `app/livestock/notifications.tsx` (UI foundation)
- **Next Gate:** Awaiting explicit user approval before any backend inventory, reproduction, or notification implementation.


## FI2 — Feed Catalogue & Add Stock (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests\feedInventoryFi2.test.js` passed `2/2`; `npx tsc --noEmit` passed); Automated screenshots & physical Android pending.
- **Report:** [PHASE_FI2_ADD_STOCK_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI2_ADD_STOCK_REPORT.md)
- **Next Gate:** Awaiting explicit user approval before starting FI3 (Record Usage & Stock Deduction).


## FI3 — Actual Feed Usage & Automatic Stock Deduction (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests\feedInventoryFi2.test.js tests\feedInventoryFi3.test.js` passed `5/5`; `npx tsc --noEmit` passed); Automated screenshots & physical Android pending.
- **Report:** [PHASE_FI3_RECORD_USAGE_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI3_RECORD_USAGE_REPORT.md)
- **Next Gate:** Awaiting explicit user approval before proceeding to the next phase.


## FI4 — Feed Wastage & Stock Correction (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js` passed `7/7`; `npx tsc --noEmit` passed); Automated screenshots, crash-kill recovery test & physical Android pending.
- **Report:** [PHASE_FI4_WASTAGE_CORRECTION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI4_WASTAGE_CORRECTION_REPORT.md)
- **Next Gate:** Awaiting explicit user approval before starting FI5.


## FI5 — Feed Consumption & Cost Analytics (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js tests/feedInventoryFi5.test.js` passed `9/9`; `npx tsc --noEmit` passed); Automated screenshots, crash-kill recovery test & physical Android pending.
- **Report:** [PHASE_FI5_ANALYTICS_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI5_ANALYTICS_REPORT.md)
- **Next Gate:** Awaiting explicit user approval before starting FI6.


## FI6 — Low Stock Alerts & Smart Feed Reminders (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js tests/feedInventoryFi5.test.js tests/feedInventoryFi6.test.js` passed `12/12`; `npx tsc --noEmit` passed); Remote push delivery, automated screenshots, crash-kill recovery test & physical Android pending.
- **Report:** [PHASE_FI6_ALERTS_NOTIFICATIONS_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI6_ALERTS_NOTIFICATIONS_REPORT.md)
- **Next Gate:** Awaiting explicit user approval before starting FI7 (Farm Finance Integration).


## FI7 — Feed Inventory & Farm Finance Integration (2026-12-24)

- **Status:** Implemented & Verified (`node --test tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js tests/feedInventoryFi5.test.js tests/feedInventoryFi6.test.js tests/feedInventoryFi7.test.js` passed `14/14`; `npx tsc --noEmit` passed); Consolidated FI1–FI7 final review pending.
- **Report:** [PHASE_FI7_FINANCE_INTEGRATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-feed/PHASE_FI7_FINANCE_INTEGRATION_REPORT.md)
- **Next Gate:** Awaiting explicit user approval to begin the comprehensive FI1–FI7 final review and stabilization phase.


## Milk Production Module (MP1–MP7, 2026-12-24)

- **Status:** MP1 & MP2 Implemented & Verified (`node --test tests/milkProductionMp2.test.js tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js tests/feedInventoryFi5.test.js tests/feedInventoryFi6.test.js tests/feedInventoryFi7.test.js` passed `16/16`; `npx tsc --noEmit` passed); Browser screenshots & physical Android testing pending.
- **Reports:** [PHASE_MP1_UI_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-milk/PHASE_MP1_UI_REPORT.md), [PHASE_MP2_RECORDING_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-milk/PHASE_MP2_RECORDING_REPORT.md), [MILK_PRODUCTION_FINAL_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-milk/MILK_PRODUCTION_FINAL_REPORT.md)
- **Next Gate:** Stopping after MP2; awaiting explicit approval before proceeding to MP3–MP7 verification/refinement or another livestock module.


## Dairy Income & Expenses — Frontend Implementation (2026-12-25)

- **Status:** Frontend Implemented & TypeScript Verified (`npx tsc --noEmit` passed with `0` errors); Strictly frontend-only with isolated `(userId, farmId)` `AsyncStorage` preview store. Browser screenshots & physical Android testing pending.
- **Report:** [DAIRY_FINANCE_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-finance/DAIRY_FINANCE_FRONTEND_REPORT.md)
- **Next Gate:** Awaiting explicit approval before starting Dairy Income & Expenses backend/MongoDB integration.


## Dairy Income & Expenses — Backend, MongoDB Integration & Verification (2026-12-25)

- **Status:** Stabilized & Verified (`node --test --test-concurrency=1` across 9 suites: **29/29 passed**, including `dairyFinance.test.js` `7/7`, `dairyStabilization.test.js` `6/6` with `SIGKILL` crash recovery, multi-process concurrency, healthcare/reproduction cost sync, and Unicode Tamil PDF export; `npx tsc --noEmit` `0` errors; backend port `5001` & Expo port `8082` HTTP `200`). Physical Android testing remains pending.
- **Reports:** [DAIRY_FINANCE_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-finance/DAIRY_FINANCE_BACKEND_REPORT.md), [DAIRY_FINANCE_API_REFERENCE.md](file:///e:/CROP-CARE-CREW/docs/livestock-finance/DAIRY_FINANCE_API_REFERENCE.md), [DAIRY_FINANCE_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-finance/DAIRY_FINANCE_FINAL_VERIFICATION_REPORT.md), [DAIRY_FINANCE_STABILIZATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/livestock-finance/DAIRY_FINANCE_STABILIZATION_REPORT.md)
- **Next Gate:** Ready for user review at `http://localhost:8082/livestock/finances` and physical Android verification.


## Profile — Farm Preferences Full-Stack Implementation (2026-12-25)

- **Status:** Implemented & Verified (`node --test --test-concurrency=1` across 10 suites: **33/33 passed**, including `farmPreferences.test.js` `4/4`; `npx tsc --noEmit` `0` errors; backend running on port `5001`). Manual UI & physical Android verification pending.
- **Reports:** [FARM_PREFERENCES_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/FARM_PREFERENCES_FRONTEND_REPORT.md), [FARM_PREFERENCES_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/FARM_PREFERENCES_BACKEND_REPORT.md), [FARM_PREFERENCES_API_REFERENCE.md](file:///e:/CROP-CARE-CREW/docs/profile/FARM_PREFERENCES_API_REFERENCE.md), [FARM_PREFERENCES_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/FARM_PREFERENCES_FINAL_VERIFICATION_REPORT.md)


## Profile — Notification Settings & Centralized System (2026-12-25)

- **Status:** Implemented & Verified (`node --test --test-concurrency=1` across 11 suites: **37/37 passed**, including `notificationsSystem.test.js` `4/4`; `npx tsc --noEmit` `0` errors; backend running on port `5001`). Physical device push delivery & manual UI verification pending.
- **Reports:** [NOTIFICATION_SETTINGS_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/NOTIFICATION_SETTINGS_FRONTEND_REPORT.md), [NOTIFICATION_SETTINGS_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/NOTIFICATION_SETTINGS_BACKEND_REPORT.md), [NOTIFICATION_API_REFERENCE.md](file:///e:/CROP-CARE-CREW/docs/profile/NOTIFICATION_API_REFERENCE.md), [NOTIFICATION_INTEGRATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/NOTIFICATION_INTEGRATION_REPORT.md), [NOTIFICATION_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/NOTIFICATION_FINAL_VERIFICATION_REPORT.md)


## Profile — Units & Format Frontend Implementation (2026-12-25)

- **Status:** Frontend Implemented & TypeScript Verified (`npx tsc --noEmit` `0` errors); Local draft state only with live preview conversions. Manual UI verification pending.
- **Report:** [UNITS_FORMAT_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/UNITS_FORMAT_FRONTEND_REPORT.md)


### Profile & Settings — Units & Format Backend & Application-Wide Integration
- **Status:** Implemented & Verified (automated backend regression + TypeScript typecheck)
- **Backend:** Extended `FarmSetting` with `weightUnit`, `liquidVolumeUnit`, `temperatureUnit`, `dateFormat`, `timeFormat`, `numberFormat`, `decimalPrecision`, `unitsFormatVersion`, `lastUnitsFormatIdempotencyKey` (reusing `landMeasurement` shared with Farm Preferences); added `server/utils/unitConversions.js`, `server/services/unitsFormatService.js`, and `/api/profile/units-format` routes (`GET`, `PATCH`, `POST /reset`).
- **Mobile & Sync:** Added `utils/unitConversions.ts`, `utils/unitFormatters.ts`, `context/UnitsFormatContext.tsx` (mounted in `app/_layout.tsx`), offline queue & `(userId)`-isolated cache in `services/unitsFormatService.ts`, sync flush in `FarmContext.tsx`, and display formatting integration in `HomeWeatherCard.tsx`, `my-farms.tsx`, and `livestock/milk-production.tsx`.
- **Verification:** `node --test --test-concurrency=1` across 12 backend suites **41/41 passed** (`unitsFormatPreferences.test.js` 4/4); mobile `npx tsc --noEmit` **0 errors**.
- **Reports:** [UNITS_FORMAT_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/UNITS_FORMAT_BACKEND_REPORT.md), [UNITS_FORMAT_API_REFERENCE.md](file:///e:/CROP-CARE-CREW/docs/profile/UNITS_FORMAT_API_REFERENCE.md), [UNITS_FORMAT_INTEGRATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/UNITS_FORMAT_INTEGRATION_REPORT.md), [UNITS_FORMAT_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/UNITS_FORMAT_FINAL_VERIFICATION_REPORT.md)


### Profile & Settings — Sync Settings Frontend
- **Status:** Frontend UI & Read-Only Queue Inspection Implemented
- **Routes:** `/profile/sync-settings`, `/profile/sync-pending`, `/profile/sync-history`, `/profile/sync-failed`
- **Features:** Dark forest-green Sync Status card, Pending/Synced/Failed summary cards, preference dependency toggles (`Automatic Sync`, `Sync on Reconnection`, `Wi-Fi Only Media Uploads`, `Background Sync`, `Preferred Sync Interval`), conditional Save/Reset + 3s toast + unsaved-changes guard, and read-only Pending/History/Failed management screens with English & Tamil localization.
- **Report:** [SYNC_SETTINGS_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/SYNC_SETTINGS_FRONTEND_REPORT.md)


### Profile & Settings — Sync Settings Backend, Background Logic & Offline Synchronization
- **Status:** Implemented & Verified (46/46 backend regression tests + 0 mobile TypeScript errors)
- **Backend:** Extended `FarmSetting` with `automaticSyncEnabled`, `syncOnReconnect`, `backgroundSyncEnabled`, `preferredSyncIntervalMinutes` (`15 | 30 | 60`), `syncSettingsVersion`, `lastSyncSettingsIdempotencyKey`; added `server/services/syncSettingsService.js` and `/api/profile/sync-settings` (`GET`, `PATCH`, `POST /reset`) with obsolete `wifiOnlyMediaUploads` safely ignored.
- **Mobile & Sync:** Removed `wifiOnlyMediaUploads` completely; broke `farmModulesService.ts` <-> `farmOutboxService.ts` require cycle via `farmPassportCache.ts`; implemented `syncCoordinator.ts`, `backgroundSyncTask.ts`, `SyncContext.tsx` (mounted in `_layout.tsx`), durable 30-day/200-item Sync History, Home header sync pill integration, and live Sync Settings / Pending / History / Failed screens.
- **Reports:** [SYNC_SETTINGS_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/SYNC_SETTINGS_BACKEND_REPORT.md), [SYNC_SETTINGS_API_REFERENCE.md](file:///e:/CROP-CARE-CREW/docs/profile/SYNC_SETTINGS_API_REFERENCE.md), [SYNC_SETTINGS_INTEGRATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/SYNC_SETTINGS_INTEGRATION_REPORT.md), [SYNC_SETTINGS_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/SYNC_SETTINGS_FINAL_VERIFICATION_REPORT.md)


### Profile & Settings — Offline Storage & Data Usage Frontends
- **Status:** Frontend UI & Read-Only Inspection Implemented (`npx tsc --noEmit` verified)
- **Routes:** `/profile/offline-storage`, `/profile/offline-media`, `/profile/data-usage`
- **Features:** Forest-green storage/usage summary cards, segmented storage bar, Protected Records & Pending Operations cards, 7-category Storage Breakdown, Manage Offline Media filters & protected badges, Data Usage reporting periods, informational Mobile/Wi-Fi cards, Daily Bar Chart & Module breakdown (honest `Not Available` where instrumentation is pending), Data Saving Preferences with `isDirty` Save/Reset + 3s toast + unsaved-changes guard, and English/Tamil localization.
- **Reports:** [OFFLINE_STORAGE_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/OFFLINE_STORAGE_FRONTEND_REPORT.md), [DATA_USAGE_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/DATA_USAGE_FRONTEND_REPORT.md)


### Profile & Settings — Offline Storage & Data Usage Backend & Functionality
- **Status:** Implemented & Verified (52/52 backend regression tests + 0 mobile TypeScript errors)
- **Backend:** Extended `FarmSetting` with `dataSaverMode`, `autoDownloadMedia`, `preloadContent`, `imageUploadQuality`, `dataUsageVersion`, `lastDataUsageIdempotencyKey`; added `server/services/dataUsageService.js` and `/api/profile/data-usage-preferences` (`GET`, `PATCH`, `POST /reset`).
- **Mobile:** Implemented real user-scoped storage measurement, SQLite `PRAGMA` measurement (native), Protected Local Data Registry, lock-guarded `clearTemporaryCache` & `removeEligibleCachedMedia`, serialized 90-day network usage instrumentation (`dataUsageTracker.ts` + `api/client.ts`), `DataUsageContext.tsx`, `getEffectiveDataUsagePolicy`, and `IMAGE_QUALITY_PRESETS` on ordinary farm cover photos.
- **Reports:** [OFFLINE_STORAGE_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/OFFLINE_STORAGE_BACKEND_REPORT.md), [DATA_USAGE_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/DATA_USAGE_BACKEND_REPORT.md), [OFFLINE_STORAGE_DATA_USAGE_FINAL_VERIFICATION_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/OFFLINE_STORAGE_DATA_USAGE_FINAL_VERIFICATION_REPORT.md)


### Profile & Settings — Account Security Frontend
- **Status:** Frontend UI & Read-Only Auth Inspection Implemented (`npx tsc --noEmit` verified)
- **Routes:** `/profile/account-security`, `/profile/verify-email`, `/profile/verify-mobile`, `/profile/change-password`, `/profile/sign-in-methods`, `/profile/two-step-verification`, `/profile/active-sessions`, `/profile/security-activity`, `/profile/account-recovery`
- **Report:** [ACCOUNT_SECURITY_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/ACCOUNT_SECURITY_FRONTEND_REPORT.md)


### Profile & Settings — Account Security Backend & Gmail OTP Integration
- **Status:** Implemented & Verified (55/55 backend regression tests + 0 mobile TypeScript errors)
- **Backend:** Extended `User` (`emailVerified`, `emailVerifiedAt`, `passwordChangedAt`, `authVersion`); added `SecurityOTP`, `PasswordResetToken`, `AuthSession`, `SecurityActivity`; implemented `emailService.js`, `securityOTPService.js`, `authSessionService.js`, `securityActivityService.js`, Forgot Password 3-step APIs, and `/api/profile/account-security/*` endpoints.
- **Frontend:** Removed Google Sign-in from `auth.tsx`, `register.tsx`, and `sign-in-methods.tsx`; implemented `/forgot-password` 3-step OTP recovery; connected Account Security, Verify Email, Change Password (15-char policy), Active Sessions, Security Activity, and Account Recovery to real APIs; kept Mobile Verification & Two-Step Verification deferred.
- **Reports:** [ACCOUNT_SECURITY_BACKEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/ACCOUNT_SECURITY_BACKEND_REPORT.md), [GMAIL_SMTP_SETUP_GUIDE.md](file:///e:/CROP-CARE-CREW/docs/profile/GMAIL_SMTP_SETUP_GUIDE.md)


### Profile & Settings — Privacy & Data, Help Center, Feedback & About KrishiGuard Frontends
- **Status:** Frontend Implemented & TypeScript Verified (`npx tsc --noEmit` exit code `0`)
- **Routes:**
  - **Privacy & Data:** `/profile/privacy-data`, `/profile/privacy-policy`, `/profile/terms-conditions`, `/profile/app-permissions`, `/profile/download-data`, `/profile/privacy-preferences`, `/profile/delete-account`
  - **Help Center:** `/profile/help-center`, `/profile/help-category`, `/profile/help-article` (backed by 24 EN/TA articles & 15 EN/TA FAQs in `data/helpArticles.ts`)
  - **Feedback:** `/profile/feedback`, `/profile/feedback-history`, `/profile/feedback-details`
  - **About KrishiGuard:** `/profile/about`, `/profile/our-team`, `/profile/app-features`, `/profile/whats-new`, `/profile/open-source-licenses`, `/profile/contact-us`
- **Reports:** [PRIVACY_DATA_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/PRIVACY_DATA_FRONTEND_REPORT.md), [HELP_SUPPORT_FRONTEND_REPORT.md](file:///e:/CROP-CARE-CREW/docs/profile/HELP_SUPPORT_FRONTEND_REPORT.md)
