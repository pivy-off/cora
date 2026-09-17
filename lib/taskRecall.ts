import type { BriefingTaskSummary, TaskRecord } from "./types";
import {
  getHighPriorityTasks,
  getOpenTasks,
  getRecentTasks,
  getUpcomingTasks,
} from "./taskMemory";

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function openTasks(tasks?: TaskRecord[]): TaskRecord[] {
  const list = tasks ?? getOpenTasks();
  return list.filter((t) => t.status === "open");
}

function isDueToday(task: TaskRecord, referenceDate: Date): boolean {
  if (!task.dueAt) return false;
  const due = new Date(task.dueAt).getTime();
  return (
    due >= startOfDay(referenceDate).getTime() &&
    due <= endOfDay(referenceDate).getTime()
  );
}

export function getOverdueTasks(
  referenceDate: Date = new Date(),
  tasks?: TaskRecord[]
): TaskRecord[] {
  const start = startOfDay(referenceDate).getTime();
  return openTasks(tasks)
    .filter((t) => t.dueAt && new Date(t.dueAt).getTime() < start)
    .sort(
      (a, b) =>
        new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()
    );
}

export function getTodaysFocus(
  referenceDate: Date = new Date(),
  tasks?: TaskRecord[]
): TaskRecord[] {
  const open = openTasks(tasks);
  const dueToday = open.filter((t) => isDueToday(t, referenceDate));
  const highPriority = open.filter(
    (t) =>
      t.priority === "high" && !dueToday.some((d) => d.id === t.id)
  );

  const combined = [...dueToday, ...highPriority];
  const seen = new Set<string>();
  return combined.filter((t) => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}

export function getUpcomingReminders(
  daysAhead = 7,
  referenceDate: Date = new Date(),
  tasks?: TaskRecord[]
): TaskRecord[] {
  const start = startOfDay(referenceDate).getTime();
  const end = endOfDay(
    new Date(referenceDate.getTime() + daysAhead * 24 * 60 * 60 * 1000)
  ).getTime();

  return openTasks(tasks)
    .filter((t) => {
      const anchor = t.reminderAt ?? t.dueAt;
      if (!anchor) return false;
      const ts = new Date(anchor).getTime();
      return ts >= start && ts <= end;
    })
    .sort((a, b) => {
      const aTs = new Date(a.reminderAt ?? a.dueAt!).getTime();
      const bTs = new Date(b.reminderAt ?? b.dueAt!).getTime();
      return aTs - bTs;
    });
}

/** Re-export with recall-oriented naming */
export { getUpcomingTasks, getRecentTasks, getHighPriorityTasks };

/**
 * Foundation for daily briefing integration.
 * Pass `tasks` from the active TaskRepository so demo (local) and
 * authenticated (cloud) users never silently mix stores.
 */
export function generateBriefingTaskSummary(
  referenceDate: Date = new Date(),
  tasks?: TaskRecord[]
): BriefingTaskSummary {
  return {
    todaysPriorities: getTodaysFocus(referenceDate, tasks),
    overdue: getOverdueTasks(referenceDate, tasks),
    upcomingReminders: getUpcomingReminders(7, referenceDate, tasks),
  };
}

export function formatBriefingTaskSummary(
  summary: BriefingTaskSummary
): string[] {
  const lines: string[] = [];

  if (summary.overdue.length > 0) {
    lines.push(
      `Overdue: ${summary.overdue.map((t) => t.title).join(", ")}`
    );
  }

  if (summary.todaysPriorities.length > 0) {
    lines.push(
      `Today: ${summary.todaysPriorities.map((t) => t.title).join(", ")}`
    );
  }

  if (summary.upcomingReminders.length > 0) {
    lines.push(
      `Coming up: ${summary.upcomingReminders
        .slice(0, 5)
        .map((t) => t.title)
        .join(", ")}`
    );
  }

  return lines;
}
