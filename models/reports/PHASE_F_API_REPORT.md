# Phase F — Disease Inference API V2 Report

## 1. Files Created
- [models/api/disease_api_v2.py](file:///E:/CROP-CARE-CREW/models/api/disease_api_v2.py) — Isolated FastAPI V2 service (`GET /api/v2/disease/health`, `GET /api/v2/disease/models`, `GET /api/v2/disease/supported-crops`, `POST /api/v2/disease/predict`).
- [models/api/test_disease_api_v2.py](file:///E:/CROP-CARE-CREW/models/api/test_disease_api_v2.py) — Mocked API test suite.
- [models/reports/LOCAL_CPU_INFERENCE_REPORT.md](file:///E:/CROP-CARE-CREW/models/reports/LOCAL_CPU_INFERENCE_REPORT.md) — Real CPU inference measurements for M02–M05.

## 2. Local Startup Command
*(Requires `fastapi`, `uvicorn`, `python-multipart`, `httpx` in `D:\krishiguard_venv_models`)*:
```powershell
D:\krishiguard_venv_models\Scripts\python.exe -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8001
```

## 3. Remaining Blockers
- `fastapi`, `uvicorn`, `python-multipart`, and `httpx` are not yet installed in `D:\krishiguard_venv_models` (awaiting approval to install).
- `M01` (Groundnut) remains disabled.
