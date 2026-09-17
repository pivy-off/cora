import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GoogleSession, TaskRecord } from "@/lib/types";

vi.mock("server-only", () => ({}));

const mockGetGoogleSession = vi.fn();

vi.mock("@/services/google/session", () => ({
  getGoogleSession: () => mockGetGoogleSession(),
}));

vi.mock("@/services/tasks/DynamoDbTaskRepository", () => {
  type Stored = TaskRecord & { owner: string };

  class MockRepo {
    userId: string;
    static lastUserId: string | null = null;
    static items: Stored[] = [];
    static listShouldFailConfig = false;
    static nextId = 1;

    constructor(userId: string) {
      this.userId = userId;
      MockRepo.lastUserId = userId;
    }

    async listTasks() {
      if (MockRepo.listShouldFailConfig) {
        const { TaskPersistenceError } = await import(
          "@/services/tasks/errors"
        );
        throw new TaskPersistenceError(
          "configuration",
          "DynamoDB tasks are not configured. Missing: AWS_REGION."
        );
      }
      return MockRepo.items
        .filter((t) => t.owner === this.userId)
        .map(({ owner: _owner, ...task }) => task);
    }

    async createTask(input: { title: string; source?: string }) {
      const task: Stored = {
        id: `tk_api_${MockRepo.nextId++}`,
        title: input.title,
        category: "other",
        status: "open",
        priority: "medium",
        createdAt: new Date().toISOString(),
        source: (input.source as TaskRecord["source"]) ?? "assistant",
        owner: this.userId,
      };
      MockRepo.items.push(task);
      const { owner: _owner, ...publicTask } = task;
      return publicTask;
    }

    async updateTask(id: string, patch: Partial<TaskRecord>) {
      const task = MockRepo.items.find(
        (t) => t.id === id && t.owner === this.userId
      );
      if (!task) return null;
      Object.assign(task, patch);
      const { owner: _owner, ...publicTask } = task;
      return publicTask;
    }

    async deleteTask(id: string) {
      const before = MockRepo.items.length;
      MockRepo.items = MockRepo.items.filter(
        (t) => !(t.id === id && t.owner === this.userId)
      );
      return MockRepo.items.length < before;
    }

    async getTaskById(id: string) {
      const task = MockRepo.items.find(
        (t) => t.id === id && t.owner === this.userId
      );
      if (!task) return null;
      const { owner: _owner, ...publicTask } = task;
      return publicTask;
    }

    async completeTask(id: string) {
      return this.updateTask(id, {
        status: "completed",
        completedAt: new Date().toISOString(),
      });
    }

    async archiveTask(id: string) {
      return this.updateTask(id, { status: "archived" });
    }
  }
  return { DynamoDbTaskRepository: MockRepo };
});

function session(partial?: Partial<GoogleSession>): GoogleSession {
  return {
    accessToken: "token",
    refreshToken: "refresh",
    expiryDate: Date.now() + 60_000,
    email: "pierre@example.com",
    sub: "sub-123",
    ...partial,
  };
}

type MockRepoStatic = {
  lastUserId: string | null;
  items: unknown[];
  listShouldFailConfig: boolean;
  nextId: number;
};

async function mockRepo(): Promise<MockRepoStatic> {
  const { DynamoDbTaskRepository } = await import(
    "@/services/tasks/DynamoDbTaskRepository"
  );
  return DynamoDbTaskRepository as unknown as MockRepoStatic;
}

describe("/api/tasks routes", () => {
  beforeEach(async () => {
    vi.resetModules();
    mockGetGoogleSession.mockReset();
    const repo = await mockRepo();
    repo.lastUserId = null;
    repo.items = [];
    repo.listShouldFailConfig = false;
    repo.nextId = 1;
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetGoogleSession.mockResolvedValue(null);
    const { GET } = await import("@/app/api/tasks/route");
    const res = await GET(new Request("http://localhost/api/tasks"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it("returns 400 for invalid create input", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const { POST } = await import("@/app/api/tasks/route");
    const res = await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "  " }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("rejects client-supplied userId on create", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const { POST } = await import("@/app/api/tasks/route");
    const res = await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: "Hack",
          userId: "google:someone-else",
        }),
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/userId/i);
  });

  it("creates and lists a task for the authenticated user", async () => {
    mockGetGoogleSession.mockResolvedValue(session({ sub: "sub-123" }));
    const { POST, GET } = await import("@/app/api/tasks/route");
    const repo = await mockRepo();

    const createRes = await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "Cloud task", source: "text" }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.task.title).toBe("Cloud task");
    expect(repo.lastUserId).toBe("google:sub-123");

    const listRes = await GET(new Request("http://localhost/api/tasks"));
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.tasks).toHaveLength(1);
    expect(listed.tasks[0].title).toBe("Cloud task");
  });

  it("rejects userId query parameter on list", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const { GET } = await import("@/app/api/tasks/route");
    const res = await GET(
      new Request("http://localhost/api/tasks?userId=google:someone-else")
    );
    expect(res.status).toBe(400);
  });

  it("prefers google sub and falls back to email identity", async () => {
    mockGetGoogleSession.mockResolvedValue(
      session({ sub: undefined, email: "Pierre@Example.COM" })
    );
    const { POST } = await import("@/app/api/tasks/route");
    const repo = await mockRepo();
    await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "Legacy session task" }),
      })
    );
    expect(repo.lastUserId).toBe("google-email:pierre@example.com");
  });

  it("does not list another user's tasks", async () => {
    mockGetGoogleSession.mockResolvedValue(session({ sub: "user-a" }));
    const { POST, GET } = await import("@/app/api/tasks/route");
    await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "A's task" }),
      })
    );

    mockGetGoogleSession.mockResolvedValue(session({ sub: "user-b" }));
    const listRes = await GET(new Request("http://localhost/api/tasks"));
    const listed = await listRes.json();
    expect(listed.tasks).toEqual([]);
  });

  it("returns 503 when DynamoDB is not configured", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const repo = await mockRepo();
    repo.listShouldFailConfig = true;
    const { GET } = await import("@/app/api/tasks/route");
    const res = await GET(new Request("http://localhost/api/tasks"));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.code).toBe("configuration");
  });

  it("rejects client-supplied userId on update", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const { PATCH } = await import("@/app/api/tasks/[id]/route");
    const res = await PATCH(
      new Request("http://localhost/api/tasks/tk_1", {
        method: "PATCH",
        body: JSON.stringify({ title: "Nope", userId: "google:other" }),
      }),
      { params: Promise.resolve({ id: "tk_1" }) }
    );
    expect(res.status).toBe(400);
  });

  it("returns 404 when updating a missing task", async () => {
    mockGetGoogleSession.mockResolvedValue(session());
    const { PATCH } = await import("@/app/api/tasks/[id]/route");
    const res = await PATCH(
      new Request("http://localhost/api/tasks/missing", {
        method: "PATCH",
        body: JSON.stringify({ title: "Nope" }),
      }),
      { params: Promise.resolve({ id: "missing" }) }
    );
    expect(res.status).toBe(404);
  });

  it("updates and deletes only the authenticated user's task", async () => {
    mockGetGoogleSession.mockResolvedValue(session({ sub: "user-a" }));
    const { POST } = await import("@/app/api/tasks/route");
    const createRes = await POST(
      new Request("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "Keep" }),
      })
    );
    const { task } = (await createRes.json()) as { task: TaskRecord };

    mockGetGoogleSession.mockResolvedValue(session({ sub: "user-b" }));
    const { PATCH, DELETE } = await import("@/app/api/tasks/[id]/route");
    const patchRes = await PATCH(
      new Request(`http://localhost/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: "Stolen" }),
      }),
      { params: Promise.resolve({ id: task.id }) }
    );
    expect(patchRes.status).toBe(404);

    const deleteRes = await DELETE(
      new Request(`http://localhost/api/tasks/${task.id}`),
      { params: Promise.resolve({ id: task.id }) }
    );
    expect(deleteRes.status).toBe(404);

    mockGetGoogleSession.mockResolvedValue(session({ sub: "user-a" }));
    const ownerDelete = await DELETE(
      new Request(`http://localhost/api/tasks/${task.id}`),
      { params: Promise.resolve({ id: task.id }) }
    );
    expect(ownerDelete.status).toBe(204);
  });
});
