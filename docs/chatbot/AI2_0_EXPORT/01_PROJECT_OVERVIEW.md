# 01 — KrishiGuard Project Overview

## 1. Platform Architecture
- **Frontend Mobile App (`mobile app/`)**: React Native + Expo Router + TypeScript, supporting English and Tamil (`Noto Sans Tamil`, `Sora`, `Manrope`), offline-first SQLite/AsyncStorage caching, and synchronization queue.
- **Backend API (`server/`)**: Node.js + Express.js (`PORT=5001`, `HOST=0.0.0.0`), MongoDB + Mongoose, JWT authentication, and deterministic agricultural engines.
- **Local AI Inference (`models/`)**: Python FastAPI service (`port 8000`) running Mesabo ResNet-50 (`M05`) for crop disease screening with cross-crop compatibility mapping.

## 2. Core Modules
- **Home V2 (`app/home.tsx`)**: Personalized farm command center with weather, Today's Work / Overdue / Upcoming tasks, My Crops, Quick Actions, and Farm Overview.
- **My Farm & Tasks (`app/my-farm.tsx`, `app/tasks.tsx`)**: Farm registration, cultivation cycles, soil reports, deterministic task generation (`cropTaskKnowledge/`).
- **Market (`app/market.tsx`)**: AGMARKNET-synchronized commodity prices with SQLite offline cache.
- **Livestock (`app/livestock.tsx`)**: Dairy herd, milk production, feed inventory, feed rules, and dairy finances.
- **Tools (`app/tools.tsx`)**: Disease Prediction, Pest Identification, Nutrient Deficiency, Soil Health, Crop Suitability, Treatment & Crop Recovery (Disease Recovery, Chemical Fertilizers, Organic Fertilizers, Crop Protection), and offline farm calculators.
- **Floating Farm Assistant (`components/home/FloatingKrishiAI.tsx`)**: AI1 compact UI complete; AI2 knowledge index & datasets complete; AI3 model/RAG integration pending.
