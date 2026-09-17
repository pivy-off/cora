import { NextResponse } from "next/server";
import type { UpdateTaskInput } from "@/lib/types";
import { DynamoDbTaskRepository } from "@/services/tasks/DynamoDbTaskRepository";
import {
  isTaskPersistenceError,
  TaskPersistenceError,
} from "@/services/tasks/errors";
import { requireTaskUserId } from "@/services/tasks/userIdentity";

type RouteContext = { params: Promise<{ id: string }> };

function errorResponse(e: unknown) {
  if (isTaskPersistenceError(e)) {
    return NextResponse.json(
      { error: e.message, code: e.code },
      { status: e.status }
    );
  }
  console.error("[api/tasks/[id]]", e);
  return NextResponse.json(
    { error: "Failed to process task." },
    { status: 500 }
  );
}

async function getRepo() {
  const userId = await requireTaskUserId();
  return new DynamoDbTaskRepository(userId);
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id?.trim()) {
      throw new TaskPersistenceError("invalid_input", "Task id is required.");
    }

    const body = (await request.json()) as UpdateTaskInput & {
      userId?: unknown;
      id?: unknown;
    };

    if ("userId" in body && body.userId !== undefined) {
      throw new TaskPersistenceError(
        "invalid_input",
        "userId cannot be supplied by the client."
      );
    }

    const patch: UpdateTaskInput = {};
    if (typeof body.title === "string") patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description;
    if (body.category !== undefined) patch.category = body.category;
    if (body.status !== undefined) patch.status = body.status;
    if (body.priority !== undefined) patch.priority = body.priority;
    if (body.dueAt !== undefined) patch.dueAt = body.dueAt;
    if (body.reminderAt !== undefined) patch.reminderAt = body.reminderAt;
    if (body.completedAt !== undefined) patch.completedAt = body.completedAt;
    if (body.source !== undefined) patch.source = body.source;
    if (body.lastMentionedAt !== undefined) {
      patch.lastMentionedAt = body.lastMentionedAt;
    }

    const repo = await getRepo();
    const task = await repo.updateTask(id, patch);
    if (!task) {
      throw new TaskPersistenceError("not_found", "Task not found.");
    }
    return NextResponse.json({ task });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id?.trim()) {
      throw new TaskPersistenceError("invalid_input", "Task id is required.");
    }

    const repo = await getRepo();
    const deleted = await repo.deleteTask(id);
    if (!deleted) {
      throw new TaskPersistenceError("not_found", "Task not found.");
    }
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return errorResponse(e);
  }
}
