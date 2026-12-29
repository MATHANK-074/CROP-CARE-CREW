# 12 — Known Limitations (FP3)

1. **Legacy Python Unit Tests (`test_disease_api_v2.py`, `test_crop_router.py`):** 7 assertions still target retired `rice` / `M01` / `M02` routing from before CD1.1 and Mesabo M05 restoration.
2. **Concurrent Live `POST /api/market/refresh`:** When a background `data.gov.in` sync is already in progress (`isRunning: true`), concurrent manual `POST /api/market/refresh` calls can return `500` instead of coalescing cleanly.
3. **M05 Field Accuracy:** Experimental local screening only; abstains on domain-shifted field images rather than forcing unverified diagnoses.
4. **Offline AI Scope:** Local chatbot and M05 disease prediction require backend connectivity (`5001`/`8000`) and are not embedded on-device inside Android.
5. **Browser UI Screenshots:** Automated Chrome DevTools screenshot capture remains blocked until Chrome remote debugging (`DevToolsActivePort`) is enabled.
