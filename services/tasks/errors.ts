/** Domain errors for task persistence — safe to map to HTTP status codes. */

export type TaskErrorCode =
  | "unauthenticated"
  | "invalid_input"
  | "not_found"
  | "storage_unavailable"
  | "configuration"
  | "persistence";

export class TaskPersistenceError extends Error {
  readonly code: TaskErrorCode;
  readonly status: number;

  constructor(code: TaskErrorCode, message: string, status?: number) {
    super(message);
    this.name = "TaskPersistenceError";
    this.code = code;
    this.status =
      status ??
      (code === "unauthenticated"
        ? 401
        : code === "invalid_input"
          ? 400
          : code === "not_found"
            ? 404
            : code === "configuration"
              ? 503
              : 500);
  }
}

export function isTaskPersistenceError(e: unknown): e is TaskPersistenceError {
  return e instanceof TaskPersistenceError;
}
