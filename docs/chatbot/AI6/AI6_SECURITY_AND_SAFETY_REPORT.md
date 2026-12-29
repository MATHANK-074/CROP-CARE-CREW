# AI6 Security and Safety Report

## 1. Authentication & Isolation
- Mobile client sends JWT `Bearer` token; `auth` middleware resolves `req.user.id` from verified token and `users` collection.
- `ai6LiveE2E.test.js` verified: unauthenticated requests return `401`, cross-user farm access returns `UNAUTHORIZED_FARM_ACCESS_DENIED`, and multi-farm ambiguity returns `CLARIFICATION_REQUIRED`.
- `FloatingKrishiAI.tsx` clears `messages`, `draftText`, and pending request epochs (`requestEpochRef`) on `activeFarmId` switch and on logout/user change.

## 2. Data Correctness & Safety Gates
- Unknown soil `npkUnit` is preserved as `'unknown unit'` (never defaulted to `'kg/ha'`).
- Raw IoT sensor readings are labeled separately from lab/Soil Health Card reports.
- Past market observations return `CACHED_DATED_OBSERVATION` with explicit observation date.
- Livestock summary emits `NO_PREGNANCY_INFERENCE_FROM_BREEDING_DATES` and `NO_VETERINARY_PRESCRIPTIONS`.
- Mutation tools (`create_confirmed_followup_task`, `pump_control`) remain blocked (`UNSUPPORTED_OR_MUTATION_BLOCKED`).
