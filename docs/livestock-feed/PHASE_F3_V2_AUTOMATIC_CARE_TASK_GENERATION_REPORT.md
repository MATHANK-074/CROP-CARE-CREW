# Phase F3 V2 — Automatic Cattle Care Task Generation & Lifecycle Management Report

Status: **Implemented & Verified (Awaiting Approval for F4 V2)**
Date: `2026-12-24`

---

## 1. Architecture Decisions

- **Unified Task Infrastructure:** Reused `server/models/Task.js`, `server/services/farmTaskEngine.js`, `server/routes/farmModules.js`, and `mobile app/app/tasks.tsx` + `components/tasks/TaskViews.tsx` instead of building a parallel task management system.
- **No Mandatory Feed Plan:** `reconcileCattleCareTasksForAnimal()` generates automatic low-risk daily care tasks directly from F2 V2 `buildCattleCareProfile()` regardless of whether a `CattleFeedPlan` exists.
- **Strict Clinical & Routine Gating:**
  - `12` low-risk `daily_care_check` templates generate automatically when applicable.
  - `3` `farmer_configured_recurring` templates generate only when enabled in `Livestock.careRoutineConfig`.
  - `6` `event_triggered_review` templates generate review alerts only when triggered (e.g., confirmed pregnancy, weaning, agricultural workload, health review).
  - `4` `veterinary_confirmed_reminder` templates generate only when a documented reminder with `confirmedBy`/`notes` and `scheduledDate` is recorded in `Livestock.veterinaryReminders`.
  - `3` manual templates (`2` low-risk manual + `1` unverified manual) are never auto-generated.

---

## 2. Files Created & Modified

### Created
- `server/services/livestock/cattleCareTaskService.js` — deterministic reconciliation (`reconcileCattleCareTasksForAnimal`, `reconcileCattleCareTasksForFarm`, `buildCattleTaskGenerationKey`, `getLocalDateIso`, `isCattleActive`).
- `server/tests/cattleCareTaskGeneration.test.js` — 17-scenario F3 V2 unit + Express/MongoDB integration test suite.
- `docs/livestock-feed/PHASE_F3_V2_AUTOMATIC_CARE_TASK_GENERATION_REPORT.md` — this report.

### Modified
- `server/models/Task.js` — added additive `taskDomain`, `animalId`, `animalName`, `careTemplateId`, `careCategory`, `session`, `scheduledLocalDate`, `safetyWarning`, `titleTa`, `descriptionTa`, `safetyWarningTa`, and cattle `taskSource` enums.
- `server/models/Livestock.js` — added `isArchived`, `archivedAt`, `careRoutineConfig`, and `veterinaryReminders`.
- `server/services/farmTaskEngine.js` — hooked `reconcileCattleCareTasksForFarm()` into `ensureFarmTasksForFarm()`.
- `server/routes/livestock.js` — hooked task reconciliation into `POST /cows`, `PATCH /cows/:id/life-stage`, and `PATCH /:id/classification-inputs`, and added `POST /care-tasks/reconcile`, `PATCH /:id/care-routines`, and `POST /:id/archive`.
- `mobile app/services/farmModulesService.ts` — extended `FarmTaskItem` with cattle care & bilingual fields.
- `mobile app/components/tasks/TaskViews.tsx` — added `All`, `Crops`, `Cattle Care`, `Feeding` domain filter pills, localized cattle care titles/warnings, and cattle origin labels.
- `docs/mobile/PHASE_10_IMPLEMENTATION_TRACKER.md` — recorded F3 V2 completion.

---

## 3. Duplicate Prevention, Lifecycle & Clinical Safety

- **Atomic Idempotency:** Uses deterministic `generationKey` (`cattle_care:${animalId}:${templateId}:${scheduledLocalDate}:${session || 'any'}`) backed by `Task`'s partial unique index `{ user: 1, farmId: 1, generationKey: 1 }` and `findOneAndUpdate(..., { $setOnInsert }, { upsert: true })` with `11000` race handling.
- **Timezone Boundaries:** `getLocalDateIso(date, farm.timezone || 'Asia/Kolkata')` computes local calendar dates cleanly across UTC/IST boundaries.
- **Lifecycle Cancellation & History Preservation:** Profile updates and `POST /api/livestock/:id/archive` cancel obsolete pending/in-progress/postponed tasks (`PROFILE_UPDATED_OBSOLETE` / `CATTLE_ARCHIVED`) with `taskHistory` audit entries while preserving completed (`done`) tasks untouched.
- **Offline Compatibility:** Reuses `farmModulesService.ts` `AsyncStorage` task cache (`TASKS_CACHE_PREFIX`) and `offlineAwareModuleMutation()` idempotent completion (`confirmTaskActivity`). Veterinary reminders cannot be fabricated offline (enforced server-side via `400 VET_CONFIRMATION_REQUIRED`).

---

## 4. Verification Results

- **Automated Backend & Authenticated API Tests:** `node --test tests/cattleCareTaskGeneration.test.js tests/cattleCareProfile.test.js tests/cattleCareKnowledge.test.js tests/cattleFeedPlan.test.js tests/feedRecommendation.test.js tests/cattleClassification.test.js tests/cowRegistration.test.js` passed **29/29** test blocks (0 failed).
- **Mobile TypeScript Check:** `npx tsc --noEmit` passed (exit code `0`).
- **Physical Android Verification:** Pending (not performed in this session).
