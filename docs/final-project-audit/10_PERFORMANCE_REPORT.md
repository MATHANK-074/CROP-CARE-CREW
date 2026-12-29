# 10 — Performance Report

Measured on local Node.js runtime (`server/services/assistant/localAssistantOrchestrator.js`):
- **Assistant Module Cold Load**: `439.6 ms`
- **Static Grounded Chatbot Query**: `81 ms` (cold) / `0.5–0.6 ms` (warm)
- **Classifier Latency (`150` queries)**: `P50 = 0.163 ms`, `P95 = 0.787 ms`
- **Retrieval Latency (`46` KB queries)**: `P50 = 0.200 ms`, `P95 = 1.029 ms`
- **Live Open-Meteo Weather E2E**: `1131.8 ms – 1775.8 ms`
- **Backend Node Process Memory (RSS)**: `127.25 MB` (full orchestrator) / `105.8 MB` (benchmark runner)
- **Localhost API Health (`localhost:5001/api/health`) & Expo (`localhost:8081/`)**: `1.5 ms` and `3.8 ms`.
