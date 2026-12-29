# 03 — Multilingual UI Report (FP4.1)

- **Tamil Typography Preserved:** `NotoSansTamil_500Medium` / `NotoSansTamil_700Bold` preserved across all audited and modified screens.
- **Bottom Navigation (`KrishiBottomNav.tsx`):** Enabled `adjustsFontSizeToFit` (`minimumFontScale={0.8}`) when `isTamil || isNarrowWidth` so 6 Tamil tab labels fit cleanly without clipping at `320px`–`360px`.
- **Section Headers (`market.tsx`, `livestock.tsx`):** Added `flexWrap: 'wrap'` and `flexShrink: 1` so longer Tamil section headings wrap cleanly beside `View All` pills.
- **Livestock KPI Cards (`livestock.tsx`):** Removed `maxHeight: 64` on `statCard` so 2-line Tamil stat labels do not clip vertically.
- **Floating Chatbot (`FloatingKrishiAI.tsx`):** Preserved EN/TA language toggle in the header and ensured `maxPopupHeight` respects top safe-area clearance when keyboard opens.
