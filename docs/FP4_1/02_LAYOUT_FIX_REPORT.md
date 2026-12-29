# 02 — Layout Fix Report (FP4.1)

## 1. Global Responsive Foundation
- Created [responsive.ts](file:///E:/CROP-CARE-CREW/mobile%20app/utils/responsive.ts) (`getBreakpointTier`, `getResponsiveMetrics`, `computeCardColumnWidth`) and [useResponsiveLayout.ts](file:///E:/CROP-CARE-CREW/mobile%20app/hooks/useResponsiveLayout.ts), exported via [hooks/index.ts](file:///E:/CROP-CARE-CREW/mobile%20app/hooks/index.ts).

## 2. Shared Navigation & Floating Chatbot
- **[KrishiBottomNav.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/components/navigation/KrishiBottomNav.tsx):** Added `barTablet` (`maxWidth: 680`, centered) for `width >= 600` and `adjustsFontSizeToFit` (`minimumFontScale={0.8}`) for narrow/Tamil tab labels.
- **[FloatingKrishiAI.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/components/home/FloatingKrishiAI.tsx):** Clamped `maxPopupHeight` against `height - bottomOffset - Math.max(insets.top, 12) - 8` so the header controls stay visible above the soft keyboard; scaled `popupWidth` to `440px` on tablets and centered horizontally below `360px`.

## 3. Auth Recovery & Tab Screens
- **[forgot-password.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/forgot-password.tsx), [verify-reset-otp.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/verify-reset-otp.tsx), [reset-password.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/reset-password.tsx), [password-reset-success.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/password-reset-success.tsx):** Set `KeyboardAvoidingView` `behavior="padding"` for Android `edgeToEdgeEnabled: true` and `maxWidth: 480` centered containers.
- **[tasks.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/tasks.tsx):** Raised `prevGreenPill` and `prevOutlinePill` `minHeight` from `38` to `44`.
- **[market.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/market.tsx):** Raised `districtPill`, `viewAllPill`, `infoPill` `minHeight` to `44`, `refreshBtn` to `46x46`, and added `flexWrap: 'wrap'` + `flexShrink: 1` to `sectionHeader` / `sectionTitle`.
- **[livestock.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/livestock.tsx):** Raised `farmPill` and `viewAllBtn` `minHeight` to `44`, removed `maxHeight: 64` on `statCard`, and added `flexWrap: 'wrap'` + `flexShrink: 1` to `sectionHeader` / `sectionTitle`.
