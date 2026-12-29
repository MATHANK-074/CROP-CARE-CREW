# 08 — UI Runtime Verification

- **Expo Web Multi-Screen & Multi-Viewport Matrix (`fp1_ui_matrix.mjs`)**:
  - Tested `/home`, `/my-farm`, `/tasks`, `/market`, `/livestock`, and `/tools` at `320px`, `360px`, `390px`, `414px`, and `430px` in headless Chrome CDP.
  - Result: **`pageErrorCount = 0`**, **`overflowX = false`** across all 30 route×viewport combinations.
- **Floating Chatbot Live UI (`ai7_1_real_ui_e2e.mjs` & `ai7_cdp_conversations.mjs`)**:
  - Verified real UI -> Express -> local MongoDB + Open-Meteo rendering (`realWeatherNowRendered: true`, `realForecastRendered: true`, `realSoilRendered: true`, `realKnowledgeRendered: true`) and captured screenshots under `docs/chatbot/AI7/screenshots/`.
- **Mobile TypeScript**: `npx tsc --noEmit` in `mobile app/` exited with code `0`.
- **Physical Android / Emulator**: **PENDING / NOT RUN** (`ADB_NOT_FOUND`).
