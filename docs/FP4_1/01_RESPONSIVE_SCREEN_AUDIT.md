# 01 — Responsive Screen Audit (FP4.1)

- **Total Expo Router Screens Audited:** **177** `.tsx` route files under `mobile app/app/`.
- **Static `Dimensions.get()` Usage:** **0** occurrences across `app/` and `components/` (all dynamic sizing uses `useWindowDimensions()`).
- **Screens Using `useWindowDimensions()`:** **27** screens directly, plus shared responsive components (`KrishiBottomNav`, `FloatingKrishiAI`, `HomeWeatherCard`, `MyCropsSection`, `MyFarmComponents`, `MyPlotsAndManagement`, `FinanceCharts`).
- **Identified Gaps Fixed in FP4.1:**
  1. Missing centralized responsive breakpoint/grid utility (`mobile app/utils/responsive.ts`, `mobile app/hooks/useResponsiveLayout.ts`).
  2. `FloatingKrishiAI` popup height could exceed `height - bottomOffset - insets.top` when the soft keyboard opened on 320px–360px screens, risking top header clipping.
  3. `KrishiBottomNav` lacked tablet `maxWidth` centering (`680px`) and narrow-screen Tamil `adjustsFontSizeToFit` scaling.
  4. `forgot-password.tsx`, `verify-reset-otp.tsx`, `reset-password.tsx` used `behavior={undefined}` on Android despite `edgeToEdgeEnabled: true`, and lacked `maxWidth: 480` tablet centering.
  5. Sub-44dp interactive touch targets and un-wrapped section headers in `tasks.tsx`, `market.tsx`, and `livestock.tsx`, plus `maxHeight: 64` on `livestock.tsx` `statCard` risking 2-line Tamil label clipping.
