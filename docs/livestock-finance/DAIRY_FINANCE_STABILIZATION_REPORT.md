# KrishiGuard — Dairy Income & Expenses Stabilization & Production Verification Report

## 1. Root Cause of the Seven FI3–FI6 Regression Failures

Running each suite individually (`feedInventoryFi3.test.js` through `feedInventoryFi6.test.js`) proved that **all 7 failures** were caused by hardcoded morning/afternoon local timestamps (`'08:00'`, `'09:00'`, `'09:05'`, `'11:00'`, `'17:00'`) on `todayIso()` (`2026-12-25`). When executed at `07:15 IST`, `parseKolkataDateTime(today, recordedTime)` exceeded `Date.now() + 60_000`, legitimately triggering `400 FUTURE_TIMESTAMP_REJECTED` in `feedInventoryService.js`:
- `feedInventoryFi3.test.js` test 3: `feedingTime: '08:00'` / `'09:05'` -> `400 FUTURE_TIMESTAMP_REJECTED`.
- `feedInventoryFi4.test.js` tests 1 & 2: `recordedTime: '08:00'`, `'09:00'`, `'09:05'` -> `400 FUTURE_TIMESTAMP_REJECTED`.
- `feedInventoryFi5.test.js` tests 1 & 2: `08:00` / `09:00` corrections didn't apply, leaving `0` instead of `-3` / `4`.
- `feedInventoryFi6.test.js` tests 1 & 2: `08:00` / `17:00` usage and `09:00` / `11:00` corrections returned `400`, preventing `out_of_stock` escalation and alert checks.

**Fix:** Updated those non-future test timestamps in `Fi3`–`Fi6` to guaranteed past times (`'00:04'`–`'00:13'`) without altering any `FUTURE_TIMESTAMP_REJECTED` validation or tests.

## 2. Files Modified & Created

- `server/services/livestock/dairyFinanceService.js` — Added database-level atomic `findOneAndUpdate` conditional reservations (`outstandingAmountPaise: { $gte: amtPaise }`) + compensation in `recordTransactionPayment`; atomic `version` optimistic concurrency guards in `correctDairyTransaction` and `voidDairyTransaction`; `syncSourceExpense()` for healthcare/breeding costs; and `pdfkit` + `NirmalaUI` Unicode Tamil/Rupee multi-page PDF export (`buildUnicodePdfBuffer`).
- `server/services/livestock/feedInventoryService.js` — Added `reconcilePendingFeedUsage()` to roll back interrupted multi-ingredient deductions on startup.
- `server/routes/livestock.js` — Wired `syncSourceExpense()` into `POST /:id/breeding`, `POST /:id/medical`, and `POST /:id/health-records` (only for confirmed costs `> 0`, excluding `UPCOMING` reminders); passed `lang` query param to `/dairy-finance/reports/export`.
- `server/server.js` — Wired `reconcilePendingFeedUsage()` on MongoDB connection alongside `reconcileDairyFinance()`.
- `server/package.json` — Installed `pdfkit`.
- `mobile app/services/dairyFinanceService.ts` — Added `lang` parameter to `exportDairyFinanceReport`.
- `server/tests/dairyFinance.test.js` & `server/tests/dairyStabilization.test.js` — Added full stabilization, `SIGKILL` process-kill, multi-process concurrency, healthcare/reproduction cost, Tamil PDF pagination, cash-flow date basis, and security isolation tests.

## 3. Database-Level Financial Concurrency Architecture

- **Payment Settlement:** Beyond `withTxLock`, `recordTransactionPayment` executes an atomic single-document `FarmFinanceEntry.findOneAndUpdate` requiring `recordStatus: { $ne: 'voided' }` and `outstandingAmountPaise: { $gte: amtPaise }`, followed by `FarmFinancePayment.create` (protected by unique `{ user, farmId, idempotencyKey }`) with rollback compensation if payment insertion fails.
- **Corrections & Voids:** `correctDairyTransaction` and `voidDairyTransaction` enforce atomic `version` matching (`409 STALE_TRANSACTION`).
- **Multi-Process Verification:** Tested with two separate OS Node processes racing `₹200 + ₹200` against `₹300` outstanding (`dairyStabilization.test.js` test 2): 1 succeeded (`200`), 1 rejected (`409 OVERPAYMENT_REJECTED`).

## 4. Crash-Recovery (`SIGKILL`) Verification

Verified in `dairyStabilization.test.js` test 1 using actual `child.kill('SIGKILL')` interruptions:
- Interrupted multi-ingredient `FeedUsageRecord` (`napier_co4` -5 kg before 2nd ingredient): `reconcilePendingFeedUsage()` restored `50 kg` and left `rice_bran` at `20 kg`.
- Interrupted payment recording after `FarmFinancePayment` insert: `reconcileDairyFinance()` healed `settledAmountPaise: 25000`, `outstandingAmountPaise: 35000`.
- Interrupted `MilkSale` (`processingStatus: 'pending_finance'`): `reconcilePendingMilkFinance()` synced `linkedFinanceEntryId` and marked `completed`.

## 5. Healthcare & Reproduction Cost Integration

Verified in `dairyStabilization.test.js` test 3:
- `POST /api/livestock/:id/health-records` (`cost: 350`) -> `veterinary` expense `₹350`.
- `POST /api/livestock/:id/medical` (`type: 'Vaccine', status: 'COMPLETED', cost: 250`) -> `vaccination` expense `₹250`.
- `POST /api/livestock/:id/medical` (`status: 'UPCOMING', cost: 250`) -> **0** financial entries created.
- `POST /api/livestock/:id/breeding` (`Artificial Insemination`, `cost: 400`) -> `breeding_ai` expense `₹400`.

## 6. Unicode Tamil PDF & CSV Export

Verified in `dairyStabilization.test.js` test 4:
- `pdfkit` with `C:/Windows/Fonts/Nirmala.ttc` (`NirmalaUI` / `NirmalaUI-Bold`, Helvetica fallback when absent) renders English, Tamil farm/transaction text, `₹` symbol, wrapped long descriptions, and multi-page pagination (`>= 2` pages for 42+ Tamil rows).
- UTF-8 BOM CSV export preserves Tamil text and escapes `=`, `+`, `-`, `@`, `\t`, `\r` formula prefixes.

## 7. Offline Sync & Security Isolation

- `mobile app/services/dairyFinanceService.ts` scopes all `AsyncStorage` caches and pending queues (`kg_df_pending_ops_v2:${userId}:${farmId}`, `kg_df_needs_attention_v2:${userId}:${farmId}`) per `(userId, farmId)`, replays FIFO via `flushPendingDairyFinanceOps`, never counts pending offline ops as confirmed totals, and preserves `4xx` rejections in `needs_attention`.
- `dairyFinance.test.js` & `dairyStabilization.test.js` verified cross-user (`403`/`404`), unauthorized cattle (`400 INVALID_CATTLE_ASSOCIATION`), invalid amounts/dates (`400`), stale version (`409`), source-linked protection (`409`), and `?enterpriseType=crop|dairy` isolation.

## 8. Test Suite, TypeScript & Server Verification

- **Combined 9-Suite Sequential Regression (`node --test --test-concurrency=1`):** **29/29 passed (0 failed)**:
  - `feedInventoryFi2.test.js`: 2/2
  - `feedInventoryFi3.test.js`: 3/3
  - `feedInventoryFi4.test.js`: 2/2
  - `feedInventoryFi5.test.js`: 2/2
  - `feedInventoryFi6.test.js`: 3/3
  - `feedInventoryFi7.test.js`: 2/2
  - `milkProductionMp2.test.js`: 2/2
  - `dairyFinance.test.js`: 7/7
  - `dairyStabilization.test.js`: 6/6
- **Mobile TypeScript (`npx tsc --noEmit`):** **0 errors**.
- **Servers:** Backend running on `http://127.0.0.1:5001/` (`HTTP 200`); Expo web preview running on `http://127.0.0.1:8082/` (`HTTP 200`).
- **Browser Verification (`http://localhost:8082/livestock/finances` at `430×643`):**
  - Rendered photographic header (`income-expenses.webp` HTTP `200`), Tamil title/subtitle (`வருமானம் மற்றும் செலவுகள்`), farm selector, date filter pills, and 6-tab bottom navigation.
  - **0 console errors** and **0 failed network requests** (all 18 requests HTTP `200`; 1 pre-existing require-cycle warning between `farmModulesService.ts` and `farmOutboxService.ts`).
  - Displayed empty-state prompt `தொடர ஒரு பண்ணையைத் தேர்ந்தெடுக்கவும்.` because the unauthenticated browser session had no farm selected (authenticated KPI/transaction click-through across all 8 screens and physical Android device testing remain pending).
