# FI3 — Actual Feed Usage Recording & Automatic Stock Deduction Report

**Date:** 2026-12-24  
**Scope:** Actual Feed Usage (`FeedUsageRecord`), Multi-Ingredient Atomic/Compensating Stock Deduction (`FeedStock` & `FeedStockMovement`), Offline Usage Queue, Feeding History, and FI1/FI2 Integration.

---

## 1. Files Created & Modified

### Backend (`server/`)
- [FeedUsageRecord.js](file:///e:/CROP-CARE-CREW/server/models/FeedUsageRecord.js) — New actual feeding record model with `recipientType`, `cattleIds`, `cattleNamesSnapshot`, `ingredients[]`, `feedingDate`, `feedingTime`, `feedingTimestamp`, `feedingSession`, `idempotencyKey`, `requestHash`, `processingStatus`, and `appliedDeductions`.
- [FeedStockMovement.js](file:///e:/CROP-CARE-CREW/server/models/FeedStockMovement.js) — Extended with `usageRecord` reference and `recipientSummary`.
- [feedInventoryService.js](file:///e:/CROP-CARE-CREW/server/services/livestock/feedInventoryService.js) — Added `recordFeedUsage`, `listFeedUsageHistory`, `getFeedUsageById`, and `compensateUsageOperation`.
- [livestock.js](file:///e:/CROP-CARE-CREW/server/routes/livestock.js) — Added `POST /api/livestock/feed-inventory/usage`, `GET /api/livestock/feed-inventory/usage`, and `GET /api/livestock/feed-inventory/usage/:usageId`.
- [feedInventoryFi3.test.js](file:///e:/CROP-CARE-CREW/server/tests/feedInventoryFi3.test.js) — Automated FI3 verification suite.

### Mobile (`mobile app/`)
- [feedInventoryService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/feedInventoryService.ts) — Added `submitFeedUsage`, `flushPendingFeedUsage` (flushing FI2 stock additions before FI3 deductions), `fetchFeedUsageHistory`, and `needs_attention` conflict preservation.
- [record-usage.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/record-usage.tsx) — 4-step Record Usage workflow (`Select Cattle` → `Select Feed Ingredients` → `Enter Feeding Details` → `Stock Deduction Preview` → `Confirm Feeding` / `தீவனம் வழங்கியதை உறுதிசெய்`) + Actual Feeding History screen.
- [feed-inventory.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/feed-inventory.tsx) — Enabled `Record Usage` on Dashboard and Stock Details, updated Transactions tab to display red `- qty` `feed_usage` movements with recipient & remaining balance, and linked `View Actual Feeding History`.

---

## 2. Stock Deduction, Consistency & Idempotency Strategy
- **MongoDB Deployment:** Local MongoDB (`127.0.0.1:27017`) runs in `STANDALONE` mode (`hello.setName: undefined`), so multi-document replica-set transactions are unavailable.
- **Durable Compensating Workflow:**
  1. Pre-validates farm/cattle ownership, future timestamps (`Asia/Kolkata`), compatible units (`kg`/`g` and `liters`/`ml`), and sufficient balances.
  2. Creates `FeedUsageRecord` (`processingStatus: 'deducting'`) keyed by `(user, farmId, idempotencyKey)` + `requestHash`.
  3. Deducts each ingredient via conditional optimistic-concurrency `FeedStock.findOneAndUpdate({ version, quantity: { $gte: canonicalQty } })`, records `appliedDeductions`, and inserts append-only `feed_usage` `FeedStockMovement` (`quantityAdded: -canonicalQty`) with deterministic key `usage:<idempotencyKey>:<ingredientId>`.
  4. On any multi-ingredient or ledger failure, `compensateUsageOperation` restores every applied deduction in `FeedStock`, cleans up partial operation movements, and removes the failed operation record so retries remain safe.
- **Core Rule Enforced:** Creating feed plans, generating recommendations, scheduling tasks, or opening screens never deducts inventory.

---

## 3. Offline Synchronization Behavior
- Offline usage records save to AsyncStorage (`@krishiguard/feed_usage_pending:...`) with `Pending Sync` status.
- On reconnect, `flushPendingFeedUsage` flushes pending FI2 stock additions first, then syncs FI3 usage deductions.
- If the server rejects a pending record (`409 INSUFFICIENT_STOCK` / `400 UNRECORDED_STOCK`), the record is preserved with `Needs Attention` status and actionable `Add Stock` / `Discard` controls.

---

## 4. Verification Results & Known Limitations
- **FI2 + FI3 Backend Tests (`node --test tests\feedInventoryFi2.test.js tests\feedInventoryFi3.test.js`):** Passed (`5/5` test blocks, including the `100 kg` Green Fodder + `20 kg` Rice Bran → `10 kg` + `2 kg` → `90 kg` & `18 kg` manual scenario and idempotent repeat).
- **Mobile TypeScript (`npx tsc --noEmit`):** Verified (exit code `0`).
- **Known Limitations / Pending:** Automated Chrome DevTools screenshots (`Could not find DevToolsActivePort`) and physical Android device testing remain pending; live preview is served at `http://localhost:8082/livestock/feed-inventory`. Wastage, stock correction/reversal, depletion forecasting (FI4/FI5), and push notifications (FI6) remain out of scope.
