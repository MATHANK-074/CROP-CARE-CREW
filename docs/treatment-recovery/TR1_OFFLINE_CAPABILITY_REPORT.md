# TR1 — Offline Capability Report

| Capability | Disease Recovery | Chemical Fertilizers | Organic Fertilizers | Crop Protection |
|---|---|---|---|---|
| Offline Catalogue Browsing | **Supported** (`DISEASE_ADVISORIES`) | **Supported** (`CHEMICAL_FERTILIZERS`, 30) | **Supported** (`ORGANIC_FERTILIZERS`, 15) | **Supported** (`CROP_PROTECTION_REFERENCES`, 10) |
| Offline Search & Category Filtering | **Supported** | **Supported** | **Supported** | **Supported** |
| Offline Hero & Thumbnail Images | **Supported** (4 local PNGs + Crop Atlas) | **Supported** | **Supported** | **Supported** |
| Offline Detail Viewing | **Supported** (inline expansion) | **Supported** (`/tools/fertilizer-details`) | **Supported** (`/tools/fertilizer-details`) | **Partial** (overview fetches `fetchPestLibrary` online) |
| Offline Advisory Saving | **Supported** (`saveAdvisoryItem` in `AsyncStorage`) | **Supported** (via `fertilizer-details.tsx`) | **Supported** (via `fertilizer-details.tsx`) | **Not Implemented** |
| Offline Personalized Calculation | **Not Implemented** (static directory) | **Not Implemented** (`tnFertilizerEngine` server-only) | **Not Implemented** (`GENERAL_GUIDANCE_ONLY`) | **Not Implemented** |
