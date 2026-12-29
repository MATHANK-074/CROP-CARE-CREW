# Phase H — Existing Frontend Integration Report

## 1. Files Created / Preserved
- Created [app/src/services/diseaseApiV2.js](file:///E:/CROP-CARE-CREW/app/src/services/diseaseApiV2.js) — environment-configured client (`VITE_DISEASE_V2_API_URL || 'http://127.0.0.1:8001'`) for:
  - `GET /api/v2/disease/health`
  - `GET /api/v2/disease/supported-crops`
  - `POST /api/v2/disease/predict`
  - `GET /api/v2/disease/knowledge`
- Preserved existing UI, `DetectDisease.jsx`, authentication, database, and legacy endpoints without redesign.

## 2. Startup Commands
- **Backend (`server/`):** `cd E:\CROP-CARE-CREW\server; npm run dev` (`http://localhost:5001`)
- **Frontend (`app/`):** `cd E:\CROP-CARE-CREW\app; npm run dev` (`http://localhost:5173`)
- **Disease API V2 (`models/`):** `D:\krishiguard_venv_models\Scripts\python.exe -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8001` (`http://127.0.0.1:8001/docs`)
