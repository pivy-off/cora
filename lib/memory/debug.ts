import type { MemoryRetrievalResult } from "./types";

export type MemoryDebugSnapshot = {
  query: string;
  timestamp: string;
  retrieval: MemoryRetrievalResult | null;
  savedMemoryId: string | null;
  saveReason: string | null;
};

let lastSnapshot: MemoryDebugSnapshot = {
  query: "",
  timestamp: "",
  retrieval: null,
  savedMemoryId: null,
  saveReason: null,
};

export function setLastMemoryRetrieval(
  retrieval: MemoryRetrievalResult,
  query: string
): void {
  lastSnapshot = {
    ...lastSnapshot,
    query,
    timestamp: new Date().toISOString(),
    retrieval,
  };
  logMemoryDebug(retrieval, query);
}

export function setLastMemorySave(memoryId: string | null, reason: string | null): void {
  lastSnapshot = {
    ...lastSnapshot,
    savedMemoryId: memoryId,
    saveReason: reason,
  };
  if (process.env.NODE_ENV === "development" && memoryId) {
    console.debug("[cora-memory] saved", { memoryId, reason });
  }
}

export function getMemoryDebugSnapshot(): Readonly<MemoryDebugSnapshot> {
  return { ...lastSnapshot };
}

export function logMemoryDebug(
  retrieval: MemoryRetrievalResult,
  query: string
): void {
  if (process.env.NODE_ENV !== "development") return;

  console.debug("[cora-memory] retrieval", {
    query: query.slice(0, 120),
    intentHint: retrieval.intentHint,
    keywords: retrieval.queryKeywords,
    memoryDisabled: retrieval.memoryDisabled,
    count: retrieval.memories.length,
    results: retrieval.memories.map((s) => ({
      id: s.memory.id,
      category: s.memory.category,
      content: s.memory.content.slice(0, 80),
      finalScore: Number(s.finalScore.toFixed(3)),
      semantic: Number(s.semanticSimilarity.toFixed(3)),
      importance: Number(s.importanceScore.toFixed(3)),
      recency: Number(s.recencyScore.toFixed(3)),
      categoryRel: Number(s.categoryRelevance.toFixed(3)),
      reasons: s.reasons,
    })),
  });
}

export function formatDebugPanelText(snapshot: MemoryDebugSnapshot): string {
  const r = snapshot.retrieval;
  if (!r) return "No memory retrieval yet.";

  const lines = [
    `Query: ${snapshot.query || "—"}`,
    `Intent: ${r.intentHint}`,
    `Keywords: ${r.queryKeywords.join(", ") || "—"}`,
    `Disabled: ${r.memoryDisabled}`,
    "",
    "Retrieved:",
  ];

  if (r.memories.length === 0) {
    lines.push("  (none above threshold)");
  } else {
    for (const s of r.memories) {
      lines.push(
        `  [${s.finalScore.toFixed(2)}] ${s.memory.category}: ${s.memory.content.slice(0, 60)}… (${s.reasons.join(", ")})`
      );
    }
  }

  if (snapshot.savedMemoryId) {
    lines.push("", `Last saved: ${snapshot.savedMemoryId} (${snapshot.saveReason})`);
  }

  return lines.join("\n");
}
