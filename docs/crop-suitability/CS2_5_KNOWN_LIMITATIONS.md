# CS2.5 — Known Limitations

1. **Synthetic Validation Only:** The 42 scenarios in `cropSuitabilityValidationScenarios.json` are synthetic test cases, not farmer or government field trial observations; real-world yield/profit accuracy is not claimed.
2. **Provisional Scoring Weights:** `cs2_4_provisional_v1.0.0` (`25/25/20/15/10/5`) requires field-trial calibration and local agronomist sign-off before production certification.
3. **Knowledge Base Scope:** `krishiguard_crop_knowledge_v1.json` covers 12 crops; horticulture crops (tomato, onion, potato, garlic, carrot, etc.) and `High Altitude & Hilly` (Nilgiris) crops are not yet included.
4. **Mobile Offline Calculation:** Saved assessments, cached soil tests, cached weather, and Crop Atlas work offline on mobile, but running a new suitability calculation requires backend connectivity (`POST /api/farms/:farmId/crop-recommendation`).
5. **Unscored Factors:** `soil_available_npk` (`5%` weight), `relative_humidity_percent`, and `previousCropRotation` remain `null` / unassessed in KB `v1.0.0`.
