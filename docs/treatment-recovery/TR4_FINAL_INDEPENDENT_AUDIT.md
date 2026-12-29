# TR4 — Final Independent Audit

## 1. Confirmed Gaps Found During TR4 Audit
1. **Unwired Mobile Service (`treatmentRecoveryService.ts`)**:
   - In TR3, `mobile app/services/treatmentRecoveryService.ts` had `0` callers in `mobile app/app/**/*.tsx`.
   - **Fix**: Wired `fetchTreatmentAdvisory`, `createConfirmedFollowUpTask`, and `saveAdvisoryItem` into `disease-recovery.tsx`, `chemical-fertilizers.tsx`, `organic-fertilizers.tsx`, and `crop-protection-overview.tsx`.
2. **Disease Confidence / Evidence Conflation**:
   - `disease-result.tsx` previously passed `record.rawModelScore ?? record.compatibleDiseaseEvidence` into a single `confidence` parameter.
   - **Fix**: `disease-result.tsx` now passes `rawModelScore`, `compatibleEvidence`, and `certainty` separately, and `disease-recovery.tsx` labels each measurement explicitly as an AI screening note rather than a confirmed diagnosis.
3. **Disease Advisory Coverage Gap**:
   - `DISEASE_RECOVERY_RECORDS` in `treatmentRecoveryAdvisoryService.js` initially covered 5 records while `DISEASE_ADVISORIES` in `toolsReferences.ts` had 10.
   - **Fix**: Expanded `DISEASE_RECOVERY_RECORDS` to cover all 10 `DISEASE_ADVISORIES` plus Potato Late Blight.
4. **Security & Concurrency Hardening (`server/routes/treatmentRecovery.js`)**:
   - **Fix**: Added `MAX_TITLE_LEN` (`160`), `MAX_ID_LEN` (`80`), numeric bounds on `confidence` (`0..1`) and `targetYieldQHa` (`> 0 && <= 2000`), expanded `CHEMICAL_TASK_BLOCK_RE` across `title`/`category`/`actionType`, and added `inFlightTaskKeys` concurrent duplicate protection on `POST /follow-up-task`.
5. **Background Asset Optimization**:
   - **Fix**: Converted all 4 PNG backgrounds in `mobile app/assets/images/treatment-recovery/` to `.webp` (~89–90% size reduction) while preserving the original `.png` files and updating references in `toolsCatalog.ts` and the 4 screens.
