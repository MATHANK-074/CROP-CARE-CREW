# MVP Readiness Report

- **Ready for Demo:**
  - Google OAuth + JWT Authentication
  - Disease Detection V2 (`M01`–`M05`, `M11` on `http://127.0.0.1:8099`) with `CROP_MISMATCH` safety & `BINARY_HEALTH_SCREENING` vs `SPECIFIC_DISEASE_CLASSIFICATION`
  - All Step 1–6 backend APIs (`/api/farms`, `/soil-reports`, `/crop-recommendation`, `/fertilizer-recommendation`, `/risk-assessment`, `/alerts`)
- **Known Limitations:**
  - Disease models remain `ACCURACY_UNVALIDATED` on large-scale field datasets.
  - Step 1–6 backend APIs are exposed via `farmIntelligenceApi.js` and ready for UI wiring in existing pages.
