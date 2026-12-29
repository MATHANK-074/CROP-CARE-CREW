# KrishiGuard — Farm Preferences Final Verification Report

## 1. Automated Backend & Integration Tests (`server/tests/farmPreferences.test.js`)

Executed against isolated MongoDB (`krishiguard_farm_preferences_test`): **4/4 test suites passed (0 failed)**:
1. **Default preferences & Section 25 two-farm scenario:** Verified unauthenticated rejection (`401`), no-farms resolution (`no_farms`), Farm A (`rice`, `Field A1`, `organic`, `drip`) + Farm B (`coconut`, `Field B1`, `conventional`, `sprinkler`) isolation, `rememberLastActiveFarm=true` restoring Farm B while preserving Farm A as `defaultFarmId`, and `rememberLastActiveFarm=false` restoring Farm A.
2. **Land measurement conversion:** Verified `landMeasurement='cent'` conversion (`2 ac` -> `200 cents`, `87,120 sq ft`, `0.8094 ha`, `1 ac` -> `4046.86 sq m`) while preserving `PhysicalPlot.area = 2`.
3. **Security & validation:** Verified `400 INVALID_FIELD_ASSOCIATION` (Field B1 on Farm A), `403 UNAUTHORIZED_FARM`, `404 FARM_NOT_FOUND` (cross-user), `403` archived farm, `400 INVALID_CROP_ID`, and `400` NoSQL `$set` rejection.
4. **Concurrency, idempotency & reset:** Verified `409 PREFERENCES_VERSION_CONFLICT` with `latest`, `idempotentHit: true` replay, and farm-scoped reset preserving Farm B, `landMeasurement`, and actual `FarmPlot`/`PhysicalPlot` records.

## 2. Combined 10-Suite Sequential Regression (`node --test --test-concurrency=1`)

**33/33 tests passed (0 failed)**:
- `tests/farmPreferences.test.js`: **4/4**
- `tests/feedInventoryFi2.test.js`–`Fi7.test.js`: **14/14**
- `tests/milkProductionMp2.test.js`: **2/2**
- `tests/dairyFinance.test.js`: **7/7**
- `tests/dairyStabilization.test.js`: **6/6**

## 3. TypeScript & Server Status

- `npx tsc --noEmit` in `mobile app/`: **0 errors** (exit code `0`).
- Backend restarted on `http://127.0.0.1:5001/` (`MongoDB connected`).
- **Pending Verification:** Manual UI and physical Android verification by the project owner (automated browser testing intentionally omitted per instructions).
