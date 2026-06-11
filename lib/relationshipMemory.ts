import type {
  LearnRelationshipInput,
  RelationshipImportance,
  RelationshipMemoryStore,
  RelationshipRecord,
  RelationshipType,
  ResolvedRelationship,
  SaveRelationshipInput,
} from "./types";
import { scoreNameMatch } from "./nameMatch";

export const RELATIONSHIP_MEMORY_STORAGE_KEY = "cora_relationship_memory";
export const RELATIONSHIP_MEMORY_MAX_ENTRIES = 500;

export const RELATIONSHIP_TYPE_LABELS: Record<RelationshipType, string> = {
  manager: "Manager",
  advisor: "Advisor",
  professor: "Professor",
  mentor: "Mentor",
  friend: "Friend",
  family: "Family",
  coworker: "Coworker",
  client: "Client",
  recruiter: "Recruiter",
  supervisor: "Supervisor",
  other: "Contact",
};

const STORE_VERSION = 1 as const;
const RECENT_CONTACT_DAYS = 14;
const NAME_MATCH_THRESHOLD = 85;
const NAME_SEARCH_THRESHOLD = 50;

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function generateRelationshipId(): string {
  return `rm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function emptyStore(): RelationshipMemoryStore {
  return { version: STORE_VERSION, relationships: [] };
}

function migrateRecord(raw: unknown): RelationshipRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = String(r.name ?? "").trim();
  if (!name) return null;

  const createdAt = String(r.createdAt ?? r.lastInteractionAt ?? nowIso());
  const updatedAt = String(r.updatedAt ?? r.lastInteractionAt ?? createdAt);

  return {
    id: String(r.id ?? generateRelationshipId()),
    name,
    email: typeof r.email === "string" ? r.email.trim() : undefined,
    relationshipType: isRelationshipType(r.relationshipType)
      ? r.relationshipType
      : "other",
    organization:
      typeof r.organization === "string" ? r.organization.trim() : undefined,
    role: typeof r.role === "string" ? r.role.trim() : undefined,
    notes: typeof r.notes === "string" ? r.notes.trim() : undefined,
    importance: isImportance(r.importance) ? r.importance : "medium",
    interactionCount:
      typeof r.interactionCount === "number" ? r.interactionCount : 0,
    lastInteractionAt:
      typeof r.lastInteractionAt === "string" ? r.lastInteractionAt : undefined,
    createdAt,
    updatedAt,
  };
}

function isRelationshipType(value: unknown): value is RelationshipType {
  return (
    value === "manager" ||
    value === "advisor" ||
    value === "professor" ||
    value === "mentor" ||
    value === "friend" ||
    value === "family" ||
    value === "coworker" ||
    value === "client" ||
    value === "recruiter" ||
    value === "supervisor" ||
    value === "other"
  );
}

function isImportance(value: unknown): value is RelationshipImportance {
  return value === "low" || value === "medium" || value === "high";
}

/** Load the full store — swappable for future sync/backend adapters */
export function loadRelationshipMemoryStore(): RelationshipMemoryStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(RELATIONSHIP_MEMORY_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<RelationshipMemoryStore>;
    if (!Array.isArray(parsed.relationships)) return emptyStore();

    return {
      version: STORE_VERSION,
      relationships: parsed.relationships
        .map((r) => migrateRecord(r))
        .filter((r): r is RelationshipRecord => r !== null),
    };
  } catch {
    return emptyStore();
  }
}

/** Persist the full store — swappable for future sync/backend adapters */
export function persistRelationshipMemoryStore(
  store: RelationshipMemoryStore
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    RELATIONSHIP_MEMORY_STORAGE_KEY,
    JSON.stringify({ ...store, version: STORE_VERSION })
  );
}

/** Return all relationship records */
export function getRelationshipMemory(): RelationshipRecord[] {
  return loadRelationshipMemoryStore().relationships;
}

export function getRelationshipById(id: string): RelationshipRecord | null {
  return getRelationshipMemory().find((r) => r.id === id) ?? null;
}

export function saveRelationshipMemory(
  record: RelationshipRecord
): RelationshipRecord {
  const store = loadRelationshipMemoryStore();
  const idx = store.relationships.findIndex((r) => r.id === record.id);

  if (idx >= 0) {
    store.relationships[idx] = { ...record, updatedAt: nowIso() };
  } else {
    store.relationships = [record, ...store.relationships];
  }

  store.relationships = store.relationships.slice(0, RELATIONSHIP_MEMORY_MAX_ENTRIES);
  persistRelationshipMemoryStore(store);
  return record;
}

export function upsertRelationship(
  input: SaveRelationshipInput
): RelationshipRecord {
  const store = loadRelationshipMemoryStore();
  const ts = nowIso();

  let existing: RelationshipRecord | undefined;
  if (input.email) {
    const key = normalizeEmail(input.email);
    existing = store.relationships.find(
      (r) => r.email && normalizeEmail(r.email) === key
    );
  }
  if (!existing) {
    existing = store.relationships.find(
      (r) => scoreNameMatch(input.name, r.name) >= NAME_MATCH_THRESHOLD
    );
  }

  if (existing) {
    existing.name = input.name.trim() || existing.name;
    if (input.email) existing.email = input.email.trim();
    if (input.relationshipType) existing.relationshipType = input.relationshipType;
    if (input.organization) existing.organization = input.organization.trim();
    if (input.role) existing.role = input.role.trim();
    if (input.notes) existing.notes = input.notes.trim();
    if (input.importance) existing.importance = input.importance;
    existing.updatedAt = ts;
    existing.importance = calculateRelationshipImportance(existing);
    persistRelationshipMemoryStore(store);
    return existing;
  }

  const record: RelationshipRecord = {
    id: generateRelationshipId(),
    name: input.name.trim(),
    email: input.email?.trim(),
    relationshipType: input.relationshipType ?? "other",
    organization: input.organization?.trim(),
    role: input.role?.trim(),
    notes: input.notes?.trim(),
    importance:
      input.importance ??
      calculateRelationshipImportance({
        interactionCount: 0,
        relationshipType: input.relationshipType ?? "other",
      }),
    interactionCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };

  store.relationships = [record, ...store.relationships].slice(
    0,
    RELATIONSHIP_MEMORY_MAX_ENTRIES
  );
  persistRelationshipMemoryStore(store);
  return record;
}

export function findRelationshipByEmail(
  email: string
): RelationshipRecord | null {
  const key = normalizeEmail(email);
  if (!key) return null;
  return (
    getRelationshipMemory().find(
      (r) => r.email && normalizeEmail(r.email) === key
    ) ?? null
  );
}

export function findRelationshipsByName(name: string): RelationshipRecord[] {
  const q = name.trim();
  if (!q) return [];

  return getRelationshipMemory()
    .map((r) => ({
      record: r,
      score: scoreNameMatch(q, r.name),
    }))
    .filter((m) => m.score >= NAME_SEARCH_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .map((m) => m.record);
}

export function findRelationshipByName(
  name: string
): RelationshipRecord | null {
  const matches = findRelationshipsByName(name);
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  const top = matches[0];
  const second = matches[1];
  if (
    scoreNameMatch(name, top.name) >= NAME_MATCH_THRESHOLD &&
    scoreNameMatch(name, second.name) < NAME_MATCH_THRESHOLD
  ) {
    return top;
  }
  return null;
}

export function incrementInteractionCount(
  id: string
): RelationshipRecord | null {
  const store = loadRelationshipMemoryStore();
  const record = store.relationships.find((r) => r.id === id);
  if (!record) return null;

  record.interactionCount += 1;
  record.lastInteractionAt = nowIso();
  record.updatedAt = record.lastInteractionAt;
  record.importance = calculateRelationshipImportance(record);
  persistRelationshipMemoryStore(store);
  return record;
}

export function incrementInteractionCountByEmail(
  email: string
): RelationshipRecord | null {
  const record = findRelationshipByEmail(email);
  if (!record) return null;
  return incrementInteractionCount(record.id);
}

export function getRecentRelationships(limit = 10): RelationshipRecord[] {
  return [...getRelationshipMemory()]
    .filter((r) => r.lastInteractionAt)
    .sort((a, b) =>
      (b.lastInteractionAt ?? "").localeCompare(a.lastInteractionAt ?? "")
    )
    .slice(0, limit);
}

const IMPORTANCE_RANK: Record<RelationshipImportance, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

export function getImportantRelationships(limit = 10): RelationshipRecord[] {
  return [...getRelationshipMemory()]
    .sort((a, b) => {
      const imp = IMPORTANCE_RANK[b.importance] - IMPORTANCE_RANK[a.importance];
      if (imp !== 0) return imp;
      return b.interactionCount - a.interactionCount;
    })
    .slice(0, limit);
}

export function deleteRelationshipMemory(id: string): boolean {
  const store = loadRelationshipMemoryStore();
  const before = store.relationships.length;
  store.relationships = store.relationships.filter((r) => r.id !== id);
  if (store.relationships.length === before) return false;
  persistRelationshipMemoryStore(store);
  return true;
}

export type ImportanceInputs = {
  interactionCount: number;
  lastInteractionAt?: string;
  importance?: RelationshipImportance;
  relationshipType?: RelationshipType;
};

/**
 * Compute effective importance from interaction frequency, recency, and manual assignment.
 * Manual high/medium/low is used as a floor when explicitly set on the record.
 */
export function calculateRelationshipImportance(
  input: ImportanceInputs
): RelationshipImportance {
  let score = 0;

  if (input.interactionCount >= 15) score += 3;
  else if (input.interactionCount >= 8) score += 2;
  else if (input.interactionCount >= 3) score += 1;

  if (input.lastInteractionAt) {
    const daysSince =
      (Date.now() - new Date(input.lastInteractionAt).getTime()) /
      (1000 * 60 * 60 * 24);
    if (daysSince <= 7) score += 2;
    else if (daysSince <= 30) score += 1;
  }

  if (
    input.relationshipType &&
    input.relationshipType !== "other" &&
    input.relationshipType !== "friend"
  ) {
    score += 1;
  }

  let computed: RelationshipImportance =
    score >= 4 ? "high" : score >= 2 ? "medium" : "low";

  if (input.importance) {
    if (IMPORTANCE_RANK[input.importance] > IMPORTANCE_RANK[computed]) {
      computed = input.importance;
    }
  }

  return computed;
}

function isRecentContact(record: RelationshipRecord): boolean {
  if (!record.lastInteractionAt) return false;
  const daysSince =
    (Date.now() - new Date(record.lastInteractionAt).getTime()) /
    (1000 * 60 * 60 * 24);
  return daysSince <= RECENT_CONTACT_DAYS;
}

/** Human-readable one-line summary for voice prompts and confirmation cards */
export function generateRelationshipSummary(
  record: RelationshipRecord
): string {
  if (record.role && record.organization) {
    return `${record.role} at ${record.organization}`;
  }
  if (record.role) return record.role;
  if (record.organization && record.relationshipType !== "other") {
    return `${RELATIONSHIP_TYPE_LABELS[record.relationshipType]} at ${record.organization}`;
  }
  if (record.relationshipType !== "other") {
    return RELATIONSHIP_TYPE_LABELS[record.relationshipType];
  }
  if (isRecentContact(record)) return "Recent Contact";
  return "Contact";
}

/**
 * Store relationship metadata learned from user statements or future extraction.
 * Matches by email first, then name; merges non-empty fields.
 */
export function learnRelationship(input: LearnRelationshipInput): RelationshipRecord | null {
  const name = input.name?.trim();
  const email = input.email?.trim();

  if (!name && !email) return null;

  let existing: RelationshipRecord | null = null;
  if (email) existing = findRelationshipByEmail(email);
  if (!existing && name) existing = findRelationshipByName(name);

  if (existing) {
    const store = loadRelationshipMemoryStore();
    const record = store.relationships.find((r) => r.id === existing!.id);
    if (!record) return null;

    if (name) record.name = name;
    if (email) record.email = email;
    if (input.relationshipType) record.relationshipType = input.relationshipType;
    if (input.organization) record.organization = input.organization.trim();
    if (input.role) record.role = input.role.trim();
    if (input.notes) {
      record.notes = record.notes
        ? `${record.notes}\n${input.notes.trim()}`
        : input.notes.trim();
    }
    if (input.importance) record.importance = input.importance;
    record.updatedAt = nowIso();
    record.importance = calculateRelationshipImportance(record);
    persistRelationshipMemoryStore(store);
    return record;
  }

  if (!name) return null;

  return upsertRelationship({
    name,
    email,
    relationshipType: input.relationshipType,
    organization: input.organization,
    role: input.role,
    notes: input.notes,
    importance: input.importance,
  });
}

export function toResolvedRelationship(
  record: RelationshipRecord
): ResolvedRelationship {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    relationshipType: record.relationshipType,
    role: record.role,
    organization: record.organization,
    importance: record.importance,
    summary: generateRelationshipSummary(record),
  };
}
