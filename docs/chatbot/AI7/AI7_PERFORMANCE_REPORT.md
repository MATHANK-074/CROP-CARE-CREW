# AI7 Performance Report

Measured on local Node.js runtime (`server/scripts/evaluateAi7Benchmark.js` & `server/tests/ai7LiveAndMemory.test.js`):
- **Local Classifier Latency (150 queries)**: `P50 = 0.163 ms`, `P95 = 0.787 ms`
- **Knowledge Retrieval Latency (46 KB queries)**: `P50 = 0.200 ms`, `P95 = 1.029 ms`
- **Static Knowledge End-to-End (`handleAssistantQuery`)**: `0.5 ms`
- **Live External Weather API (`Open-Meteo` E2E)**: `1131.8 ms` (`ai7LiveAndMemory.test.js` latest run; `2267.5 ms` on cold run)
- **Backend Process Memory (RSS)**: `105.8 MB`
