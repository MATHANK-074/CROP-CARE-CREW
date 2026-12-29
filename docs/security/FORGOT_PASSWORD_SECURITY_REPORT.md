# Forgot Password Security Report

## 1. Account Enumeration & Google-Only Protection
- `POST /api/auth/forgot-password` returns an identical HTTP `200` generic message (`"If an eligible account exists, a verification code will be sent to its registered email."`) for registered and unregistered emails, and for Google-only accounts (`authProvider === 'google'`), without issuing OTPs or sending emails.
- Google-only accounts cannot have a local password created through password recovery (`400 OTP_INVALID` on OTP verification; `403 GOOGLE_ACCOUNT_RESET_UNSUPPORTED` on reset).

## 2. Cryptographic OTP & Reset Token Controls
- **CSPRNG**: 6-digit OTPs generated with `crypto.randomInt(0, 1000000)` (`securityOTPService.js`).
- **Protected Storage**: OTPs are stored as keyed HMAC-SHA256 digests bound to `(userId, normalizedEmail, purpose, otp)`. Reset tokens are 32-byte `crypto.randomBytes(32)` values stored as keyed HMAC-SHA256 digests bound to `purpose: 'PASSWORD_RESET'`.
- **Expiration & Cooldown**: Default OTP validity `10` minutes (`OTP_EXPIRY_MINUTES`), resend cooldown `60` seconds (`OTP_RESEND_COOLDOWN`), max failed attempts `5` (`OTP_MAX_ATTEMPTS`), reset token validity `10` minutes (`PASSWORD_RESET_TOKEN_EXPIRY_MINUTES`).
- **Single-Use & Atomic Consumption**:
  - Issuing a new OTP invalidates prior unconsumed OTPs for `(userId, PASSWORD_RESET)`.
  - OTP verification atomically increments `attemptCount` on mismatch and atomically sets `consumedAt` on match (`$expr: { $lt: ['$attemptCount', '$maxAttempts'] }`).
  - Password reset atomically consumes `PasswordResetToken` via `findOneAndUpdate({ tokenDigest, purpose: 'PASSWORD_RESET', consumedAt: null, invalidatedAt: null, expiresAt: { $gt: now } }, { $set: { consumedAt: now } })`, preventing concurrent token reuse.
- **No Secret Leakage**: OTPs, passwords, and reset tokens are never returned in production recovery responses or recorded in `SecurityActivity`.

## 3. Session & Password Update Controls
- Enforces `MIN_NEW_PASSWORD_LENGTH = 15`, `MAX_PASSWORD_LENGTH = 128`, and `confirmPassword` matching.
- Updates `password` (bcrypt), `passwordChangedAt`, and increments `authVersion` (`av`), revoking all `AuthSession` records (`revokeAllSessions`) and invalidating existing JWTs.
- Invalidates all remaining `PASSWORD_RESET` OTPs and `PasswordResetToken` records.
- Does not auto-login after reset; requires fresh authentication with the new password.
