# KrishiGuard — Units & Format Frontend Implementation Report

## 1. Files Created & Modified

- **Created:** `mobile app/services/unitsFormatService.ts` — Reusable unit conversion & formatting utilities (`convertWeightFromKg`, `convertVolumeFromLiters`, `convertTemperatureFromCelsius`, `formatNumberWithGrouping`, `formatCurrencyInr`, `formatDateByPreference`, `formatTimeByPreference`, `buildLiveFormatPreview`, `areUnitsFormatDraftsEqual`, `UnitsFormatDraft`). Reuses `LandMeasurementUnit` and `convertCanonicalAcresToUnit` from `farmPreferencesService.ts`.
- **Created:** `mobile app/app/profile/units-format.tsx` — Dedicated `/profile/units-format` screen.
- **Modified:** `mobile app/app/profile.tsx` — Replaced the Units & Format placeholder popup with `router.push('/profile/units-format')`.
- **Modified:** `mobile app/locales/translations.ts` — Added complete English and Tamil `unitsFormat` localization keys.

## 2. UI Sections & Options

- **Header:** Reuses `ProfileHeader` (`profile-background.webp`) with circular Back button, `Units & Format`, and `Customize your measurement preferences.`.
- **Measurement Units:** Land Area (`Acre`, `Cent`, `Hectare`, `Square Feet`, `Square Metre` — initialized from Farm Preferences `landMeasurement`), Weight (`kg`, `g`, `t`), Liquid Volume (`L`, `mL`), Temperature (`°C`, `°F`).
- **Date & Time:** Date Format (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`), Time Format (`12-hour`, `24-hour`).
- **Number & Currency:** Number Format (`Indian: 1,25,000`, `International: 125,000`), Decimal Precision (`0`–`3` decimal places for measurement previews), Currency (`Indian Rupee (₹ INR)` read-only).
- **Live Format Preview:** Pastel-green card displaying illustrative live-converted samples (`2 acres`, `50 kg`, `25 L`, `30 °C`, `25 December 2026`, `4:30 PM`, `₹125000.50` always at 2 decimals).

## 3. Conditional Save, Reset & Verification

- `Save Preferences` and `Reset to Default` are hidden initially, appear only when `isDirty` is `true`, and hide automatically if reverted or saved (displaying a 3-second auto-dismissing toast `"Preview preferences updated."`).
- Unsaved Back navigation offers `Keep Editing`, `Discard Changes`, and `Save Preview`.
- **Remaining Backend Work:** MongoDB persistence, preference APIs, and app-wide formatting integration will be implemented after frontend review.
