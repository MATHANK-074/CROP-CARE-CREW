# P7.1 — Hosting Architecture & Capacity Comparison

## 1. Hosting Approaches Comparison

| Approach | RAM / CPU / Storage | Est. Monthly Cost (INR) | Cold Starts | Persistent Disk | Background Jobs & Models | Credit Card Required |
|---|---|---:|---|---|---|---|
| **A. Free-Tier PaaS (Render Free + Atlas M0)** | 512 MB RAM / 0.1 vCPU / Ephemeral disk + 512 MB Atlas | **₹0** | Yes (~50–60s after 15m idle) | No | Express + BM25/LR OK; **cannot** run PyTorch `M05` or persistent uploads | No |
| **B. GitHub Student Pack (Azure \$100 Credit + Atlas M0 / \$50 Atlas Credit)** | 2–4 GB RAM / 1–2 vCPU VM or Container + 30 GB disk + Atlas M0 | **₹0** (covered by \$100/yr Azure student credit) | None (always-on VM) | Yes (Managed Disk) | Runs **Express + E5 ONNX + FastAPI `M05`** cleanly | **No** (for Azure for Students, 18+ verified) |
| **C. Single CPU Cloud Server (Paid VPS / Cloud VM)** | 2 GB RAM / 1–2 vCPU / 25–40 GB SSD | ~₹500–₹1,200/mo | None | Yes | Full stack (Express + FastAPI `M05` + `uploads/`) | Yes |
| **D. Split Express + Separate AI Inference Service** | Express (512 MB–1 GB) + FastAPI (2 GB) | ~₹900–₹2,000/mo (or ₹0 on Azure credits) | Possible if free tier | Needed for uploads | Best isolation & independent scaling | Depends on provider |
| **E. Hybrid Cloud Backend + On-Device AI** | Express (512 MB) + On-device TFLite/rules | **₹0** (Render Free / Vercel) + Atlas M0 | On free tier | Optional for uploads | Requires converting/shipping `M05` in APK (+90 MB APK bloat) | No |

*Note: DigitalOcean's \$200 GitHub Student Pack credit was discontinued in 2026; Microsoft Azure's \$100 Student Credit (no credit card required) and MongoDB Atlas M0 (512 MB free) + \$50 Atlas Student Credit remain active.*

## 2. Capacity Planning (Express + FastAPI `M05` + MongoDB Atlas)

| Registered Users | Est. DAU | Peak Concurrent | Backend + AI RAM | Recommended CPU | MongoDB Storage (1 yr) |
|---:|---:|---:|---:|---:|---:|
| **10** | 4–6 | 1–2 | 1.5 GB (or 512 MB Express-only) | 1 vCPU | ~45 MB (M0 Free) |
| **50** | 15–25 | 3–5 | 2.0 GB | 1–2 vCPU | ~65 MB (M0 Free) |
| **100** | 30–50 | 5–10 | 2.0 GB | 2 vCPU | ~90 MB (M0 Free) |
| **500** | 120–200 | 15–30 | 3.0–4.0 GB | 2–4 vCPU | ~220 MB (M0 w/ pruning) |
| **1,000** | 250–400 | 30–60 | 4.0–8.0 GB | 4 vCPU | ~450 MB+ (Upgrade to M10) |
