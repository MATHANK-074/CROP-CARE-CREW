# 12 — Known Limitations

1. **Physical Android Device / Emulator Not Tested**: `ADB_NOT_FOUND` on this workstation; native Android keyboard, hardware back button, and Expo Go LAN behavior were not verified on a device.
2. **FastAPI Disease Service (`:8000`) Not Running**: Live HTTP inference against `M05` (`models/mesabo_resnet50/model.safetensors`) was not executed during this audit.
3. **9 Legacy / Env-Dependent Backend Tests Failing**: `cropRecovery.test.js` and `nutrientDeficiency.test.js` require `MONGO_URI` in env; 4 market unit tests and `cd1_1_scope.test.js` / `agriRag.test.js` assert outdated pre-update expectations; `cattleCareTaskGeneration.test.js` failed `400 !== 200`.
4. **Chatbot Offline Scope**: Full NLU + BM25+RRF runs on the Express backend; offline mobile fallback is limited to bundled soil advisories.
5. **Read-Only Assistant Tools**: Mutation tools remain disabled in `liveToolDispatcher.js`.
