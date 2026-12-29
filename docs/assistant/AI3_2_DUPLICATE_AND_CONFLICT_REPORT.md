# AI3.2 — Duplicate and Conflict Report

## 1. Overlapping / Supplemental Records (`20` detected)
- `20` of the `29` AI3.2 entries overlap existing entries in the `203`-record v2 index and/or the `36` nutrient deficiency rules (e.g., Urea, DAP, SSP, MOP, Vermicompost, FYM, Green Manure, Azospirillum, Phosphobacteria, Oil cakes, N/P/K/Zn deficiency screening, Organic Carbon, pH, EC).
- All overlapping records are marked `supplementalEvidence: true` with `overlapsWithExistingIds` in `krishiguard_chatbot_knowledge_index_v3.json` and are never counted as independent corroboration.

## 2. Flagged Conflicts & Scope Guards (`3` recorded in `audit_overlap_and_conflicts.json`)
1. `AI3_2_CONFLICT_STCR_NOYYAL`: Rice SRI Noyyal soil series (`80 q/ha`) coefficients are unvalidated research transcription; isolated (`enabled: false`) and excluded from RAG/v3.
2. `AI3_2_CONFLICT_GENERAL_VS_CROP_NUTRIENT`: General nutrient deficiency symptoms (`AI3_2_NU01..NU06`) must never override crop-specific rules in `krishiguard_nutrient_deficiency_knowledge_v1.json`.
3. `AI3_2_CONFLICT_UNITS_AND_OXIDES`: Soil P/K (elemental, Olsen vs Bray, `kg/ha` vs `ppm`) must never be conflated with fertilizer `P2O5`/`K2O` grades or raw sensor NPK.
