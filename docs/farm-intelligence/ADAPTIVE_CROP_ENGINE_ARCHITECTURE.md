# Adaptive Crop Engine — Target Architecture

## 1. Pipeline
`Registered Crop` → `Crop Context Builder` → `Crop Lifecycle Engine` → `Verified Agricultural Knowledge Base` → `Base Cultivation Planner` → `Environmental & Health Event Evaluation` → `Adaptive Planning Engine` → `Safety & Conflict Validation` → `Task Prioritization` → `MongoDB Persistence` → `Today's Tasks / Farm Tasks / Farm Calendar`

## 2. Core Principles
- **Deterministic Rule Engine:** Pure, MongoDB-independent evaluation functions (enabling future Phase K offline reuse).
- **Supporting RAG/LLM Layer:** Explains rule decisions in English & Tamil; falls back to deterministic templates if LLM is unavailable.
- **Online-First Boundary:** MongoDB is the authoritative store for Phases B–J; existing service workers and offline stores elsewhere in KrishiGuard remain untouched.
- **Event-Driven:** `CROP_REGISTERED`, `CROP_STAGE_UPDATED`, `DISEASE_DETECTED`, `SOIL_REPORT_UPDATED`, `WEATHER_UPDATED`, `SENSOR_READING_UPDATED`, `TASK_COMPLETED`, `TASK_SKIPPED`, `CROP_HARVESTED`.
