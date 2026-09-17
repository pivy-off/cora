import type {
  CreateTaskInput,
  TaskRecord,
  UpdateTaskInput,
} from "@/lib/types";

/**
 * Persistence boundary for tasks.
 * Workflow/parser code must depend on this interface — never on DynamoDB.
 */
export interface TaskRepository {
  listTasks(): Promise<TaskRecord[]>;
  getTaskById(id: string): Promise<TaskRecord | null>;
  createTask(input: CreateTaskInput): Promise<TaskRecord>;
  updateTask(id: string, input: UpdateTaskInput): Promise<TaskRecord | null>;
  deleteTask(id: string): Promise<boolean>;
  completeTask(id: string): Promise<TaskRecord | null>;
  archiveTask(id: string): Promise<TaskRecord | null>;
}
