# Forgot Password Email Setup Report

## 1. Environment Variables
`server/services/emailService.js` reads server-side SMTP configuration strictly from environment variables (no hardcoded credentials or mobile exposure):
- `SMTP_HOST` (default `smtp.gmail.com`)
- `SMTP_PORT` (default `465`)
- `SMTP_SECURE` (default `true`)
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM` (falls back to `SMTP_USER` if unset)
- `SMTP_FROM_NAME` (default `KrishiGuard Security`)

Presence check in `server/.env` (values not printed):
- `SMTP_HOST`: configured (`true`)
- `SMTP_PORT`: configured (`true`)
- `SMTP_SECURE`: configured (`true`)
- `SMTP_USER`: configured (`true`)
- `SMTP_PASS`: configured (`true`)
- `EMAIL_FROM`: configured (`true`)
- `SMTP_FROM_NAME`: configured (`true`)
- `OTP_HMAC_SECRET`: configured (`true`)

## 2. Branded Email Templates
- **Password Reset OTP (`sendPasswordResetOTP`)**: Includes KrishiGuard header/branding, 6-digit verification code, dynamic expiration window (`Valid for X minutes`), security reminder not to share the OTP, and ignore-if-not-requested notice (English & Tamil).
- **Password Changed Confirmation (`sendPasswordChangedNotification`)**: Sent asynchronously after successful password reset notifying the user that their password changed and other sessions were signed out.

## 3. Testing & Live Delivery Verification
- Automated security tests (`server/tests/forgotPasswordSecurity.test.js` and `server/tests/accountSecurity.test.js`) use an isolated in-memory mail transport override (`setMailTransportOverride`) so regression runs remain deterministic and offline-safe.
- **Live Gmail SMTP Verification**:
  - `verifyMailTransport()` against `smtp.gmail.com:465` (`secure: true`, `SMTP_USER: mathankumark.28aid@gmail.com`) returned `{ ok: true }`.
  - Live `sendPasswordResetOTP` delivery to `mathankumark.28aid@gmail.com` succeeded (`accepted: true`, `messageIdPresent: true`).
