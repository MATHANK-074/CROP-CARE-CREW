# TR3 — Test Report

All checks below were executed after the final code edits.

## 1. Treatment & Crop Recovery Suite (`server/tests/treatmentRecovery.test.js`)
Command: `node --test tests/treatmentRecovery.test.js`
Result: **8/8 passed** (`TR_EXIT=0`)
1. Preserves all baseline record counts (30 chem, 15 org, 10 disease, 10 protection, 62 pest V2) — PASS
2. Disease Recovery navigation passes cropId/diseaseId & handles unsupported predictions safely — PASS
3. Crop Protection Overview consumes and filters by focus parameter — PASS
4. Disease Recovery Advisory distinguishes low-confidence screening & never promises cure — PASS
5. Chemical Fertilizer Advisory integrates SoilTestRecord, flags ppm units, and preserves planAvailable=false without STCR — PASS
6. Organic Fertilizer Advisory preserves variability notice & avoids constant NPK fabrication — PASS
7. Crop Protection Advisory integrates 62-record Pest V2 & blocks unverified chemical dosages — PASS
8. Follow-up task route enforces confirmation, farm ownership, deduplication & blocks chemical auto-sprays — PASS

## 2. Regression Suites
- `node tests/cropRecovery.test.js`: **9/9 passed** (`RECOVERY_EXIT=0`)
- `node tests/pestIdentification.test.js`: **16/16 passed** (`PEST_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 passed** (`SOIL_EXPERT_EXIT=0`)

## 3. Mobile TypeScript Typecheck
Command: `npx tsc --noEmit` (in `mobile app`)
Result: **0 errors** (`TSC_EXIT=0`)
