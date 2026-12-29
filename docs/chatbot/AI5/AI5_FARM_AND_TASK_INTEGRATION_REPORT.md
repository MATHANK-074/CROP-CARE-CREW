# AI5 Farm and Task Integration Report

## 1. Farm Resolution & Ownership (`resolveFarmForUser`)
- Single farm owned by `userId`: automatically resolved (`status: 'OK'`).
- Multiple farms owned by `userId` with no `farmId` provided: returns `MULTIPLE_FARMS_AMBIGUOUS` -> `dataStatus: 'CLARIFICATION_REQUIRED'` with `farmContext.multipleFarms = true` and the list of farm names.
- Requested `farmId` not owned by `userId`: returns `UNAUTHORIZED_FARM` -> `dataStatus: 'UNAUTHORIZED_FARM_ACCESS_DENIED'` with `CROSS_FARM_ACCESS_DENIED` warning.
- No farms registered: returns `NO_FARMS`.

## 2. Supported Read-Only Farm & Task Tools
- `list_user_farms`: Lists non-archived `FarmPlot` records owned by `userId`.
- `list_active_crops`: Queries `CultivationCycle` (`status: { $in: ['active', 'harvesting'] }`) scoped to `farm.farmId` and `userId`.
- `get_farm_tasks`: Summarizes `pendingToday`, `completedToday`, and `overdue` counts from `Task` scoped to `farm.farmId` and `userId` using `Asia/Kolkata` day boundaries.
- `get_notifications`: Returns unread notification count scoped to `userId`.
