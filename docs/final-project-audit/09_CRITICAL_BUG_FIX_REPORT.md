# 09 — Critical Bug Fix Report

| Priority | Defect | Root Cause | Fix & Files | Verification |
|---|---|---|---|---|
| **P1** | `TasksScreen` crash (`Cannot read properties of undefined (reading 'filter')`) | `setTasks(tasksRes.data.tasks)` assigned `undefined` when API payload lacked `.tasks` | Guarded with `Array.isArray(...)` in `mobile app/app/tasks.tsx` (lines 174–195) | `fp1_ui_matrix.mjs` (`0` errors on `/tasks`); `npx tsc --noEmit` exit `0` |
| **P1** | `HomeScreen` crash (`tasks is not iterable`) | `partitionHomeTasks(tasks)` iterated unguarded `tasks` | Guarded `Array.isArray(tasks) ? tasks : []` in `mobile app/services/homeDashboardUtils.ts` (line 46) | `fp1_ui_matrix.mjs` (`0` errors on `/home`) |
| **P1** | Wrong-crop retrieval on Tamil locative potato query (`RET_TA04`) | `textPreprocessor.js` matched `உருளைக்கிழங்கு` but not `உருளைக்கிழங்கில்`; `hybridRetriever.js` required `>= 2` matches before strict crop filtering | Updated stem `உருளைக்கிழங்` in `textPreprocessor.js` and `cropFiltered.length >= 1` in `hybridRetriever.js` | `evaluateAi7_1Retrieval.js`: `wrongCropInTop5Count: 0`, `Recall@5: 100%` |
| **P2** | Tamil composer placeholder clipping at `320px` | 3-line wrap in `minHeight: 40` input | Shortened placeholder to `தமிழ் / ஆங்கிலத்தில் கேளுங்கள்...` in `FloatingKrishiAI.tsx` | Visual screenshot + `overflowX: false` at `320px` |
