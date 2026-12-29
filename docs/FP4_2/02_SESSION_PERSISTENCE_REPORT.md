# 02 — Session Persistence Report (FP4.2)

- **Android Persistence:** `SecureStore.setItemAsync` stores `{ token, refreshToken, user, issuedAt, expiresAt }` under `krishiguard.auth.session.v1` with `SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- **Lifecycle Behavior:**
  - **App Launch / Force-Stop / Device Restart:** `AuthProvider` restores the `SecureStore` session on mount, displays the splash view in `index.tsx` (no login flash), and routes via `post-auth.tsx` to `/home` (or incomplete onboarding step).
  - **Background -> Foreground (`AppState === 'active'`):** `revalidateStoredSession` silently validates or rotates tokens without interrupting the user's screen.
  - **Preserved User Context:** User profile, `preferred_language`, `defaultFarmId`, and `OnboardingStorage` local drafts remain intact across restarts.
