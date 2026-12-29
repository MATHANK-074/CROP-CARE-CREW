# AI3.3 — Known Limitations

1. **No Independent Agronomist, Veterinarian, or Tamil Review**: All AI3.3 entries are source-backed paraphrases with draft Tamil/Tanglish translations.
2. **`runtime_safety_contract.json` Is Proposed Only**: Marked `PROPOSED_NOT_IMPLEMENTED`; runtime chatbot tool orchestration is not yet wired to live sensor/herd endpoints.
3. **Partial Dynamic Adapters**: `server/routes/sensor.js` provides raw sensor readings without universal soil calibration, and `server/routes/livestock.js` provides observation records without clinical diagnosis/prescription endpoints.
4. **No Model Training, Vector DB, or UI Changes**: Deferred pending approval.
