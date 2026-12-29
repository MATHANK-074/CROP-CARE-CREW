# Offline-First Synchronization Architecture

```mermaid
sequenceDiagram
  actor Farmer
  participant App as Expo Mobile App
  participant SQLite as SQLite / Local Queue
  participant Net as Connectivity Detector
  participant API as Express Backend
  participant DB as MongoDB Atlas

  Farmer->>App: Open Market / Farm / Tasks
  App->>SQLite: Read cached prices & records immediately
  SQLite-->>App: Render cached state (<500ms)
  Farmer->>App: Log task / milk / farm update (offline)
  App->>SQLite: Persist record + enqueue mutation
  Net-->>App: Connectivity restored
  App->>API: Flush pending queue (idempotent replay)
  API->>DB: Upsert authoritative operational state
  DB-->>API: Confirmed
  API-->>App: Sync ACK + targeted delta
  App->>SQLite: Mark synced & update cache timestamps
```

## Online vs Offline Boundary
- **Works Offline:** Viewing cached market prices (`krishiguard_cache.db`), crop suitability calculation (`CS2.6`), cached tasks/farm/livestock reads, and queued mutations.
- **Requires Connectivity:** Image-based disease inference (FastAPI `M05`), initial account login / OTP verification, live weather refresh, and live AGMARKNET market refresh.
