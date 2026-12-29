# KrishiGuard — Nutrient Deficiency Assessment Engine Report

**Status:** Nutrient Deficiency Assessment MVP Complete  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  

---

## 1. Knowledge Base Coverage

Source: [krishiguard_nutrient_deficiency_knowledge_v1.json](file:///E:/CROP-CARE-CREW/server/data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json)
- **Crops (`6`):** Tomato, Potato, Onion, Garlic, Carrot, Turmeric.
- **Nutrients (`6`):** Nitrogen (`N`), Phosphorus (`P`), Potassium (`K`), Magnesium (`Mg`), Iron (`Fe`), Calcium (`Ca`).
- **Rule Records (`36`):**
  - `SCREENING_ELIGIBLE`: **`26`** (active screening rules)
  - `REFERENCE_ONLY`: **`8`** (never produce `POSSIBLE_DEFICIENCY`)
  - `NOT_SOURCE_SUPPORTED`: **`2`** (disabled)
- **No fabricated rules, dosages, or artificial confidence percentages.**

---

## 2. Backend Engine, Persistence & API Contracts

- **Rule Engine ([nutrientDeficiencyService.js](file:///E:/CROP-CARE-CREW/server/services/nutrientDeficiencyService.js)):**
  - Evaluates `onsetAge`, `patterns`, `support`, and `confounders` deterministically against `SCREENING_ELIGIBLE` rules.
  - Outcomes: `POSSIBLE_DEFICIENCY`, `MULTIPLE_POSSIBLE_CONDITIONS`, `INSUFFICIENT_EVIDENCE`, `CONFLICTING_SYMPTOMS`, `POSSIBLE_NON_NUTRIENT_STRESS` (with `suggestDiseaseCheck: true` when `pests_or_lesions` is reported), and `UNSUPPORTED_CROP`.
  - **Soil Integration:** Optional `SoilTestRecord` validated by `farmId` and measurement unit; displayed separately in `soilEvidence` without mixing soil and tissue units.
- **MongoDB Model ([NutrientAssessment.js](file:///E:/CROP-CARE-CREW/server/models/NutrientAssessment.js)):** Stores assessment inputs, outcomes, soil evidence snapshot, guidance snapshot, source references, and `idempotencyKey`.
- **Express Routes ([toolsNutrients.js](file:///E:/CROP-CARE-CREW/server/routes/toolsNutrients.js), mounted at `/api/tools/nutrients` in [server.js](file:///E:/CROP-CARE-CREW/server/server.js)):**
  - `GET /supported-crops`, `GET /questions?crop=...`, `POST /assess`, `GET /history`, `GET /history/:assessmentId`.

---

## 3. Mobile 4-Step Questionnaire & Result Integrations

- **4-Step Workflow ([nutrient-detection.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/tools/nutrient-detection.tsx)):**
  - Title: **Nutrient Deficiency Assessment** (`பயிர் ஊட்டச்சத்துக் குறைபாடு மதிப்பீடு`) with compact top safety explanation.
  - Step 1: Farm & Active Cultivation selection (plus optional standalone supported crop).
  - Step 2: Leaf Condition (`onsetAge` + multi-select `patterns` from KB, no preselected answers).
  - Step 3: Additional Observations (`support`, `confounders`, notes, optional observation-only leaf photo).
  - Step 4: Review & **Check Nutrient Health** with duplicate-submission lock + offline queue fallback ([nutrientAssessmentService.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/nutrientAssessmentService.ts)).
- **Result Screen ([nutrient-result.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/tools/nutrient-result.tsx)):**
  - Displays English/Tamil nutrient names, supporting/conflicting/missing evidence, separate soil test evidence, recommended testing steps, and collapsed **Advisory References**.
  - **Integrations:** **View Fertilizer Guidance** (`/tools/fertilizer-recommendation`), **Start Recovery Monitoring** (`/tools/recovery-create` for farm-linked assessments), and **Check for Crop Disease** (`/tools/disease-prediction` when confounders suggest disease/pest stress).

---

## 4. Verification Results

- **Nutrient Engine & Live API Tests (`node server/tests/nutrientDeficiency.test.js`):** **`PASS: All Nutrient Deficiency KB, rule engine (9/9 examples), and live API tests passed.`**
- **Regression Suites:** `cropRecovery.test.js` (**9/9 passed**) and `diseaseSymptomVerification.test.js` (**17/17 passed**).
- **Mobile TypeScript (`npx tsc --noEmit`):** **`0 TypeScript errors`** (verified via `task-9723` completion).

---

## 5. Remaining Limitations & Rollback

- **Limitations:** Synthetic functional rule tests do not establish real-world field diagnostic accuracy; offline assessments queue observations locally for submission when connectivity returns.
- **Rollback:** Remove `app.use('/api/tools/nutrients', require('./routes/toolsNutrients'))` in `server/server.js` and restore the previous `nutrient-detection.tsx` if needed.
