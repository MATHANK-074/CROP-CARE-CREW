# AI7 UI Runtime Test Report

## 1. Responsive Viewport Testing (Headless Chrome CDP on `http://localhost:8081/home`)
- Tested widths: **`320px`**, **`360px`**, **`390px`**, **`414px`**, and **`430px`** (height `844px`).
- All 5 viewports rendered with `overflowX: false` (`scrollWidth === viewportWidth`), `hasHeader: true`, `hasShortcuts: true`, and `Minimize hides panel: true`.
- Fixed `partitionHomeTasks` in `mobile app/services/homeDashboardUtils.ts` (`Array.isArray(tasks)`) after observing `TypeError: tasks is not iterable` during `/home` mount.
- Shortened Tamil composer placeholder in `FloatingKrishiAI.tsx` (`தமிழ் / ஆங்கிலத்தில் கேளுங்கள்...`) after `320px` screenshot showed 3-line wrap clipping.

## 2. Live UI Scenario Screenshots (`docs/chatbot/AI7/screenshots/`)
All 8 scenario screenshots captured on `http://localhost:8081/home` (with CDP Fetch stub for `/api/` responses in isolated Chrome profile):
- `home_launcher_390px.png`, `chatbot_open_320px.png`, `chatbot_open_360px.png`, `chatbot_open_390px.png`, `chatbot_open_414px.png`, `chatbot_open_430px.png`
- `live_current_temp.png`
- `live_tomorrow_forecast.png`
- `live_today_tasks.png`
- `live_soil_report.png`
- `live_agri_knowledge.png`
- `live_tamil_chat.png`
- `live_tanglish_chat.png`
- `live_offline_error.png` (showing 503 offline fallback + Retry button `மீண்டும் முயற்சி`)

## 3. Physical Android / Emulator Status
- **NOT RUN / BLOCKED**: `adb` is not installed (`ADB_NOT_FOUND`) and no Android emulator or physical device is connected in this environment.
