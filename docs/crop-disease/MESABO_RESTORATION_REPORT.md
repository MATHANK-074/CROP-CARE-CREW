# KrishiGuard — Mesabo Disease Engine Restoration Report

**Status:** Experimental Local Screening Restored (NOT Production-Validated)  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  

---

## 1. Mesabo Model Source, Version & Size

- **Model ID:** `M05`
- **Repository:** `mesabo/agri-plant-disease-resnet50`
- **Pinned Revision:** `61aa6c309c8e023f1cef5761254039254fddebed`
- **Architecture:** `ResNetForImageClassification` (`ResNet50`, `transformers`)
- **License:** `apache-2.0` (training dataset: `PlantVillage`)
- **Local Path:** `models/mesabo_resnet50/`
- **Weight File Size:** `model.safetensors` = **`94,598,072` bytes (`90.22 MB`)** (`SHA-256: DAE1B37F3095CF6446BBAAAEE58E524AB755944FFA22DA9954E90D0B7AF3BE33`)
- **Storage:** Reused existing weights; zero duplicate downloads; `> 4.4 GB` free on `E:`.

---

## 2. Actual Model Coverage (Derived Directly from `config.json`)

Source: [mesabo_supported_crops.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/mesabo_supported_crops.json)

- **Total Models Used:** `1` (`M05`)
- **Total Supported Crops:** **`14`**
- **Total Classification Classes:** **`38`** (`26` disease classes + `12` healthy classes)

| Crop ID | English Name | Tamil Name | Healthy Class | Disease Classes | Total |
|---|---|---|---|---|---:|
| `apple` | Apple | ஆப்பிள் | Yes (`3`) | `Apple_scab` (`0`), `Black_rot` (`1`), `Cedar_apple_rust` (`2`) | 4 |
| `blueberry` | Blueberry | புளூபெர்ரி | Yes (`4`) | *(none)* | 1 |
| `cherry` | Cherry (including sour) | செர்ரி | Yes (`6`) | `Powdery_mildew` (`5`) | 2 |
| `corn` | Corn (Maize) | மக்காச்சோளம் | Yes (`10`) | `Cercospora_leaf_spot Gray_leaf_spot` (`7`), `Common_rust_` (`8`), `Northern_Leaf_Blight` (`9`) | 4 |
| `grape` | Grape | திராட்சை | Yes (`14`) | `Black_rot` (`11`), `Esca_(Black_Measles)` (`12`), `Leaf_blight_(Isariopsis_Leaf_Spot)` (`13`) | 4 |
| `orange` | Orange | ஆரஞ்சு | **No** | `Haunglongbing_(Citrus_greening)` (`15`) | 1 |
| `peach` | Peach | பீச் | Yes (`17`) | `Bacterial_spot` (`16`) | 2 |
| `pepper_bell` | Bell Pepper | குடைமிளகாய் | Yes (`19`) | `Bacterial_spot` (`18`) | 2 |
| `potato` | Potato | உருளைக்கிழங்கு | Yes (`22`) | `Early_blight` (`20`), `Late_blight` (`21`) | 3 |
| `raspberry` | Raspberry | ராஸ்பெர்ரி | Yes (`23`) | *(none)* | 1 |
| `soybean` | Soybean | சோயாபீன் | Yes (`24`) | *(none)* | 1 |
| `squash` | Squash | பூசணி | **No** | `Powdery_mildew` (`25`) | 1 |
| `strawberry` | Strawberry | ஸ்ட்ராபெரி | Yes (`27`) | `Leaf_scorch` (`26`) | 2 |
| `tomato` | Tomato | தக்காளி | Yes (`37`) | `Bacterial_spot` (`28`), `Early_blight` (`29`), `Late_blight` (`30`), `Leaf_Mold` (`31`), `Septoria_leaf_spot` (`32`), `Spider_mites Two-spotted_spider_mite` (`33`), `Target_Spot` (`34`), `Tomato_Yellow_Leaf_Curl_Virus` (`35`), `Tomato_mosaic_virus` (`36`) | 10 |

---

## 3. Updated Inference Architecture & Crop-Specific Filtering

- **Primary Inference Flow:** Farmer selects crop → Image upload → Quality validation (dimensions, format, dark/overexposed/blurry checks) → `M05` Mesabo ResNet-50 CPU inference (`eval()` + `torch.inference_mode()`, kept loaded in memory) → Crop-specific candidate extraction → Mismatch/confidence/margin checks → Screening result or `UNCERTAIN_PREDICTION` (`inconclusive`) → Bilingual advisory & diagnosis history.
- **Crop-Specific Filtering ([crop_router.py](file:///E:/CROP-CARE-CREW/models/router/crop_router.py)):**
  - Retains **unmodified** softmax probabilities: `global_top1`, `global_top5`, `selected_crop`, `crop_specific_candidates` (top-3), `selected_crop_probability_mass`, `crop_mismatch`, and `prediction_margin`.
  - Rejects strong cross-crop mismatches (`selected_crop_probability_mass < 0.20` and `global_top1 >= 0.50`) as `CROP_MISMATCH`.
  - Returns `UNCERTAIN_PREDICTION` (`inconclusive`) when `highest_selected_crop_candidate < 0.35`, `prediction_margin < 0.10`, or `low_quality` is detected.
  - **Isolated Experimental Disease-Level Recognition:** `experimental_cross_crop_disease_evidence()` is implemented in `crop_router.py` (`DISEASE_CROSS_CROP_AGGREGATION_ENABLED=false` by default) and excludes incompatible mappings such as `Apple___Black_rot` vs `Grape___Black_rot`.
  - **Disabled in Default Path:** ConvNeXt (`M12`), `M04`, and `DINOv2` are not loaded (`loadedModelsInMemory: ["M05"]`).

---

## 4. Before-and-After Benchmark Results (Historical CD2.3B Development Images)

Source: [mesabo_validation_results.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/mesabo_validation_results.json)  
*Note: Evaluated on historical CD2.3B `final_test` development images, NOT fresh independent validation.*

| Cohort | Original Top-1 Strict Acc | Original Disease-Only Acc | Original Wrong-Crop | Original Healthy FPR | Crop-Filtered Accepted Acc | Crop-Filtered Overall Correct | Abstention Rate | Crop-Filtered Healthy FPR | Negative False Accept (`n=4`) | Median CPU Latency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Potato Verified (`healthy` + `late_blight`, `n=119`)** | 27.73% | 72.27% | 83 | 78.33% | **93.10%** (`27/29`) | 22.69% | 75.63% | **1.67%** | **0/4** | 99.72 ms |
| **Potato Ambiguous (`Fungi`, `n=58`, separate)** | 20.69% | 22.41% | 39 | — | **81.82%** (`9/11`) | 15.52% | 81.03% | — | 0/4 | 115.31 ms |
| **Tomato Exploratory (`PlantDoc`, `n=36`, separate)** | 27.78% | 50.00% | 17 | 87.50% | **61.54%** (`8/13`) | 22.22% | 63.89% | **12.50%** | 0/4 | 102.22 ms |

- **Memory Consumption:** `504.3 MB` RSS (single `M05` model in memory).

---

## 5. Backend, Mobile & Local Service Verification

- **FastAPI V2 (`http://127.0.0.1:8000`):** Running and verified (`GET /api/v2/disease/health` → `200 OK`, `provider: "mesabo"`, `primary_model: "M05"`, `mesabo_loaded: true`, `dinov2_verification_enabled: false`, `cross_crop_aggregation_enabled: false`).
- **Express Backend (`http://127.0.0.1:5001`):** Running and verified (`GET /api/tools/disease/health` → `200 OK`, `primaryProvider: "mesabo"`, `aiService.reachable: true`). Automatic Gemini disease inference and silent Gemini fallback are disabled (`DISEASE_AI_PROVIDER=mesabo`, `DISEASE_LOCAL_FALLBACK_ENABLED=false`), while `PEST_AI_PROVIDER=gemini` remains untouched.
- **Mobile Integration:** `toolsDiseaseService.ts` and `disease-prediction.tsx` updated to fetch Mesabo's 14 supported crops, display `Mesabo ResNet-50 (M05) Local Screening`, handle unreachable local backend (`503 AI_SERVICE_UNAVAILABLE`), and preserve bilingual English/Tamil support and offline history.
- **Automated Tests:**
  - `python -m models.tests.test_mesabo_restoration` → **`PASS: All Mesabo restoration validation tests passed.`** (exit code `0`)
  - `npx tsc --noEmit` (in `mobile app/`) → **0 TypeScript errors** (exit code `0`)

---

## 6. Remaining Limitations

1. **PlantVillage Domain Shift:** Mesabo `M05` was trained on PlantVillage lab-style images; on field images it exhibits high abstention (`63.89%–81.03%`) under conservative crop filtering and `78.33%–87.50%` healthy-to-disease FPR when unfiltered.
2. **Crop Coverage Gaps:** `Orange` and `Squash` have no `healthy` class in `M05`; `Blueberry`, `Raspberry`, and `Soybean` have only `healthy` classes; Indian crops like `Brinjal`, `Okra`, `Cassava`, and `Chilli` (hot pepper) are not covered by `M05`.
3. **Local Hosting:** Inference runs on the laptop-hosted FastAPI service (`port 8000`) via Express (`port 5001`), not offline on-device Android TFLite/ONNX.

---

## 7. Files Modified / Created

- Created: `docs/crop-disease/mesabo_supported_crops.json`, `docs/crop-disease/mesabo_validation_results.json`, `docs/crop-disease/MESABO_RESTORATION_REPORT.md`, `models/tests/test_mesabo_restoration.py`
- Modified: `models/model_registry.json`, `models/router/crop_router.py`, `models/api/disease_api_v2.py`, `server/.env`, `server/services/toolsDiseaseService.js`, `server/routes/toolsDisease.js`, `mobile app/services/toolsDiseaseService.ts`, `mobile app/app/tools/disease-prediction.tsx`

---

## 8. Rollback Procedure

To restore the previous Gemini-first configuration without touching code:
1. In `server/.env`, set `DISEASE_AI_PROVIDER=gemini` and `DISEASE_LOCAL_FALLBACK_ENABLED=true`.
2. Restart the Express server (`server/server.js`).
