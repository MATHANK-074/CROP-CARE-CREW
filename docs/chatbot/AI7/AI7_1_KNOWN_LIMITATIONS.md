# AI7.1 Known Limitations

1. **Physical Android / Emulator Not Tested**: `adb` is not installed (`ADB_NOT_FOUND`), so physical Android keyboard, safe-area, and hardware back-button runtime checks remain unverified on device; UI runtime verification was executed on Expo Web via headless Chrome CDP.
2. **Wrong-Crop Top-5 Edge Case**: `1` of `15` crop-tagged queries in `ai7_1_final_retrieval_eval.jsonl` still surfaced a cross-crop record in Top-5 when `entityId` was missing or `"general"` fallback was blended.
3. **Read-Only Scope & Offline Q&A**: Mutation tools remain disabled, and full NLU + BM25+RRF retrieval runs on the Express backend rather than on-device when offline.
4. **Local MongoDB E2E vs Atlas**: Live E2E verification used isolated local `mongod` (`127.0.0.1:27017`) rather than production MongoDB Atlas.
