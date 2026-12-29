# KrishiGuard — Data Usage Frontend Implementation Report

## 1. Routes & Files
- [dataUsageService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/dataUsageService.ts) — `DataUsagePreferencesDraft`, `DEFAULT_DATA_USAGE_DRAFT`, `areDataUsageDraftsEqual`, `loadReadOnlyDataUsageOverview`.
- [data-usage.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile/data-usage.tsx) (`/profile/data-usage`)
- [profile.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile.tsx) & [translations.ts](file:///e:/CROP-CARE-CREW/mobile%20app/locales/translations.ts) — Updated Data Usage subtitle to `"Manage internet usage and data saving preferences"` (EN & TA) and connected navigation to `/profile/data-usage`.

## 2. Measured vs Unavailable Statistics
- **Unavailable (`Not Available`):** Application-level estimated data usage, Downloaded/Uploaded totals, Mobile Data / Wi-Fi Data informational cards, Daily Usage Bar Chart, and Usage by Module breakdown all display honest `Not Available` / unavailable states because request-level byte instrumentation has not been implemented yet. No fake statistics or percentages are generated.

## 3. Data Saving Preferences & Dependencies
- Editable frontend draft controls: `Data Saver Mode` (default `true`), `Auto-download Media` (default `false`), `Preload Content` (default `false`), and `Image Upload Quality` (`low | standard | high`, default `standard`, with note that AI crop disease detection inputs are unaffected).
- Zero Wi-Fi-only upload restrictions.
- Conditional `Save Preferences` / `Reset to Default` (`isDirty`), 3-second toast, Reset confirmation modal, and Unsaved Changes Back protection.
- **Remaining Functionality:** MongoDB/local preference persistence, request-level network byte instrumentation, and applying upload compression / data-saver policies.
