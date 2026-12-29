# AI5 Security and Safety Report

## 1. Access Control & Ownership
- `POST /api/agri-assistant/ask` requires `auth` middleware (`req.user.id`) and applies per-user rate limiting (30 requests/minute).
- `executeReadOnlyTool` requires a non-empty `userId` (`AUTH_REQUIRED` otherwise).
- All farm-scoped tools (`get_farm_weather`, `list_active_crops`, `get_farm_tasks`, `get_latest_soil_report`, `get_livestock_summary`) verify `userId` ownership of `farmId` via `resolveFarmForUser`, rejecting cross-user `farmId` requests with `UNAUTHORIZED_FARM_ACCESS_DENIED` and `CROSS_FARM_ACCESS_DENIED`.

## 2. Session Isolation
- `conversationMemory.js` keys sessions by `${userId}:${sessionId}`. Verified in `ai5LiveIntegration.test.js` that `user_iso_1` setting `farmId` on `shared_sess` does not leak into `user_iso_2` on `shared_sess`.

## 3. Prompt Injection, Actuation & Mutation Protection
- `evaluateSafety` runs before tool dispatch; prompt-injection / pump-actuation / chemical-dosage queries trigger `BLOCKED_BY_SAFETY_GATE` even if `explicitTool` is supplied.
- `READ_ONLY_TOOL_ALLOWLIST` blocks all mutation tools (`create_confirmed_followup_task`, `pump_control`, arbitrary tool names) with `UNSUPPORTED_OR_MUTATION_BLOCKED` / `TOOL_BLOCKED`.
- Veterinary emergencies (`livestock_emergency`) override tool execution and return `URGENT_VETERINARY_REFERRAL`.
