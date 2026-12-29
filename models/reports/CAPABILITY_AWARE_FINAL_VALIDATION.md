# Capability-Aware Final Validation Report

- **Capability Classification:** `crop_router.py` classifies `detection_type` (`BINARY_HEALTH_SCREENING` vs `SPECIFIC_DISEASE_CLASSIFICATION`) from the crop's complete class list, not solely from the predicted label.
- **Frontend Handling:** `DetectDisease.jsx` displays `"Possible unhealthy condition"` for accepted `BINARY_HEALTH_SCREENING` `...__diseased` predictions without fabricating a specific disease name.
- **Verification:** `19/19` Python unit tests passed; `npx vite build` succeeded; `disease_api_v2` running on `http://127.0.0.1:8099`.
