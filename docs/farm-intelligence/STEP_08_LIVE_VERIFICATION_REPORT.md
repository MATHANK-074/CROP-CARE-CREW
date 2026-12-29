# Step 8 — Live MVP Verification Report

## 1. Live Service Status
- **Node.js Backend (`http://localhost:5001/`):** `HTTP 200` (`PASS`)
- **Disease API V2 (`http://127.0.0.1:8099/api/v2/disease/health`):** `HTTP 200` (`PASS`)
- **React Frontend (`http://localhost:5174/`):** `HTTP 200` (`PASS`)

## 2. Feature Classification
| Feature | Status | Notes |
|---|---|---|
| Google OAuth + JWT Auth | `PASS` | Verified with MongoDB Atlas |
| Disease Detection V2 (`M01`–`M05`, `M11`) | `PASS` | Live `HTTP 200`, `DetectDisease.jsx` connected, `19/19` tests passed |
| Frontend Production Build (`npx vite build`) | `PASS` | Built cleanly in `27.61s` |
| Farm / Soil / Crop / Fertilizer / Risk / Alerts APIs | `PARTIAL` | Backend routes & `farmIntelligenceApi.js` implemented; full UI wiring pending |
| Automated 18-Step Browser Walkthrough | `NOT_TESTED` | Manual browser testing ready at `http://localhost:5174/` |

## 3. Fertilizer Safety Outcome
- `IOT_SENSOR` and `REGIONAL_REFERENCE` are blocked from exact dosage (`INSUFFICIENT_SOIL_DATA`).
- Exact dosage is only returned for `LABORATORY_TEST` NPK with `P -> P2O5` (`* 2.29`) and `K -> K2O` (`* 1.20`) applied once.
