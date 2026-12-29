# 08 — Performance Report (FP2)

**Status:** `VERIFIED_WORKING`

## 1. Measured Workstation Metrics (CPU `torch 2.16.0+cpu`, M05 `94,598,072` bytes)
- **Model Load Time (`CropDiseaseRouter._load_model('M05')`):** `14,318.32 ms` (~`14.32 s`)
- **Cold Inference Latency:** `262.68 ms`
- **Warm Inference Roundtrip Latency (5 repeated requests):**
  - Samples: `186.67 ms`, `195.56 ms`, `219.09 ms`, `194.64 ms`, `193.50 ms`
  - Mean: **`197.89 ms`**
  - Repeated stability: Deterministic (`warm_diseases_consistent: true`)
- **End-to-End Express (`5001`) -> FastAPI (`8000`) -> M05 -> MongoDB Latency:** **`496.86 ms`**
- **Concurrent Requests (3 parallel `POST /api/v2/disease/predict`):** All 3 returned `HTTP 200` in **`598.63 ms`** total.
- **FastAPI Python Process Memory (PID `3560`):**
  - Working Set: **`496.56 MB`**
  - Private Memory: **`843.23 MB`**
  - Cumulative CPU Time: `57.47 s`
