# TR2 — Evidence Gap Report

## 1. Preserved Scientific Gaps & Safeguards
TR2 intentionally preserves agricultural evidence gaps rather than fabricating unsupported numbers:

1. **Pesticide Label & Dosage Verification**:
   - Chemical pesticide dosages remain `WITHHELD_PENDING_LABEL_VERIFICATION` (`PENDING_LABEL_REVIEW`) across Crop Protection advisories until product-specific CIB&RC / TNAU label, PPE, PHI, and REI verification is completed.
2. **STCR Equations & Soil Test Units**:
   - When `tnFertilizerEngine.recommendFertilizer` returns `planAvailable: false` (lack of verified STCR equations for the crop/region), the advisory preserves `planAvailable: false` and does not subtract soil NPK directly from fertilizer rates.
   - `ppm` soil test units trigger explicit unit-mismatch flagging without silent conversion.
3. **Organic Manure Nutrient Variability**:
   - Organic fertilizer advisories explicitly preserve nutrient-variability notices and avoid fabricating fixed NPK percentages for manures/composts.
4. **Disease Screening Uncertainty**:
   - Low-confidence AI screening (`confidence < 0.7`) returns `AMBIGUOUS_EXPERT_CONFIRMATION_REQUIRED`, and unmatched crop/disease pairs return `INSUFFICIENT_EVIDENCE` without promising cure or fixed recovery timelines.
