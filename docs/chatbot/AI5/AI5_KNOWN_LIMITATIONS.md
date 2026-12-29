# AI5 Known Limitations

1. **Mocked / Dependency-Injected Unit Tests**: `ai5LiveIntegration.test.js` verifies `handleAssistantQuery`, `liveToolDispatcher.js`, and `responseGenerator.js` using injected `deps` (`resolveFarmForUser`, `weatherData`, `tasksData`, `soilData`, `marketData`, `livestockData`) rather than a live MongoDB daemon or live Open-Meteo HTTP call.
2. **Read-Only Scope**: Mutation tools (`create_confirmed_followup_task`, IoT actuation) remain intentionally disabled in AI5 and must not be enabled before AI6+.
3. **Intent Classifier Confidence**: The custom Logistic Regression intent classifier (`63.73%` held-out accuracy) can still trigger `clarificationRequired` on ambiguous phrasing; AI5 conservatively abstains from tool execution whenever `clarificationRequired` is true unless an explicit allowlisted `explicitTool` is passed.
4. **Retrieval Top-1 vs Top-3**: Independent evaluation shows `75.00%` Top-1 domain accuracy (`95.83%` Top-3 recall), indicating occasional cross-domain ranking overlap (e.g., `soil_nutrients` vs `organic_natural` or `chemical_stcr`).
