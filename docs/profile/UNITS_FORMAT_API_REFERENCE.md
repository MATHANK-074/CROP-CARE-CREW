# KrishiGuard — Units & Format API Reference

Base path: `/api/profile` (authenticated via `auth` middleware, `Authorization: Bearer <token>`).

## 1. `GET /api/profile/units-format`
Returns the authenticated user's persisted Units & Format preferences, `version`, `updatedAt`, and `availableOptions`.

### Response `200 OK`
```json
{
  "preferences": {
    "landMeasurement": "acre",
    "weightUnit": "kg",
    "liquidVolumeUnit": "litre",
    "temperatureUnit": "celsius",
    "dateFormat": "DD/MM/YYYY",
    "timeFormat": "12h",
    "numberFormat": "indian",
    "decimalPrecision": 2,
    "currency": "INR"
  },
  "version": 1,
  "updatedAt": "2026-12-25T04:55:00.000Z",
  "availableOptions": {
    "landMeasurement": ["acre", "cent", "hectare", "sqft", "sqm"],
    "weightUnit": ["kg", "g", "tonne"],
    "liquidVolumeUnit": ["litre", "ml"],
    "temperatureUnit": ["celsius", "fahrenheit"],
    "dateFormat": ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"],
    "timeFormat": ["12h", "24h"],
    "numberFormat": ["indian", "international"],
    "decimalPrecision": [0, 1, 2, 3],
    "currency": ["INR"]
  }
}
```

## 2. `PATCH /api/profile/units-format`
Updates one or more Units & Format preferences.

- Supports `version` (optimistic concurrency -> `409 VERSION_CONFLICT` with `latest` payload).
- Supports `idempotencyKey` to prevent duplicate version increments on retry.
- Accepts `landMeasurement` (or alias `landAreaUnit`) and writes directly to `FarmSetting.landMeasurement`, keeping Farm Preferences synchronized.
- Rejects unknown fields, unsafe `$`/`.` keys, and invalid enum values with `400`.

## 3. `POST /api/profile/units-format/reset`
Resets all Units & Format fields (including shared `landMeasurement`) to defaults (`acre`, `kg`, `litre`, `celsius`, `DD/MM/YYYY`, `12h`, `indian`, `2`, `INR`) and increments `unitsFormatVersion`.
