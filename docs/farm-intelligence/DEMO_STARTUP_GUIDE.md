# Demo Startup Guide

1. **Backend (`server/`):**
   ```powershell
   cd E:\CROP-CARE-CREW\server
   npm run dev
   ```
   URL: `http://localhost:5001`

2. **Disease API V2 (`models/`):**
   ```powershell
   cd E:\CROP-CARE-CREW
   D:\krishiguard_venv_models\Scripts\python.exe -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8099
   ```
   Swagger: `http://127.0.0.1:8099/docs`

3. **Frontend (`app/`):**
   ```powershell
   cd E:\CROP-CARE-CREW\app
   npm run dev
   ```
   URL: `http://localhost:5174` (or `5173` if free)
