# AI7 Known Limitations

1. **Retrieval Recall@5 Below 90% Target**: Independent benchmark Recall@5 is `82.61%` (`Recall@1 = 63.04%`, `Recall@3 = 82.61%`), due to BM25 cross-domain ranking overlap on `soil_nutrients` vs `organic_natural` and Tamil/Tanglish morphology.
2. **Android Device / Emulator Not Tested**: `adb` is not available in this environment (`ADB_NOT_FOUND`), so physical Android keyboard/back-button/safe-area runtime checks were not executed; UI runtime verification was performed on Expo Web via headless Chrome CDP (`320px`–`430px`) with CDP Fetch stubs for `/api/` calls.
3. **Read-Only Scope & Offline Q&A**: Mutation tools remain disabled, and full AI4/AI5 NLU + retrieval executes on the Express backend rather than on-device when offline.
4. **Not Claimed Production-Ready**: Pending physical Android device verification and retrieval Recall@5 improvement above `90%`.
