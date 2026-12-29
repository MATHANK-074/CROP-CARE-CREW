# TR3 — Known Limitations

1. **TR4 Not Yet Started**:
   - Independent safety, offline execution/sync verification, and live end-to-end mobile UI verification belong to **TR4** and have not been executed yet.
2. **Chemical Pesticide Label Verification**:
   - Product-specific chemical pesticide dosages remain withheld (`WITHHELD_PENDING_LABEL_VERIFICATION`) until CIB&RC / TNAU label verification is completed.
3. **STCR Equation Coverage**:
   - Crops/regions without verified STCR equations return `planAvailable: false` rather than fabricating calculated chemical fertilizer dosages.
4. **Offline Advisory Generation**:
   - `treatmentRecoveryService.ts` currently calls the backend `/api/tools/treatment-recovery/advisory` endpoint and uses `saveAdvisoryItem` for saved advisories; full offline local advisory fallback is deferred to TR4.
