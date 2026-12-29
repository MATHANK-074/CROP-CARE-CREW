# P2.2 — Pest Identification UI Perfection Report

## 1. Visual Design System Applied

- **Palette:** Primary Green `#194E32`, Deep Green `#064C2C`, Main Background `#F7FAF6`, Card Background `#FFFFFF`, Soft Green `#E8F3DF`, Border `#DCE7D8`, Primary Text `#14251B`, Secondary Text `#536052`.
- **Typography:** `Sora_700Bold` / `Sora_800ExtraBold` for English headings, `Manrope_500Medium` / `Manrope_600SemiBold` for English body text, and `NotoSansTamil_500Medium` / `NotoSansTamil_600SemiBold` / `NotoSansTamil_700Bold` for Tamil.
- **Single-Language Display:** Each screen renders exclusively in the active language (`en` or `ta`) while keeping scientific names unchanged.
- **Responsive Container:** Centered `maxWidth: 680` layout on desktop/web previews while fitting 360dp, 390dp, and 430dp mobile widths with `paddingBottom: 120` above the 6-tab `KrishiBottomNav`.

## 2. Image Assets

- **Reused Asset 1:** `mobile app/assets/images/pest/pest-hero.webp` (`1344×756`, `91,744` bytes) — macro caterpillar on green leaf (right) with soft-blurred dark green foliage (left), zero embedded text.
- **Generated Asset 2:** `mobile app/assets/images/pest/pest-farm-background.webp` (`756×1344`, `54,546` bytes) — portrait morning rolling hills & cultivated fields concentrated in the bottom third beneath a clean pale sky, used subtly at the bottom of `pest-result.tsx` with a smooth `#F7FAF6` SVG top fade.

## 3. Screen Refinements

### `mobile app/app/tools/pest-identification.tsx`
- **Header:** Circular back button, centered bold title, circular info `(i)` button.
- **Hero Card (`178dp`, `20dp` radius):** Left-side `#064C2C` → `#194E32` gradient overlay with **"Identify Pests Early. Protect Your Harvest."** and subtitle, keeping the caterpillar visible on the right.
- **Quick Actions:** 4 equal-width compact cards (`Scan Pest`, `Pest Library`, `Management`, `History`) with green outline icons and preserved P2 navigation.
- **Select Farm & Crop Card:** Horizontal selector showing farm thumbnail, actual farm name, localized crop name, actual cultivation stage & age (computed from `plantingDate` when available), actual crop thumbnail, and dropdown modal to switch farms, active crops, or standalone crop selection.
- **Upload Crop Photo & Photo Tips:** Dashed-border upload dropzone, preview with `Replace` / `Remove` pills, side-by-side `Take Photo` & `Upload Photo` buttons, collapsible optional field details, and soft amber `Photo Tips` card.
- **Main Actions:** Primary `#194E32` **Identify Pest** CTA and secondary outlined **Identify from Symptoms** CTA.

### `mobile app/app/tools/pest-result.tsx`
- **Header:** Circular back button, bold `Pest Identification Result` title, circular Share button (`Share.share`).
- **Pest Overview Card:** Actual uploaded/stored photo (`108×108dp`), localized status pill (`Possible Pest (Screening)`, `Possible Pest — Unverified`, `Beneficial Insect`, or `Non-Pest Observation`), bold localized pest name, italic scientific name, expert-confirmation line, and compact `Crop` / `Farm` / `Affected Part` metadata pills.
- **Segmented Tabs & Overview Content:** Rounded `Overview`, `Symptoms`, `Management` segmented control; cohesive Overview card with **About this Pest**, two-column soft-green **Affected Parts & Possible Impact** card, **Key Observations**, and **Next Steps** checkmark box.
- **3 Equal-Width Management Cards:** `Organic Management` (`#E5F3D9`), `Chemical Management` (`#DCEEF8`), and `Integrated Pest Management` (`#FFF0D6`) — tapping any card opens its verified guidance below; unverified chemical guidance clearly states unavailability without inventing pesticides or dosages.
- **Bottom Actions:** Responsive `Start Recovery Monitoring` (primary `#194E32`, observation-only for unverified/inconclusive) and `Fertilizer Recommendation` (secondary outlined, routing to `/tools/fertilizer-recommendation` with farm/cultivation/crop context) plus the nutrition-only explanation, `View History` / `Scan Another Photo` links, and expandable `Agricultural References`.
- **No Raw Backend Identifiers:** Raw `harmful pest`, `high`, `possible_pest`, and internal IDs are not displayed on farmer-facing screens.

## 4. Validation Results

- **Mobile TypeScript (`npx tsc --noEmit`):** Verified after final edits (see output).
- **Pest Backend Tests (`server/tests/pestIdentification.test.js`):** **14/14 passed**.
- **Automated Browser/Screenshot Tests:** Not run, per instructions.

## 5. Remaining Limitations

- Reload Expo Go / web preview on port `8081` (Metro daemon `task-9933`) to view the updated UI.
- Real-world diagnostic accuracy is not established by UI/functional verification.
