# KrishiGuard — Crop Disease Prediction End-to-End Failure Fix Report

**Date:** 2026-12-25  
**Scope:** Root-cause investigation, live service stabilization, structured error handling, retry UX fix, and live end-to-end verification.

---

## 1. Exact Root Cause

1. **Primary Root Cause — Stale Express Process on Port 5001**:
   - Port `5001` was running an older `node server.js` process (`PID 22228`, started `2026-12-25 19:20:57`) launched **before** `app.use('/api/tools/disease', require('./routes/toolsDisease'))` was added to `server/server.js`.
   - Requests to `http://127.0.0.1:5001/api/tools/disease/*` fell through to the static/SPA HTML response (`<!doctype html> ... Krish Care 360`), causing `response.json()` in `mobile app/services/toolsDiseaseService.ts` to fail and display `"Failed to analyze crop image."`.
2. **Missing Explicit `DISEASE_AI_*` Environment Variables in `server/.env`**:
   - Added `DISEASE_AI_ENABLED=true`, `DISEASE_AI_BASE_URL=http://127.0.0.1:8000`, `DISEASE_AI_TIMEOUT_MS=60000`, and `DISEASE_AI_MAX_IMAGE_MB=10` to `server/.env`.
3. **Duplicate Action Buttons on Retry (`mobile app/app/tools/disease-prediction.tsx`)**:
   - Previously rendered both `Retry Analysis` and `Analyze Crop Disease` simultaneously when an error occurred. Fixed so a single primary button switches cleanly between `Analyze Crop Disease` (normal) and `Retry Analysis` (after a retryable error).

---

## 2. Changes Implemented

- **[server/.env](file:///e:/CROP-CARE-CREW/server/.env)**: Appended `DISEASE_AI_ENABLED`, `DISEASE_AI_BASE_URL`, `DISEASE_AI_TIMEOUT_MS`, `DISEASE_AI_MAX_IMAGE_MB` without modifying existing secrets/settings.
- **[server/services/toolsDiseaseService.js](file:///e:/CROP-CARE-CREW/server/services/toolsDiseaseService.js)**: Added structured `errorCode` values (`INVALID_IMAGE`, `IMAGE_TOO_LARGE`, `AI_SERVICE_UNAVAILABLE`, `AI_SERVICE_TIMEOUT`, `MODEL_INFERENCE_FAILED`) and exported `mapFastApiStatus`.
- **[server/routes/toolsDisease.js](file:///e:/CROP-CARE-CREW/server/routes/toolsDisease.js)**: Added `requestId` tracing, 12-stage safe development diagnostic logging (no tokens, credentials, or raw image binaries logged), structured `errorCode` responses (`AUTHENTICATION_REQUIRED`, `FARM_ACCESS_DENIED`, `INVALID_CULTIVATION`, `PREDICTION_SAVE_FAILED`, etc.), and explicit MongoDB persistence error handling.
- **[mobile app/services/toolsDiseaseService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/toolsDiseaseService.ts)**: Added `DiseaseErrorCode` + `getFriendlyDiseaseErrorMessage()` mapping backend/network codes to farmer-friendly English and Tamil messages.
- **[mobile app/app/tools/disease-prediction.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/disease-prediction.tsx)**: Fixed duplicate primary buttons so only `Retry Analysis` appears on retryable failure while preserving selected crop and uploaded image.

---

## 3. Live Verification Results

- **FastAPI V2 Direct Test (`POST http://127.0.0.1:8000/api/v2/disease/predict`, crop=`potato`)**:
  - HTTP `200`, `model_id: "M05"`, `inference_time_ms: 80.15`, `status: "CROP_MISMATCH"` on synthetic test image.
- **Express Gateway Health (`GET http://127.0.0.1:5001/api/tools/disease/health`)**:
  - HTTP `200`, `{"success":true,"gateway":"ok","aiService":{"enabled":true,"reachable":true,"status":"ok"}}`.
- **Live Authenticated End-to-End Test (`POST http://127.0.0.1:5001/api/tools/disease/predict`)**:
  - Tested against an existing active `Tomato` cultivation cycle (`farmId: bca76ee5-3096-45ec-b95c-8e12799d4766`, `cycleId: 5e309eab-c244-4410-bc73-419469170e6d`) with multipart JPEG upload:
    - `POST /api/tools/disease/predict`: **HTTP 200**, `success: true`, `modelId: "M05"`, `predictionStatus: "crop_mismatch"`, `CropDiagnosis` persisted in MongoDB.
    - Duplicate retry with same `idempotencyKey`: **HTTP 200**, `deduplicated: true`.
    - `GET /api/tools/disease/history/:id`: **HTTP 200**.
    - `GET /api/tools/disease/history/:id/image`: **HTTP 200** (`562` bytes).
  - Synthetic test `CropDiagnosis` record was removed after verification.
- **Regression Suites**:
  - Python unit & API tests: **19/19 passed**.
  - Express gateway tests (`server/test-tools-disease.js`): **5/5 passed**.
  - Farm calculator tests: **6/6 passed**.
  - Mobile TypeScript (`npx tsc --noEmit`): **0 errors** (exit code `0`).

---

## 4. Services Currently Running

- **FastAPI V2 (`8000`)**: Running (`http://127.0.0.1:8000/api/v2/disease/health`).
- **Express Backend (`5001`)**: Restarted and running via background task (`http://127.0.0.1:5001/api/tools/disease/health`).
- **Expo Frontend (`8081`)**: Running (`http://localhost:8081`).

---

## 5. Remaining Limitations & Startup Commands

- All pretrained models (`M01`–`M05`, `M11`) remain `ACCURACY_UNVALIDATED` on real-world field images.
- Browser/physical-device UI testing was not executed automatically; please reload the Expo Web tab if needed and test manually with a real leaf photo of a supported active crop (`Tomato`, `Potato`, `Paddy/Rice`, `Groundnut`, `Maize`, `Sugarcane`, `Cucumber`).

### Startup Commands (PowerShell)
```powershell
# Terminal 1 — FastAPI V2 (Port 8000)
cd E:\CROP-CARE-CREW
& "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000

# Terminal 2 — Express Backend (Port 5001)
cd E:\CROP-CARE-CREW\server
node server.js

# Terminal 3 — Expo Frontend (Port 8081)
cd "E:\CROP-CARE-CREW\mobile app"
npx expo start
```
