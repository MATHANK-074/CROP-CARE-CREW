# 04 — Offline Authentication Report (FP4.2)

- **Offline Resilience (`AuthContext.tsx`, `authSessionStorage.ts`, `post-auth.tsx`):**
  - `loadSecureSession()` retains expired access tokens in `SecureStore` whenever `refreshToken` is present.
  - `revalidateStoredSession()` preserves `session` and sets `status: 'network_unavailable'` on `network_error`, `backend_unreachable`, `device_offline`, `timeout`, or `server_error` (`5xx`).
  - `post-auth.tsx` routes offline previously-authenticated users to `/home` (or resumes an incomplete local onboarding draft) instead of trapping them on a network error screen.
- **Reconnection & User Isolation:** Returning from background (`AppState === 'active'`) triggers `revalidateStoredSession()`, and `SyncContext` / user-scoped storage keys (`@krishiguard/...:${userId}`) isolate cached records per user.
