# AI5 Tool Registry Report

## 1. Read-Only Tool Allowlist (`READ_ONLY_TOOL_ALLOWLIST`)
Implemented in `server/services/assistant/liveToolDispatcher.js`:
- `get_farm_weather` (`weather_now`, `weather_forecast`)
- `list_user_farms` (`farm_list`)
- `list_active_crops` (`active_crops`)
- `get_farm_tasks` (`tasks_today`, `tasks_overdue`)
- `get_latest_soil_report` (`soil_report`)
- `get_market_prices` (`market_price`)
- `get_livestock_summary` (`livestock_summary`, `feed_inventory`, `breeding_record`)
- `get_notifications` (`notifications`)

## 2. Blocked / Mutation Tools
All write, actuation, and unallowlisted tools are rejected with `UNSUPPORTED_OR_MUTATION_BLOCKED` (`executeReadOnlyTool`) or `TOOL_BLOCKED` (`responseGenerator.js`):
- `create_confirmed_followup_task` (blocked in AI5 read-only mode)
- `pump_control` / IoT actuation (blocked by safety gate and allowlist)
- Any arbitrary or unallowlisted `explicitTool` string passed in request body

## 3. Clarification & Abstention Gate
When `intentResult.clarificationRequired` is true and no `explicitTool` is supplied, `localAssistantOrchestrator.js` does not invoke `executeReadOnlyTool`, and `responseGenerator.js` returns `evidenceStatus: 'CLARIFICATION_REQUIRED'`.
