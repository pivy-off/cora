import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GoogleSession } from "@/lib/types";

vi.mock("server-only", () => ({}));

describe("deriveTaskUserId", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("prefers google sub", async () => {
    const { deriveTaskUserId } = await import("./userIdentity");
    const session: GoogleSession = {
      accessToken: "a",
      refreshToken: "r",
      expiryDate: Date.now() + 60_000,
      email: "pierre@example.com",
      sub: "108234567890",
    };
    expect(deriveTaskUserId(session)).toBe("google:108234567890");
  });

  it("falls back to normalized email", async () => {
    const { deriveTaskUserId } = await import("./userIdentity");
    const session: GoogleSession = {
      accessToken: "a",
      refreshToken: "r",
      expiryDate: Date.now() + 60_000,
      email: "Pierre@Example.COM",
    };
    expect(deriveTaskUserId(session)).toBe(
      "google-email:pierre@example.com"
    );
  });

  it("rejects sessions without identity", async () => {
    const { deriveTaskUserId } = await import("./userIdentity");
    const session: GoogleSession = {
      accessToken: "a",
      refreshToken: "r",
      expiryDate: Date.now() + 60_000,
    };
    expect(() => deriveTaskUserId(session)).toThrow(/identity/i);
  });
});

describe("DynamoDbTaskRepository command construction", () => {
  it("uses Query not Scan to list tasks", async () => {
    const sends: unknown[] = [];
    const fakeDoc = {
      send: async (command: { constructor: { name: string }; input: unknown }) => {
        sends.push(command);
        if (command.constructor.name === "QueryCommand") {
          return {
            Items: [
              {
                userId: "google:1",
                taskId: "tk_1",
                title: "Test",
                category: "other",
                status: "open",
                priority: "medium",
                createdAt: "2026-07-29T00:00:00.000Z",
                source: "voice",
              },
            ],
          };
        }
        return {};
      },
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.stubEnv("AWS_ACCESS_KEY_ID", "test");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test");

    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository(
      "google:1",
      fakeDoc as never
    );
    const tasks = await repo.listTasks();
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.id).toBe("tk_1");

    const names = sends.map(
      (c) => (c as { constructor: { name: string } }).constructor.name
    );
    expect(names).toContain("QueryCommand");
    expect(names).not.toContain("ScanCommand");
  });

  it("pages Query results instead of scanning", async () => {
    let calls = 0;
    const fakeDoc = {
      send: async (command: { constructor: { name: string } }) => {
        expect(command.constructor.name).toBe("QueryCommand");
        calls += 1;
        if (calls === 1) {
          return {
            Items: [
              {
                userId: "google:1",
                taskId: "tk_1",
                title: "One",
                category: "other",
                status: "open",
                priority: "medium",
                createdAt: "2026-07-29T00:00:00.000Z",
                source: "voice",
              },
            ],
            LastEvaluatedKey: { userId: "google:1", taskId: "tk_1" },
          };
        }
        return {
          Items: [
            {
              userId: "google:1",
              taskId: "tk_2",
              title: "Two",
              category: "other",
              status: "open",
              priority: "medium",
              createdAt: "2026-07-29T00:00:00.000Z",
              source: "voice",
            },
          ],
        };
      },
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.resetModules();
    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository("google:1", fakeDoc as never);
    const tasks = await repo.listTasks();
    expect(tasks.map((t) => t.id)).toEqual(["tk_1", "tk_2"]);
    expect(calls).toBe(2);
  });

  it("does not return another user's item from getTaskById", async () => {
    const fakeDoc = {
      send: async () => ({
        Item: {
          userId: "google:other",
          taskId: "tk_x",
          title: "Not yours",
          category: "other",
          status: "open",
          priority: "medium",
          createdAt: "2026-07-29T00:00:00.000Z",
          source: "voice",
        },
      }),
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.resetModules();
    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository("google:owner", fakeDoc as never);
    expect(await repo.getTaskById("tk_x")).toBeNull();
  });

  it("maps missing table to a configuration error", async () => {
    const fakeDoc = {
      send: async () => {
        const err = new Error("Requested resource not found");
        err.name = "ResourceNotFoundException";
        throw err;
      },
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.resetModules();
    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository("google:1", fakeDoc as never);
    await expect(repo.listTasks()).rejects.toMatchObject({
      code: "configuration",
      status: 503,
    });
  });

  it("uses REMOVE instead of SET null when clearing optional fields", async () => {
    const sent: { UpdateExpression?: string }[] = [];
    const fakeDoc = {
      send: async (command: {
        constructor: { name: string };
        input: {
          UpdateExpression?: string;
          Key?: { userId: string; taskId: string };
        };
      }) => {
        sent.push(command.input);
        if (command.constructor.name === "GetCommand") {
          return {
            Item: {
              userId: "google:owner",
              taskId: "tk_x",
              title: "Owned",
              description: "old",
              category: "other",
              status: "open",
              priority: "medium",
              createdAt: "2026-07-29T00:00:00.000Z",
              source: "voice",
            },
          };
        }
        return {
          Attributes: {
            userId: "google:owner",
            taskId: "tk_x",
            title: "Owned",
            category: "other",
            status: "open",
            priority: "medium",
            createdAt: "2026-07-29T00:00:00.000Z",
            source: "voice",
          },
        };
      },
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.resetModules();
    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository("google:owner", fakeDoc as never);
    await repo.updateTask("tk_x", { description: "" });
    const update = sent.find((s) => s.UpdateExpression);
    expect(update?.UpdateExpression).toMatch(/REMOVE/);
    expect(update?.UpdateExpression).not.toMatch(/:description/);
  });

  it("scopes get/update/delete to constructor userId", async () => {
    const keys: unknown[] = [];
    const fakeDoc = {
      send: async (command: {
        constructor: { name: string };
        input: { Key?: { userId: string; taskId: string } };
      }) => {
        if (command.input.Key) keys.push(command.input.Key);
        if (command.constructor.name === "GetCommand") {
          return {
            Item: {
              userId: "google:owner",
              taskId: "tk_x",
              title: "Owned",
              category: "other",
              status: "open",
              priority: "medium",
              createdAt: "2026-07-29T00:00:00.000Z",
              source: "voice",
            },
          };
        }
        if (command.constructor.name === "UpdateCommand") {
          return {
            Attributes: {
              userId: "google:owner",
              taskId: "tk_x",
              title: "Owned",
              category: "other",
              status: "completed",
              priority: "medium",
              createdAt: "2026-07-29T00:00:00.000Z",
              source: "voice",
              completedAt: "2026-07-29T01:00:00.000Z",
            },
          };
        }
        return {};
      },
    };

    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");

    const { DynamoDbTaskRepository } = await import("./DynamoDbTaskRepository");
    const repo = new DynamoDbTaskRepository(
      "google:owner",
      fakeDoc as never
    );
    await repo.getTaskById("tk_x");
    await repo.completeTask("tk_x");
    await repo.deleteTask("tk_x");

    for (const key of keys) {
      expect(key).toEqual({ userId: "google:owner", taskId: "tk_x" });
    }
  });
});

describe("dynamoConfig", () => {
  it("throws clear configuration error when env missing", async () => {
    vi.stubEnv("AWS_REGION", "");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "");
    vi.stubEnv("AWS_ACCESS_KEY_ID", "");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "");
    vi.resetModules();
    const { getDynamoTaskConfig } = await import("./dynamoConfig");
    expect(() => getDynamoTaskConfig()).toThrow(/Missing/i);
  });

  it("does not require access keys when region and table are set", async () => {
    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.stubEnv("AWS_ACCESS_KEY_ID", "");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "");
    vi.resetModules();
    const { getDynamoTaskConfig } = await import("./dynamoConfig");
    expect(getDynamoTaskConfig()).toEqual({
      region: "us-east-1",
      tableName: "cora-tasks",
    });
  });

  it("requires both access keys if either is set", async () => {
    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.stubEnv("CORA_TASKS_TABLE_NAME", "cora-tasks");
    vi.stubEnv("AWS_ACCESS_KEY_ID", "AKIATEST");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "");
    vi.resetModules();
    const { getDynamoTaskConfig } = await import("./dynamoConfig");
    expect(() => getDynamoTaskConfig()).toThrow(/AWS_SECRET_ACCESS_KEY/);
  });
});
