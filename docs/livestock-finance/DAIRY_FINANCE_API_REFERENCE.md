# KrishiGuard — Dairy Income & Expenses API Reference

All endpoints require `Authorization: Bearer <token>` and verify farm ownership (`farmId` belongs to `req.user.id`).

## Endpoints (`/api/livestock/dairy-finance/*`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/livestock/dairy-finance/summary` | Period summary (`totalIncomeDueInr`, `incomeReceivedInr`, `totalExpensesDueInr`, `expensesPaidInr`, `netCashSurplusInr`, `outstandingReceivablesInr`, `outstandingPayablesInr`) & trends |
| `GET` | `/api/livestock/dairy-finance/analytics` | Expense/income category breakdowns, daily trends, buyer/supplier outstandings |
| `POST` | `/api/livestock/dairy-finance/income` | Create manual dairy income entry (idempotent via `idempotencyKey`) |
| `POST` | `/api/livestock/dairy-finance/expenses` | Create manual dairy expense entry (idempotent via `idempotencyKey`, supports herd or individual `cattleIds`) |
| `GET` | `/api/livestock/dairy-finance/transactions` | Paginated, filterable ledger (`from`, `to`, `type`, `category`, `paymentStatus`, `cattleId`, `search`, `sort`, `page`, `limit`) |
| `GET` | `/api/livestock/dairy-finance/transactions/:transactionId` | Transaction details with payment history and correction audit trail |
| `PATCH` | `/api/livestock/dairy-finance/transactions/:transactionId` | Correct manual transaction (requires `reason`; returns `409 SOURCE_LINKED_PROTECTED` for source-linked entries) |
| `POST` | `/api/livestock/dairy-finance/transactions/:transactionId/void` | Soft-void manual transaction (requires `reason`; excludes from active totals) |
| `GET` | `/api/livestock/dairy-finance/transactions/:transactionId/payments` | List active payment settlements for a transaction |
| `POST` | `/api/livestock/dairy-finance/transactions/:transactionId/payments` | Record partial or full settlement (idempotent, mutex-protected against overpayment) |
| `GET` | `/api/livestock/dairy-finance/receivables` | Active dairy income entries with `outstandingAmountInr > 0` |
| `GET` | `/api/livestock/dairy-finance/payables` | Active dairy expense entries with `outstandingAmountInr > 0` |
| `GET` | `/api/livestock/dairy-finance/milk-payments` | Milk-sales dairy income entries |
| `GET` | `/api/livestock/dairy-finance/reports` | Report summary & breakdown data |
| `GET` | `/api/livestock/dairy-finance/reports/export` | Download `format=csv` (UTF-8 BOM, formula-safe) or `format=pdf` (`pdfkit` Unicode English/Tamil via `lang=en\|ta`) |

## Backward-Compatible Crop Finance Endpoint

- `GET /api/farms/:farmId/finances?enterpriseType=crop|dairy|all` — Filters by `enterpriseType` (defaults to existing behavior) and excludes `recordStatus: 'voided'`.
