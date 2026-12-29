# KrishiGuard — Offline Storage Backend & Functionality Report

## 1. Storage Measurement Architecture
- **Service:** [offlineStorageService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/offlineStorageService.ts)
- **Native SQLite Measurement (`getDatabaseStorageUsage`):** Uses read-only `PRAGMA page_count; PRAGMA page_size;` on `krishiguard_cache.db` (native only; returns `null` / `Not Available` on web). Never runs `VACUUM`, never deletes WAL/SHM files, and never fabricates per-module database splits.
- **Web Origin Estimation (`getWebOriginStorageEstimate`):** Uses `navigator.storage.estimate()` on web when available, kept strictly separate from measured KrishiGuard data.
- **User-Scoped AsyncStorage (`getAsyncStorageUsage`):** Measures UTF-8 byte lengths (`utf8ByteLength`) of keys + values scoped to the authenticated `userId` without double-counting or exposing stored values/tokens.

## 2. Protected Local Data Registry & Safe Cleanup
- **Protected Registry (`isProtectedStorageKey`):** Protects SQLite DBs, `@krishiguard/farm_outbox_v1:*`, `@krishiguard/farm_records_v1:*`, `@krishiguard/plot_records_v1:*`, `@krishiguard/auth*`, `df_pending_ops_v1:*`, `df_needs_attention_v1:*`, `fi_pending_*`, `kg_mp_pending_*`, `kg_mp_needs_attention_*`, `kg_sync_prefs_*`, `kg_du_prefs_*`, `kg_sync_history_v1:*`, and all unknown keys.
- **Safe Cleanup (`previewCacheCleanup`, `clearTemporaryCache`):** Acquires per-user cleanup lock, refuses execution if `isSyncing` is true, re-verifies ownership and protection status immediately before removing allowlisted disposable cache keys (`*_cache_*`), and refreshes storage overview. Never calls `AsyncStorage.clear()`.
- **Offline Media Management (`loadReadOnlyOfflineMedia`, `removeEligibleCachedMedia`):** Distinguishes `Removable Cache`, `Essential Offline`, `Pending Upload`, `Referenced by Unsynced`, and `Unknown`; only `removable_cache` items can be removed.
