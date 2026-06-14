import { describe, it, expect, beforeEach } from "vitest";
import {
  createInMemoryAdapter,
  setMemoryStorageAdapter,
  getMemoryStorage,
} from "@/lib/memory/storage";
import {
  getRelevantMemories,
  writeMemory,
  tryCaptureMemoryFromUtterance,
  disableMemory,
  isMemoryEnabled,
  clearMemories,
  seedTravelDemoMemories,
} from "@/lib/memory";

const USER = "test_user";

describe("getRelevantMemories", () => {
  beforeEach(() => {
    setMemoryStorageAdapter(createInMemoryAdapter());
    clearMemories(USER);
    seedTravelDemoMemories(USER);
  });

  it("retrieves relevant car/travel memories for rental decision", () => {
    const result = getRelevantMemories(USER, "Should I rent this car for my trip?", {
      limit: 7,
    });

    const contents = result.memories.map((m) => m.memory.content.toLowerCase());
    expect(contents.some((c) => c.includes("budget"))).toBe(true);
    expect(contents.some((c) => c.includes("berea") || c.includes("nashville"))).toBe(true);
    expect(contents.some((c) => c.includes("risky"))).toBe(true);
    expect(result.intentHint).toBe("decision");
  });

  it("ignores unrelated chemistry and music memories for car question", () => {
    const result = getRelevantMemories(USER, "Should I rent this car on Turo?", {
      limit: 5,
      minScore: 0.25,
    });

    const contents = result.memories.map((m) => m.memory.content.toLowerCase());
    expect(contents.some((c) => c.includes("chemistry"))).toBe(false);
    expect(contents.some((c) => c.includes("music project"))).toBe(false);
  });

  it("returns empty when memory is disabled", () => {
    disableMemory(USER);
    const result = getRelevantMemories(USER, "Should I rent this car?");
    expect(result.memoryDisabled).toBe(true);
    expect(result.memories).toHaveLength(0);
    expect(isMemoryEnabled(USER)).toBe(false);
  });
});

describe("writeMemory deduplication", () => {
  beforeEach(() => {
    setMemoryStorageAdapter(createInMemoryAdapter());
    clearMemories(USER);
  });

  it("updates similar memory instead of duplicating", () => {
    writeMemory({
      userId: USER,
      content: "User is budget-conscious.",
      category: "constraints",
      source: "user_explicit",
    });
    writeMemory({
      userId: USER,
      content: "User is budget-conscious and prefers low-cost options.",
      category: "constraints",
      source: "user_explicit",
    });

    const all = getMemoryStorage().loadMemories(USER);
    expect(all).toHaveLength(1);
    expect(all[0].content).toContain("low-cost");
  });

  it("supersedes old looking-for memory when booking", () => {
    writeMemory({
      userId: USER,
      content: "User is looking for car rentals for Nashville to Berea.",
      category: "active_projects",
      source: "user_explicit",
      tags: ["car", "rental", "berea", "nashville", "travel"],
    });

    writeMemory({
      userId: USER,
      content: "User booked a Nissan Versa on Turo for Nashville to Berea.",
      category: "recent_events",
      source: "user_explicit",
      tags: ["car", "rental", "turo", "berea", "nashville", "travel"],
    });

    const active = getMemoryStorage().loadMemories(USER);
    expect(active).toHaveLength(1);
    expect(active[0].content).toContain("booked");
  });
});

describe("tryCaptureMemoryFromUtterance", () => {
  beforeEach(() => {
    setMemoryStorageAdapter(createInMemoryAdapter());
    clearMemories(USER);
  });

  it("does not save trivial messages", () => {
    const saved = tryCaptureMemoryFromUtterance(USER, "thanks");
    expect(saved).toBeNull();

    const result = getRelevantMemories(USER, "hi");
    expect(result.memories).toHaveLength(0);
  });

  it("saves explicit long-term facts from teaching", () => {
    const saved = tryCaptureMemoryFromUtterance(
      USER,
      "Remember that I'm budget-conscious and prefer cheap options."
    );
    expect(saved).not.toBeNull();
    expect(saved?.category).toBe("constraints");
  });
});
