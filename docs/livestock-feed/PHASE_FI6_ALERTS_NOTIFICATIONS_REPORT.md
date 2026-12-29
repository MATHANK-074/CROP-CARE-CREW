# FI6 — Low Stock Alerts & Smart Feed Reminders Implementation Report

**Date:** 2026-12-24  
**Scope:** Low-Stock & Out-of-Stock Alerts, Episode Deduplication, Estimated Remaining Stock Coverage, Optional Replenishment Reminders, Notification Preferences, Offline Caching & Feed Alert Center (`feed-alerts.tsx`).

---

## 1. Files Created & Modified

### Backend (`server/`)
- [FeedInventoryAlert.js](file:///e:/CROP-CARE-CREW/server/models/FeedInventoryAlert.js) — Persistent alert model with partial unique active-episode index `{ user, farmId, ingredientId, alertCategory, status }` (`status: 'active'`), `stockVersion` stale-evaluation guard, and separate `read` / `readAt` from `status` (`active` / `resolved`).
- [FeedNotificationPreference.js](file:///e:/CROP-CARE-CREW/server/models/FeedNotificationPreference.js) — Per-`(user, farmId)` notification preference persistence (`lowStockAlerts`, `outOfStockAlerts`, `estimatedShortageAlerts`, `replenishmentReminders`, `pushNotificationsEnabled`, `shortageThresholdDays`).
- [FeedReplenishmentReminder.js](file:///e:/CROP-CARE-CREW/server/models/FeedReplenishmentReminder.js) — Optional replenishment reminder model with `idempotencyKey` deduplication.
- [feedAlertService.js](file:///e:/CROP-CARE-CREW/server/services/livestock/feedAlertService.js) — Alert evaluation, episode deduplication, escalation, resolution, startup reconciliation (`reconcileActiveFeedAlerts`), 14-day stock coverage calculation (`computeIngredientCoverage`), preferences, and reminders.
- [feedInventoryService.js](file:///e:/CROP-CARE-CREW/server/services/livestock/feedInventoryService.js) — Non-fatal `safeEvaluateAlert` hooks after confirmed `addFeedStock`, `updateLowStockThreshold`, `recordFeedUsage`, `recordFeedWastage`, and `recordStockCorrection` (never on failed/compensated ops).
- [livestock.js](file:///e:/CROP-CARE-CREW/server/routes/livestock.js) — Added FI6 endpoints:
  - `GET /api/livestock/feed-inventory/alerts/summary`
  - `GET /api/livestock/feed-inventory/alerts`
  - `PATCH /api/livestock/feed-inventory/alerts/:alertId/read`
  - `POST /api/livestock/feed-inventory/alerts/mark-all-read`
  - `GET /api/livestock/feed-inventory/notification-settings`
  - `PATCH /api/livestock/feed-inventory/notification-settings`
  - `GET /api/livestock/feed-inventory/coverage`
  - `GET/POST /api/livestock/feed-inventory/reminders`, `PATCH/DELETE /api/livestock/feed-inventory/reminders/:reminderId`
- [server.js](file:///e:/CROP-CARE-CREW/server/server.js) — Non-blocking `reconcileActiveFeedAlerts()` on MongoDB connect.
- [feedInventoryFi6.test.js](file:///e:/CROP-CARE-CREW/server/tests/feedInventoryFi6.test.js) — Automated FI6 verification suite.

### Mobile (`mobile app/`)
- [feedInventoryService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/feedInventoryService.ts) — Added FI6 types, user+farm-scoped AsyncStorage caching, and offline pending queue (`flushPendingFi6Ops`) for read-state and notification preferences.
- [feed-alerts.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/feed-alerts.tsx) — Bilingual Feed Alert Center with summary cards, filters, alert action buttons (`Add Stock`, `Details`, `Threshold`, `Mark Read`, `Mark All Read`), coverage display, offline indicator, and Replenishment Reminders management.
- [feed-inventory.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/feed-inventory.tsx) — Wired header bell icon & `Alerts` button to `/livestock/feed-alerts` with unread count, displayed estimated remaining days on stock cards, and enabled FI6 Notification Settings toggles.

---

## 2. Alert Lifecycle, Deduplication & Consistency
- **Stock Status Rules:** Reuses `not_recorded`, `out_of_stock`, `low_stock`, and `in_stock` without inventing default thresholds.
- **Episode Deduplication:** Enforced via MongoDB partial unique index on `{ user, farmId, ingredientId, alertCategory, status }` where `status === 'active'`, plus `E11000` race handling and `stockVersion` comparison.
  - Low-stock updates (e.g., `10 kg -> 8 kg`) update the existing active alert without creating a duplicate.
  - Reaching `0` escalates the active alert to `out_of_stock` (`severity: 'critical'`, resetting `read: false`).
  - Replenishing above threshold marks the active alert `resolved` (`resolvedAt` set).
  - Dropping below threshold again opens a new alert episode.
- **Read vs. Resolved Separation:** `markFeedAlertRead` only sets `read: true, readAt` and never resolves active stock conditions or modifies `FeedStock`.
- **Standalone MongoDB Consistency:** Alert evaluation runs after confirmed stock commits inside a non-fatal wrapper so alert errors never cause duplicate stock deductions; `reconcileActiveFeedAlerts()` recovers any missed evaluations on server restart without generating duplicate notifications.

---

## 3. Estimated Remaining Stock Coverage & Push Support
- **Coverage Formula:** Uses `OBSERVATION_DAYS = 14` calendar days (`Asia/Kolkata`) and requires `MIN_DISTINCT_FEEDING_DAYS = 2` distinct feeding dates in confirmed `FeedUsageRecord` (`processingStatus: 'completed'`), strictly separated by canonical unit (`kg` vs. `liters`).
- **Insufficient Data:** Returns `"Not enough feeding records to estimate remaining days."` / `"மீதமுள்ள நாட்களை மதிப்பிட போதுமான தீவனப் பதிவுகள் இல்லை."`
- **Push Notifications Status:** `expo-notifications` is not installed/configured in `mobile app/package.json` or `app.json`, and no remote push credentials are present. In-app alerts and preference persistence (`pushNotificationsEnabled`) are complete; remote push delivery remains pending native build configuration.

---

## 4. Verification Results & Pending Final Verification
- **FI2 + FI3 + FI4 + FI5 + FI6 Backend Regression Tests:** `node --test tests/feedInventoryFi2.test.js tests/feedInventoryFi3.test.js tests/feedInventoryFi4.test.js tests/feedInventoryFi5.test.js tests/feedInventoryFi6.test.js` passed **12/12** (`fail 0`, `6448.78 ms`).
  - Verified low-stock alert generation, duplicate alert prevention, out-of-stock escalation, alert resolution on replenishment, new alert episodes, read/unread separation, notification preferences, replenishment reminders, 14-day coverage with separate `kg`/`liters` units, non-mutation of stock/finances, restart reconciliation, and cross-farm/user isolation.
- **Mobile TypeScript (`npx tsc --noEmit`):** Verified (`0` errors, exit code `0`); confirmed all 5 heading styles in `feed-alerts.tsx` use `fontFamilies.displayBold`.
- **Service Accessibility:** Backend (`http://127.0.0.1:5001/`) returned HTTP `200`; Expo web preview (`http://127.0.0.1:8082/`) returned HTTP `200`.
- **Push Notification Status:** Only in-app alerts and preference persistence are active; remote push notifications are **not** implemented or tested (`expo-notifications` is not installed in `mobile app/package.json` or configured in `app.json`).
- **Pending Final Verification Checklist (Carried Forward):**
  - Unresolved FI3 mid-operation process-kill crash-recovery simulation.
  - FI2–FI4 inventory consistency verification on physical device.
  - Automated Chrome DevTools browser screenshots (`Could not find DevToolsActivePort`).
  - Physical Android device testing & remote push notification delivery.
  - FI7 Farm Finance Integration.
