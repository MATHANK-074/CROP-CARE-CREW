# 01 — Authentication Audit (FP4.2)

- **Mobile Auth Provider (`mobile app/context/AuthContext.tsx`):** Hydrates `AuthSession` from `authSessionStorage.ts`, listens to `AppState` `'active'` transitions, revalidates and silently refreshes on startup and foreground resume, and never logs out on transient network/offline errors.
- **Token & Session Storage (`mobile app/services/authSessionStorage.ts`):** Uses Expo `SecureStore` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) on Android/iOS and in-memory fallback on Web (never `localStorage`, never stores passwords or OTPs).
- **Startup & Gate Guards (`mobile app/app/index.tsx`, `mobile app/app/post-auth.tsx`):**
  - `index.tsx` shows a branded splash view while `isHydrating || isAuthenticated`, preventing Welcome/Login screen flashing.
  - `post-auth.tsx` routes authenticated users to `/home` or resumes incomplete onboarding steps when offline.
- **Backend Session Model (`server/models/AuthSession.js`, `server/services/authSessionService.js`, `server/routes/auth.js`):** Supports 7-day JWTs backed by server-side `AuthSession` records, 30-day rotating refresh tokens (`POST /api/auth/refresh`), `authVersion` revocation, and reuse detection.
