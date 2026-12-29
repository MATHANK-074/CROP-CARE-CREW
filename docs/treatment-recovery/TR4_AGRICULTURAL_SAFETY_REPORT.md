# TR4 — Agricultural Safety Report

## 1. Safety Controls Verified
1. **Disease Recovery Advisory**:
   - Screening results are explicitly labeled as AI screening aids (`AI_SCREENED_SUSPECTED`, `AMBIGUOUS_EXPERT_CONFIRMATION_REQUIRED`, or `INSUFFICIENT_EVIDENCE`), never as confirmed laboratory diagnoses or guaranteed cures.
   - `rawModelScore` and `compatibleDiseaseEvidence` are kept separate and never treated as interchangeable.
2. **Chemical Fertilizer Guide**:
   - Integrates `SoilTestRecord` / legacy `SoilReport` via `buildSoilContextFromRecord` and `tnFertilizerEngine.recommendFertilizer`.
   - Retains `planAvailable: false` when verified STCR equations or required soil parameters are missing.
   - Preserves `ppm` unit-mismatch warnings and elemental P/K vs `P2O5`/`K2O` distinction notes without fabricating fertilizer quantities.
3. **Organic Fertilizer Guide**:
   - Preserves all 15 catalogue records and explicitly states that organic manure nutrient levels vary by feedstock and composting maturity without fabricating constant NPK percentages.
4. **Crop Protection Advisory**:
   - Preserves all 62 Pest Knowledge V2 records and 11 beneficial organism groups.
   - Enforces `PENDING_LABEL_REVIEW` and `WITHHELD_PENDING_LABEL_VERIFICATION` for chemical pesticide dosages until CIB&RC / TNAU product-label verification is completed.
   - `POST /api/tools/treatment-recovery/follow-up-task` requires `confirmed === true`, `FarmPlot` ownership, and rejects manipulated chemical/spray payloads (`CHEMICAL_TASK_BLOCK_RE`).
