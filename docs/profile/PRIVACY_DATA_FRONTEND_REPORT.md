# KrishiGuard — Privacy & Data Frontend Implementation Report

## 1. Scope & Architecture
- **Mode:** Strictly frontend-only (no new backend APIs, no MongoDB schema changes, no destructive server deletion or export packaging).
- **Parent Integration:** Replaced the `Privacy & Data` placeholder popup in `mobile app/app/profile.tsx` with direct navigation to `/profile/privacy-data`.

## 2. Implemented Routes
1. `/profile/privacy-data` (`app/profile/privacy-data.tsx`) — Hub linking Policy & Legal Drafts, Data & Device Controls, and Account Action.
2. `/profile/privacy-policy` (`app/profile/privacy-policy.tsx`) — Bilingual English/Tamil Privacy Policy clearly labeled **Prototype Draft — Pending Legal Review**.
3. `/profile/terms-conditions` (`app/profile/terms-conditions.tsx`) — Bilingual English/Tamil Terms & Conditions clearly labeled **Prototype Draft — Pending Legal Review**.
4. `/profile/app-permissions` (`app/profile/app-permissions.tsx`) — Live permission inspector using `expo-location`, `expo-notifications`, and `expo-image-picker` with native `Request` / `Open Settings` actions and honest `Not Supported` fallback on Web.
5. `/profile/download-data` (`app/profile/download-data.tsx`) — Category & format (`JSON`, `CSV`, `PDF Summary`) selector persisted locally via `AsyncStorage` with a transparent **Frontend Preview Only** summary (no fake file generation).
6. `/profile/privacy-preferences` (`app/profile/privacy-preferences.tsx`) — Local toggles for optional diagnostics, personalized guidance, and district market relevance with `isDirty`-gated Save/Reset actions.
7. `/profile/delete-account` (`app/profile/delete-account.tsx`) — Non-destructive safety checklist checking `useSync().overview.pendingCount`, optional reason selection, `DELETE` confirmation input, and acknowledgement checkbox; displays **Deletion Not Executed** preview status.

## 3. Shared Files
- `mobile app/types/privacy.ts`
- `mobile app/services/privacyService.ts`
- `mobile app/components/profile/support/SupportShared.tsx`
- `mobile app/locales/translations.ts` (`privacyData` EN & TA keys)

## 4. Verification & Limitations
- Verified with `npx tsc --noEmit` in `mobile app/`.
- Server-side data export packaging, remote privacy preference sync, and permanent account deletion remain out of scope for this frontend phase.
- Manual visual/browser inspection and physical Android testing remain pending.
