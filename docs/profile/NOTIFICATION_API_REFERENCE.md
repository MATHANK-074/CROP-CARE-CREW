# KrishiGuard — Notification API Reference

All endpoints require `Authorization: Bearer <token>` and derive `userId` exclusively from `req.user.id`.

## Notification Preferences (`/api/profile/*`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/profile/notification-preferences` | Retrieve user's notification preferences |
| `PATCH` | `/api/profile/notification-preferences` | Update preferences with validation, `version` optimistic concurrency (`409`), and `idempotencyKey` |
| `POST` | `/api/profile/notification-preferences/reset` | Reset preferences to defaults |

## Devices & Notification Center (`/api/notifications/*`)

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/notifications/devices/register` | Register/rotate `installationId` & `expoPushToken` (revokes token from other accounts) |
| `DELETE` | `/api/notifications/devices/:installationId` | Revoke installation push registration on sign-out |
| `GET` | `/api/notifications` | Paginated notifications (`category`, `farmId`, `unreadOnly=true`, `limit`, `cursor`) |
| `GET` | `/api/notifications/unread-count` | Unread count scoped to accessible non-archived farms |
| `PATCH` | `/api/notifications/:notificationId/read` | Mark single notification read |
| `PATCH` | `/api/notifications/read-all` | Mark all matching notifications read |
| `DELETE` | `/api/notifications/:notificationId` | Dismiss/archive notification without deleting underlying farm records |
