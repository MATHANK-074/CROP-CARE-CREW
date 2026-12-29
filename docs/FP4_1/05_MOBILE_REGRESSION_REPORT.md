# 05 — Mobile Regression Report (FP4.1)

- **TypeScript Check:** `npx tsc --noEmit` in `E:\CROP-CARE-CREW\mobile app` → exited with code **`0`** (`0` errors).
- **Expo Lint:** `npx expo lint` (`EXPO_NO_TELEMETRY=1`) reported `No ESLint config found` and hit sandbox `EPERM` writing to `C:\Users\matha\.expo\native-modules-cache\`; `eslint` is not configured in `mobile app/`.
- **Responsive Metric Verification:** Verified `getResponsiveMetrics` and `FloatingKrishiAI` width clamping across all 11 target widths (`320, 360, 375, 390, 393, 412, 414, 430, 480, 600, 768`).
- **Backend & Protection Rules:** Zero modifications to `server/`, MongoDB schemas, API contracts, auth/OTP, FastAPI, E5/LR models, or offline sync logic.
