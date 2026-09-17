import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocalTaskRepository } from "@/services/tasks/LocalTaskRepository";
import { TASK_MEMORY_STORAGE_KEY } from "@/lib/taskMemory";
import { captureTaskFromText, extractTaskTitle, parseTaskTiming } from "@/lib/taskCapture";
import { handleTaskCaptureIntent } from "@/services/orchestration/intentHandlers";
import type { TaskRepository } from "@/services/tasks/TaskRepository";
import type { CreateTaskInput, TaskRecord, UpdateTaskInput } from "@/lib/types";
import { TaskPersistenceError } from "@/services/tasks/errors";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
  };
}

describe("LocalTaskRepository", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    vi.stubGlobal("localStorage", window.localStorage);
  });

  it("creates, lists, updates, and deletes tasks", async () => {
    const repo = new LocalTaskRepository();
    const created = await repo.createTask({
      title: "Submit Apple application",
      source: "text",
      category: "career",
    });
    expect(created.id).toMatch(/^tk_/);
    expect(created.title).toBe("Submit Apple application");
    expect(created.source).toBe("text");

    const listed = await repo.listTasks();
    expect(listed).toHaveLength(1);

    const updated = await repo.updateTask(created.id, {
      priority: "high",
    });
    expect(updated?.priority).toBe("high");

    const deleted = await repo.deleteTask(created.id);
    expect(deleted).toBe(true);
    expect(await repo.listTasks()).toHaveLength(0);
  });

  it("preserves storage key and survives reload", async () => {
    const repo = new LocalTaskRepository();
    await repo.createTask({ title: "Keep me" });
    const raw = localStorage.getItem(TASK_MEMORY_STORAGE_KEY);
    expect(raw).toContain("Keep me");
    expect(raw).toContain('"version":1');
  });

  it("throws storage_unavailable when localStorage write fails", async () => {
    const failing: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => undefined,
      key: () => null,
    };
    vi.stubGlobal("window", { localStorage: failing });
    vi.stubGlobal("localStorage", failing);

    const repo = new LocalTaskRepository();
    await expect(
      repo.createTask({ title: "Will fail" })
    ).rejects.toMatchObject({
      code: "storage_unavailable",
    });
  });
});

describe("task parsing (unchanged behavior)", () => {
  it("extracts title and tonight timing", () => {
    const ref = new Date("2026-07-29T12:00:00");
    const title = extractTaskTitle(
      "Remind me to submit my Apple application tonight."
    );
    expect(title.toLowerCase()).toContain("submit");
    expect(title.toLowerCase()).toContain("apple");

    const timing = parseTaskTiming(
      "Remind me to submit my Apple application tonight.",
      ref
    );
    expect(timing.dueAt).toBeTruthy();
    expect(new Date(timing.dueAt!).getHours()).toBe(20);
  });
});

describe("captureTaskFromText persistence", () => {
  it("uses text source when provided", async () => {
    const created: TaskRecord[] = [];
    const repo: TaskRepository = {
      listTasks: async () => created,
      getTaskById: async () => null,
      createTask: async (input: CreateTaskInput) => {
        const task: TaskRecord = {
          id: "tk_test",
          title: input.title,
          category: input.category ?? "other",
          status: "open",
          priority: input.priority ?? "medium",
          createdAt: new Date().toISOString(),
          source: input.source ?? "assistant",
          dueAt: input.dueAt,
          reminderAt: input.reminderAt,
          description: input.description,
        };
        created.push(task);
        return task;
      },
      updateTask: async () => null,
      deleteTask: async () => false,
      completeTask: async () => null,
      archiveTask: async () => null,
    };

    const result = await captureTaskFromText(
      "Remind me to email Rachel tomorrow",
      { source: "text", repository: repo }
    );
    expect(result?.created).toBe(true);
    expect(result?.task.source).toBe("text");
  });

  it("dedupes similar open tasks instead of creating again", async () => {
    const existing: TaskRecord = {
      id: "tk_1",
      title: "Submit Apple application",
      category: "career",
      status: "open",
      priority: "medium",
      createdAt: "2026-07-01T00:00:00.000Z",
      source: "voice",
    };
    let updated = false;
    const repo: TaskRepository = {
      listTasks: async () => [existing],
      getTaskById: async () => existing,
      createTask: async () => {
        throw new Error("should not create");
      },
      updateTask: async (_id, patch: UpdateTaskInput) => {
        updated = true;
        return { ...existing, ...patch };
      },
      deleteTask: async () => false,
      completeTask: async () => null,
      archiveTask: async () => null,
    };

    const result = await captureTaskFromText(
      "Remind me to submit Apple application",
      { repository: repo }
    );
    expect(result?.created).toBe(false);
    expect(result?.matchedExisting).toBe(true);
    expect(updated).toBe(true);
  });
});

describe("handleTaskCaptureIntent", () => {
  it("does not speak success when persistence fails", async () => {
    const failingRepo: TaskRepository = {
      listTasks: async () => [],
      getTaskById: async () => null,
      createTask: async () => {
        throw new TaskPersistenceError("persistence", "boom");
      },
      updateTask: async () => null,
      deleteTask: async () => false,
      completeTask: async () => null,
      archiveTask: async () => null,
    };

    const result = await handleTaskCaptureIntent(
      "Remind me to do something impossible",
      { source: "text", repository: failingRepo }
    );
    expect(result.type).toBe("speak");
    if (result.type === "speak") {
      expect(result.message).toBe(
        "I understood the task, but I couldn't save it. Try again in a moment."
      );
      expect(result.message.toLowerCase()).not.toContain("got it");
    }
  });

  it("stores typed tasks with source text via capture path", async () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    vi.stubGlobal("localStorage", window.localStorage);

    const result = await handleTaskCaptureIntent(
      "Remind me to submit my Apple application tonight",
      { source: "text", gmailConnected: false }
    );
    expect(result.type).toBe("speak");
    const raw = localStorage.getItem(TASK_MEMORY_STORAGE_KEY);
    expect(raw).toContain('"source":"text"');
  });

  it("demo mode remains local when gmailConnected is false", async () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    vi.stubGlobal("localStorage", window.localStorage);

    const result = await handleTaskCaptureIntent(
      "Remind me to pack for tomorrow",
      { source: "voice", gmailConnected: false }
    );
    expect(result.type).toBe("speak");
    if (result.type === "speak") {
      expect(result.message.toLowerCase()).not.toContain("couldn't save");
      expect(result.message).toMatch(/got it|still/i);
    }
    const raw = localStorage.getItem(TASK_MEMORY_STORAGE_KEY);
    expect(raw).toContain("Pack");
  });

  it("does not write localStorage when cloud persistence fails", async () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    vi.stubGlobal("localStorage", window.localStorage);

    const failingRepo: TaskRepository = {
      listTasks: async () => {
        throw new TaskPersistenceError("unauthenticated", "Connect Google");
      },
      getTaskById: async () => null,
      createTask: async () => {
        throw new TaskPersistenceError("unauthenticated", "Connect Google");
      },
      updateTask: async () => null,
      deleteTask: async () => false,
      completeTask: async () => null,
      archiveTask: async () => null,
    };

    const result = await handleTaskCaptureIntent(
      "Remind me to submit the form",
      { source: "voice", gmailConnected: true, repository: failingRepo }
    );
    expect(result.type).toBe("speak");
    if (result.type === "speak") {
      expect(result.message).toContain("couldn't save");
      expect(result.message.toLowerCase()).not.toContain("got it");
    }
    expect(localStorage.getItem(TASK_MEMORY_STORAGE_KEY)).toBeNull();
  });
});

describe("repository selection", () => {
  it("uses LocalTaskRepository for local mode and ApiTaskRepository for cloud", async () => {
    const { getTaskRepository, LocalTaskRepository, ApiTaskRepository } =
      await import("@/services/tasks");
    expect(getTaskRepository("local")).toBeInstanceOf(LocalTaskRepository);
    expect(getTaskRepository("cloud")).toBeInstanceOf(ApiTaskRepository);
  });

  it("resolveTaskPersistenceMode follows gmailConnected without merging stores", async () => {
    const { resolveTaskPersistenceMode } = await import("@/services/tasks");
    expect(await resolveTaskPersistenceMode(false)).toBe("local");
    expect(await resolveTaskPersistenceMode(true)).toBe("cloud");
  });
});
