    # 07 — Agricultural Safety Report (FP3)

    - **Disease Screening Safeguards:** M05 (`mesabo/agri-plant-disease-resnet50`) remains labeled `EXPERIMENTAL_LOCAL_SCREENING` with abstention (`INSUFFICIENT_DISEASE_EVIDENCE` / `CROP_MISMATCH`) preserved on ambiguous/non-plant inputs.
    - **Symptom Verification & Recovery:** `diseaseSymptomVerification.test.js` (`17/17`) and `treatmentRecovery.test.js` (`12/12`) verify that no automatic pesticide dosages or unverified treatment schedules are prescribed.
    - **Soil & STCR Isolation:** `soilExpertEngine.test.js` (`7/7`) and `test-fertilizer-s1.js` confirm disabled STCR rules remain blocked and `ppm` unit mismatches are flagged without silent conversion.
    - **Livestock Veterinary Safeguards:** `cattleCareTaskGeneration.test.js` (`3/3`) and `taskRecordWorkFlow.test.js` (`4/4`) confirm mandatory milk/feed/veterinary tasks cannot be completed without verified activity records.
    - **Market Unit Safety:** `marketUnitRegistry` normalizes verified `INR/quintal` → `INR/kg` without silent district substitution (`marketDistrictScoping.test.js`: `9/9`).
