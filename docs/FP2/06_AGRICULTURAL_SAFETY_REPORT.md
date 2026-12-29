# 06 — Agricultural Safety Report (FP2)

**Status:** `VERIFIED_WORKING`

## 1. Preserved Safety Controls
- Predictions are explicitly labeled `EXPERIMENTAL_LOCAL_SCREENING` (`expert_referral_required: true` whenever `uncertainty_status != "PROVISIONAL_OK"`), never laboratory-confirmed diagnosis.
- Crop mismatch and insufficient evidence abstention (`INSUFFICIENT_DISEASE_EVIDENCE`, `CROP_MISMATCH`) prevent forced disease labels on ambiguous or non-plant images (`negatives/farming_equipment`).
- Symptom-based verification (`diseaseSymptomVerificationService.js` + `diseaseSymptomVerification.test.js`: **17/17 passed**) triggers for eligible inconclusive Potato/Tomato diagnoses without overriding invalid-image safeguards.
- Verified agricultural knowledge sources and treatment safety warnings remain enforced (`treatmentRecovery.test.js`: **12/12 passed**); no automatic pesticide prescriptions or unverified STCR rules are enabled.
- Confidence thresholds remain unvalidated on independent Tamil Nadu field data and are clearly labeled as experimental screening thresholds.
