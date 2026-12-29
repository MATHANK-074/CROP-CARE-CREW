# KrishiGuard — Notification Settings & Centralized System Backend Report

## 1. Existing Architecture Findings

- `server/models/Notification.js` previously held only legacy livestock breeding alerts (`type`, `priority`, `read`, `reviewed`).
- `server/models/FeedNotificationPreference.js`, `FeedInventoryAlert.js`, and `server/services/livestock/feedAlertService.js` powered FI6 feed alerts.
- `mobile app/package.json` had `expo` `~58.1.4` and `expo-constants` `~58.0.16` with `eas.projectId` (`b3514a4f-fd2c-496c-baf3-e3f4a8cec0d9`) in `app.json`; `expo-notifications` and `expo-device` were installed via `npx expo install`.

## 2. Database Models & Indexes

- **`NotificationPreference` (`server/models/NotificationPreference.js`):** One authoritative record per user (`userId` unique), storing `enabled`, `pushEnabled`, `inAppEnabled`, 9 `categories`, `sound` (`default | silent`), `vibration`, `quietHours` (`enabled`, `startTime`, `endTime`, IANA `timezone` defaulting to `Asia/Kolkata`), `language` (`app | en | ta`), `farmScope` (`all | selected`), `selectedFarmIds`, `version`, and `lastIdempotencyKey`.
- **`Notification` (`server/models/Notification.js`):** Extended backward-compatibly with `notificationId` (UUID, unique sparse), `userId`, `farmId`, `category`, `eventType`, `sourceModule`, `sourceEntityId`, `sourceEventId`, `deduplicationKey`, `titleKey`, `messageKey`, `messageParams`, `localizedTitle`, `localizedMessage`, `priority` (`low | normal | high | critical`), `actionRoute`, `actionParams`, `readAt`, `archivedAt`, `scheduledAt`, `expiresAt`. Unique partial index `{ userId: 1, deduplicationKey: 1 }`.
- **`NotificationDevice` (`server/models/NotificationDevice.js`):** Multi-device registration (`userId`, `installationId`, `expoPushToken`, `platform`, `enabled`, `lastRegisteredAt`, `lastSuccessfulDeliveryAt`, `revokedAt`) with unique `{ userId: 1, installationId: 1 }` and `{ expoPushToken: 1 }` index for cross-account token revocation.
- **`NotificationDelivery` (`server/models/NotificationDelivery.js`):** Durable outbox per `(notificationId, channel, deviceId)` with `status` (`pending | deferred | processing | accepted | failed | suppressed | expired`), `attemptCount`, `nextRetryAt`, `providerTicketId`, `providerReceiptStatus`, `lastErrorCode`, `leaseOwner`, `leaseExpiresAt`.

## 3. Centralized Processing, Quiet Hours & Delivery Worker

- **`server/services/notifications/notificationService.js`:** Enforces master toggle, per-category toggles, farm scope (`all` vs `selected`), quiet hours (`isWithinQuietHours` supporting overnight schedules crossing midnight in IANA timezone), language resolution (`app` → `User.preferred_language`, `en`, `ta`), `actionRoute` allowlist, and deduplication.
- **`server/services/notifications/notificationWorker.js`:** Atomically claims due push jobs via MongoDB lease fields (`leaseOwner`, `leaseExpiresAt`), rechecks live preferences/quiet hours/expiration before dispatch, handles `DeviceNotRegistered` revocation, and retries transient errors with exponential backoff up to `MAX_RETRY_ATTEMPTS = 5`.
- **`server/services/notifications/notificationTemplates.js`:** Bilingual English & Tamil templates for all 9 categories.
