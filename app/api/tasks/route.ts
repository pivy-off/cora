import { NextResponse } from "next/server";
import type { CreateTaskInput, TaskRecord } from "@/lib/types";
import { DynamoDbTaskRepository } from "@/services/tasks/DynamoDbTaskRepository";
import {
  isTaskPersistenceError,
  TaskPersistenceError,
} from "@/services/tasks/errors";
import { requireTaskUserId } from "@/services/tasks/userIdentity";

function errorResponse(e: unknown) {
  if (isTaskPersistenceError(e)) {
    return NextResponse.json(
      { error: e.message, code: e.code },
      { status: e.status }
    );
  }
  console.error("[api/tasks]", e);
  return NextResponse.json(
    { error: "Failed to process tasks." },
    { status: 500 }
  );
}

async function getRepo() {
  const userId = await requireTaskUserId();
  return new DynamoDbTaskRepository(userId);
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.has("userId")) {
      throw new TaskPersistenceError(
        "invalid_input",
        "userId cannot be supplied by the client."
      );
    }
    const repo = await getRepo();
    const tasks = await repo.listTasks();
    return NextResponse.json({ tasks });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateTaskInput & {
      userId?: unknown;
    };

    // Never accept client-provided user identity.
    if ("userId" in body && body.userId !== undefined) {
      throw new TaskPersistenceError(
        "invalid_input",
        "userId cannot be supplied by the client."
      );
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      throw new TaskPersistenceError(
        "invalid_input",
        "title is required."
      );
    }

    const input: CreateTaskInput = {
      title,
      description:
        typeof body.description === "string" ? body.description : undefined,
      category: body.category,
      status: body.status,
      priority: body.priority,
      dueAt: typeof body.dueAt === "string" ? body.dueAt : undefined,
      reminderAt:
        typeof body.reminderAt === "string" ? body.reminderAt : undefined,
      source: body.source,
    };

    const repo = await getRepo();
    const task: TaskRecord = await repo.createTask(input);
    return NextResponse.json({ task }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
