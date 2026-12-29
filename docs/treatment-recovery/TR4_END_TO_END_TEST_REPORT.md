# TR4 — End-to-End Test Report

All automated tests and typechecks below were executed after the final edits.

## 1. Treatment & Crop Recovery Suite
- Command: `node --test tests/treatmentRecovery.test.js` (in `E:\CROP-CARE-CREW\server`)
- Result: **12/12 passed** (`TR_EXIT=0`)
  - Covers baseline record counts (`30` chem, `15` org, `10` disease, `10` protection, `62` pest V2), navigation params, `focus` filtering, low-confidence screening safety, `SoilTestRecord` `ppm` + `planAvailable: false`, organic variability, Pest V2 + withheld chemical dosages, follow-up task confirmation/ownership/deduplication, all 10+ disease records, mobile `treatmentRecoveryService` wiring + separated `rawModelScore`/`compatibleEvidence`, WebP optimization, and security hardening.

## 2. Regression Suites
- `node tests/cropRecovery.test.js`: **9/9 passed** (`RECOVERY_EXIT=0`)
- `node tests/pestIdentification.test.js`: **16/16 passed** (`PEST_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 passed** (`SOIL_EXPERT_EXIT=0`)

## 3. Mobile TypeScript Typecheck
- Command: `npx tsc --noEmit` (in `E:\CROP-CARE-CREW\mobile app`)
- Result: **0 errors** (`TSC_EXIT=0`)
