import type {
  CreateTaskInput,
  TaskRecord,
  UpdateTaskInput,
} from "@/lib/types";
import { fetchJson, FetchJsonError } from "@/lib/fetchJson";
import { LocalTaskRepository } from "./LocalTaskRepository";
import { TaskPersistenceError } from "./errors";
import type { TaskRepository } from "./TaskRepository";

export type TaskPersistenceMode = "local" | "cloud";

/**
 * Client-safe HTTP repository for authenticated cloud tasks.
 * Never imports the AWS SDK.
 */
export class ApiTaskRepository implements TaskRepository {
  async listTasks(): Promise<TaskRecord[]> {
    try {
      const data = await fetchJson<{ tasks: TaskRecord[] }>("/api/tasks");
      return data.tasks ?? [];
    } catch (e) {
      throw mapFetchError(e);
    }
  }

  async getTaskById(id: string): Promise<TaskRecord | null> {
    const tasks = await this.listTasks();
    return tasks.find((t) => t.id === id) ?? null;
  }

  async createTask(input: CreateTaskInput): Promise<TaskRecord> {
    try {
      const data = await fetchJson<{ task: TaskRecord }>("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      return data.task;
    } catch (e) {
      throw mapFetchError(e);
    }
  }

  async updateTask(
    id: string,
    input: UpdateTaskInput
  ): Promise<TaskRecord | null> {
    try {
      const data = await fetchJson<{ task: TaskRecord }>(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      return data.task;
    } catch (e) {
      if (e instanceof FetchJsonError && e.status === 404) return null;
      throw mapFetchError(e);
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (res.status === 204) return true;
      if (res.status === 404) return false;
      const data = await res.json().catch(() => ({}));
      throw new TaskPersistenceError(
        res.status === 401 ? "unauthenticated" : "persistence",
        (data as { error?: string }).error ?? "Failed to delete task.",
        res.status
      );
    } catch (e) {
      if (e instanceof TaskPersistenceError) throw e;
      throw mapFetchError(e);
    }
  }

  async completeTask(id: string): Promise<TaskRecord | null> {
    return this.updateTask(id, {
      status: "completed",
      completedAt: new Date().toISOString(),
      lastMentionedAt: new Date().toISOString(),
    });
  }

  async archiveTask(id: string): Promise<TaskRecord | null> {
    return this.updateTask(id, {
      status: "archived",
      lastMentionedAt: new Date().toISOString(),
    });
  }
}

function mapFetchError(e: unknown): TaskPersistenceError {
  if (e instanceof TaskPersistenceError) return e;
  if (e instanceof FetchJsonError) {
    const code =
      e.status === 401
        ? "unauthenticated"
        : e.status === 400
          ? "invalid_input"
          : e.status === 404
            ? "not_found"
            : e.status === 503
              ? "configuration"
              : "persistence";
    return new TaskPersistenceError(code, e.message, e.status || undefined);
  }
  return new TaskPersistenceError(
    "persistence",
    e instanceof Error ? e.message : "Task request failed."
  );
}

const localRepo = new LocalTaskRepository();
const apiRepo = new ApiTaskRepository();

/**
 * Resolve the active task repository.
 * Demo / unauthenticated → localStorage.
 * Authenticated Google → /api/tasks (server DynamoDB).
 *
 * Auth is determined by the existing client auth-status signal (gmailConnected),
 * never by reading httpOnly cookies from JS.
 */
export function getTaskRepository(
  mode: TaskPersistenceMode
): TaskRepository {
  return mode === "cloud" ? apiRepo : localRepo;
}

export async function resolveTaskPersistenceMode(
  gmailConnected?: boolean
): Promise<TaskPersistenceMode> {
  if (typeof gmailConnected === "boolean") {
    return gmailConnected ? "cloud" : "local";
  }

  try {
    const status = await fetchJson<{ connected?: boolean }>("/api/auth/status");
    return status.connected ? "cloud" : "local";
  } catch {
    return "local";
  }
}
