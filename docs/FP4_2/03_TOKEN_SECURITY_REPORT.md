# 03 — Token Security Report (FP4.2)

- **Access & Refresh Token Separation:** Short-lived signed JWT (`token`, 7d) + 32-byte CSPRNG `refreshToken` (30d sliding expiry) stored server-side only as keyed HMAC-SHA256 (`refreshTokenDigest` + `previousRefreshTokenDigest`).
- **Single-Flight Client Lock (`mobile app/services/authService.ts`):** `refreshAuthSession()` coalesces concurrent refresh calls through `inFlightRefreshPromise` so parallel requests never race with the same `refreshToken`.
- **Refresh-Token Reuse Detection (`server/services/authSessionService.js`):** Presenting an already-rotated `previousRefreshTokenDigest` immediately revokes the entire `AuthSession` (`revocationReason: 'refresh_token_reuse_detected'`) and returns `401`.
- **Mandatory Re-Authentication Triggers:** Manual logout (`POST /api/auth/logout`), expired/revoked refresh session, password reset (`revokeAllSessions` + `authVersion` increment), or deleted/disabled user (`401 SESSION_EXPIRED`).
