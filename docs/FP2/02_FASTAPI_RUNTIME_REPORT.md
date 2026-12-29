# 02 — FastAPI Runtime Report (FP2)

**Status:** `VERIFIED_WORKING`

## 1. Python Environment
- **Virtual Environment:** `D:\krishiguard_venv_models\Scripts\python.exe` (Python `3.12.10`)
- **Verified Packages:** `torch 2.16.0+cpu`, `transformers 5.27.1`, `fastapi 0.168.3`, `cuda: False` (CPU inference).

## 2. Windows PowerShell Startup Command
```powershell
Set-Location "E:\CROP-CARE-CREW"
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$env:DISEASE_AI_PROVIDER = "mesabo"
$env:DISEASE_MESABO_ENABLED = "true"
& "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000
```

## 3. Health Endpoint Enhancement & Verification
Enhanced `GET /api/v2/disease/health` in `models/api/disease_api_v2.py` to distinguish:
- `service_running: true`
- `model_loaded: true`
- `model_unavailable: false`
- `inference_ready: true`
- `primary_model: "M05"`, `mesabo_loaded: true`, `validation_status: "EXPERIMENTAL_LOCAL_SCREENING"`
