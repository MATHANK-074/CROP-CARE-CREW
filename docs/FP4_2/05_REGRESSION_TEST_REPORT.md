# 05 — Regression Test Report (FP4.2)

## 1. Executed Backend Suites (`node --test`)
- `server/tests/persistentAuthRefresh.test.js`: **2/2 passed** (register/login `refreshToken`, atomic rotation, reuse detection revoking compromised chain, concurrent refresh `[200, 401]`, logout revocation, password-reset revocation, deleted-user rejection)
- `server/tests/accountSecurity.test.js`: **3/3 passed**
- `server/tests/forgotPasswordSecurity.test.js`: **4/4 passed**
- `server/tests/syncPolicyAndQueue.test.js`: **2/2 passed**
- `server/tests/offlineStorageAndDataUsage.test.js`: **3/3 passed**
- **Combined Targeted Run:** **14/14 tests passed, 0 failed**.

## 2. Other Checks
- `server/tests/mobileConnectivityAndAuth.test.js`: Failed in earlier pre-edit run (`ETIMEDOUT 10.94.181.212:5001`) because Express on `5001` was stopped by the system restart and hotspot IP `10.94.181.212` is inactive.
- `mobile app`: `npx tsc --noEmit` exited with code **`0`** (`0` TypeScript errors).
- Prior FP3.1 baseline (`75/75` `server/tests/*.test.js` suites) was established before FP4.2; only the 5 auth/offline suites above were re-executed after FP4.2 edits.
