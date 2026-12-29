# 07 — Existing Chatbot Architecture

## 1. Frontend UI (`mobile app/components/home/FloatingKrishiAI.tsx`)
- **AI1 Compact Floating Overlay**: Draggable circular green robot launcher opening a compact bottom-right popup (`#17532E` header, `Vanakkam!` welcome banner, 3 photographic quick-suggestion cards, multiline composer, minimize state preservation, keyboard-aware positioning, Android `BackHandler`).
- **Presentation Cards (`AssistantStructuredCards.tsx`)**: Reusable source reference, task preview, soil summary, recommendation, and warning cards.

## 2. Frontend Service (`mobile app/services/agriAssistantService.ts`)
- `askAgriAssistant(...)` posts to `/api/tools/agri-assistant/ask` with JWT `token`, `farmId`, `plotId`, `soilTestId`, `language`, and `question`.
- Caches responses in `AsyncStorage` (`@krishiguard/agri_assistant_cache:...`) and provides an offline Soil Health fallback (`buildOfflineFallback`).

## 3. Backend Routes & Services
- **Modern RAG Endpoint**: `POST /api/tools/agri-assistant/ask` (`server/routes/agriAssistant.js` -> `server/services/agriRagService.js`), currently focused on soil-report grounded answers.
- **Legacy NLU/Gemini Chat Route**: `server/routes/chat.js` (mounted at `/api/chat`, uses `@google/generative-ai` + `utils/farmingNLU.js`). Retained untouched during this read-only audit.

## 4. Integration Limitations
- No unified vector store / embedding index or agentic multi-tool router is wired yet.
- `FloatingKrishiAI` does not yet invoke live farm tools (`weather`, `tasks`, `market`, `livestock`) directly.
