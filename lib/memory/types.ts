/** Structured chief-of-staff memory — distinct from workflow interaction memory in lib/interactionMemory.ts */

export type MemoryCategory =
  | "identity"
  | "goals"
  | "active_projects"
  | "constraints"
  | "preferences"
  | "relationships"
  | "recent_events"
  | "decision_patterns";

export type MemorySource =
  | "user_explicit"
  | "memory_teaching"
  | "inferred"
  | "import"
  | "system";

export type UserMemory = {
  id: string;
  userId: string;
  category: MemoryCategory;
  content: string;
  importanceScore: number;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  source: MemorySource;
  tags: string[];
  embeddingId?: string;
  /** When set, this memory is inactive — superseded by another */
  supersededBy?: string;
  active: boolean;
};

export type UserMemorySettings = {
  userId: string;
  memoryEnabled: boolean;
  updatedAt: string;
};

export type MemoryStoreV2 = {
  version: 2;
  memories: UserMemory[];
  settings: UserMemorySettings[];
};

export type ScoredMemory = {
  memory: UserMemory;
  finalScore: number;
  semanticSimilarity: number;
  importanceScore: number;
  recencyScore: number;
  categoryRelevance: number;
  reasons: string[];
};

export type MemoryRetrievalOptions = {
  limit?: number;
  minScore?: number;
  now?: Date;
  intentHint?: string;
};

export type MemoryRetrievalResult = {
  memories: ScoredMemory[];
  queryKeywords: string[];
  intentHint: string;
  memoryDisabled: boolean;
};

export type MemoryRankingWeights = {
  semanticSimilarity: number;
  importanceScore: number;
  recencyScore: number;
  categoryRelevance: number;
};

export const DEFAULT_MEMORY_RANKING_WEIGHTS: MemoryRankingWeights = {
  semanticSimilarity: 0.45,
  importanceScore: 0.25,
  recencyScore: 0.15,
  categoryRelevance: 0.15,
};
