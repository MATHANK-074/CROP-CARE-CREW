# KrishiGuard — Farm Preferences API Reference

All endpoints require `Authorization: Bearer <token>` and derive `userId` exclusively from `req.user.id`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/profile/farm-preferences?farmId=...` | Returns `userPreferences`, optional farm-specific `farmPreferences`, and `effectiveLandMeasurement` |
| `PATCH` | `/api/profile/farm-preferences` | Validates & updates user-level, farm-specific, and measurement preferences with optimistic concurrency (`userVersion`, `farmVersion`) & `idempotencyKey` |
| `POST` | `/api/profile/farm-preferences/reset` | Resets preferences (`scope: 'farm' \| 'user' \| 'all'`, optional `includeMeasurement`); preserves farms, fields, and crop records |
| `PATCH` | `/api/profile/farm-preferences/last-active-farm` | Records `lastActiveFarmId` for an owned non-archived farm |
| `GET` | `/api/profile/farm-preferences/initial-farm` | Resolves initial active farm (`last_active_farm` -> `default_farm` -> `single_accessible_farm` -> `farm_selection_required` -> `no_farms`) |

## Error Codes

- `400 INVALID_CROP_ID` / `INVALID_FIELD_ASSOCIATION` / `INVALID_FARMING_METHOD` / `INVALID_IRRIGATION_METHOD` / `INVALID_MEASUREMENT_UNIT` / `UNSUPPORTED_FIELD`
- `403 UNAUTHORIZED_FARM`
- `404 FARM_NOT_FOUND`
- `409 PREFERENCES_VERSION_CONFLICT` (includes `latest` server preferences)
