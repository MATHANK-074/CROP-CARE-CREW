# KrishiGuard — Crop Disease AI Integration Report

**Date:** 2026-12-25  
**Scope:** End-to-end integration of existing pretrained models (`models/`), FastAPI V2 (`models/api/disease_api_v2.py`), Express.js gateway (`server/routes/toolsDisease.js`), MongoDB persistence (`server/models/CropDiagnosis.js`), and KrishiGuard Mobile (`mobile app/app/tools/`).

---

## 1. Reused Pretrained Models & Licenses

No models were trained, fine-tuned, or re-downloaded. All weights are loaded locally from `models/`:

| Model ID | Architecture | Weight File | License | Supported Crops |
|---|---|---|---|---|
| **M01** | ResNet50 (`resnet50__P`) | `models/groundnut_resnet50/fold0.safetensors` | `cc-by-4.0` | Groundnut / Peanut (5 classes) |
| **M02** | EfficientNet-B0 (`timm`) | `models/rice_efficientnet_b0/model.safetensors` | `apache-2.0` | Paddy / Rice (17 classes) |
| **M03** | ViT-Tiny (`vit-tiny-patch16-224`) | `models/agriculture_vit/model.safetensors` | `apache-2.0` | Maize, Sugarcane, Rice, Potato, Wheat (20 classes) |
| **M04** | NFNet-F1 (`timm`) | `models/agromind_nfnet_f1/model.safetensors` | `apache-2.0` | 23 crops (88 classes; lazy fallback only) |
| **M05** | ResNet50 (`microsoft/resnet-50`) | `models/mesabo_resnet50/model.safetensors` | `apache-2.0` | Tomato, Potato, Maize, etc. (38 classes) |
| **M11** | ConvNeXt-Small (`timm`) | `models/cucumber_convnext/model.safetensors` | `cc-by-4.0` | Cucumber (8 classes) |

---

## 2. Python Environment & FastAPI V2

- **Python Virtual Environment**: `D:\krishiguard_venv_models\Scripts\python.exe` (Python `3.12.10`, `torch 2.16.0+cpu`, `timm 1.0.32`, `transformers 5.27.1`, `fastapi 0.168.3`, `pillow 13.0.0`).
- **Clean Requirements File**: [models/requirements-v2.txt](file:///e:/CROP-CARE-CREW/models/requirements-v2.txt) (no TensorFlow, no corrupted merge-conflict markers).
- **Routing & Safety (`models/router/crop_router.py`)**:
  - Preferred routes: `rice → M02`, `groundnut → M01`, `maize → M03`, `sugarcane → M03`, `tomato → M05`, `potato → M05`, `cucumber → M11`.
  - Unsupported crops (`onion`, `banana`, `turmeric`, `cotton`, `coconut`, `carrot`, `garlic`) return `UNSUPPORTED_CROP` without running unrelated models.
  - Preserves EXIF orientation (`ImageOps.exif_transpose`), converts to RGB, enforces 10 MB / `4096×4096` limits, checks dark/blurry image quality warnings, checks crop mismatch, and flags raw scores `< 0.45` as `UNCERTAIN_PREDICTION`.

---

## 3. Express Gateway & MongoDB Persistence

- **MongoDB Model**: [server/models/CropDiagnosis.js](file:///e:/CROP-CARE-CREW/server/models/CropDiagnosis.js)
  - Stores user- and farm-scoped diagnosis metadata (`diagnosisId`, `userId`, `farmId`, `cultivationId`, `cropId`, `cropName`, `cropStage`, `predictedDisease`, `modelId`, `rawModelScore`, `topPredictions`, `predictionStatus`, `uncertaintyStatus`, `validationStatus`, `advisoryReference`, `imageReference`, `idempotencyKey`).
  - Unique sparse/partial index on `{ userId, idempotencyKey }` prevents duplicate records on retries.
  - Uploaded images are stored on disk under `server/uploads/tools-disease/<userId>/` and served only through authenticated `GET /api/tools/disease/history/:id/image`.
- **Express Routes**: [server/routes/toolsDisease.js](file:///e:/CROP-CARE-CREW/server/routes/toolsDisease.js) mounted at `/api/tools/disease` in [server/server.js](file:///e:/CROP-CARE-CREW/server/server.js) (existing geolocation `/api/disease` routes remain untouched).
  - `GET /api/tools/disease/health`
  - `GET /api/tools/disease/supported-crops`
  - `GET /api/tools/disease/advisory`
  - `POST /api/tools/disease/predict` (validates JWT, `FarmPlot` ownership, active `CultivationCycle`, canonical crop, image via `sharp`, forwards multipart upload to FastAPI V2, attaches verified knowledge from `models/knowledge/`, persists `CropDiagnosis`)
  - `GET /api/tools/disease/history`
  - `GET /api/tools/disease/history/:id`
  - `GET /api/tools/disease/history/:id/image`

---

## 4. Mobile Frontend & Disease Knowledge Integration

- **Disease Service**: [mobile app/services/toolsDiseaseService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/toolsDiseaseService.ts)
- **Connected Screens**:
  - [disease-prediction.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/disease-prediction.tsx): Displays active farm crops (`useActiveFarmCrops`), AI scan availability badges, camera/gallery image picker, optional details accordion, duplicate-submission lock + idempotency key, and offline draft support.
  - [disease-result.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/disease-result.tsx): Displays genuine prediction status, raw model score (explicitly marked `provisional; field accuracy unvalidated`), alternative predictions, verified TNAU/ICAR advisory (`KNOWLEDGE_AVAILABLE`), expert referral notice, and unavailable severity note.
  - [prediction-history.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/prediction-history.tsx): Fetches persisted MongoDB history with farm/status/search filters and AsyncStorage offline fallback.
- **Unverified Files Excluded**: `models/agromind_nfnet_f1/remedies.json` is not used.

---

## 5. Verification Results

- **Python Unit & API Tests**: `19/19` passed (`models.router.test_crop_router`, `models.api.test_disease_api_v2`, `models.knowledge.test_knowledge_engine`).
- **Real CPU Model Inference Smoke Test** (`224×224` RGB JPEG across 8 crops):
  - `rice` (`M02`): `60.1 ms`
  - `tomato` (`M05`): `78.43 ms`
  - `potato` (`M05`): `62.67 ms`
  - `maize` (`M03`): `33.49 ms`
  - `sugarcane` (`M03`): `26.80 ms`
  - `groundnut` (`M01`): `68.83 ms`
  - `cucumber` (`M11`): `125.12 ms`
  - `onion`: Rejected with `422` (`Crop 'onion' is not covered by any enabled local model`).
- **Express Gateway Tests (`server/test-tools-disease.js`)**: `5/5` passed.
- **Calculator Unit Tests**: `6/6` passed.
- **Mobile TypeScript (`npx tsc --noEmit`)**: Verified after final edit.

---

## 6. Known Limitations & Remaining Manual Verification

- Real-world field accuracy of M01–M05 and M11 remains `ACCURACY_UNVALIDATED` (status preserved in all API responses and UI).
- Onion, Banana, Turmeric, Cotton, Coconut, Carrot, and Garlic are unsupported by local models; if a farm only has unsupported crops, add a supported crop (e.g., Tomato, Paddy, Groundnut, Maize, Sugarcane, Potato) via **My Farm → Add Crop** for the live demo.
- Recovery plan persistence remains local draft (`toolsStorageService.ts`) until recovery sync endpoints are added.
- Manual end-to-end verification on a physical Android device / Expo preview is recommended before the alumni meet.
