# KrishiGuard — Sync Settings API Reference

Base path: `/api/profile` (authenticated via `auth` middleware, `Authorization: Bearer <token>`).

## 1. `GET /api/profile/sync-settings`
Returns the authenticated user's persisted Sync Settings, `version`, `updatedAt`, and `availableIntervals`.

### Response `200 OK`
```json
{
  "preferences": {
    "automaticSyncEnabled": true,
    "syncOnReconnect": true,
    "backgroundSyncEnabled": true,
    "preferredSyncIntervalMinutes": 15
  },
  "version": 1,
  "updatedAt": "2026-12-25T05:30:00.000Z",
  "availableIntervals": [15, 30, 60]
}
```

## 2. `PATCH /api/profile/sync-settings`
Updates one or more sync preferences (`automaticSyncEnabled`, `syncOnReconnect`, `backgroundSyncEnabled`, `preferredSyncIntervalMinutes`).

- Supports `version` (optimistic concurrency -> `409 VERSION_CONFLICT` with `latest` payload).
- Supports `idempotencyKey` to prevent duplicate version increments on retry.
- Rejects non-boolean flags, intervals outside `[15, 30, 60]`, unknown fields, and unsafe `$`/`.` keys with `400`.
- Safely ignores obsolete `wifiOnlyMediaUploads` if sent by legacy clients without persisting or returning it.

## 3. `POST /api/profile/sync-settings/reset`
Resets sync preferences to defaults (`automaticSyncEnabled: true`, `syncOnReconnect: true`, `backgroundSyncEnabled: true`, `preferredSyncIntervalMinutes: 15`) and increments `syncSettingsVersion`. Does not delete any agricultural data or offline queues.
