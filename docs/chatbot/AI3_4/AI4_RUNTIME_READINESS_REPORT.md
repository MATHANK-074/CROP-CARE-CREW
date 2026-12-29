# AI4 — Runtime Readiness Report

## 1. Ready Assets for AI4
- **Authoritative Factual Index (`v4`)**: `server/data/assistant/krishiguard_chatbot_knowledge_index_v4.json` (`260` records: `183` baseline + `20` AI3.1 + `29` AI3.2 + `28` AI3.3).
- **Multilingual NLP & Intent Resources (`ai3_4/`)**: `34` intents, `102` dev examples, `102` held-out examples (`0` overlap), `81` glossary terms, `24` FAQ aliases (`72` pairs), `20` trilingual response templates, `13` repo-audited tool definitions (`chatbotDirectExecutionAllowed: false`), and `36` behavioral acceptance cases (`NOT_RUN`).
- **Existing Mobile UI (`AI1`)**: `FloatingKrishiAI.tsx` + `AssistantStructuredCards.tsx` ready for AI4 backend wiring.

## 2. Prerequisites Before AI4 Runtime Launch
1. Wire deterministic/hybrid intent classification + retrieval over `v4` (`260` records).
2. Implement server-side tool dispatcher honoring `farmOwnership`, `confirmed === true` preview/confirm mutations, and `runtime_safety_contract.json` guards (including separate `/api/feed` and `/api/reproductive` adapters).
3. Execute all `36` behavioral acceptance cases (`R01`–`R36`) against the AI4 runtime.
