# 07 — Offline Sync Report

- **Verified Offline Modules**: `cropSuitabilityOffline.test.js`, `offlineStorageAndDataUsage.test.js`, `syncPolicyAndQueue.test.js`, `syncPreferences.test.js`, and `incrementalSync.test.js` all passed.
- **Honest Offline Boundaries**:
  - The full AI4/AI5/AI7 chatbot (Logistic Regression + BM25+RRF + live tools) runs on the Express backend (`localhost:5001`); when offline or `503`, `FloatingKrishiAI.tsx` displays explicit offline/unavailable notices with a Retry action and only uses the bundled soil note fallback labeled as an offline note.
  - Past `MarketPrice` records return `CACHED_DATED_OBSERVATION` with explicit observation date rather than claiming today's live price.
  - Open-Meteo timeouts return `WEATHER_PROVIDER_UNAVAILABLE` without fabricating weather values.
