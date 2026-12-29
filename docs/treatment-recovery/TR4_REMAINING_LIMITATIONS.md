# TR4 — Remaining Limitations

1. **Physical Android Device & Live Viewport Screenshot Testing (`NOT_TESTED`)**:
   - Runtime UI rendering on physical Android devices and live browser screenshot capture were not executed in this session.
2. **Chemical Pesticide Label Verification (`BLOCKED_BY_EVIDENCE`)**:
   - Specific chemical pesticide dosages remain withheld (`WITHHELD_PENDING_LABEL_VERIFICATION`) until CIB&RC / TNAU product-label verification is completed.
3. **STCR Fertilizer Equation Coverage (`BLOCKED_BY_EVIDENCE`)**:
   - Crops/regions without verified STCR equations return `planAvailable: false` rather than fabricating calculated dosages.
4. **Offline Advisory Generation & Saved Advisory Sync (`NOT_IMPLEMENTED`)**:
   - `treatmentRecoveryService.ts` provides a clear offline fallback to bundled reference catalogues and saves advisories locally in `AsyncStorage` (`toolsStorageService.ts`), but full on-device advisory calculation and MongoDB sync replay for saved treatment advisories are not implemented.
