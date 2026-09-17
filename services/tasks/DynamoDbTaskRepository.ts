import "server-only";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type {
  CreateTaskInput,
  TaskCategory,
  TaskPriority,
  TaskRecord,
  TaskSource,
  TaskStatus,
  UpdateTaskInput,
} from "@/lib/types";
import { getDynamoTaskConfig } from "./dynamoConfig";
import { TaskPersistenceError } from "./errors";
import type { TaskRepository } from "./TaskRepository";

type DynamoTaskItem = {
  userId: string;
  taskId: string;
  title: string;
  description?: string;
  category: TaskCategory;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: string;
  dueAt?: string;
  reminderAt?: string;
  completedAt?: string;
  source: TaskSource;
  lastMentionedAt?: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function generateTaskId(): string {
  return `tk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function errorName(e: unknown): string {
  return e && typeof e === "object" && "name" in e ? String(e.name) : "";
}

function toTaskRecord(item: DynamoTaskItem): TaskRecord {
  return {
    id: item.taskId,
    title: item.title,
    description: item.description,
    category: item.category,
    status: item.status,
    priority: item.priority,
    createdAt: item.createdAt,
    dueAt: item.dueAt,
    reminderAt: item.reminderAt,
    completedAt: item.completedAt,
    source: item.source,
    lastMentionedAt: item.lastMentionedAt,
  };
}

function belongsToUser(item: DynamoTaskItem, userId: string): boolean {
  return item.userId === userId && Boolean(item.taskId);
}

function createDocClient(): DynamoDBDocumentClient {
  const { region } = getDynamoTaskConfig();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  const client = new DynamoDBClient({
    region,
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  });

  return DynamoDBDocumentClient.from(client, {
    marshallOptions: { removeUndefinedValues: true },
  });
}

/**
 * Server-only DynamoDB task repository.
 * Every operation is scoped to the constructor userId (from verified session).
 * Client-supplied identity is never read here.
 */
export class DynamoDbTaskRepository implements TaskRepository {
  private readonly userId: string;
  private readonly tableName: string;
  private readonly doc: DynamoDBDocumentClient;

  constructor(userId: string, docClient?: DynamoDBDocumentClient) {
    if (!userId.trim()) {
      throw new TaskPersistenceError(
        "unauthenticated",
        "Missing authenticated user for cloud tasks."
      );
    }
    this.userId = userId;
    this.tableName = getDynamoTaskConfig().tableName;
    this.doc = docClient ?? createDocClient();
  }

  async listTasks(): Promise<TaskRecord[]> {
    try {
      const items: DynamoTaskItem[] = [];
      let exclusiveStartKey: Record<string, unknown> | undefined;

      do {
        const result = await this.doc.send(
          new QueryCommand({
            TableName: this.tableName,
            KeyConditionExpression: "userId = :userId",
            ExpressionAttributeValues: { ":userId": this.userId },
            ...(exclusiveStartKey
              ? { ExclusiveStartKey: exclusiveStartKey }
              : {}),
          })
        );
        for (const raw of result.Items ?? []) {
          const item = raw as DynamoTaskItem;
          if (belongsToUser(item, this.userId)) items.push(item);
        }
        exclusiveStartKey = result.LastEvaluatedKey as
          | Record<string, unknown>
          | undefined;
      } while (exclusiveStartKey);

      return items.map(toTaskRecord);
    } catch (e) {
      this.rethrow(e, "Failed to list tasks.");
    }
  }

  async getTaskById(id: string): Promise<TaskRecord | null> {
    try {
      const result = await this.doc.send(
        new GetCommand({
          TableName: this.tableName,
          Key: { userId: this.userId, taskId: id },
        })
      );
      if (!result.Item) return null;
      const item = result.Item as DynamoTaskItem;
      if (!belongsToUser(item, this.userId)) return null;
      return toTaskRecord(item);
    } catch (e) {
      this.rethrow(e, "Failed to load task.");
    }
  }

  async createTask(input: CreateTaskInput): Promise<TaskRecord> {
    const title = input.title?.trim();
    if (!title) {
      throw new TaskPersistenceError(
        "invalid_input",
        "Task title is required."
      );
    }

    const ts = nowIso();
    const taskId = generateTaskId();
    const item: DynamoTaskItem = {
      userId: this.userId,
      taskId,
      title,
      description: input.description?.trim() || undefined,
      category: input.category ?? "other",
      status: input.status ?? "open",
      priority: input.priority ?? "medium",
      createdAt: ts,
      dueAt: input.dueAt,
      reminderAt: input.reminderAt,
      source: input.source ?? "assistant",
      lastMentionedAt: ts,
    };

    try {
      await this.doc.send(
        new PutCommand({
          TableName: this.tableName,
          Item: item,
          ConditionExpression:
            "attribute_not_exists(userId) AND attribute_not_exists(taskId)",
        })
      );
      return toTaskRecord(item);
    } catch (e) {
      this.rethrow(e, "Failed to create task.");
    }
  }

  async updateTask(
    id: string,
    input: UpdateTaskInput
  ): Promise<TaskRecord | null> {
    const existing = await this.getTaskById(id);
    if (!existing) return null;

    const names: Record<string, string> = {};
    const values: Record<string, unknown> = {};
    const setParts: string[] = [];
    const removeParts: string[] = [];

    const setField = (attr: string, value: unknown) => {
      const nameKey = `#${attr}`;
      const valueKey = `:${attr}`;
      names[nameKey] = attr;
      values[valueKey] = value;
      setParts.push(`${nameKey} = ${valueKey}`);
    };

    const removeField = (attr: string) => {
      const nameKey = `#${attr}`;
      names[nameKey] = attr;
      removeParts.push(nameKey);
    };

    const setOrRemove = (attr: string, value: unknown) => {
      if (value === null || value === "") {
        removeField(attr);
      } else {
        setField(attr, value);
      }
    };

    if (input.title !== undefined) setField("title", input.title.trim());
    if (input.description !== undefined) {
      setOrRemove("description", input.description?.trim() || null);
    }
    if (input.category !== undefined) setField("category", input.category);
    if (input.status !== undefined) setField("status", input.status);
    if (input.priority !== undefined) setField("priority", input.priority);
    if (input.dueAt !== undefined) setOrRemove("dueAt", input.dueAt ?? null);
    if (input.reminderAt !== undefined) {
      setOrRemove("reminderAt", input.reminderAt ?? null);
    }
    if (input.completedAt !== undefined) {
      setOrRemove("completedAt", input.completedAt ?? null);
    }
    if (input.source !== undefined) setField("source", input.source);
    if (input.lastMentionedAt !== undefined) {
      setOrRemove("lastMentionedAt", input.lastMentionedAt ?? null);
    }

    if (setParts.length === 0 && removeParts.length === 0) return existing;

    const expressions: string[] = [];
    if (setParts.length > 0) expressions.push(`SET ${setParts.join(", ")}`);
    if (removeParts.length > 0) {
      expressions.push(`REMOVE ${removeParts.join(", ")}`);
    }

    try {
      const result = await this.doc.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { userId: this.userId, taskId: id },
          UpdateExpression: expressions.join(" "),
          ExpressionAttributeNames: names,
          ExpressionAttributeValues:
            Object.keys(values).length > 0 ? values : undefined,
          ConditionExpression:
            "attribute_exists(userId) AND attribute_exists(taskId)",
          ReturnValues: "ALL_NEW",
        })
      );
      if (!result.Attributes) return null;
      const item = result.Attributes as DynamoTaskItem;
      if (!belongsToUser(item, this.userId)) return null;
      return toTaskRecord(item);
    } catch (e) {
      this.rethrow(e, "Failed to update task.");
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    try {
      const existing = await this.getTaskById(id);
      if (!existing) return false;
      await this.doc.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: { userId: this.userId, taskId: id },
          ConditionExpression:
            "attribute_exists(userId) AND attribute_exists(taskId)",
        })
      );
      return true;
    } catch (e) {
      this.rethrow(e, "Failed to delete task.");
    }
  }

  async completeTask(id: string): Promise<TaskRecord | null> {
    const ts = nowIso();
    return this.updateTask(id, {
      status: "completed",
      completedAt: ts,
      lastMentionedAt: ts,
    });
  }

  async archiveTask(id: string): Promise<TaskRecord | null> {
    return this.updateTask(id, {
      status: "archived",
      lastMentionedAt: nowIso(),
    });
  }

  private rethrow(e: unknown, fallback: string): never {
    if (e instanceof TaskPersistenceError) throw e;
    const name = errorName(e);
    if (name === "ConditionalCheckFailedException") {
      throw new TaskPersistenceError("not_found", "Task not found.");
    }
    if (
      name.includes("Credentials") ||
      name.includes("Config") ||
      name === "ResourceNotFoundException" ||
      name === "AccessDeniedException" ||
      name === "UnrecognizedClientException"
    ) {
      throw new TaskPersistenceError(
        "configuration",
        "DynamoDB is not configured correctly. Check AWS_REGION, CORA_TASKS_TABLE_NAME, and credentials."
      );
    }
    throw new TaskPersistenceError("persistence", fallback);
  }
}
