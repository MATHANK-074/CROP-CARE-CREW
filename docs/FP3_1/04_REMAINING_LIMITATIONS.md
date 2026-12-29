# 04 — Remaining Limitations (FP3.1)

1. **Historical Pre-Mesabo Python Script (`models/tests/test_cd1_1_scope.py`):** Fails on `assert router.select_model_for_crop("potato")[0] == "M12"` because `M12` was retired during Mesabo `M05` restoration; preserved as historical CD1.1 evidence.
2. **Legacy Standalone Root Scripts (`server/test-*.js`):** `12` of `18` standalone scripts are legacy ad-hoc scripts from earlier phases (`test-crop-knowledge.js` and `test-tools-disease.js` fail on retired `rice` vs `paddy` expectations); the `74` `server/tests/*.test.js` suites + `marketRefreshConcurrency.test.js` are the authoritative regression suite.
3. **Live Gmail OTP Inbox Delivery:** `verifyMailTransport()` and an authorized test send to `mathankumark.28aid@gmail.com` succeeded earlier (`accepted: true`); automated regression suites use `setMailTransportOverride` and do **not** send real emails.
4. **Offline AI Boundaries:** Local chatbot (`5001`) and M05 disease inference (`8000`) require backend connectivity and are not embedded on-device inside Android.
5. **M05 Field Accuracy:** Experimental local screening only; abstains on domain-shifted field images rather than forcing unverified diagnoses.

