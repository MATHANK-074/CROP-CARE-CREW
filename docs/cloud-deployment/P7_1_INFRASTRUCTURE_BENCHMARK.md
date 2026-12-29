# P7.1 — Infrastructure Resource Benchmark

## 1. Measured Results (Local Windows Environment)

| Metric | Measured Value | Notes |
|---|---:|---|
| **Express Backend Idle RAM (`node server.js`)** | **99.11 MB** Working Set / **155.60 MB** Private | Measured on live process `PID 11360` |
| **Express Backend RAM under 5 Concurrent Market Requests** | **104.80 MB** Working Set / **158.71 MB** Private | `2,407 ms` total burst for 5 parallel `/api/market/records?district=Erode&limit=10` calls |
| **Targeted Market API Latency (`Erode`, `limit=30`)** | **1,529 ms** | Over LAN (`10.94.181.212:5001`) against MongoDB Atlas |
| **Deep Market Pagination (`page=65`, `limit=500`)** | **~5,245 ms** | Post-index fix (`stateKey_1_arrivalDateKey_-1__id_1`) |
| **Active Model Disk Footprint** | **~230.4 MB** | Mesabo `M05` (90.22 MB) + `E5-small` ONNX (133.96 MB) + `intent_model_v1.json` (6.20 MB) |
| **Server Uploads Disk Footprint** | **~33.23 MB** (`34,845,279` B) | `server/uploads/` |
| **MongoDB `agritech` Total Disk Footprint** | **32.59 MB** (`13.86 MB` storage + `18.72 MB` indexes) | `72` collections, `33,022` documents |

## 2. Estimated Resource Requirements (Cloud Linux Containers)

| Component | Minimum RAM | Recommended RAM | Peak RAM (Model Load / Inference) | Minimum CPU | Recommended CPU |
|---|---:|---:|---:|---:|---:|
| **Express Backend (BM25 + Custom NLP only)** | 256 MB | 512 MB | ~250–350 MB | 0.25 vCPU | 0.5–1.0 vCPU |
| **Express Backend + Lazy E5 ONNX** | 512 MB | 1,024 MB | ~450–650 MB (estimated with ONNX runtime) | 0.5 vCPU | 1.0 vCPU |
| **FastAPI Disease Service (`M05` ResNet-50)** | 1,024 MB | 1,536–2,048 MB | ~900–1,400 MB (estimated PyTorch + Transformers + ResNet-50) | 0.5 vCPU | 1.0–2.0 vCPU |
| **Combined Single-Server (Express + FastAPI)** | 1,536 MB | **2,048 MB (2 GB)** | ~1.5–1.8 GB | 1.0 vCPU | **1–2 vCPU** |

> **Key Finding:** A 512 MB free-tier container (e.g., Render Free Web Service) can host the **Express backend alone** (with E5 disabled or BM25-only), **cannot** safely host PyTorch + ResNet-50 (`M05`) alongside Express without OOM risk.
