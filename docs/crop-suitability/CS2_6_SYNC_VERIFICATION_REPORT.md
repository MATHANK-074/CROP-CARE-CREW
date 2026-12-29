# CS2.6 — Synchronization Verification Report

1. **Outbox Integration:** Offline assessments enqueue a `module_request` operation in `farmOutboxService.ts` (`enqueueFarmOperation`) targeting `POST /api/farms/:farmId/crop-recommendation` with `dependsOnFarmId` when the farm itself is pending sync (`temp-*`).
2. **Idempotency & Non-Overwrite:** Each assessment carries a stable `clientAssessmentId` (`cs-${farmId}-${timestamp}-${rand}`). `syncPendingSuitabilityAssessments` updates `syncStatus` (`pending_sync` -> `synced` or `sync_failed`) without overwriting historical assessment snapshots or knowledge versions.
3. **User & Farm Isolation:** Saved records are stored under `@krishiguard/crop_suitability_history:${userId}` with `userId` and `farmId` fields, preventing cross-user leakage after logout or account switching.
