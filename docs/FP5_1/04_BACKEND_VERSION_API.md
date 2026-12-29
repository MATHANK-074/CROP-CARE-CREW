# FP5.1 — Backend Version API Specification

## Endpoint

`GET /api/app/version?platform=android&versionCode=<int>`

- **Implementation:** `server/routes/appVersion.js` + `server/services/appVersionService.js`
- **Metadata Source:** `server/config/appVersionMetadata.json` (overridable via `APP_VERSION_METADATA_PATH`)
- **Access:** Read-only (no `POST`, `PUT`, `PATCH`, or `DELETE` endpoints exist).

## Response Schema (HTTP 200)

```json
{
  "success": true,
  "platform": "android",
  "latestVersion": "1.0.0",
  "latestVersionCode": 1,
  "minimumSupportedVersionCode": 1,
  "updateType": "none",
  "updateAvailable": false,
  "isSupported": true,
  "downloadUrl": "https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.0.0/KrishiGuard-v1.0.0.apk",
  "sha256": null,
  "releaseNotes": {
    "en": "...",
    "ta": "..."
  },
  "publishedAt": "2026-12-29T00:00:00.000Z"
}
```

## Validation & Safety

- Rejects non-`android` platforms with HTTP `400`.
- Validates metadata schema (`semver`, positive integer `versionCode`, `minimumSupportedVersionCode <= latestVersionCode`, non-empty `en`/`ta` notes, valid ISO `publishedAt`, optional 64-char hex `sha256`).
- Enforces strict HTTPS GitHub Release URL allowlisting for `MATHANK-074/CROP-CARE-CREW`.
- Returns HTTP `503` cleanly if metadata is missing or corrupted.
