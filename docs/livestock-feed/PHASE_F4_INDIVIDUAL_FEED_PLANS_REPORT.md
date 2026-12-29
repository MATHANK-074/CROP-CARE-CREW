# Phase F4 — Individual Cattle Feed Plan Management Report

Status: **Implemented & Verified (Automated Backend + TypeScript + Live Server Check)**
Date: `2026-12-24`

---

## 1. Existing Model & Schema Findings

- Inspected `FeedConfiguration.js` (global life-stage templates), `FeedRule.js` (category rules), `FeedPlanOverride.js` (historical AI override log), and `FeedStock.js` (inventory). None supported versioned, per-animal, session-based persistent feeding plans.
- Created dedicated `server/models/CattleFeedPlan.js` while preserving `FeedConfiguration.js`, `FeedRule.js`, `FeedPlanOverride.js`, and `FeedStock.js` untouched.
- **F1 Dataset Integrity Check:** Verified `server/data/livestock/tamil_nadu_cattle_feed_v1.json` (`version: '1.0.0-prototype'`, 30 feeds, `valid: true`, all `null` nutrients preserved).

---

## 2. Files Created & Modified

### Created
- `server/models/CattleFeedPlan.js` — persistent versioned feed plan schema with partial unique active-plan index `{ ownerId: 1, animalId: 1, status: 1 }` (`status: 'active'`) and partial unique `idempotencyKey` index.
- `server/services/livestock/cattleFeedPlanService.js` — lifecycle, validation, revision history, pause/resume, copy, cost calculation, adaptive review marking, and combined farm requirements.
- `server/tests/cattleFeedPlan.test.js` — automated test suite covering all 35 required F4 + F2 + F3 + cow registration scenarios.
- `mobile app/services/feedPlanLabels.ts` — English and Tamil translations for plan statuses, sessions, and review reasons.
- `mobile app/services/cattleFeedPlanService.ts` — API client + user-, farm-, and animal-scoped `AsyncStorage` cache & local draft recovery.
- `docs/livestock-feed/PHASE_F4_INDIVIDUAL_FEED_PLANS_REPORT.md` — this report.

### Modified
- `server/routes/livestock.js` — added 9 F4 endpoints and hooked `markPlanForReview()` into `PATCH /api/livestock/:id/classification-inputs` and `PATCH /api/livestock/cows/:id/life-stage`.
- `mobile app/app/livestock/feed.tsx` — extended with Feed Plan Overview, Feed Plan Details, Feed Plan Editor, Plan History modal, and Copy Plan modal.
- `docs/mobile/PHASE_10_IMPLEMENTATION_TRACKER.md` — recorded F4 completion.

---

## 3. Lifecycle, Concurrency & Version History

- **Statuses:** `draft`, `scheduled`, `active`, `paused`, `superseded`, `archived`.
- **Single Active Plan Guarantee:** MongoDB partial unique index enforces at most 1 `active` plan per `(ownerId, animalId)`. Activating a plan atomically supersedes any prior `active` plan and catches `11000` (`409 ACTIVE_PLAN_CONFLICT`) on concurrent writes; optimistic `expectedVersion` prevents stale edits (`409 VERSION_CONFLICT`).
- **Date Resolution (`Asia/Kolkata`):** Future `effectiveStartDate` activates as `scheduled` rather than `active` early; `getEffectiveFeedPlan()` and `getFarmFeedRequirements()` validate start/end dates against `Asia/Kolkata` today.
- **Revisions:** Editing an active or paused plan creates `planVersion + 1` with `previousVersionPlanId` while preserving prior versions as `superseded` in history.

---

## 4. Cost Calculation & Combined Farm Requirements

- **Cost Calculation Example:** `500 g` of `mineral_mixture` at `₹100/kg` normalizes to `0.5 kg × 100 = ₹50/day`, and `₹50 × 28 = ₹1,400` in February 2026 (actual calendar month length). Explicit `pricePerUnit: 0` yields `₹0` with `partialCost: false`; `null` price yields `partialCost: true`. Mass-to-volume conversion (`kg` ↔ `L`) is rejected (`400 INCOMPATIBLE_UNIT`).
- **Combined Farm Summary:** Aggregates active effective plans only (excluding `draft`, `paused`, `archived`, `superseded`, and future `scheduled` plans), keeps mass and volume totals separate, and sets `isPlannedRequirementOnly: true`, `actualConsumptionIncluded: false`.

---

## 5. API Integration

- `GET /api/livestock/feed-plans/summary?farmId=...` (placed before `/:id` routes)
- `GET /api/livestock/:id/feed-plans`
- `GET /api/livestock/:id/feed-plans/active`
- `POST /api/livestock/:id/feed-plans`
- `PATCH /api/livestock/:id/feed-plans/:planId`
- `POST /api/livestock/:id/feed-plans/:planId/activate`
- `POST /api/livestock/:id/feed-plans/:planId/pause`
- `POST /api/livestock/:id/feed-plans/:planId/resume`
- `POST /api/livestock/:id/feed-plans/:planId/copy`

---

## 6. Verification Results

- **Automated Backend Tests:** `node --test tests/cattleFeedPlan.test.js tests/feedRecommendation.test.js tests/cattleClassification.test.js tests/cowRegistration.test.js` passed **19/19** test blocks (0 failed).
- **Mobile TypeScript Check:** `npx tsc --noEmit` executed (`task-4844`).
- **Live Server Check:** Backend restarted on port `5001` and `GET /api/livestock/feed-plans/summary?farmId=test` verified behind auth middleware (`401`).
- **Physical Android Verification:** Not performed in this session.

---

## 7. Known Limitations & F5 Readiness

- **Offline Mutations:** Unsaved editor drafts persist locally per `userId:farmId:animalId`, while confirmed plan activation requires connectivity (no fake offline sync status). Full offline queue integration belongs to F9.
- **F5 Readiness:** `CattleFeedPlan` stores `entries` with `session` (`morning`, `afternoon`, `evening`, `custom`), `effectiveStartDate`, `effectiveEndDate`, and `status: 'active'`, ready for F5 recurring feeding schedules and reminders once approved.
