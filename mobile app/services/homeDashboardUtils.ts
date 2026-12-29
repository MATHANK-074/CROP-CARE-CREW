import type { FarmTaskItem } from './farmModulesService';

export interface HomeTaskPartitions {
  todayPending: FarmTaskItem[];
  todayCompleted: FarmTaskItem[];
  todayTotal: number;
  todayProgressPercent: number;
  allTodayComplete: boolean;
  overdueTasks: FarmTaskItem[];
  upcomingTasks: FarmTaskItem[];
}

function isUnfinishedStatus(status: FarmTaskItem['status']): boolean {
  return status === 'pending' || status === 'postponed' || status === 'in_progress';
}

export function getLocalDayBounds(now: Date = new Date()): {
  startOfToday: number;
  startOfTomorrow: number;
} {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  ).getTime();
  return { startOfToday, startOfTomorrow };
}

/**
 * Partitions farm tasks strictly by the farmer's local calendar date.
 * - Never mixes overdue or future tasks into Today's Work totals.
 * - Never includes completed or future tasks in Overdue count.
 */
export function partitionHomeTasks(
  tasks: FarmTaskItem[],
  now: Date = new Date()
): HomeTaskPartitions {
  const { startOfToday, startOfTomorrow } = getLocalDayBounds(now);

  const todayPending: FarmTaskItem[] = [];
  const todayCompleted: FarmTaskItem[] = [];
  const overdueTasks: FarmTaskItem[] = [];
  const upcomingTasks: FarmTaskItem[] = [];

  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (task.isWindowClosed) continue;

    const parsedMs = task.dueDate ? Date.parse(task.dueDate) : NaN;
    const hasValidDate = Number.isFinite(parsedMs);

    const isOverdueByDate = hasValidDate && parsedMs < startOfToday;
    const isFutureByDate = hasValidDate && parsedMs >= startOfTomorrow;
    const isTodayByDate = hasValidDate && parsedMs >= startOfToday && parsedMs < startOfTomorrow;

    if (task.status === 'done') {
      if (isTodayByDate && !task.isPreviousPending) {
        todayCompleted.push(task);
      }
      continue;
    }

    if (!isUnfinishedStatus(task.status)) continue;

    if (task.isPreviousPending || isOverdueByDate) {
      overdueTasks.push(task);
    } else if (isFutureByDate) {
      upcomingTasks.push(task);
    } else {
      // Due today (or no explicit dueDate -> treated as today's active item)
      todayPending.push(task);
    }
  }

  upcomingTasks.sort((a, b) => {
    const ta = a.dueDate ? Date.parse(a.dueDate) : Number.MAX_SAFE_INTEGER;
    const tb = b.dueDate ? Date.parse(b.dueDate) : Number.MAX_SAFE_INTEGER;
    return ta - tb;
  });

  const todayTotal = todayPending.length + todayCompleted.length;
  const todayProgressPercent =
    todayTotal === 0 ? 0 : Math.round((todayCompleted.length / todayTotal) * 100);
  const allTodayComplete = todayTotal > 0 && todayPending.length === 0;

  return {
    todayPending,
    todayCompleted,
    todayTotal,
    todayProgressPercent,
    allTodayComplete,
    overdueTasks,
    upcomingTasks,
  };
}

export function formatCropAgeLabel(plantingDate?: string, isTamil?: boolean): string | null {
  if (!plantingDate) return null;
  const parsed = Date.parse(plantingDate);
  if (!Number.isFinite(parsed)) return null;
  const days = Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
  return isTamil ? `நாள் ${days}` : `Day ${days}`;
}
