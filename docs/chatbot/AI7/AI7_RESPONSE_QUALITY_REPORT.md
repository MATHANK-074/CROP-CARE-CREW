# AI7 Response Quality Report

- **Weather**: Current observations report `current.temperature_2m`, humidity, and wind speed (`LIVE_OBSERVATION`), distinct from tomorrow's `tempMin–tempMax`, rain probability, and rain mm (`LIVE_FORECAST`).
- **Greetings / General Help**: `"Hi"`, `"Thank you"`, `"What is your name?"` route to `greeting` / `assistant_help` (`STATIC_APP_GREETING`) without triggering agricultural RAG.
- **Soil & Market**: Missing units remain `unknown unit`; past market records remain `CACHED_DATED_OBSERVATION`; IoT readings remain separated from lab reports.
- **Sources**: Collapsed by default (`Agricultural Sources (1)`) and expandable in `AssistantSourceReferencesCard`.
