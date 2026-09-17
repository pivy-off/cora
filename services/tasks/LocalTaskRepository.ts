import type {
  CreateTaskInput,
  TaskRecord,
  UpdateTaskInput,
} from "@/lib/types";
import {
  archiveTask as archiveLocalTask,
  completeTask as completeLocalTask,
  createTask as createLocalTask,
  deleteTask as deleteLocalTask,
  getTaskById as getLocalTaskById,
  getTasks,
  updateTask as updateLocalTask,
} from "@/lib/taskMemory";
import { TaskPersistenceError } from "./errors";
import type { TaskRepository } from "./TaskRepository";

/**
 * Browser-local task store wrapping lib/taskMemory (cora_task_memory).
 * Safe for demo mode and SSR (localStorage helpers no-op / empty on server).
 */
export class LocalTaskRepository implements TaskRepository {
  async listTasks(): Promise<TaskRecord[]> {
    return getTasks();
  }

  async getTaskById(id: string): Promise<TaskRecord | null> {
    return getLocalTaskById(id);
  }

  async createTask(input: CreateTaskInput): Promise<TaskRecord> {
    try {
      return createLocalTask(input);
    } catch (e) {
      throw new TaskPersistenceError(
        "storage_unavailable",
        e instanceof Error
          ? e.message
          : "Could not save task to local storage."
      );
    }
  }

  async updateTask(
    id: string,
    input: UpdateTaskInput
  ): Promise<TaskRecord | null> {
    try {
      return updateLocalTask(id, input);
    } catch (e) {
      throw new TaskPersistenceError(
        "storage_unavailable",
        e instanceof Error
          ? e.message
          : "Could not update task in local storage."
      );
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    try {
      return deleteLocalTask(id);
    } catch (e) {
      throw new TaskPersistenceError(
        "storage_unavailable",
        e instanceof Error
          ? e.message
          : "Could not delete task from local storage."
      );
    }
  }

  async completeTask(id: string): Promise<TaskRecord | null> {
    try {
      return completeLocalTask(id);
    } catch (e) {
      throw new TaskPersistenceError(
        "storage_unavailable",
        e instanceof Error
          ? e.message
          : "Could not complete task in local storage."
      );
    }
  }

  async archiveTask(id: string): Promise<TaskRecord | null> {
    try {
      return archiveLocalTask(id);
    } catch (e) {
      throw new TaskPersistenceError(
        "storage_unavailable",
        e instanceof Error
          ? e.message
          : "Could not archive task in local storage."
      );
    }
  }
}
