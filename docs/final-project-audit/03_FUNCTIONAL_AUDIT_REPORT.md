# 03 — Functional Audit Report

- **Authentication & Farm Management**: JWT `auth` middleware, user-scoped `FarmPlot` resolution (`MULTIPLE_FARMS_AMBIGUOUS`, `UNAUTHORIZED_FARM_ACCESS_DENIED`), and session hydration verified across `accountSecurity.test.js`, `mobileConnectivityAndAuth.test.js`, and `ai6LiveE2E.test.js`.
- **Home, My Farm & Tasks**: `/home`, `/my-farm`, and `/tasks` verified in `fp1_ui_matrix.mjs` (`0` page errors). Fixed a P1 crash in `mobile app/app/tasks.tsx` where `tasksRes.data.tasks` being `undefined` caused `TypeError: Cannot read properties of undefined (reading 'filter')`.
- **Market, Livestock & Recovery**: Core pipelines verified (`60/69` backend suites passed); 9 failing suites are documented in `11_COMPLETE_REGRESSION_REPORT.md` (4 legacy market expectation mismatches, 2 missing `MONGO_URI` env var in `cropRecovery.test.js` / `nutrientDeficiency.test.js`, 1 `cd1_1_scope.test.js`, 1 `agriRag.test.js`, 1 `cattleCareTaskGeneration.test.js`).
