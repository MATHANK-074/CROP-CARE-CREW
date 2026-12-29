# KrishiGuard — Account Security Backend & Gmail OTP Report

## 1. MongoDB Models
- **[User.js](file:///e:/CROP-CARE-CREW/server/models/User.js):** Added `emailVerified` (`Boolean`, default `false`), `emailVerifiedAt` (`Date | null`), `passwordChangedAt` (`Date | null`), `authVersion` (`Number`, default `1`).
- **[SecurityOTP.js](file:///e:/CROP-CARE-CREW/server/models/SecurityOTP.js):** Stores HMAC-SHA256 `otpDigest` (never plaintext OTP), `purpose` (`PASSWORD_RESET | EMAIL_VERIFICATION`), `expiresAt` (TTL + explicit check), `resendAvailableAt`, `attemptCount`, `maxAttempts`, `consumedAt`, `invalidatedAt`.
- **[PasswordResetToken.js](file:///e:/CROP-CARE-CREW/server/models/PasswordResetToken.js):** Stores SHA-256 `tokenDigest`, `expiresAt` (TTL + explicit check), `consumedAt`, `invalidatedAt`.
- **[AuthSession.js](file:///e:/CROP-CARE-CREW/server/models/AuthSession.js):** Server-side session tracking (`sessionId`, `deviceName`, `platform`, `browserName`, `lastActiveAt`, `expiresAt`, `revokedAt`, `revocationReason` — never stores raw JWTs).
- **[SecurityActivity.js](file:///e:/CROP-CARE-CREW/server/models/SecurityActivity.js):** Audit log with 180-day TTL retention and sensitive-field redaction.

## 2. Services & Endpoints
- **[emailService.js](file:///e:/CROP-CARE-CREW/server/services/emailService.js):** Nodemailer Gmail SMTP transport with English & Tamil HTML/text templates, HTML escaping, and safe `503 EMAIL_SERVICE_UNAVAILABLE` handling.
- **[securityOTPService.js](file:///e:/CROP-CARE-CREW/server/services/securityOTPService.js):** `crypto.randomInt(0, 1000000)` 6-digit OTPs, HMAC-SHA256 digests, constant-time compare, 5-minute expiry, 60-second resend cooldown, 5 max attempts, atomic single-use consumption.
- **[authSessionService.js](file:///e:/CROP-CARE-CREW/server/services/authSessionService.js)** & **[auth.js](file:///e:/CROP-CARE-CREW/server/middleware/auth.js):** Session creation on login/register, JWT `sid` + `av` validation on every authenticated request, throttled `lastActiveAt`, individual & bulk session revocation.
- **[routes/auth.js](file:///e:/CROP-CARE-CREW/server/routes/auth.js):** Enforces 15-char password policy on new registrations/resets (preserving existing shorter passwords until changed), adds `POST /api/auth/logout`, `POST /api/auth/forgot-password/request-otp`, `POST /api/auth/forgot-password/verify-otp`, `POST /api/auth/forgot-password/reset`.
- **[routes/accountSecurity.js](file:///e:/CROP-CARE-CREW/server/routes/accountSecurity.js):** Mounted at `/api/profile/account-security` (`GET /`, `POST /email/request-otp`, `POST /email/verify-otp`, `POST /change-password`, `GET /sign-in-methods`, `GET /sessions`, `DELETE /sessions/:sessionId`, `POST /sessions/revoke-others`, `GET /activity`, `GET /recovery`).

## 3. Google Removal & Deferred Features
- **Google OAuth:** Removed Google Sign-in buttons from `app/auth.tsx`, `app/register.tsx`, and `sign-in-methods.tsx`. Existing Google-registered accounts retain their `User` email/record and can recover access via Email OTP Forgot Password.
- **Deferred:** Mobile SMS verification (`verify-mobile.tsx`) and Two-Step Verification (`two-step-verification.tsx`) remain cleanly deferred without fake OTPs or toggles.

## 4. Verification
- **17-Suite Sequential Backend Regression (`node --test --test-concurrency=1`):** **55/55 passed** (including `accountSecurity.test.js` 3/3).
- **Mobile TypeScript (`npx tsc --noEmit`):** **0 errors**.
