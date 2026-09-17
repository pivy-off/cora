import type {
  CreateTaskInput,
  TaskCategory,
  TaskCaptureResult,
  TaskRecord,
  TaskSource,
} from "./types";
import { titlesMatch } from "./taskMemory";
import type { TaskRepository } from "@/services/tasks/TaskRepository";
import { LocalTaskRepository } from "@/services/tasks/LocalTaskRepository";
import { TaskPersistenceError } from "@/services/tasks/errors";

/** Deterministic keyword → category rules (no LLM) */
export const CATEGORY_RULES: Readonly<
  Record<Exclude<TaskCategory, "other">, readonly string[]>
> = {
  research: [
    "vanderbilt",
    "jedi",
    "lab",
    "notebook",
    "research",
    "thesis",
    "experiment",
    "paper",
    "publication",
  ],
  career: [
    "internship",
    "recruiter",
    "application",
    "interview",
    "resume",
    "linkedin",
    "job",
    "offer",
    "google step",
    "step program",
    "career",
  ],
  cora: [
    "cora",
    "ai assistant",
    "assistant",
    "feature",
    "bug",
    "sprint",
    "workflow",
  ],
  school: [
    "class",
    "homework",
    "exam",
    "professor",
    "midterm",
    "final",
    "assignment",
    "course",
    "lecture",
    "study",
  ],
  relationship: [
    "call",
    "text",
    "birthday",
    "family",
    "friend",
    "mom",
    "dad",
    "skyla",
    "rachel",
  ],
  health: [
    "doctor",
    "dentist",
    "workout",
    "gym",
    "therapy",
    "medication",
    "health",
    "appointment",
  ],
  personal: [
    "personal",
    "errand",
    "groceries",
    "clean",
    "laundry",
    "pack",
  ],
  finance: [
    "pay",
    "bill",
    "tax",
    "bank",
    "budget",
    "invoice",
    "rent",
    "finance",
  ],
};

export function categorizeTask(text: string): TaskCategory {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_RULES) as [
    Exclude<TaskCategory, "other">,
    readonly string[],
  ][]) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return category;
    }
  }
  return "other";
}

export type ParsedTaskTiming = {
  dueAt?: string;
  reminderAt?: string;
  /** Text removed from title after date extraction */
  cleanedText: string;
};

const CAPTURE_PREFIXES = [
  /^remind me to\s+/i,
  /^remind me\s+/i,
  /^don't forget to\s+/i,
  /^do not forget to\s+/i,
  /^i need to\s+/i,
  /^i have to\s+/i,
  /^i should\s+/i,
  /^i must\s+/i,
  /^make sure to\s+/i,
  /^remember to\s+/i,
];

/** Unit-testable date parsing with injectable reference clock */
export function parseTaskTiming(
  text: string,
  referenceDate: Date = new Date()
): ParsedTaskTiming {
  let working = text.trim();
  let dueAt: string | undefined;
  let reminderAt: string | undefined;

  const ref = new Date(referenceDate);
  const tomorrow = new Date(ref);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const nextWeek = new Date(ref);
  nextWeek.setDate(nextWeek.getDate() + 7);

  function atHour(base: Date, hour: number, minute = 0): string {
    const d = new Date(base);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  }

  function stripPattern(pattern: RegExp): void {
    working = working.replace(pattern, " ").replace(/\s+/g, " ").trim();
  }

  if (/\btomorrow morning\b/i.test(working)) {
    dueAt = atHour(tomorrow, 9);
    reminderAt = atHour(tomorrow, 9);
    stripPattern(/\btomorrow morning\b/i);
  } else if (/\btomorrow afternoon\b/i.test(working)) {
    dueAt = atHour(tomorrow, 14);
    reminderAt = atHour(tomorrow, 13);
    stripPattern(/\btomorrow afternoon\b/i);
  } else if (/\btomorrow evening\b|\btomorrow night\b/i.test(working)) {
    dueAt = atHour(tomorrow, 20);
    reminderAt = atHour(tomorrow, 19);
    stripPattern(/\btomorrow evening\b|\btomorrow night\b/i);
  } else if (/\btomorrow\b/i.test(working)) {
    dueAt = atHour(tomorrow, 17);
    reminderAt = atHour(tomorrow, 9);
    stripPattern(/\btomorrow\b/i);
  } else if (/\btonight\b/i.test(working)) {
    dueAt = atHour(ref, 20);
    reminderAt = atHour(ref, 18);
    stripPattern(/\btonight\b/i);
  } else if (/\bthis afternoon\b/i.test(working)) {
    dueAt = atHour(ref, 14);
    reminderAt = atHour(ref, 13);
    stripPattern(/\bthis afternoon\b/i);
  } else if (/\btoday\b/i.test(working)) {
    dueAt = atHour(ref, 17);
    reminderAt = atHour(ref, Math.min(ref.getHours() + 1, 9));
    stripPattern(/\btoday\b/i);
  } else if (/\bnext week\b/i.test(working)) {
    dueAt = atHour(nextWeek, 9);
    reminderAt = atHour(nextWeek, 9);
    stripPattern(/\bnext week\b/i);
  }

  stripPattern(/\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  stripPattern(/\bon\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  stripPattern(/\bat\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/i);
  stripPattern(/\bin\s+\d+\s+(day|days|week|weeks)\b/i);

  return { dueAt, reminderAt, cleanedText: working.trim() };
}

export function extractTaskTitle(rawText: string): string {
  let text = rawText.trim();
  for (const prefix of CAPTURE_PREFIXES) {
    if (prefix.test(text)) {
      text = text.replace(prefix, "").trim();
      break;
    }
  }

  const timing = parseTaskTiming(text);
  text = timing.cleanedText;

  text = text.replace(/[.!?]+$/, "").trim();

  if (!text) return rawText.trim();

  return capitalizeTitle(text);
}

function capitalizeTitle(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function inferTaskPriority(text: string): "low" | "medium" | "high" {
  const lower = text.toLowerCase();
  if (/\b(urgent|asap|important|critical|must)\b/.test(lower)) return "high";
  if (/\b(whenever|sometime|maybe|low priority)\b/.test(lower)) return "low";
  return "medium";
}

export function buildTaskFromText(
  text: string,
  source: TaskSource = "voice",
  referenceDate: Date = new Date()
): CreateTaskInput {
  const title = extractTaskTitle(text);
  const timing = parseTaskTiming(text, referenceDate);
  const category = categorizeTask(text);
  const priority = inferTaskPriority(text);

  return {
    title,
    description: text.trim() !== title ? text.trim() : undefined,
    category,
    priority,
    dueAt: timing.dueAt,
    reminderAt: timing.reminderAt,
    source,
  };
}

export type CaptureTaskOptions = {
  source?: TaskSource;
  referenceDate?: Date;
  repository?: TaskRepository;
};

/** In-flight capture keys to reduce accidental double-create on retries. */
const inflightCaptures = new Set<string>();

function findSimilarOpen(
  tasks: TaskRecord[],
  title: string
): TaskRecord | null {
  return (
    tasks.find((t) => t.status === "open" && titlesMatch(t.title, title)) ??
    null
  );
}

/**
 * Convert a user thought into a stored task record.
 * Parsing stays local; persistence goes through the repository.
 * Speaks only after successful write (caller must await).
 */
export async function captureTaskFromText(
  text: string,
  options?: CaptureTaskOptions
): Promise<TaskCaptureResult | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const source = options?.source ?? "voice";
  const input = buildTaskFromText(
    trimmed,
    source,
    options?.referenceDate
  );

  if (!input.title.trim()) return null;

  const repo = options?.repository ?? new LocalTaskRepository();
  const dedupeKey = `${source}:${input.title.trim().toLowerCase()}`;

  if (inflightCaptures.has(dedupeKey)) {
    throw new TaskPersistenceError(
      "persistence",
      "That task is already being saved."
    );
  }

  inflightCaptures.add(dedupeKey);
  try {
    const existingTasks = await repo.listTasks();
    const existing = findSimilarOpen(existingTasks, input.title);
    if (existing) {
      const touched = await repo.updateTask(existing.id, {
        lastMentionedAt: new Date().toISOString(),
      });
      if (!touched) return null;
      return { task: touched, created: false, matchedExisting: true };
    }

    const task = await repo.createTask(input);
    return { task, created: true };
  } finally {
    inflightCaptures.delete(dedupeKey);
  }
}

export async function learnTaskMention(
  text: string,
  repository?: TaskRepository
): Promise<TaskCaptureResult | null> {
  return captureTaskFromText(text, { source: "assistant", repository });
}
