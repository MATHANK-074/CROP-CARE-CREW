# AI6 UI–Backend Integration Report

## 1. Endpoint Verification
- Inspected `server/server.js` (line 163): `app.use('/api/tools/agri-assistant', require('./routes/agriAssistant'))`.
- Authoritative mobile endpoint: `POST /api/tools/agri-assistant/ask`. No duplicate routes were created.

## 2. Request & Response Integration
- `agriAssistantService.ts` sends `{ farmId, sessionId, plotId, soilTestId, cropName, animalId, explicitTool, language, question }` using `Authorization: Bearer <token>` from `useAuth()`. Never sends client-supplied `userId`.
- Handles full structured response: `answer`, `intent`, `sourceReferences`, `evidenceStatus`, `dataStatus`, `dataSource`, `dataTimestamp`, `farmContext`, `structuredData`, `clarificationQuestion`, `safetyWarnings`, `suggestedActions`.

## 3. Quick Actions & Structured Cards
- **My Crops**: `explicitTool: 'list_active_crops'` -> renders active crops card (`AssistantStructuredResultCard`).
- **Today's Tasks**: `explicitTool: 'get_farm_tasks'` -> renders pending/completed/overdue counts and task titles.
- **Crop Health**: grounded local agricultural knowledge (no `explicitTool`).
- **Compact Chips**: Weather (`get_farm_weather`), Soil Report (`get_latest_soil_report`), Market (`get_market_prices`), Livestock (`get_livestock_summary`).
- **Expandable Sources**: `AssistantSourceReferencesCard` is collapsed by default and expands on tap.
