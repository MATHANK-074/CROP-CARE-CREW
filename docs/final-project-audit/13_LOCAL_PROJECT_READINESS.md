# 13 — Local Project Readiness

- **Local Project Status**: **READY FOR LOCAL DEMONSTRATION**, with documented non-blocking caveats below.
- **Verified Working Locally**:
  - Express backend (`localhost:5001`) + Expo Web (`localhost:8081`) + local MongoDB (`127.0.0.1:27017`) + Open-Meteo live weather.
  - FastAPI `disease_api_v2:app` (`M05` Mesabo ResNet-50 `320/320` weights, `/predict` HTTP `200`).
  - Local `Xenova/multilingual-e5-small` ONNX (`LOCAL_ONNX_E5_READY`, `384`-dim) with configurable `BM25_ONLY` (lazy, `68 MB` RSS), `HYBRID`, and `ADAPTIVE` retrieval (`95.56%` R@1, `100%` R@5, `0` wrong-crop on untouched 45-query eval; `0` prohibited actions/dosages in `evaluateAi4.js`).
  - All 6 main Expo Web tabs (`/home`, `/my-farm`, `/tasks`, `/market`, `/livestock`, `/tools`) render cleanly across `320px`–`430px` (`0` JS errors, `0` horizontal overflow), and `npx tsc --noEmit` exits `0`.
- **Remaining Unverified / Deferred Items**:
  - Physical Android device / emulator testing (`ADB_NOT_FOUND`).
  - Reconciling the 8 remaining failing test suites (`cattleCareTaskGeneration.test.js`, 4 legacy market tests, `cd1_1_scope.test.js`, and 2 pre-seeded DB scripts `cropRecovery.test.js` / `nutrientDeficiency.test.js`).
