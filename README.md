<div align="center">

<img src="docs/assets/readme/hero-banner.png" alt="KrishiGuard — Intelligent Agriculture. Empowered Farmers." width="100%" />

<br />
<br />

<img src="docs/assets/readme/logo.png" alt="KrishiGuard Logo" width="72" />

# KrishiGuard — Smart Farming Assistant

**Bilingual (English & Tamil), offline-first agricultural intelligence platform combining deterministic crop planning, local AI screening, market price sync, livestock care, and ESP32 sensor telemetry.**

![React Native](https://img.shields.io/badge/React_Native-0.88.2-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?style=flat-square&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_4.18-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Python](https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-ResNet--50-EE4C2C?style=flat-square&logo=pytorch&logoColor=white)
![ESP32](https://img.shields.io/badge/ESP32-IoT_Telemetry-E7352C?style=flat-square&logo=espressif&logoColor=white)
![Offline-First](https://img.shields.io/badge/Architecture-Offline--First-08752B?style=flat-square)

[Overview](#overview) • [Features](#core-features) • [Showcase](#application-showcase) • [Architecture](#system-architecture) • [AI Intelligence](#ai-intelligence) • [Installation](#installation-and-getting-started) • [Documentation](#documentation) • [Roadmap](#roadmap)

</div>

---

## Overview

Smallholder farmers across Tamil Nadu and India face fragmented agricultural workflows: disease identification relies on guesswork, soil and fertilizer decisions lack field-level context, mandi prices are difficult to track across districts, and rural connectivity is intermittent.

**KrishiGuard** unifies these capabilities into a single, offline-first mobile and backend platform:
- **Deterministic & Evidence-Based Guidance:** Crop suitability, soil interpretation, nutrient deficiency screening, and stage-based cultivation tasks are grounded in versioned agricultural knowledge bases rather than unconstrained LLM output.
- **Local, CPU-Compatible AI:** Plant disease screening (`Mesabo ResNet-50`) and the multilingual agricultural assistant (`TF-IDF + Logistic Regression + BM25 + optional quantized E5 ONNX`) run locally on CPU without paid LLM API dependencies.
- **Offline-First Reliability:** Cached market prices, crop suitability calculations, tasks, and pending mutations operate offline via SQLite (`expo-sqlite`) and synchronize automatically with MongoDB when connectivity returns.

---

## Core Features

| Domain | Implemented Capabilities |
|---|---|
| **Agricultural Intelligence** | Crop suitability scoring (12 crops), cultivation lifecycle planning, Mesabo ResNet-50 leaf disease screening with optional symptom verification, nutrient deficiency assessment (6 crops × 6 nutrients), soil health interpretation, fertilizer recommendations (organic/chemical/integrated), and irrigation advisories |
| **AI Agricultural Assistant** | English, Tamil, and Tanglish support; 34-intent Logistic Regression classifier; domain-aware BM25 + optional E5-small ONNX retrieval over 260+ curated knowledge records; read-only live farm/weather/market/task tool routing |
| **Farm Operations** | Multi-farm management, plot/crop lifecycle tracking, automated daily farming tasks, Open-Meteo weather forecasts, and push/in-app reminders |
| **Market Intelligence** | Data.gov.in AGMARKNET integration (Tamil Nadu mandi prices), verified `₹/kg` unit normalization, district & active-crop price cards (`Erode` Potato/Onion etc.), historical observations, and offline SQLite cache |
| **Livestock Management** | Herd inventory, daily cattle care task generation, milk yield logging, feed inventory alerts, breeding/health records, and dairy finance tracking |
| **IoT & Offline Sync** | ESP32 sensor telemetry endpoints (`/api/sensor`, `/api/hardware/telemetry`), SQLite local cache, idempotent mutation replay, and OTA + GitHub Releases APK update infrastructure |

---

## Application Showcase

Real runtime screenshots captured from the KrishiGuard mobile application (click any image to view full resolution):

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/home_dashboard.jpg">
        <img src="docs/assets/readme/screenshots/home_dashboard.jpg" alt="KrishiGuard Home Dashboard" width="240" />
      </a><br />
      <sub><b>Home Dashboard</b></sub>
    </td>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/my_farm.jpg">
        <img src="docs/assets/readme/screenshots/my_farm.jpg" alt="KrishiGuard My Farm" width="240" />
      </a><br />
      <sub><b>My Farm</b></sub>
    </td>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/market_intelligence.jpg">
        <img src="docs/assets/readme/screenshots/market_intelligence.jpg" alt="KrishiGuard Market Intelligence — Erode" width="240" />
      </a><br />
      <sub><b>Market Intelligence</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/ai_assistant.jpg">
        <img src="docs/assets/readme/screenshots/ai_assistant.jpg" alt="KrishiGuard AI Farm Assistant" width="240" />
      </a><br />
      <sub><b>AI Farm Assistant</b></sub>
    </td>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/farming_tools.jpg">
        <img src="docs/assets/readme/screenshots/farming_tools.jpg" alt="KrishiGuard Farming Tools" width="240" />
      </a><br />
      <sub><b>Farming Tools</b></sub>
    </td>
    <td align="center" width="33%">
      <a href="docs/assets/readme/screenshots/livestock_management.jpg">
        <img src="docs/assets/readme/screenshots/livestock_management.jpg" alt="KrishiGuard Livestock Management" width="240" />
      </a><br />
      <sub><b>Livestock Management</b></sub>
    </td>
  </tr>
</table>
</div>

---

## System Architecture

> Current architecture runs locally (Express + FastAPI + MongoDB Atlas + Expo Mobile). Cloud deployment architecture is audited in [P7.1 Final Audit Report](docs/cloud-deployment/P7_1_FINAL_AUDIT_REPORT.md) and is not yet deployed.

```mermaid
flowchart TB
  subgraph Client["Client Layer (Android / Expo Web)"]
    App["Expo React Native App (SDK 58, Expo Router)"]
    LocalDB["SQLite + SecureStore + AsyncStorage"]
    SyncQ["API Client & Offline Sync Queue"]
  end

  subgraph Backend["Backend Layer (Node.js + Express :5001)"]
    Express["Express API + Socket.IO"]
    Workers["Market Scheduler (6h) & Notification Worker (60s)"]
    Engines["Suitability, Soil, Nutrient, Task & Market Engines"]
  end

  subgraph AI["AI Intelligence Layer (CPU-Only)"]
    FastAPI["FastAPI Disease API V2 (:8000)"]
    Mesabo["Mesabo ResNet-50 (M05, 14 crops / 38 classes)"]
    Assistant["Local Assistant (TF-IDF + LR + BM25 + Lazy E5 ONNX)"]
    Knowledge["Curated Agricultural Knowledge Bases (EN/TA)"]
  end

  subgraph Data["Data Layer"]
    Mongo[("MongoDB Atlas (agritech)")]
  end

  subgraph IoT["IoT Layer"]
    ESP32["ESP32 + Soil Moisture, pH, NPK, Water Sensors"]
  end

  subgraph External["External Services"]
    Agmarknet["Data.gov.in AGMARKNET"]
    OpenMeteo["Open-Meteo Weather API"]
    MapTiler["MapTiler Geocoding & Tiles"]
    AuthPush["Google OAuth / Gmail SMTP / Expo Push / EAS Update"]
  end

  App --> LocalDB
  App --> SyncQ
  SyncQ -->|"HTTP/HTTPS JSON"| Express
  Express --> Mongo
  Express --> Engines
  Express --> Assistant
  Assistant --> Knowledge
  Express -->|"Multipart Image"| FastAPI
  FastAPI --> Mesabo
  ESP32 -->|"POST /api/sensor"| Express
  Workers --> Agmarknet
  Express --> OpenMeteo
  Express --> AuthPush
  App --> MapTiler
```

### Subsystem Diagrams

<details>
<summary><b>Agricultural AI Assistant Pipeline</b> (Local TF-IDF + Logistic Regression + BM25 + Lazy E5)</summary>

```mermaid
flowchart LR
  Q["Farmer Question (EN / TA / Tanglish)"] --> Prep["Language Detection & Normalization"]
  Prep --> TFIDF["TF-IDF Feature Extraction"]
  TFIDF --> LR["Logistic Regression (34 Intents)"]
  LR --> Route{"Intent Router"}
  Route -->|"Live Farm Query"| Tools["Read-Only Farm / Weather / Market Tools"]
  Route -->|"Knowledge Query"| BM25["Domain-Aware BM25 Ranking"]
  BM25 -->|"Ambiguous Match"| E5["Lazy E5-Small Quantized ONNX"]
  BM25 -->|"Strong Match"| Valid["Safety & Crop-Scope Validator"]
  E5 --> Valid
  Tools --> Valid
  Valid --> Out["Deterministic Bilingual Response (EN / TA)"]
```

See [AI_ASSISTANT_ARCHITECTURE.md](docs/architecture/AI_ASSISTANT_ARCHITECTURE.md) for full details.

</details>

<details>
<summary><b>Plant Disease Inference Pipeline</b> (Mesabo ResNet-50 + Symptom Verification)</summary>

```mermaid
flowchart LR
  Cap["Image Capture"] --> Val["Image Validation (<=10 MB)"]
  Val --> Express["Express /api/tools/disease"]
  Express --> FastAPI["FastAPI V2 (:8000)"]
  FastAPI --> Prep["PIL Preprocessing"]
  Prep --> M05["Mesabo ResNet-50 (M05)"]
  M05 --> Gate{"Confidence & Crop Match"}
  Gate -->|"Sufficient Evidence"| Adv["Disease Advisory & Recovery Plan"]
  Gate -->|"Low Confidence / Inconclusive"| Symp["Optional Symptom Verification"]
  Adv --> Out["Farmer-Facing Result"]
  Symp --> Out
```

See [DISEASE_INFERENCE_ARCHITECTURE.md](docs/architecture/DISEASE_INFERENCE_ARCHITECTURE.md) for model limits and thresholds.

</details>

<details>
<summary><b>Offline-First Synchronization Flow</b> (SQLite Cache & Idempotent Mutation Queue)</summary>

```mermaid
sequenceDiagram
  actor Farmer
  participant App as Expo Mobile App
  participant SQLite as SQLite Cache & Queue
  participant Net as Network Monitor
  participant API as Express Backend
  participant DB as MongoDB Atlas

  Farmer->>App: Open Market / Farm / Tasks
  App->>SQLite: Read cached data immediately
  SQLite-->>App: Render cached UI
  Farmer->>App: Record update while offline
  App->>SQLite: Save locally + enqueue mutation
  Net-->>App: Connectivity restored
  App->>API: Replay pending queue
  API->>DB: Persist authoritative state
  DB-->>API: Confirmed
  API-->>App: Sync ACK
  App->>SQLite: Mark synced
```

See [OFFLINE_SYNC_ARCHITECTURE.md](docs/architecture/OFFLINE_SYNC_ARCHITECTURE.md) for offline vs online boundaries.

</details>

<details>
<summary><b>IoT Sensor Telemetry Data Flow</b> (ESP32 → Express → MongoDB → Soil/Irrigation)</summary>

```mermaid
flowchart LR
  Sens["Soil Moisture, pH, NPK, Water Sensors"] --> ESP["ESP32 Microcontroller"]
  ESP -->|"HTTP POST /api/sensor"| API["Express Sensor Endpoint"]
  API --> Val["Payload & Heartbeat Validation"]
  Val --> DB[("MongoDB SensorReading")]
  DB --> Intel["Soil & Irrigation Intelligence"]
  Intel --> UI["Mobile Farm Dashboard"]
```

*(Note: Hardware endpoints `/api/sensor` and `/api/hardware/telemetry` are implemented in backend routes; physical field calibration is separate from manual soil test entry.)*

</details>

---

## AI Intelligence

### Active Production / Screening Models (~230.4 MB Total)

| Model | Architecture | Purpose | Runtime | Disk Size | Status | License |
|---|---|---|---|---:|---|---|
| **Mesabo Plant Disease (`M05`)** | ResNet-50 (`safetensors`) | Leaf disease screening (14 crops, 38 classes) | Python (`FastAPI` + `PyTorch`) | `94,606,208 B` (~90.2 MB) | Active Experimental Screening (CPU) | Apache-2.0 |
| **Multilingual E5 Small (q8)** | `Xenova/multilingual-e5-small` (`ONNX`) | Optional hybrid semantic retrieval (EN/TA) | Node.js (`@huggingface/transformers`) | `140,467,803 B` (~134.0 MB) | Active Lazy Adaptive (CPU) | MIT |
| **Custom Intent Classifier** | TF-IDF + Logistic Regression | 34-intent EN/TA/Tanglish classification | Pure Node.js | `6,498,901 B` (~6.2 MB) | Active Production (CPU) | Project |

*Experimental / archived models (`agromind_nfnet_f1`, `potato_convnext`, `cucumber_convnext`, `groundnut_resnet50`, `agriculture_vit`, `rice_efficientnet_b0`, `legacy_tflite`) have `active_runtime: false` and are excluded from production inference.*

---

## Technology Stack

| Category | Technologies & Role |
|---|---|
| **Mobile** | React Native `0.88.2`, Expo SDK `58`, Expo Router, TypeScript `6.0`, `@expo-google-fonts/*` |
| **Backend** | Node.js, Express `4.18`, Mongoose `8.16`, Socket.IO `4.8`, `node-schedule`, `multer` |
| **Database & Offline** | MongoDB Atlas (`agritech`), `expo-sqlite`, `expo-secure-store`, `AsyncStorage` |
| **AI & Retrieval** | PyTorch, HuggingFace `transformers`, `@huggingface/transformers` (ONNX), custom TF-IDF/LR + BM25 |
| **External APIs** | Data.gov.in AGMARKNET, Open-Meteo, MapTiler, Google OAuth, Gmail SMTP / SendGrid, Expo Push & EAS Update |
| **IoT & Hardware** | ESP32 telemetry endpoints (`/api/sensor`, `/api/hardware/telemetry`) |
| **Distribution** | Expo EAS Build (APK), Expo EAS Update (OTA), GitHub Releases + SHA-256 checksum scripts |

---

## Repository Structure

```text
CROP-CARE-CREW/
├── mobile app/              # Expo React Native mobile & web app (SDK 58)
├── server/                  # Node.js + Express backend, services, routes, tests
├── models/                  # Disease inference FastAPI V2, router & model registry
├── ml_service/              # Dormant livestock ML prototype (optional)
├── scripts/                 # Release packaging & SHA-256 helper scripts
├── docs/                    # Architecture, API, setup, P7.1 cloud audit & phase reports
├── LICENSE                  # MIT License
└── README.md
```

---

## Installation and Getting Started

See the full setup instructions in [GETTING_STARTED.md](docs/GETTING_STARTED.md). Quick start:

```bash
# 1. Clone repository
git clone https://github.com/MATHANK-074/CROP-CARE-CREW.git
cd CROP-CARE-CREW

# 2. Start Express Backend (port 5001)
cd server
npm install
cp .env.example .env   # Configure MONGODB_URI, JWT_SECRET, DATA_GOV_API_KEY, SMTP/SendGrid
npm start

# 3. Start FastAPI Disease Inference (port 8000, from repo root)
uvicorn models.api.disease_api_v2:app --host 0.0.0.0 --port 8000

# 4. Start Expo Mobile App (note space in directory name)
cd "mobile app"
npm install
npx expo start --lan
```

Verify health endpoints: `GET http://localhost:5001/api/health` and `GET http://localhost:8000/api/v2/disease/health`.

---

## Documentation

| Document | Description |
|---|---|
| [GETTING_STARTED.md](docs/GETTING_STARTED.md) | Developer setup for backend, FastAPI, Expo Go & dev builds |
| [API_REFERENCE.md](docs/API_REFERENCE.md) | Verified HTTP endpoints grouped by module |
| [SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md) | End-to-end system & proposed cloud architecture |
| [AI_ASSISTANT_ARCHITECTURE.md](docs/architecture/AI_ASSISTANT_ARCHITECTURE.md) | Multilingual intent classification & hybrid RAG pipeline |
| [DISEASE_INFERENCE_ARCHITECTURE.md](docs/architecture/DISEASE_INFERENCE_ARCHITECTURE.md) | Mesabo ResNet-50 screening & symptom verification |
| [OFFLINE_SYNC_ARCHITECTURE.md](docs/architecture/OFFLINE_SYNC_ARCHITECTURE.md) | SQLite cache, mutation queue & offline/online boundaries |
| [P7_1_FINAL_AUDIT_REPORT.md](docs/cloud-deployment/P7_1_FINAL_AUDIT_REPORT.md) | Production cloud resource, cost & readiness audit |
| [MI_03_MARKET_PERFORMANCE_REPORT.md](MI_03_MARKET_PERFORMANCE_REPORT.md) | Market sync latency optimization & SQLite benchmarks |

---

## Testing & Infrastructure Benchmarks

- **Mobile TypeScript Check (`cd "mobile app" && npx tsc --noEmit`):** Verified `0` errors.
- **Backend Automated Tests (`node server/tests/<suite>.test.js`):** Verified passing suites for app version (`7/7`), auth refresh & security, Google runtime compatibility (`4/4`), offline sync & storage, market query/E2E (`1/1`, `6,476` rows imported in `494ms`), and chatbot intelligence. *(Note: `fp2FastapiE2E.test.js` requires FastAPI running on port `8000`.)*
- **Measured Local Backend Footprint (P7.1 Audit):** `99.11 MB` Working Set idle (`104.80 MB` under 5 concurrent market requests); MongoDB Atlas `agritech` footprint `32.59 MB` (`33,022` docs across `72` collections).
- **Deployment Status:** Currently running in local/LAN development (`Express :5001`, `FastAPI :8000`, `MongoDB Atlas`, `Expo :8081`). Cloud deployment (recommended: Azure for Students CPU VM + Docker Compose + Caddy HTTPS + Atlas M0) is planned for **P7.2**.

---

## Security & Responsible AI

- JWT authentication with atomic refresh token rotation (`AuthSession`), `expo-secure-store` token persistence on native, user/farm ownership isolation, rate-limited OTP password recovery, and strict HTTPS GitHub Release URL validation for app updates.
- **Agricultural Disclaimer:** KrishiGuard's AI disease screening, soil/nutrient guidance, and chatbot responses are decision-support tools for farmers and do not replace qualified agricultural officer or veterinary advice.

---

## Roadmap

- [x] Core farm, crop lifecycle, task, soil, nutrient & livestock modules
- [x] Multilingual local AI assistant (EN / TA / Tanglish, TF-IDF + LR + BM25 + lazy E5)
- [x] Local Mesabo ResNet-50 disease screening + symptom verification
- [x] Offline-first SQLite market cache & fast-path targeted district sync
- [x] Persistent auth, Expo Go compatibility & OTA/GitHub Releases update infrastructure
- [x] P7.1 production cloud deployment audit
- [ ] P7.2 cloud containerization & HTTPS deployment
- [ ] First signed Android production APK release & physical field validation

---

## Contributors & Acknowledgements

- **Contributors (Git History):** Mathankumar (`MATHANKUMAR K`), Anbarasan (`anbarasan`), Manish (`MANISHBL`)
- **Data & Open-Source Acknowledgements:** Data.gov.in (AGMARKNET), Open-Meteo, MapTiler, TNAU / ICAR agricultural references, `mesabo/agri-plant-disease-resnet50`, `Xenova/multilingual-e5-small`, React Native, Expo, Express, and MongoDB.
- **License:** Licensed under the [MIT License](LICENSE).
