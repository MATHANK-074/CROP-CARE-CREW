# P7.1 — External API Audit

| Provider | Purpose | Auth Required | Free-Tier / Rate Limits | Failure Handling in Codebase | Production Dependency | Estimated Cost |
|---|---|---|---|---|---|---|
| **MongoDB Atlas** | Primary operational database (`agritech`) | Connection string (`MONGODB_URI`) | M0: 512 MB storage, shared RAM/vCPU | Non-fatal error logging + mobile SQLite offline fallback | **Critical** | ₹0 (M0 Free) |
| **Data.gov.in AGMARKNET** | Tamil Nadu mandi market prices (`9ef84268-...`) | API Key (`DATA_GOV_API_KEY`) | Public government API; rate-limited per key | 6h scheduler + single-flight lock + preserves existing MongoDB snapshot on failure | **Important** (Graceful cache fallback) | ₹0 |
| **Open-Meteo** | Farm weather & 7-day forecast | None | Free for non-commercial / fair-use limits | Cached responses + graceful fallback in weather/suitability services | **Important** | ₹0 |
| **MapTiler** | Reverse geocoding & map tiles | `EXPO_PUBLIC_MAPTILER_API_KEY` | Free tier: 100,000 map/geocoding requests/mo | Graceful fallback to district/farm coordinates | **Important** | ₹0 |
| **Google OAuth 2.0** | Native Google Sign-In token verification | `GOOGLE_CLIENT_ID` | Free | Email/password + OTP auth continues working if unavailable | **Optional** | ₹0 |
| **Gmail SMTP / SendGrid / Mailgun** | Account verification OTP & Forgot Password emails | `SMTP_USER` / `SMTP_PASS` or API key | Gmail SMTP: ~500 emails/day; cloud hosts often block port 465/587 | Logs delivery error; supports `EMAIL_PREFERRED=sendgrid` / `mailgun` HTTP fallback | **Important** (for OTP/reset) | ₹0 |
| **Expo Push Service** | Mobile push notifications | Expo push tokens | Free | `notificationWorker` retries / marks failed deliveries cleanly | **Optional** | ₹0 |
| **Expo EAS Update** | OTA JS/asset updates (`u.expo.dev`) | EAS Project ID | Free Starter plan quota | `fallbackToCacheTimeout: 0` boots embedded bundle | **Important** (for OTA) | ₹0 |
| **Gemini API** *(Optional Legacy)* | Optional disease/pest fallback if enabled | `GEMINI_API_KEY` | Strictly gated by `GEMINI_DAILY_REQUEST_BUDGET` | Local Mesabo `M05` + deterministic rules work without Gemini | **Not required** (Disabled for local-only mode) | ₹0 |
