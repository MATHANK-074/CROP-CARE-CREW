# P7.1 — Database & Storage Audit

## 1. Current MongoDB Atlas State (`agritech`)

- **Total Collections:** `72`
- **Total Documents:** `33,022`
- **Uncompressed Data Size:** `53.15 MB`
- **Compressed Storage Size:** `13.86 MB`
- **Total Index Size:** `18.72 MB`
- **Combined Footprint (Storage + Indexes):** **32.59 MB** (6.4% of MongoDB Atlas M0 512 MB limit)

### Largest Collections (Measured)
- `market_prices`: `32,413` docs (`53,740 KB` data, `12,448 KB` storage, `9,944 KB` indexes)
- `market_price_conflicts`: `200` docs (`223.3 KB` data, `96 KB` storage, `116 KB` indexes)
- `tasks`: `90` docs (`178.1 KB` data, `100 KB` storage, `528 KB` indexes)
- `cropdiagnoses`: `18` docs (`63.8 KB` data, `60 KB` storage, `324 KB` indexes)
- `pestidentifications`: `8` docs (`62.7 KB` data, `52 KB` storage, `396 KB` indexes)
- `users`: `28` docs (`14.9 KB` data, `44 KB` storage, `108 KB` indexes)
- `authsessions`: `41` docs (`12.8 KB` data, `44 KB` storage, `252 KB` indexes)

## 2. Growth Projections & M0 Free-Tier Sufficiency

- **Market Data Growth:** `market_prices` is the primary growth driver (~6,413 unique Tamil Nadu records per snapshot; retaining 30 days of snapshots uses ~30–60 MB compressed + indexes if old runs are pruned, or ~150–250 MB/year if unpruned).
- **User/Farm/Task Data Growth:** ~100–250 KB per active farmer per year. Even at 500 users, operational farm data is <100 MB.
- **Atlas M0 Verdict:** **Sufficient for initial deployment (up to ~100–250 users)** provided old `market_prices` runs beyond 30–60 days are periodically archived/TTL-pruned.

## 3. Persistent Disk & Backup Requirements

- **`server/uploads/` (~33.23 MB currently):** Profile photos, diary images, and disease/pest uploads are written to local disk by `multer`. On ephemeral PaaS containers (Render/Heroku), local `uploads/` are wiped on redeploy—requiring either a persistent volume/disk or object storage (e.g., Azure Blob / S3 / R2) in production.
- **Models (~230.4 MB active):** Must be baked into the Docker image or mounted on persistent storage.
- **Mobile SQLite (`krishiguard_cache.db`):** Lives on the farmer's Android device and requires zero cloud storage.
