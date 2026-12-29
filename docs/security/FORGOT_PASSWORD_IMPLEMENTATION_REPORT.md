# Forgot Password Implementation Report

## 1. Existing Authentication Audit Summary
- **User Model**: `server/models/User.js` (`email`, `password` bcrypt hash, `authVersion`, `passwordChangedAt`, `emailVerified`, plus new `authProvider: 'local' | 'google'`).
- **Session & Token Architecture**: `server/middleware/auth.js` + `server/services/authSessionService.js` + `server/models/AuthSession.js` using JWT (`id`, `sid`, `av` authVersion) backed by server-side `AuthSession` records.
- **Existing OTP & Email Services**: Reused `server/services/securityOTPService.js`, `server/models/SecurityOTP.js`, `server/models/PasswordResetToken.js`, and `server/services/emailService.js` (Nodemailer).
- **Mobile Auth**: `mobile app/app/auth.tsx` already linked to `/forgot-password`; `mobile app/services/accountSecurityService.ts` and `mobile app/components/profile/security/AccountSecurityShared.tsx` provided shared security UI primitives (`SecurityHeader`, `OTPInput`, `PasswordInput`, `PasswordStrengthIndicator`).

## 2. Backend Changes
- **`server/routes/auth.js`**:
  - Added canonical route aliases sharing handlers with existing endpoints:
    - `POST /api/auth/forgot-password` (alias of `/forgot-password/request-otp`)
    - `POST /api/auth/verify-reset-otp` (alias of `/forgot-password/verify-otp`)
    - `POST /api/auth/reset-password` (alias of `/forgot-password/reset`)
  - Bound reset tokens with keyed HMAC-SHA256 (`OTP_HMAC_SECRET || JWT_SECRET`) and `purpose: 'PASSWORD_RESET'`.
  - Added Google-only account guard (`user.authProvider === 'google' || !user.password`).
  - Added per-IP and per-account rate limiting on `/verify-reset-otp` and `/reset-password`.
  - Added `confirmPassword` validation when provided on `/reset-password`.
- **`server/models/User.js`** & **`server/models/PasswordResetToken.js`**:
  - Added `authProvider` (`'local' | 'google'`, default `'local'`) and `purpose` (`'PASSWORD_RESET'`).
- **`server/services/securityOTPService.js`** & **`server/services/emailService.js`**:
  - Set default OTP expiry to 10 minutes (`OTP_EXPIRY_MINUTES || 10`), removed hardcoded fallback sender email, and added `EMAIL_FROM` support.

## 3. Mobile UI Implementation (4 Screens)
Preserved KrishiGuard light theme (`#F6F8F4`), forest green branding (`#08752B`, `#142A10`), `Sora`/`Manrope`/`NotoSansTamil` typography, rounded `16dp` cards, keyboard handling, accessibility roles/labels, and English/Tamil localization (`mobile app/locales/translations.ts`):
1. `mobile app/app/forgot-password.tsx` — Step 1 of 4: Registered email input, validation, offline detection, OTP request.
2. `mobile app/app/verify-reset-otp.tsx` — Step 2 of 4: Masked email display, 6-digit `OTPInput`, 60-second resend cooldown, change-email link.
3. `mobile app/app/reset-password.tsx` — Step 3 of 4: New password, strength indicator, confirm password, 15-character policy check.
4. `mobile app/app/password-reset-success.tsx` — Step 4 of 4: Confirmation view, revoked-sessions security notice, "Sign In with New Password" action returning to `/auth` without auto-login.
