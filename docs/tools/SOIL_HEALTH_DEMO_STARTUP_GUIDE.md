# KrishiGuard — Soil Health Intelligence Demo Startup Guide

## 1. Prerequisites
- MongoDB running locally on `127.0.0.1:27017`
- Node.js & npm dependencies installed in `server/` and `mobile app/`
- Optional Python venv at `D:\krishiguard_venv_models` (for FastAPI V2 + optional `intfloat/multilingual-e5-small` retrieval)

## 2. Environment Flags (`server/.env`)
- `SOIL_SEMANTIC_RETRIEVAL_ENABLED=false` (default; deterministic Engine A + C run with zero external dependencies)
- Set `SOIL_SEMANTIC_RETRIEVAL_ENABLED=true` only when FastAPI V2 (`port 8000`) is running and `intfloat/multilingual-e5-small` is cached locally.

## 3. Starting Services
1. **Express Backend (`port 5001`)**:
   ```powershell
   cd "E:\CROP-CARE-CREW\server"
   node server.js
   ```
2. **Optional FastAPI V2 (`port 8000`)**:
   ```powershell
   cd "E:\CROP-CARE-CREW"
   & "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000
   ```
3. **Expo Mobile / Web Preview**:
   ```powershell
   cd "E:\CROP-CARE-CREW\mobile app"
   npx expo start
   ```

## 4. Demo Flow (English & Tamil)
1. Open **Tools → Soil Health**.
2. Try **Enter Lab Values** (partial or full 12-parameter Soil Health Card entry — e.g., `N: 210`, `P: 9`, `EC: 2.5`, `Zn: 0.8`, `pH: 8.7`, `OC: 0.72`).
3. Inspect the **Soil Health Advisory Report**:
   - Approved N/P/EC/Zn ratings, `pending_review` notices for ambiguous OC/pH rules, salinity contraindication excluding MOP, preserved lab prescription, and verified source links.
4. Tap **Create Soil Improvement Plan**, toggle step statuses (`pending` → `in_progress` → `completed`), add a field progress note, and open **View Progress Timeline**.
5. Open **History & Compare** to review saved advisories and run historical test comparison.
6. Test **No Soil Test** mode to generate the official sampling checklist and Soil Health Card / Tamil Mannvalam links.

