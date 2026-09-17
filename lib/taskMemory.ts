import type {
  CreateTaskInput,
  TaskCategory,
  TaskMemoryStore,
  TaskPriority,
  TaskRecord,
  TaskSource,
  TaskStatus,
  UpdateTaskInput,
} from "./types";

export const TASK_MEMORY_STORAGE_KEY = "cora_task_memory";
export const TASK_MEMORY_MAX_ENTRIES = 1000;

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  "school",
  "research",
  "career",
  "relationship",
  "health",
  "personal",
  "finance",
  "cora",
  "other",
] as const;

const STORE_VERSION = 1 as const;

function nowIso(): string {
  return new Date().toISOString();
}

function generateTaskId(): string {
  return `tk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function isTaskCategory(value: unknown): value is TaskCategory {
  return TASK_CATEGORIES.includes(value as TaskCategory);
}

function isTaskStatus(value: unknown): value is TaskStatus {
  return value === "open" || value === "completed" || value === "archived";
}

function isTaskPriority(value: unknown): value is TaskPriority {
  return value === "low" || value === "medium" || value === "high";
}

function isTaskSource(value: unknown): value is TaskSource {
  return value === "voice" || value === "text" || value === "assistant";
}

function migrateTask(raw: unknown): TaskRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const title = String(r.title ?? "").trim();
  if (!title) return null;

  const createdAt = String(r.createdAt ?? nowIso());

  return {
    id: String(r.id ?? generateTaskId()),
    title,
    description:
      typeof r.description === "string" ? r.description.trim() : undefined,
    category: isTaskCategory(r.category) ? r.category : "other",
    status: isTaskStatus(r.status) ? r.status : "open",
    priority: isTaskPriority(r.priority) ? r.priority : "medium",
    createdAt,
    dueAt: typeof r.dueAt === "string" ? r.dueAt : undefined,
    reminderAt: typeof r.reminderAt === "string" ? r.reminderAt : undefined,
    completedAt: typeof r.completedAt === "string" ? r.completedAt : undefined,
    source: isTaskSource(r.source) ? r.source : "assistant",
    lastMentionedAt:
      typeof r.lastMentionedAt === "string" ? r.lastMentionedAt : undefined,
  };
}

function emptyStore(): TaskMemoryStore {
  return { version: STORE_VERSION, tasks: [] };
}

/** Load store — swappable for future sync/backend adapters */
export function loadTaskMemoryStore(): TaskMemoryStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(TASK_MEMORY_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<TaskMemoryStore>;
    if (!Array.isArray(parsed.tasks)) return emptyStore();

    return {
      version: STORE_VERSION,
      tasks: parsed.tasks
        .map((t) => migrateTask(t))
        .filter((t): t is TaskRecord => t !== null),
    };
  } catch {
    return emptyStore();
  }
}

/** Persist store — swappable for future sync/backend adapters */
export function persistTaskMemoryStore(store: TaskMemoryStore): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      TASK_MEMORY_STORAGE_KEY,
      JSON.stringify({ ...store, version: STORE_VERSION })
    );
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "localStorage write failed";
    throw new Error(`Could not save tasks: ${message}`);
  }
}

export function getTasks(): TaskRecord[] {
  return loadTaskMemoryStore().tasks;
}

export function saveTasks(tasks: TaskRecord[]): TaskRecord[] {
  const store: TaskMemoryStore = {
    version: STORE_VERSION,
    tasks: tasks.slice(0, TASK_MEMORY_MAX_ENTRIES),
  };
  persistTaskMemoryStore(store);
  return store.tasks;
}

export function getTaskById(id: string): TaskRecord | null {
  return getTasks().find((t) => t.id === id) ?? null;
}

export function createTask(input: CreateTaskInput): TaskRecord {
  const store = loadTaskMemoryStore();
  const ts = nowIso();

  const task: TaskRecord = {
    id: generateTaskId(),
    title: input.title.trim(),
    description: input.description?.trim(),
    category: input.category ?? "other",
    status: input.status ?? "open",
    priority: input.priority ?? "medium",
    createdAt: ts,
    dueAt: input.dueAt,
    reminderAt: input.reminderAt,
    source: input.source ?? "assistant",
    lastMentionedAt: ts,
  };

  store.tasks = [task, ...store.tasks].slice(0, TASK_MEMORY_MAX_ENTRIES);
  persistTaskMemoryStore(store);
  return task;
}

export function updateTask(id: string, patch: UpdateTaskInput): TaskRecord | null {
  const store = loadTaskMemoryStore();
  const task = store.tasks.find((t) => t.id === id);
  if (!task) return null;

  if (patch.title !== undefined) task.title = patch.title.trim();
  if (patch.description !== undefined) task.description = patch.description?.trim();
  if (patch.category !== undefined) task.category = patch.category;
  if (patch.status !== undefined) task.status = patch.status;
  if (patch.priority !== undefined) task.priority = patch.priority;
  if (patch.dueAt !== undefined) task.dueAt = patch.dueAt;
  if (patch.reminderAt !== undefined) task.reminderAt = patch.reminderAt;
  if (patch.completedAt !== undefined) task.completedAt = patch.completedAt;
  if (patch.source !== undefined) task.source = patch.source;
  if (patch.lastMentionedAt !== undefined) {
    task.lastMentionedAt = patch.lastMentionedAt;
  }

  persistTaskMemoryStore(store);
  return task;
}

export function completeTask(id: string): TaskRecord | null {
  const ts = nowIso();
  return updateTask(id, {
    status: "completed",
    completedAt: ts,
    lastMentionedAt: ts,
  });
}

export function archiveTask(id: string): TaskRecord | null {
  return updateTask(id, { status: "archived", lastMentionedAt: nowIso() });
}

export function deleteTask(id: string): boolean {
  const store = loadTaskMemoryStore();
  const before = store.tasks.length;
  store.tasks = store.tasks.filter((t) => t.id !== id);
  if (store.tasks.length === before) return false;
  persistTaskMemoryStore(store);
  return true;
}

/** Bump relevance when a task is mentioned again */
export function touchTaskMention(id: string): TaskRecord | null {
  return updateTask(id, { lastMentionedAt: nowIso() });
}

export function getOpenTasks(): TaskRecord[] {
  return getTasks().filter((t) => t.status === "open");
}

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

export function getDueTasks(referenceDate: Date = new Date()): TaskRecord[] {
  const end = endOfDay(referenceDate).getTime();
  return getOpenTasks()
    .filter((t) => t.dueAt && new Date(t.dueAt).getTime() <= end)
    .sort(
      (a, b) =>
        new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()
    );
}

export function getUpcomingTasks(
  daysAhead = 7,
  referenceDate: Date = new Date()
): TaskRecord[] {
  const start = startOfDay(referenceDate).getTime();
  const end = endOfDay(
    new Date(referenceDate.getTime() + daysAhead * 24 * 60 * 60 * 1000)
  ).getTime();

  return getOpenTasks()
    .filter((t) => {
      if (!t.dueAt) return false;
      const due = new Date(t.dueAt).getTime();
      return due >= start && due <= end;
    })
    .sort(
      (a, b) =>
        new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()
    );
}

export function normalizeTaskTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ");
}

export function titlesMatch(a: string, b: string): boolean {
  const na = normalizeTaskTitle(a);
  const nb = normalizeTaskTitle(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  return false;
}

export function findSimilarOpenTask(title: string): TaskRecord | null {
  const open = getOpenTasks();
  return open.find((t) => titlesMatch(t.title, title)) ?? null;
}

export function searchTasks(query: string): TaskRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return getTasks();

  return getTasks().filter((t) => {
    const haystack = [t.title, t.description ?? ""].join(" ").toLowerCase();
    return haystack.includes(q);
  });
}

export function getHighPriorityTasks(): TaskRecord[] {
  return getOpenTasks().filter((t) => t.priority === "high");
}

export function getRecentTasks(limit = 10): TaskRecord[] {
  return [...getTasks()]
    .sort((a, b) => {
      const aTime = a.lastMentionedAt ?? a.createdAt;
      const bTime = b.lastMentionedAt ?? b.createdAt;
      return bTime.localeCompare(aTime);
    })
    .slice(0, limit);
}
