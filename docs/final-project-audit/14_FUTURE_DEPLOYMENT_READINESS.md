# 14 — Future Deployment Readiness

Before cloud deployment, mobile AI conversion, or Android APK generation (not started in FP1):
1. **Android Device QA**: Run `npx expo start --lan` and verify all flows on physical Android / emulator.
2. **Environment & Secrets**: Configure production `MONGODB_URI` (Atlas IP whitelist / VPC peering), `JWT_SECRET`, `SMTP_*`, and `FASTAPI_URL` without committing `.env`.
3. **FastAPI Inference Hosting**: Containerize and health-check `models/api/disease_api_v2.py` with `M05` weights (`94.6 MB`).
4. **CI Gate**: Fix `cattleCareTaskGeneration.test.js`, supply test `MONGO_URI` for `cropRecovery.test.js` / `nutrientDeficiency.test.js`, and reconcile the 4 legacy market unit tests so `69/69` suites pass in CI.
5. **On-Device AI (Optional Future Phase)**: Evaluate porting `intent_model_v1.json` + `krishiguard_chatbot_knowledge_index_v4.json` to on-device JS/SQLite if full offline Q&A is required.
