# CS2.4 — Known Limitations & Pending CS2.5 Validation

1. **Provisional Engineering Weights:** The `25/25/20/15/10/5` weights and `75/50` group thresholds in `cropSuitabilityScoringConfig.json` are provisional defaults requiring agronomic calibration in **CS2.5**.
2. **Knowledge Base Coverage:** `krishiguard_crop_knowledge_v1.json` covers 12 field/spice/millet crops (`research_seed_requires_local_agronomist_validation`). Horticulture crops (tomato, onion, potato, garlic, carrot) and `High Altitude & Hilly` (Nilgiris) crops are absent.
3. **Nutrient Compatibility (`5%`):** `soil_available_npk` is `null` across all 12 crops in `v1.0.0`, so `nutrient` is always `MISSING_KB_EVIDENCE` (`evaluated: false`).
4. **Climate Factor (`25%`):** Evaluated only when current/cached farm temperature is supplied; multi-month seasonal rainfall forecasts and humidity thresholds are not yet evaluated.
5. **Soil Health Live API Test:** `tests/soilHealth.test.js` returned HTTP `500` on `POST /api/farms/:farmId/soil-reports` during this run (outside CS2.4 modified files).
