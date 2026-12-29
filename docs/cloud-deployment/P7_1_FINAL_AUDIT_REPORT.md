# P7.1 — Final Cloud Deployment Requirements Audit Report

## Executive Summary

| Audit Metric | Verified Value |
|---|---|
| **Total Active Production Services** | **3** core runtime units: Express Backend (`server/server.js`), FastAPI Disease V2 (`models/api/disease_api_v2.py`), and Expo Android App (`mobile app/`) — plus MongoDB Atlas |
| **Total Active Model Storage** | **~230.4 MB** (`models/mesabo_resnet50/` 90.22 MB + `server/models/assistant-e5-small/` 133.96 MB + `server/models/assistant-custom-nlp/` 6.20 MB); full `models/` incl. archived research = `1.29 GB` |
| **Minimum Required RAM** | **512 MB** (Express-only, no PyTorch `M05`) / **1,536 MB** (Express + FastAPI `M05`) |
| **Recommended RAM** | **2,048–4,096 MB (2–4 GB)** for Express + E5 ONNX + FastAPI `M05` |
| **Required CPU** | **1–2 vCPU** (100% CPU-compatible; no GPU required) |
| **Required Disk Space** | **10–30 GB** (OS + Node/Python runtimes + ~230 MB active models + `uploads/` + logs) |
| **Current MongoDB Database Storage** | **32.59 MB** (`13.86 MB` storage + `18.72 MB` indexes across `72` collections / `33,022` docs) |
| **Estimated Monthly Hosting Cost** | **₹0/mo** (Azure for Students \$100 credit + Atlas M0, or Render Free Express-only) / **~₹500–₹1,200/mo** paid single-VM |
| **Free Deployment Feasibility** | **Partial** — Express + BM25/LR runs on Render Free (512 MB) + Atlas M0, but suffers ~50s cold starts, ephemeral uploads, and cannot fit PyTorch `M05` |
| **Student Credit Deployment Feasibility** | **High (Recommended)** — Azure for Students (\$100 credit, no card) + Atlas M0 runs the **complete** stack (Express + E5 + FastAPI `M05` + persistent disk + HTTPS) with zero cold starts |

## Critical Deployment Blockers
1. No `Dockerfile`s exist yet (`server/Dockerfile`, `models/Dockerfile`).
2. `server/uploads/` (~33.23 MB) relies on local disk (ephemeral on PaaS unless mounted or moved to object storage).
3. `DISEASE_AI_BASE_URL` defaults to `http://127.0.0.1:8000`.
4. `EXPO_PUBLIC_API_URL` must point to the deployed HTTPS backend URL before building the production APK.
5. Cloud hosts often block outbound SMTP 465/587 (use SendGrid/Mailgun HTTP fallback or VM).
6. CORS origin lists and `MONGO_URI` vs `MONGODB_URI` env warning need cleanup.

## Recommended Hosting Architecture
**Option 2: Azure for Students B2s Linux VM (2 vCPU, 4 GB RAM) + Docker Compose (Express + FastAPI `M05` + Caddy HTTPS) + MongoDB Atlas M0 + GitHub Releases APK + Expo EAS Update.**

## Exact Next Implementation Steps (Upon P7.2 Approval)
1. Create `server/Dockerfile`, `models/Dockerfile`, and `docker-compose.prod.yml` with persistent volume for `server/uploads/`.
2. Configure HTTPS reverse proxy (Caddy/Nginx) and verify `GET /api/health`, `GET /api/v2/disease/health`, and `GET /api/app/version`.
3. Configure SendGrid/Mailgun HTTP email delivery and update CORS origins.
4. Set production `EXPO_PUBLIC_API_URL` and run `eas build --platform android --profile production` for signed APK release.

---
*P7.1 Audit Complete. No services were deployed, no hosting was purchased, and no application code was modified.*
