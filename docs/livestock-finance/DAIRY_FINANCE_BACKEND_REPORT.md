# KrishiGuard — Dairy Income & Expenses Backend Implementation Report

## 1. Architecture Summary

Dairy Income & Expenses is implemented as a submodule of **Livestock Management** using the unified **`FarmFinanceEntry`** ledger (`enterpriseType: 'crop' | 'dairy' | 'other'`) and **`FarmFinancePayment`** settlement child collection.

- **No duplicate ledger:** Crop finance (`enterpriseType: 'crop'`) and Dairy finance (`enterpriseType: 'dairy'`) share `FarmFinanceEntry` with strict query isolation via `?enterpriseType=crop|dairy|all` on `/api/farms/:farmId/finances`.
- **Integer Paise Precision:** All monetary amounts are stored in integer paise (`totalAmountPaise`, `settledAmountPaise`, `outstandingAmountPaise`, `amountPaise`) alongside INR convenience fields (`amountInr`, `totalAmountInr`, etc.) to prevent floating-point drift.
- **Per-Transaction Concurrency Mutex:** Because MongoDB runs in standalone mode (no multi-document replica-set transactions), `withTxLock` serializes payment settlements per `(userId, farmId, transactionId)` to prevent concurrent overpayments (`409 OVERPAYMENT_REJECTED`).
- **Source-Linked Integrity:**
  - `milkProductionService.js` (`createMilkFinanceIncome`) creates `enterpriseType: 'dairy'` income entries (`sourceModule: 'livestock_milk_sale'`) with `FarmFinancePayment` inflow records.
  - `feedFinanceService.js` (`syncPurchaseToFarmFinance`) creates `enterpriseType: 'dairy'` expense entries (`sourceModule: 'livestock_feed_inventory'`) with `FarmFinancePayment` outflow records when settled.
  - Feed **usage** (`POST /api/livestock/feed-inventory/usage`) does **not** create duplicate financial expenses.
  - Source-linked entries reject direct `PATCH` or `POST /void` with `409 SOURCE_LINKED_PROTECTED`.

## 2. Modified & Created Backend Files

- `server/models/FarmFinanceEntry.js` — Extended backward-compatibly with `enterpriseType` (`default: 'crop'`), dairy categories, paise fields, `transactionDate`, `dairyPaymentStatus`, `cattleIds`, `cattleNamesSnapshot`, `sourceType`, `sourceEventId`, `requestHash`, `version`, `recordStatus`, `voidReason`, `voidedAt`, `correctionHistory`, and partial unique index `{ userId, farmId, sourceEventId }`.
- `server/models/FarmFinancePayment.js` — Created settlement ledger (`paymentId`, `user`, `farmId`, `transactionId`, `amountPaise`, `amountInr`, `direction`, `paymentDate`, `paymentMethod`, `referenceNumber`, `notes`, `idempotencyKey`, `requestHash`, `recordStatus`).
- `server/services/livestock/dairyFinanceService.js` — Core service implementing CRUD, idempotency, mutex-guarded settlements, corrections/voids, summary/analytics, CSV/PDF exports, and startup reconciliation (`reconcileDairyFinance`).
- `server/services/livestock/feedFinanceService.js` — Updated `syncPurchaseToFarmFinance` to populate `enterpriseType: 'dairy'`, paise fields, `sourceEventId`, and `FarmFinancePayment`.
- `server/services/livestock/milkProductionService.js` — Updated `createMilkFinanceIncome` to populate `enterpriseType: 'dairy'`, paise fields, `sourceEventId`, and `FarmFinancePayment`.
- `server/routes/livestock.js` — Added 15 `/api/livestock/dairy-finance/*` routes (static routes ordered before `:transactionId`).
- `server/routes/farmModules.js` — Added `?enterpriseType=crop|dairy|all` filtering and excluded `recordStatus: 'voided'`.
- `server/server.js` — Added `reconcileDairyFinance()` invocation after MongoDB connection.

## 3. Export & Security Notes

- **CSV Export:** UTF-8 with BOM (`\uFEFF`) preserving English and Tamil text; spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) are escaped with a leading single quote (`'`).
- **PDF Export:** Uses `pdfkit` with `C:/Windows/Fonts/Nirmala.ttc` (`NirmalaUI` / `NirmalaUI-Bold`, Helvetica fallback if absent) to render full Unicode English and Tamil reports, `₹` currency symbols, wrapped long descriptions, and automatic multi-page pagination.
