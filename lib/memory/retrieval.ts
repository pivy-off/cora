import type {
  MemoryRankingWeights,
  ScoredMemory,
  UserMemory,
  MemoryRetrievalOptions,
  MemoryRetrievalResult,
} from "./types";
import { DEFAULT_MEMORY_RANKING_WEIGHTS as WEIGHTS } from "./types";
import {
  categoryRelevanceForIntent,
  extractKeywords,
  inferQueryIntent,
  semanticSimilarity,
} from "./keywords";
import { getMemoryStorage } from "./storage";
import { setLastMemoryRetrieval } from "./debug";

export { DEFAULT_MEMORY_RANKING_WEIGHTS } from "./types";

export function computeRecencyScore(
  memory: UserMemory,
  now: Date = new Date()
): number {
  const ref = memory.lastUsedAt ?? memory.updatedAt ?? memory.createdAt;
  const ms = now.getTime() - new Date(ref).getTime();
  const days = ms / 86_400_000;
  return Math.exp(-days / 30);
}

export function scoreMemory(
  memory: UserMemory,
  queryText: string,
  queryKeywords: string[],
  intentHint: string,
  now: Date,
  weights: MemoryRankingWeights = WEIGHTS
): ScoredMemory {
  const semantic = semanticSimilarity(
    queryText,
    memory.content,
    memory.tags
  );
  const importance = Math.max(0, Math.min(1, memory.importanceScore));
  const recency = computeRecencyScore(memory, now);
  const categoryRel = categoryRelevanceForIntent(
    memory.category,
    intentHint,
    queryKeywords
  );

  const finalScore =
    semantic * weights.semanticSimilarity +
    importance * weights.importanceScore +
    recency * weights.recencyScore +
    categoryRel * weights.categoryRelevance;

  const reasons: string[] = [];
  if (semantic >= 0.2) reasons.push(`semantic:${semantic.toFixed(2)}`);
  if (importance >= 0.7) reasons.push("high-importance");
  if (recency >= 0.7) reasons.push("recent");
  if (categoryRel >= 0.75) reasons.push(`category:${memory.category}`);

  return {
    memory,
    finalScore,
    semanticSimilarity: semantic,
    importanceScore: importance,
    recencyScore: recency,
    categoryRelevance: categoryRel,
    reasons,
  };
}

export function getRelevantMemories(
  userId: string,
  currentMessage: string,
  options: MemoryRetrievalOptions = {}
): MemoryRetrievalResult {
  const storage = getMemoryStorage();
  const settings = storage.getSettings(userId);

  const queryKeywords = extractKeywords(currentMessage);
  const intentHint = options.intentHint ?? inferQueryIntent(currentMessage);
  const now = options.now ?? new Date();
  const limit = options.limit ?? 7;
  const minScore = options.minScore ?? 0.22;

  if (!settings.memoryEnabled) {
    const empty: MemoryRetrievalResult = {
      memories: [],
      queryKeywords,
      intentHint,
      memoryDisabled: true,
    };
    setLastMemoryRetrieval(empty, currentMessage);
    return empty;
  }

  const all = storage.loadMemories(userId);
  const scored = all
    .map((m) =>
      scoreMemory(m, currentMessage, queryKeywords, intentHint, now)
    )
    .filter((s) => s.finalScore >= minScore)
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, limit);

  for (const s of scored) {
    storage.updateMemory(userId, s.memory.id, {
      lastUsedAt: now.toISOString(),
    });
  }

  const result: MemoryRetrievalResult = {
    memories: scored,
    queryKeywords,
    intentHint,
    memoryDisabled: false,
  };

  setLastMemoryRetrieval(result, currentMessage);
  return result;
}
