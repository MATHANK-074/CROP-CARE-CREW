# TR4 — Final Acceptance Matrix

| Capability | Disease Recovery | Chemical Fertilizer | Organic Fertilizer | Crop Protection |
|---|---|---|---|---|
| UI and navigation | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED |
| Agricultural knowledge | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Search and filtering | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Advisory generation | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Personalized guidance | PARTIALLY_VERIFIED | BLOCKED_BY_EVIDENCE | INFORMATIONAL_ONLY | BLOCKED_BY_EVIDENCE |
| Evidence references | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Safety enforcement | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Farm integration | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Follow-up tasks | VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | VERIFIED |
| Local persistence | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| Offline functionality | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED |
| Synchronization | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED |
| English and Tamil localization | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED | PARTIALLY_VERIFIED |

### Notes on Classifications
- `BLOCKED_BY_EVIDENCE` on Chemical Fertilizer (missing verified STCR equations for target crops/regions -> `planAvailable: false`) and Crop Protection (chemical pesticide dosages withheld pending CIB&RC / TNAU label verification) reflects intentional, required safety behavior.
- `PARTIALLY_VERIFIED` on UI/navigation, offline, and localization reflects code-level and TypeScript verification (`TSC_EXIT=0`, `12/12` `treatmentRecovery.test.js`); live physical Android device testing and screenshot capture are `NOT_TESTED`.
