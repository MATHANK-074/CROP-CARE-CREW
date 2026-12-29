# CS2.5 — Agricultural Accuracy Validation Report

**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  
**Knowledge Base:** `krishiguard_crop_knowledge_v1.json` (`1.0.0`, `research_seed_requires_local_agronomist_validation`)  
**Scoring Config:** `cropSuitabilityScoringConfig.json` (`cs2_4_provisional_v1.0.0`)

---

## 1. Executive Summary
Evaluated the CS2.4 Crop Suitability Intelligence engine across all 12 crops, 22 authoritative sources, and 42 synthetic Tamil Nadu agricultural scenarios (`22` development + `20` held-out).

- **Synthetic Scenario Validation:** `39/39` eligible scenarios included an independently expected crop in Top-3; `6/6` critical constraints detected; `2/2` missing-data scenarios classified `INSUFFICIENT_DATA`; `0` unsupported hard rejections (`S15` `finger_millet` at pH `7.8`).
- **Important Disclaimer:** These metrics validate **deterministic rule consistency against synthetic scenarios**, NOT real-world field yield or prediction accuracy. Production agronomic sign-off remains required.

## 2. Confirmed Agricultural Issue & Fix Implemented (Phase 8)
- **Issue Found:** `finger_millet` (`soil_ph: 4.5–7.5`, context `"Reported ability to perform on marginal lands within this range"`, `risk_factors: ["frost", "cool growing conditions"]`) was previously hard-rejected (`SOIL_PH_INCOMPATIBLE`) at `pH 7.8`, treating a preferred range as an absolute rejection boundary.
- **Fix Implemented:** Updated [factorEvaluators.js](file:///e:/CROP-CARE-CREW/server/services/cropSuitability/factorEvaluators.js) so `SOIL_PH_INCOMPATIBLE` triggers only when documented sensitivity risks (`alkalinity` / `acidity`) or extreme bounds (`< 4.0` or `> 8.5`) are violated; mild deviations outside preferred pH emit a moderate risk warning (`score: 0.35`) without hard rejection.
- **Preserved:** `turmeric` (`risk_factors: ["waterlogging", "alkalinity"]`) still triggers `SOIL_PH_INCOMPATIBLE` above `7.5` (`pH 9.1` in `S14`).
