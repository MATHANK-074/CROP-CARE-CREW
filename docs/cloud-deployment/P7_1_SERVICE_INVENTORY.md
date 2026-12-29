# P7.1 — Service Inventory

| Service / Module | Entry Point | Runtime / Framework | Port | Startup Command | Production Requirement |
|---|---|---|---|---|---|
| **Express Backend API** (Auth, Farm, Tasks, Market, Weather, Livestock, Chatbot, Suitability, Soil, Nutrients, App Version) | `server/server.js` | Node.js + Express (`4.18.2`) + Mongoose (`8.16.4`) + Socket.IO (`4.8.1`) | `5001` (or `$PORT`) | `npm start` (`node server.js`) | **Required** (Core operational API) |
| **Plant Disease Inference API V2** (Mesabo ResNet-50 `M05`) | `models/api/disease_api_v2.py` | Python + FastAPI + PyTorch + Transformers + Pillow | `8000` | `uvicorn models.api.disease_api_v2:app --host 0.0.0.0 --port 8000` | **Required for AI image disease screening** (Express falls back cleanly if unavailable) |
| **Android Mobile Application** (+ Expo Web) | `mobile app/app/_layout.tsx` | React Native (`0.88.2`) + Expo SDK `58` + Expo Router | `8081` (dev only) | `npx expo start` / EAS APK build + EAS Update | **Required** (Client app; distributed via GitHub Releases APK + EAS OTA) |
| **Legacy Vite Web Frontend** | *Removed* (`app/` deleted) | — | — | — | **Not deployed** (Replaced by Expo Mobile & Web) |
| **Legacy Livestock ML Service** | `ml_service/main.py` | Python + FastAPI + scikit-learn + joblib | `8001` (standalone) | `uvicorn ml_service.main:app` | **Optional / Dormant** (Not required for MVP; Express handles dairy/feed rules deterministically) |
| **Legacy Plant Disease API V1** | `image-based-ident-api/main.py` | Python + FastAPI | `8000` (legacy) | Superseded by `models/api/disease_api_v2.py` | **Dormant** (Replaced by V2 Mesabo API) |
| **Background Workers & Schedulers** | Inside `server/server.js` | `marketSchedulerService.js` (6h interval) + `notificationWorker.js` (60s interval) + startup dairy/feed reconcilers | In-process | Started automatically by `server.js` | **Required** (Requires persistent Node.js process, not serverless-only) |
| **MongoDB Database** | MongoDB Atlas (`agritech`) | MongoDB (`72` collections) | `27017` / SRV | Managed MongoDB Atlas | **Required** |
| **Mobile Offline Storage** | `mobile app/services/market/marketDb.native.ts`, `offlineStorageService.ts` | `expo-sqlite` + `expo-secure-store` + `AsyncStorage` | On-device | Bundled in Android APK | **Required** (Client-side offline-first store) |

### Embedded Backend Modules (No Separate Server Needed)
- **Crop Suitability Engine** (`server/services/cropSuitability/`), **Soil Intelligence** (`server/services/soil*.js`), **Nutrient Deficiency** (`server/services/nutrientDeficiencyService.js`), **Agricultural Assistant** (`server/services/assistant/`), **Market Query/Ingestion** (`server/services/market*.js`), **Weather Proxy** (`server/routes/weather.js`), **Farm Tasks & Recovery** (`server/routes/tasks.js`, `toolsRecovery.js`), and **IoT Sensor Routes** (`server/routes/hardware.js`, `sensor.js`) all run inside `server/server.js`.
