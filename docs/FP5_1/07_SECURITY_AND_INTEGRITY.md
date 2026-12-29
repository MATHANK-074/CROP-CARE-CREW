# FP5.1 — Security & Integrity Controls

1. **Strict HTTPS GitHub URL Allowlist**
   - Both `server/services/appVersionService.js` and `mobile app/services/appUpdateService.ts` enforce `https:` and restrict `github.com` URLs to `/MATHANK-074/CROP-CARE-CREW/releases/` (with `.apk` suffix for `/releases/download/`).
   - `http://`, `javascript:`, `data:`, and third-party domains are rejected.
2. **Metadata Integrity Validation**
   - Corrupted JSON, invalid `versionCode`, `minimumSupportedVersionCode > latestVersionCode`, or missing `en`/`ta` release notes are rejected (`HTTP 503` on backend; ignored safely on mobile).
3. **Read-Only Version Endpoint**
   - `GET /api/app/version` exposes no write endpoints (`POST`/`PUT`/`PATCH`/`DELETE` return `404`), no secrets, and no user PII.
4. **Data & Auth Preservation**
   - Update checks never clear SecureStore auth tokens, SQLite tables, pending sync queues, language preferences, or farm context.
5. **Credential Hygiene**
   - No signing keystores, tokens, or `.env` secrets are committed to the repository.
