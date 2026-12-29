# KrishiGuard — Smart Cross-Crop Disease Recognition Engine Report

**Status:** Experimental Cross-Crop Screening Implemented (NOT Production-Validated)  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  

---

## 1. Implemented Architecture

- **Primary Model:** `M05` (`mesabo/agri-plant-disease-resnet50`, `14` crops, `38` classes, CPU inference, kept loaded in memory).
- **Single-Pass Pipeline:** Image validation & quality checks → single `M05` inference pass → `evaluate_smart_disease_mapping()` ([disease_mapping_engine.py](file:///E:/CROP-CARE-CREW/models/router/disease_mapping_engine.py)) using [disease_compatibility_registry.json](file:///E:/CROP-CARE-CREW/models/disease_compatibility_registry.json) → Stage A (Validation) → Stage B (`NATIVE_CROP_CLASSIFICATION`) → Stage C (`COMPATIBLE_CROSS_CROP_MAPPING`) → Stage D (`INCONCLUSIVE` / `CROP_MISMATCH`).
- **Isolation:** DINOv2 and ConvNeXt are not loaded (`DISEASE_DINOV2_VERIFICATION_ENABLED=false`). Gemini fallback is disabled (`DISEASE_LOCAL_FALLBACK_ENABLED=false`).

---

## 2. Scientifically Verified & Disabled Compatibility Relationships

Source: [disease_compatibility_registry.json](file:///E:/CROP-CARE-CREW/models/disease_compatibility_registry.json) (`registryVersion: 1.0.0-pilot`).

- **Enabled Pilot Rules (`experimentalEnabled: true`, `SCIENTIFICALLY_VERIFIED`):**
  - `RULE_EB_TOM_TO_POT`: `Tomato___Early_blight` → `Potato___Early_blight` (*Alternaria solani* / UC IPM)
  - `RULE_EB_POT_TO_TOM`: `Potato___Early_blight` → `Tomato___Early_blight` (*Alternaria solani* / UC IPM)
  - `RULE_LB_TOM_TO_POT`: `Tomato___Late_blight` → `Potato___Late_blight` (*Phytophthora infestans* / UC IPM)
  - `RULE_LB_POT_TO_TOM`: `Potato___Late_blight` → `Tomato___Late_blight` (*Phytophthora infestans* / UC IPM)
- **Explicitly Blocked / Disabled Relationships:**
  - `Apple___Black_rot` ↔ `Grape___Black_rot` (different causal pathogens: *Botryosphaeria obtusa* vs *Guignardia bidwellii*)
  - `Tomato___Tomato_mosaic_virus` → `potato`
  - `*___healthy` → any other crop (`healthy` from another crop can never confirm selected-crop health)
  - All other cross-crop pairs remain disabled (`EXPLICIT_ALLOWLIST_ONLY_NO_FUZZY_MATCHING`).

---

## 3. Evidence Aggregation & Threshold Selection

Source: [smart_disease_mapping_thresholds.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/smart_disease_mapping_thresholds.json)

- **Compared Strategies (`max` vs `sum`):** Swept `max` and `sum` over the `39` verified Potato `calibration` images (`healthy` + `late_blight`).
- **Selected Strategy & Frozen Thresholds:**
  - `aggregation_strategy`: **`"max"`** (preserves individual class probabilities without summing weak cross-crop noise)
  - `min_compatible_evidence`: `0.40`
  - `min_mapping_margin`: `0.10`
  - `max_incompatible_evidence`: `0.45`
  - `native_min_score`: `0.35`, `native_min_margin`: `0.10`, `native_conflict_threshold`: `0.25`

---

## 4. Approach A vs B vs C Benchmark Comparison

Source: [smart_disease_mapping_benchmark.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/smart_disease_mapping_benchmark.json) & [smart_disease_mapping_error_analysis.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/smart_disease_mapping_error_analysis.json)  
*Note: Evaluated on historical CD2.3B `final_test` development images, NOT fresh independent validation.*

### Potato Verified (`healthy` + `late_blight`, `n=119`, `+ 4 negatives`)

| Metric | Approach A (Original Top-1) | Approach B (Native Filtered) | Approach C (Smart Cross-Crop) |
|---|---:|---:|---:|
| Overall Correct Rate | 27.73% (`33/119`) | 22.69% (`27/119`) | **29.41%** (`35/119`) |
| Disease-Name-Only Match | 72.27% | — | — |
| Accepted Accuracy | 27.73% | 93.10% (`27/29`) | **94.59%** (`35/37`) |
| Coverage | 100.00% | 24.37% (`29/119`) | **31.09%** (`37/119`) |
| Abstention Rate | 0.00% | 75.63% (`90/119`) | **68.91%** (`82/119`) |
| Healthy-to-Disease FPR | 78.33% (`47/60`) | **1.67%** (`1/60`) | **1.67%** (`1/60`) |
| Disease-to-Healthy FNR | — | 0.00% | 0.00% |
| Wrong-Disease Rate | — | 1.68% | 1.68% |
| Unknown False Acceptance (`n=4`) | — | **0/4** | **0/4** |
| Cross-Crop Mappings (Att / Acc / Ok / Err) | — | 83 / 0 / 0 / 0 | 83 / **8** / **8** / **0** |

### Separate Cohorts
- **Potato Ambiguous (`early_blight_fungi`, `n=58`, separate):** Approach B: `15.52%` overall (`9/58`), `81.82%` accepted (`9/11`). Approach C: `17.24%` overall (`10/58`), `52.63%` accepted (`10/19`), with `8` cross-crop mappings (`1` mapped to `Potato___Early_blight`, `7` mapped `Tomato___Late_blight` → `Potato___Late_blight`, reflecting the unverified generic `Fungi` label).
- **Tomato Exploratory (`PlantDoc`, `n=36`, separate):** Approach B: `22.22%` overall (`8/36`), `61.54%` accepted (`8/13`), `12.50%` healthy FPR. Approach C: **`33.33%` overall (`12/36`)**, **`70.59%` accepted (`12/17`)**, `12.50%` healthy FPR, **`4/4` cross-crop mappings correct (`0` errors)**.

- **Latency:** Median Mesabo inference `88.94 ms`; median mapping overhead `0.1342 ms` (`~0.13 ms`).

---

## 5. Backend, Mobile, Tests & Feature Flag Status

- **Feature Flag Status:** `DISEASE_CROSS_CROP_AGGREGATION_ENABLED=true` enabled in `server/.env` based on `8/8` (`100%`) verified Potato and `4/4` (`100%`) exploratory Tomato mapped accuracy with `0%` healthy-FPR regression.
- **Backend & Mobile Integration:** Added backward-compatible metadata (`selectedCrop`, `rawPredictedCrop`, `rawPredictedDisease`, `candidateDisease`, `recognitionMethod`, `crossCropMappingApplied`, `compatibilityRuleId`, `compatibleDiseaseEvidence`, `predictionMargin`, `screeningStatus`, `decisionReason`, `compatibilityRegistryVersion`) in `disease_api_v2.py`, `CropDiagnosis.js`, `toolsDisease.js`, `tools.ts`, and `disease-result.tsx`. Advisory lookup always uses the user-selected crop + mapped canonical disease ID (`potato_early_blight`, `potato_late_blight`, etc.).
- **Automated Tests:**
  - `python -m models.tests.test_disease_mapping_engine` → **`PASS: All 20 Smart Cross-Crop Disease Mapping regression tests passed.`**
  - `npx tsc --noEmit` → **0 TypeScript errors**.
- **Files Modified / Created:**
  - Created: `models/disease_compatibility_registry.json`, `models/router/disease_mapping_engine.py`, `models/tests/test_disease_mapping_engine.py`, `models/tests/run_smart_mapping_benchmark.py`, `docs/crop-disease/smart_disease_mapping_thresholds.json`, `docs/crop-disease/smart_disease_mapping_benchmark.json`, `docs/crop-disease/smart_disease_mapping_error_analysis.json`, `docs/crop-disease/SMART_DISEASE_MAPPING_REPORT.md`
  - Modified: `models/router/crop_router.py`, `models/api/disease_api_v2.py`, `server/models/CropDiagnosis.js`, `server/routes/toolsDisease.js`, `server/.env`, `mobile app/types/tools.ts`, `mobile app/app/tools/disease-result.tsx`

---

## 6. Remaining Limitations & Rollback Procedure

- **Limitations:** Historical CD2.3B data is development data (not fresh independent field validation); Mesabo still abstains on `68.91%` of field Potato images due to PlantVillage domain shift; `4` negative samples are insufficient to prove general OOD rejection.
- **Rollback:** Set `DISEASE_CROSS_CROP_AGGREGATION_ENABLED=false` in `server/.env` and restart FastAPI (`port 8000`) / Express (`port 5001`) to revert immediately to native-only crop filtering (Approach B).
