# KrishiGuard — Gemini AI Demo Startup Guide

Quick PowerShell startup guide for tomorrow's alumni demonstration.

---

## 1. Terminal 1 — Start Express Backend (Port 5001)

```powershell
cd E:\CROP-CARE-CREW\server
node server.js
```
Verify Gemini & gateway health:
```powershell
Invoke-RestMethod http://127.0.0.1:5001/api/tools/disease/health
```

## 2. Terminal 2 — Optional Local FastAPI Fallback (Port 8000)

```powershell
cd E:\CROP-CARE-CREW
& "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000
```

## 3. Terminal 3 — Start Expo Frontend (Port 8081)

```powershell
cd "E:\CROP-CARE-CREW\mobile app"
npx expo start
```

## 4. Automated Verification Commands

```powershell
# Express Gemini & Disease tests
cd E:\CROP-CARE-CREW\server
node --test test-gemini-integration.js test-tools-disease.js

# Mobile TypeScript check
cd "E:\CROP-CARE-CREW\mobile app"
npx tsc --noEmit
```
