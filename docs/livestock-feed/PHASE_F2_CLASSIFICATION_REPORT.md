# Phase F2 — Intelligent Cattle Classification Engine Report

Status: **Implemented & Verified (Automated Backend + TypeScript)**
Date: `2026-12-24`

---

## 1. Existing Schema Findings

Inspected `server/models/Livestock.js`, `server/models/BreedingRecord.js`, `server/models/MilkLog.js`, `server/models/FeedPlanOverride.js`, `server/routes/livestock.js`, and `mobile app/services/livestockService.ts`:

- `Livestock.js` already stores `farmId`, `cowId`, `tagId`, `earTag`, `species`, `category`, `cattleStage`, `lifeStage`, `sex`, `gender`, `birthDate`, `approxAgeYears`, `approxAgeMonths`, `weight`, `birthWeight`, `currentWeight`, `lactationStatus`, `status`, `baselineMorningMilkLiters`, `baselineEveningMilkLiters`, `breedingSummary`, and `healthSummary`.
- Legacy records may only have `category` (`Cow`/`Calf`/`Bull`), `gender`, `status` (`Milking`/`Dry`/`Pregnant`/`Heifer`), `lifeStage`, and `weight` without `cattleStage` or `sex`.
- `FeedPlanOverride.js` already stores farmer- or veterinarian-modified feeding plan overrides.
- Added strictly additive, non-destructive optional fields to `Livestock.js`:
  - `weaningStatus` (`milk_dependent` | `weaning` | `weaned` | `not_applicable` | `unknown`, default `unknown`)
  - `malePurpose` (`growing` | `maintenance` | `breeding` | `agricultural_work` | `not_applicable` | `unknown`, default `unknown`)
  - `dietaryRestriction` (`{ status, note }`, default `unknown`)
  - `classificationSnapshot` (non-destructive cached summary)

---

## 2. Files Created & Modified

### Created
- `server/services/livestock/cattleClassificationService.js` — pure, deterministic classification engine (`CLASSIFICATION_VERSION = '1.0.0'`).
- `server/tests/cattleClassification.test.js` — 23-scenario unit + Express/MongoDB integration test suite.
- `mobile app/services/cattleClassificationLabels.ts` — English and Tamil localization for life stages, feed profiles, statuses, missing inputs, reason codes, and validation errors.
- `docs/livestock-feed/PHASE_F2_CLASSIFICATION_REPORT.md` — this report.

### Modified
- `server/models/Livestock.js` — added `weaningStatus`, `malePurpose`, `dietaryRestriction`, and `classificationSnapshot` with safe defaults.
- `server/routes/livestock.js` — enriched `GET /api/livestock` with `classification`, persisted `classificationSnapshot` on `POST /cows` and `PATCH /cows/:id/life-stage`, and added `GET /api/livestock/:id/classification` and `PATCH /api/livestock/:id/classification-inputs`.
- `mobile app/services/livestockService.ts` — attached `classification` to `CowRecord`.
- `mobile app/app/livestock.tsx` — added primary feed profile badge on cattle cards and tap-to-view **Feed Profile Summary** modal (life stage, classification status, applicable feed profiles, missing details, feed plan review status) in English and Tamil without redesigning the dashboard.
- `docs/mobile/PHASE_10_IMPLEMENTATION_TRACKER.md` — recorded F2 completion.

---

## 3. Classification Rules Implemented

- **Independent Dimensions:** `lifeStage` (`newborn_calf`, `growing_calf`, `heifer`, `adult`, `unknown`), `sex` (`male`, `female`, `unknown`), `lactationStatus` (`lactating`, `dry_period`, `non_lactating`, `not_applicable`, `unknown`), `pregnancyStatus` (`pregnant`, `not_pregnant`, `not_applicable`, `unknown`), `weaningStatus` (`milk_dependent`, `weaning`, `weaned`, `not_applicable`, `unknown`), `malePurpose` (`growing`, `maintenance`, `breeding`, `agricultural_work`, `not_applicable`, `unknown`), and `healthConsideration` (`no_recorded_restrictions`, `feed_plan_review_required`, `veterinary_restriction`, `unknown`).
- **Age Calculation:** Deterministic `Asia/Kolkata` calendar-date age calculation (`calculateCattleAge()`); future birth dates are rejected (`FUTURE_BIRTH_DATE`, HTTP 400 on write, `conflicting_data` if already stored).
- **No Guessing / No Unfounded Assumptions:**
  - Missing body weight remains `null` (never estimated from breed).
  - Missing milk records remain `unknown` (never assumed `0` or `dry_period`).
  - Missing health records remain `unknown` (never treated as proof of health).
  - Newborn males are never classified as breeding/working bulls.
  - Animals are never promoted to mature, weaned, pregnant, or breeding solely by age.
- **Combined Profiles & Conflict Detection:**
  - Supports multi-profile outputs (e.g., `["LACTATING_COW", "PREGNANT_COW"]`, `["DRY_COW", "PREGNANT_COW"]`, `["HEIFER_GROWTH", "PREGNANT_COW"]`).
  - Flags conflicting conditions (e.g., `CONFLICT_MALE_PREGNANCY`, `CONFLICT_CALF_PREGNANCY`) as `conflicting_data` with `["INSUFFICIENT_DATA"]`.
- **Lifecycle Adaptation (`detectFeedProfileChanges()`):**
  - Distinguishes classification changes (e.g., lactating → dry, calf weaning confirmed) from nutritional review triggers (e.g., milk yield updated triggers `requiresFeedPlanReview: true` without changing `lactationStatus`).
  - Preserves `FeedPlanOverride` records (`preservesApprovedFeedPlan: true`).

---

## 4. API Integration Details

- `GET /api/livestock` — attaches `classification` to each cattle record for the authenticated farmer.
- `GET /api/livestock/:id/classification` — owner-scoped (`user: req.user.id`); reads latest `MilkLog`, `BreedingRecord`, and `FeedPlanOverride` existence to return live classification.
- `PATCH /api/livestock/:id/classification-inputs` — owner-scoped; validates dates/weights/milk, updates physiological dimensions, syncs legacy `status` on lactation transitions, updates `classificationSnapshot`, and returns `{ animal, classification, changeDetection }`.

---

## 5. Test Results

- **`node --test tests/cattleClassification.test.js tests/cowRegistration.test.js`** (`server/`):
  - **11/11 test blocks passed (0 failed)** covering all 23 F2 scenarios + 5 cow registration regression tests.
- **`npx tsc --noEmit`** (`mobile app/`):
  - Passed with exit code `0`.
- **Physical Android Verification:** Not performed in this session (verified via automated Node/Express/MongoDB integration tests and TypeScript typecheck).

---

## 6. Example Classification Outputs

### Lactating & Pregnant Cow
```json
{
  "animalId": "lac_preg",
  "classificationVersion": "1.0.0",
  "lifeStage": "adult",
  "sex": "female",
  "lactationStatus": "lactating",
  "pregnancyStatus": "pregnant",
  "weaningStatus": "not_applicable",
  "malePurpose": "not_applicable",
  "healthConsideration": "unknown",
  "feedProfiles": ["LACTATING_COW", "PREGNANT_COW"],
  "missingInputs": ["age_or_dob", "body_weight", "health_status"],
  "classificationStatus": "partial",
  "requiresFeedPlanReview": true,
  "reasonCodes": ["STAGE_ADULT", "ACTIVE_LACTATION", "CONFIRMED_PREGNANCY"]
}
```

### Adult Female with Unknown Lactation Status (Clarification Requested)
```json
{
  "animalId": "no_milk",
  "classificationVersion": "1.0.0",
  "lifeStage": "adult",
  "sex": "female",
  "lactationStatus": "unknown",
  "pregnancyStatus": "unknown",
  "feedProfiles": ["INSUFFICIENT_DATA"],
  "missingInputs": ["age_or_dob", "body_weight", "lactation_status", "pregnancy_status", "health_status"],
  "classificationStatus": "insufficient_data",
  "requiresFeedPlanReview": true,
  "reasonCodes": ["STAGE_ADULT", "LACTATION_CLARIFICATION_REQUIRED"]
}
```

---

## 7. Remaining Limitations & F3 Readiness

- **Physical Android Testing:** UI Feed Profile Summary modal has been typechecked (`npx tsc --noEmit`) and localized in English & Tamil; interactive device verification on Android remains pending.
- **Offline SQLite Cache:** Classification currently runs server-side on live cattle records; offline SQLite caching for livestock will be aligned when offline livestock sync is enabled.
- **F3 Integration Readiness:** `cattleClassificationService.js` provides deterministic `feedProfiles`, `bodyWeightKg`, `milkYieldLPerDay`, `pregnancyStatus`, `weaningStatus`, `malePurpose`, `healthConsideration`, and `requiresFeedPlanReview`, ready to pair with `tamil_nadu_cattle_feed_v1.json` in Phase F3 once approved.
