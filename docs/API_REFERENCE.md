# KrishiGuard — API Reference Overview

All endpoints are served by `server/server.js` (default port `5001`).

| Module | Method | Endpoint | Purpose | Auth |
|---|---|---|---|---|
| **Health** | `GET` | `/api/health` | Service health check | Public |
| **App Updates** | `GET` | `/api/app/version` | Read-only Android release metadata | Public |
| **Auth** | `POST` | `/api/auth/register` | Email/password registration | Public |
| **Auth** | `POST` | `/api/auth/login` | Email/password login (JWT + refresh token) | Public |
| **Auth** | `POST` | `/api/auth/refresh` | Atomic refresh token rotation | Public |
| **Auth** | `POST` | `/api/auth/google` | Native Google ID token exchange | Public |
| **Auth** | `POST` | `/api/auth/forgot-password` | Request OTP password reset | Public |
| **Farms** | `GET` / `POST` | `/api/farms` | List or create user farms | JWT |
| **Cultivations** | `GET` / `POST` | `/api/farms/:farmId/cultivations` | Active & historical crop cycles | JWT |
| **Tasks** | `GET` / `POST` | `/api/tasks` | Farm task schedule & completion | JWT |
| **Market** | `GET` | `/api/market/status` | Latest snapshot & sync status | Public |
| **Market** | `GET` | `/api/market/records` | Paginated Tamil Nadu mandi records | Public |
| **Market** | `GET` | `/api/market/sync` | Incremental cursor-based delta sync | Public |
| **Market** | `GET` | `/api/market/my-crops` | Targeted active-crop prices for selected farm | JWT |
| **Market** | `POST` | `/api/market/refresh` | Single-flight AGMARKNET refresh | Public |
| **Assistant** | `POST` | `/api/tools/agri-assistant/query` | Multilingual local RAG/intent query | JWT |
| **Disease** | `POST` | `/api/tools/disease/predict` | Leaf image screening + advisory | JWT |
| **Soil** | `GET` / `POST` | `/api/farms/:farmId/soil-reports` | Soil test reports & interpretation | JWT |
| **Suitability** | `POST` | `/api/crop-suitability/recommend` | Evidence-based crop suitability scoring | JWT |
| **Livestock** | `GET` / `POST` | `/api/livestock` | Herd, milk logs, feed & health records | JWT |
| **Notifications** | `GET` | `/api/notifications` | Alerts & push preferences | JWT |
| **IoT / Sensor** | `POST` | `/api/sensor` | Ingest ESP32 soil/NPK/water packet | Public |
| **IoT / Sensor** | `GET` | `/api/sensor/latest` | Fetch latest sensor telemetry | Public |
