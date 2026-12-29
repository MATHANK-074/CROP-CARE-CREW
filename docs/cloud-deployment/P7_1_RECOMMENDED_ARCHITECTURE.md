# P7.1 — Recommended Deployment Architectures

## Option 1: Zero-Cost MVP Deployment (No Student Credits / No Card)
- **Compute:** Render Free Web Service (`512 MB` RAM) running **Express Backend** in `BM25 + Custom NLP` mode (`SOIL_SEMANTIC_RETRIEVAL_ENABLED=false`, E5 lazy disabled to stay safely under 512 MB).
- **Disease Screening:** Symptom-based verification + rule-based advisory (FastAPI `M05` omitted due to 512 MB RAM ceiling).
- **Database:** MongoDB Atlas M0 (`512 MB` free).
- **Trade-offs:** 15-minute idle spin-down (~50–60s cold start), ephemeral `uploads/`, no live PyTorch `M05` image inference.

## Option 2: Student-Credit-Powered Deployment (**Recommended for KrishiGuard**)
- **Compute:** **Microsoft Azure for Students** (\$100 credit, no credit card required) hosting a **Linux VM (B2s: 2 vCPU, 4 GB RAM, 30 GB SSD)** running Docker Compose:
  1. `krishiguard-backend` (`server/server.js` on port `5001`, Express + Socket.IO + E5 ONNX + BM25 + Custom NLP + schedulers)
  2. `krishiguard-disease-api` (`models/api/disease_api_v2.py` on port `8000`, Mesabo `M05` ResNet-50)
  3. Caddy / Nginx reverse proxy with automatic HTTPS (`https://api.<domain>`).
- **Storage:** Persistent local SSD volume for `server/uploads/` (~33 MB+) and active models (~230.4 MB).
- **Database:** MongoDB Atlas M0 (`512 MB` free + \$50 Atlas Student Credit available).
- **Mobile Distribution:** Signed APK on GitHub Releases + OTA via Expo EAS Update.
- **Cost:** **₹0/month** while covered by Azure Student credits; zero cold starts; full AI + background sync support.

## Option 3: Reliable Production Deployment (Post-Credit / Scale)
- Separate **Express API** (2 vCPU, 2 GB RAM) + **FastAPI Disease Inference** (2 vCPU, 4 GB RAM) behind HTTPS load balancer + managed Object Storage (S3/Azure Blob) for `uploads/` + MongoDB Atlas M10 + SendGrid HTTP email delivery.
