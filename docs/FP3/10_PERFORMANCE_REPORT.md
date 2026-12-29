# 10 — Performance Report (FP3)

- **Running Services Verified:**
  - Express Backend (`127.0.0.1:5001`): `200` (`{"success":true,"service":"KrishiGuard Backend","status":"healthy"}`)
  - FastAPI V2 (`127.0.0.1:8000`): `200` (`inference_ready: true`, `mesabo_loaded: true`)
  - Expo Web (`127.0.0.1:8081`): `200`
  - MongoDB: Connected (`latestSourceMarketDate: "2026-12-28"`, `7,053` market records)
- **Measured Latencies & Memory:**
  - Static chatbot knowledge query: `0.8–5 ms` (`ai7LiveAndMemory.test.js`: `0.8 ms`)
  - Live Open-Meteo weather query: `1,328–5,139 ms`
  - M05 FastAPI cold inference: `262.68 ms`; warm mean: `197.89 ms`; Express → FastAPI → MongoDB E2E: `496.86 ms`
  - Process Working Set: Express `84.53 MB` (PID `2876`), Expo Metro `118.57 MB` (PID `6628`), FastAPI Python `66.84 MB`–`496.56 MB` active WS.
