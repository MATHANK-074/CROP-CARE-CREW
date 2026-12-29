# P7.1 — Production Configuration & Deployment Blockers

## 1. Confirmed Deployment Blockers

| # | Blocker | Location | Impact | Required Remediation (in P7.2) |
|---|---|---|---|---|
| 1 | **Missing `Dockerfile`s** | `E:\CROP-CARE-CREW\Dockerfile`, `server/Dockerfile` do not exist | Containerized cloud deployment (Azure Container Apps / Render Docker / VPS) requires explicit Dockerfiles | Add `server/Dockerfile` and `models/Dockerfile` |
| 2 | **Ephemeral `server/uploads/` Disk Storage** | `server/server.js` (`/uploads`), `multer` routes | Uploaded profile, diary, disease, and pest images are lost on container restart/redeploy | Mount a persistent disk/volume or move uploads to object storage |
| 3 | **Localhost `DISEASE_AI_BASE_URL`** | `server/.env.example` (`http://127.0.0.1:8000`) | If FastAPI runs in a separate container/service, `127.0.0.1:8000` will fail | Set `DISEASE_AI_BASE_URL` to internal service URL in cloud env |
| 4 | **`EXPO_PUBLIC_API_URL` Required for Production APK** | `mobile app/config/api.ts` | Physical release APKs return `missing_production_config` unless HTTPS `EXPO_PUBLIC_API_URL` is configured at build time | Set HTTPS backend URL in `eas.json` / `.env` before APK build |
| 5 | **SMTP Port 465/587 Blocking on Cloud Hosts** | `server/services/emailService.js` | Free/PaaS hosts (like Render/Azure) may block outbound SMTP 465/587 | Configure SendGrid/Mailgun HTTP API (`EMAIL_PREFERRED=sendgrid`) or verified VM |
| 6 | **CORS Origin List** | `server/server.js` (`io` Socket.IO CORS) & `models/api/disease_api_v2.py` | Only localhost & legacy Vercel/Render URLs listed for Socket.IO | Add production HTTPS domain(s) to CORS allowlists |
| 7 | **`MONGO_URI` vs `MONGODB_URI` Startup Warning** | `server/server.js` / env validator | Logs `Missing required environment variables: [ 'MONGO_URI' ]` when only `MONGODB_URI` is set | Set both or normalize env validator in P7.2 |

## 2. Production Readiness Strengths (Already Verified)
- Health endpoints exist (`GET /api/health`, `GET /api/health-check`, `GET /api/v2/disease/health`).
- Graceful `SIGINT`/`SIGTERM` shutdown stops `marketSchedulerService`.
- Mobile `config/api.ts` enforces HTTPS on production builds and rejects loopback URLs on physical devices.
- `GET /api/app/version` is read-only and validates GitHub Release URLs.
