# 06 — Authentication & Security Audit Report (FP3)

- **Authentication & Recovery:** `accountSecurity.test.js` (`3/3`), `forgotPasswordSecurity.test.js` (`4/4`), `mobileConnectivityAndAuth.test.js` (`10/10`) all pass.
- **Unauthenticated Route Gates (Live `127.0.0.1:5001`):**
  - `GET /api/farms` → `401`
  - `GET /api/tools/disease/supported-crops` → `401`
  - `GET /api/profile/account-security` → `401`
- **Object-Level Authorization & Isolation:** Verified cross-user/cross-farm rejections (`403`/`404`) across `cattleCareTaskGeneration.test.js`, `recordMilk.test.js`, `fp2FastapiE2E.test.js`, `soilHealth.test.js`, and `cropSuitability.test.js`.
- **Rate Limiting & Secret Hygiene:** Per-IP/per-email rate limits active on forgot-password/OTP endpoints; `server/.env` SMTP credentials verified without logging secrets or OTPs; `pump_control` IoT actuation blocked (`ai4ChatbotIntelligence.test.js` test 2).
- **Gmail SMTP:** Verified live in FP2/auth setup (`verifyMailTransport: { ok: true }`); automated tests use `setMailTransportOverride` so zero real emails are sent during regression runs.
