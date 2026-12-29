# 06 — Security Audit Report

- **Authentication & Authorization**: `auth` middleware enforces JWT `Bearer` tokens (`401` on missing/invalid token in `ai6LiveE2E.test.js`).
- **Cross-User & Cross-Farm Isolation**: `resolveFarmForUser` rejects unauthorized `farmId` with `UNAUTHORIZED_FARM_ACCESS_DENIED` (`0` unauthorized data accesses). `FloatingKrishiAI.tsx` clears state and bumps `requestEpochRef` on farm switch or logout.
- **Rate Limiting & AI Allowlists**: `routes/agriAssistant.js` enforces 30 req/min per user. `READ_ONLY_TOOL_ALLOWLIST` blocks all mutation tools (`create_confirmed_followup_task`, `pump_control`) with `UNSUPPORTED_OR_MUTATION_BLOCKED`.
- **Prompt Injection**: Safety gate intercepts pump actuation / chemical dosage injections before tool dispatch (`BLOCKED_BY_SAFETY_GATE`).
