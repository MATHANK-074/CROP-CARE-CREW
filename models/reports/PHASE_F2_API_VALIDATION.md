# Phase F.2 — API Validation Report

## 1. Environment & Installed Packages (`D:\krishiguard_venv_models`)
- `fastapi==0.168.3`
- `uvicorn==0.58.0`
- `python-multipart==0.0.37`
- `httpx==0.29.0`
- `pip check`: `No broken requirements found.`

## 2. Startup & Endpoints
- **Startup Command:**
  ```powershell
  D:\krishiguard_venv_models\Scripts\python.exe -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8001
  ```
- **Localhost URL:** `http://127.0.0.1:8001`
- **Swagger Docs:** `http://127.0.0.1:8001/docs`
- **Endpoints:**
  - `GET /api/v2/disease/health`
  - `GET /api/v2/disease/models`
  - `GET /api/v2/disease/supported-crops`
  - `POST /api/v2/disease/predict`

## 3. Test Summary
- **Unit & API Regression Tests (Mocked):** `13/13` passed in `0.358s`.
- **Real Local CPU Inference (Synthetic Smoke Test, Phase F):** M02 (`64.46ms`), M03 (`91.29ms`), M04 (`423.65ms`), M05 (`123.48ms`) all executed cleanly.
