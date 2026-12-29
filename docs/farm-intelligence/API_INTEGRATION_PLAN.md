# API Integration Plan

- **Farm Plots:** `GET/POST /api/farms`, `GET/POST /api/farms/:farmId/soil`
- **Crop Cycles:** `GET/POST /api/farms/:farmId/cycles`
- **Risk & Intelligence:** `GET /api/farms/:farmId/risk-assessment` (combines `SoilReport`, `Weather`, `CropCycle`, and `DiseaseRecord` without paid AI APIs).
- **Disease API V2:** Preserved on `http://127.0.0.1:8099`.
