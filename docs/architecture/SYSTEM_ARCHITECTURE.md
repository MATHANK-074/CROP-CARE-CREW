# KrishiGuard — System Architecture

## Current Local / Development Architecture

```mermaid
flowchart TB
  subgraph Client["Client Layer (Android / Expo Web)"]
    UI["Expo React Native App (SDK 58, Expo Router)"]
    SQLite["SQLite + SecureStore + AsyncStorage"]
    API["API Client + Offline Sync Queue"]
  end

  subgraph Backend["Backend Layer (Node.js + Express)"]
    Express["Express API Server (:5001) + Socket.IO"]
    Sched["Market Scheduler (6h) & Notification Worker (60s)"]
    Suit["Deterministic Crop Suitability, Soil, Nutrient & Task Engines"]
  end

  subgraph AI["AI Intelligence Layer (CPU-Only)"]
    FastAPI["FastAPI Disease Inference V2 (:8000)"]
    Mesabo["Mesabo ResNet-50 (M05, 14 crops / 38 classes)"]
    Asst["Local Assistant (TF-IDF + LR + BM25 + Lazy E5 ONNX)"]
    KB["Versioned Agricultural Knowledge Bases (EN/TA)"]
  end

  subgraph Data["Data Layer"]
    Mongo[("MongoDB Atlas (agritech, 72 collections)")]
  end

  subgraph IoT["IoT Layer"]
    ESP["ESP32 + Soil Moisture, pH, NPK, Water Sensors"]
  end

  subgraph External["External Services"]
    Agmarknet["Data.gov.in AGMARKNET"]
    Weather["Open-Meteo Weather API"]
    Maps["MapTiler Geocoding & Tiles"]
    OAuth["Google OAuth / Gmail SMTP / Expo Push / EAS Update"]
  end

  UI --> SQLite
  UI --> API
  API -->|"HTTPS / LAN JSON"| Express
  Express --> Mongo
  Express --> Suit
  Express --> Asst
  Asst --> KB
  Express -->|"Multipart Image"| FastAPI
  FastAPI --> Mesabo
  ESP -->|"POST /api/sensor"| Express
  Sched --> Agmarknet
  Express --> Weather
  Express --> OAuth
  UI --> Maps
```

## Proposed Cloud Deployment Architecture (P7.1 Audit — Not Yet Deployed)

- **Compute:** CPU-only Linux VM (2 vCPU, 4 GB RAM) running Docker Compose (`krishiguard-backend`, `krishiguard-disease-api`, Caddy HTTPS reverse proxy).
- **Database:** MongoDB Atlas M0 (`512 MB` free tier).
- **Mobile Distribution:** Signed Android APK via GitHub Releases + OTA updates via Expo EAS Update.
