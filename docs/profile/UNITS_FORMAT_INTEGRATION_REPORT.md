# KrishiGuard — Units & Format Integration Report

## 1. Mobile Utilities, Service & Context
- [unitConversions.ts](file:///e:/CROP-CARE-CREW/mobile%20app/utils/unitConversions.ts): Pure unit conversion helpers (`convertAreaFromAcres`, `convertWeightFromKg`, `convertVolumeFromLiters`, `convertVolumeFromMl`, `convertTemperatureFromCelsius`) with UI/backend unit code normalization.
- [unitFormatters.ts](file:///e:/CROP-CARE-CREW/mobile%20app/utils/unitFormatters.ts): Locale-aware formatting (`formatLandArea`, `formatWeight`, `formatLiquidVolume`, `formatLiquidVolumeFromMl`, `formatTemperature`, `formatDate`, `formatTime`, `formatDateTime`, `formatNumber`, `formatCurrency`, `formatCurrencyFromPaise`).
- [unitsFormatService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/unitsFormatService.ts): API client + `(userId)`-isolated `AsyncStorage` cache (`kg_uf_cache_v1:<userId>`) and offline pending queue (`kg_uf_pending_v1:<userId>`) with conflict detection (`409`).
- [UnitsFormatContext.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/context/UnitsFormatContext.tsx): Mounted in [_layout.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/_layout.tsx), hydrates after auth, clears on logout/account switch, and propagates updates reactively.

## 2. Screen & Offline Sync Integration
- [units-format.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile/units-format.tsx): Connected to `useUnitsFormat()` for Save/Reset/Conflict/Offline pending handling while preserving the existing UI, Live Format Preview, conditional `isDirty` actions, 3-second toast, and unsaved-changes Back dialog.
- [farm-preferences.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile/farm-preferences.tsx): Calls `syncLandAreaLocally` on save so shared Land Area updates propagate immediately between Farm Preferences and Units & Format.
- [FarmContext.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/context/FarmContext.tsx): Flushes `synchronizePendingUnitsFormatPreferences(session)` during sync.

## 3. Application-Wide Display Formatting
- [HomeWeatherCard.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/components/home/HomeWeatherCard.tsx): Formats weather temperature (`°C` / `°F`) via `useUnitsFormat()`.
- [my-farms.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/my-farms.tsx): Formats farm land area using `formatLandArea` from canonical acres without altering stored `FarmPlot` values.
- [milk-production.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/milk-production.tsx): Formats milk volumes (`L` / `mL`) and sales currency via `useUnitsFormat()` without altering stored canonical values.
