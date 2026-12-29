# KrishiGuard — Notification System Module Integrations Report

## 1. Source Module Integrations (`server/services/notifications/notificationIntegrations.js`)

- **Feed Inventory FI6 (`server/services/livestock/feedAlertService.js`):** Bridged `FeedInventoryAlert` creation and `low_stock` → `out_of_stock` escalation into `dispatchFeedAlertNotification()`. Respects both `FeedNotificationPreference` (`lowStockAlerts`, `outOfStockAlerts`) and centralized `NotificationPreference` (`enabled`, `categories.feed_inventory`, `farmScope`, `quietHours`, `language`). Preserves all existing FI6 operational alert records and thresholds.
- **Dairy Finance:** `dispatchDairyPaymentReminder()` and `invalidateDairyPaymentReminders()` (archives pending reminders once settled/voided; never creates duplicate financial entries).
- **Tasks & Irrigation:** `dispatchTaskReminderNotification()` skips completed/deleted/cancelled tasks and routes irrigation-categorized tasks to `irrigation` (`/my-farm/water`).
- **Livestock, Weather, Crop Disease, Market, Sync:** `dispatchLivestockReminderNotification`, `dispatchWeatherAlert`, `dispatchCropDiseaseAlert`, `dispatchMarketPriceAlert`, and `dispatchSyncAttentionAlert` all dispatch through `createAndDispatchNotification` with stable `deduplicationKey`s and allowlisted `actionRoute`s.

## 2. Mobile & Expo Push Integration

- **`mobile app/services/notificationService.ts`:** Authenticated API client + `(userId)`-isolated `AsyncStorage` caches and pending outbox (`flushPendingNotificationSync` wired into `FarmContext`).
- **`mobile app/services/expoPushService.ts`:** Expo push permission flow, `eas.projectId` token retrieval, Android channels (`krishiguard_default`, `krishiguard_silent`), foreground handler, safe tap route allowlist (`app/_layout.tsx`), and sign-out device revocation (`app/profile.tsx`).
- **`mobile app/app/notifications.tsx`:** Centralized Notification Center UI with unread count, category filters, mark read/all read, dismiss, pagination, and offline cache.
- **`mobile app/app/profile/notifications.tsx`:** Wired to live preference APIs, optimistic concurrency, offline queue notice, and conditional Save/Reset behavior.
