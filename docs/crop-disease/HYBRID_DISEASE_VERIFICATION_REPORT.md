# KrishiGuard — AI + Symptom-Based Disease Verification Report

**Status:** Experimental Hybrid Verification Implemented (Functional Verification Complete)  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  

---

## 1. Implemented Functionality

- **Preserved AI Foundation:** Mesabo ResNet-50 (`M05`) + Smart Cross-Crop Mapping (`DISEASE_CROSS_CROP_AGGREGATION_ENABLED=true`) remain unchanged, with no threshold relaxation, no forced diagnoses, no Gemini fallback, and no ConvNeXt/DINOv2 loading.
- **Verified Symptom Knowledge Base ([disease_symptom_knowledge_v1.json](file:///E:/CROP-CARE-CREW/server/data/disease/disease_symptom_knowledge_v1.json)):**
  - **Active Pilot Rules (`enabled: true`, `VERIFIED_SOURCE_BACKED`):**
    - `potato_early_blight` (*Alternaria solani*)
    - `potato_late_blight` (*Phytophthora infestans*)
    - `tomato_early_blight` (*Alternaria solani*)
    - `tomato_late_blight` (*Phytophthora infestans*)
  - **Disabled Unverified Rules:** `tomato_septoria_leaf_spot` (`enabled: false`, `UNVERIFIED_DISABLED`).
  - **Crop-Specific 5-Question Questionnaire:** Neutral Yes / No / Not sure questions covering concentric rings, yellow halo, older lower leaf onset, water-soaked patches, and white underside growth, in English and Tamil.
- **Hybrid Expert Rule Engine ([diseaseSymptomVerificationService.js](file:///E:/CROP-CARE-CREW/server/services/diseaseSymptomVerificationService.js)):**
  - Keeps AI probabilities and symptom matching strictly separate (never combines them into artificial confidence percentages).
  - Never overrides `invalid_image`, `LOW_IMAGE_QUALITY`, or unsupported crops.
  - **Level 1 (AI-Supported Screening):** Existing confident native or cross-crop predictions remain unchanged.
  - **Level 2 (Symptom-Assisted Assessment):** Offered on eligible inconclusive Potato/Tomato predictions; outputs `symptom_assisted_possible_condition` only when one verified condition has `>= 2` matching symptoms, `0` conflicts, and a clear lead (`>= 2` net score over runner-up). Chemical treatment is explicitly withheld (`chemicalManagement: null`).
  - **Level 3 (Inconclusive):** Triggered on `CONFLICTING_SYMPTOMS`, `MULTIPLE_PLAUSIBLE_CONDITIONS`, or `INSUFFICIENT_SYMPTOM_OBSERVATIONS` (all `not_sure` / missing).

---

## 2. Verified Agricultural Sources

Source: [disease_symptom_source_registry.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/disease_symptom_source_registry.json)
- Tamil Nadu Agricultural University (TNAU) Agritech Portal — Potato & Tomato Crop Protection
- UC IPM Pest Management Guidelines — Potato & Tomato Early Blight and Late Blight

---

## 3. Backend, Mobile Integration & Feature Flag Status

- **Feature Flag:** `DISEASE_SYMPTOM_VERIFICATION_ENABLED=true` in [server/.env](file:///E:/CROP-CARE-CREW/server/.env).
- **Express & MongoDB:**
  - Added `GET /api/tools/disease/symptom-questions?crop=...` and `POST /api/tools/disease/history/:diagnosisId/symptom-assessment` in [toolsDisease.js](file:///E:/CROP-CARE-CREW/server/routes/toolsDisease.js) with authenticated user ownership checks (`userId: req.user.id`), duplicate submission key deduplication, and preservation of original AI fields inside [CropDiagnosis.js](file:///E:/CROP-CARE-CREW/server/models/CropDiagnosis.js).
- **Mobile UI ([disease-result.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/tools/disease-result.tsx), [toolsDiseaseService.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/toolsDiseaseService.ts), [tools.ts](file:///E:/CROP-CARE-CREW/mobile%20app/types/tools.ts)):**
  - Displays **"Need help identifying the disease?"** (*Check Symptoms* / *Upload Another Photo*) on eligible inconclusive Potato/Tomato results.
  - One-question-per-step bilingual questionnaire with progress indicator, large `Yes` / `No` / `Not sure` buttons, Back navigation, no preselected answers, and optional completion.
  - Renders separate Symptom-Assisted Assessment without unsupported confidence percentages.

---

## 4. Functional Validation & TypeScript Results

Source: [disease_symptom_validation_results.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/disease_symptom_validation_results.json)
- **Backend Functional Suite:** `node server/tests/diseaseSymptomVerification.test.js` → **`PASS: All 17/17 symptom verification functional tests passed.`** (synthetic symptom-answer scenarios for functional verification only).
- **Mobile TypeScript:** `npx tsc --noEmit` → **0 TypeScript errors**.

---

## 5. Remaining Limitations & Rollback Procedure

- **Limitations:** Real-world diagnostic accuracy of the hybrid AI + symptom workflow requires independently verified field cases with recorded farmer symptoms; synthetic test scenarios only verify rule logic and API contracts.
- **Rollback:** Set `DISEASE_SYMPTOM_VERIFICATION_ENABLED=false` in `server/.env` and restart Express (`port 5001`) to disable symptom verification while preserving the native + cross-crop Mesabo pipeline.
