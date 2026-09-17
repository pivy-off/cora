/**
 * Client-safe task persistence facade.
 * Do not re-export the server DynamoDB repository or AWS config from this
 * barrel — those modules import the AWS SDK and are server-only.
 */
export type { TaskRepository } from "./TaskRepository";
export { LocalTaskRepository } from "./LocalTaskRepository";
export {
  getTaskRepository,
  resolveTaskPersistenceMode,
  ApiTaskRepository,
} from "./clientTaskRepository";
export type { TaskPersistenceMode } from "./clientTaskRepository";
export {
  TaskPersistenceError,
  isTaskPersistenceError,
} from "./errors";
