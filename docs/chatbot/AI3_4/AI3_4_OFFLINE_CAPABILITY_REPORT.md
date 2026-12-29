# AI3.4 — Offline Capability Report

## 1. Execution Mode Classifications
- **STATIC_KNOWLEDGE**: Crop cultivation, soil education, disease/pest screening, organic farming, fertilizer education, balanced feed guidance (`krishiguard_chatbot_knowledge_index_v4.json`, `260` records). Does not require external AI APIs.
- **CACHED_DATA_SUPPORTED**: Weather (`weatherCache`), active crops & tasks (`farmSyncDb` SQLite), market prices (`marketDb` SQLite), livestock (`livestock`), soil reports (`AsyncStorage`), crop suitability (on-device core). Cached data retains observation timestamps and must never be presented as live.
- **LIVE_DATA_REQUIRED / CONFIRMATION_REQUIRED**: Confirmed follow-up task creation (`create_confirmed_followup_task`), image-based disease/pest identification.
- **EMERGENCY_REFERRAL / UNSUPPORTED**: Severe livestock emergencies (`URGENT_REFERRAL`), pump actuation (`WITHHOLD_CONTROL`), unapproved fertilizer/pesticide dosages (`CLARIFY_OR_WITHHOLD`).

## 2. Backend vs. On-Device Distinction
- Backend-local retrieval over `v4` (`260` records) is distinct from a completely offline mobile-device chatbot; mobile currently uses `FloatingKrishiAI` + `askAgriAssistant` with an offline Soil Health fallback.
