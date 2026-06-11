import type { ToneMemory, ToneMemoryStoreV1 } from "./types";
import { clampConfidence, computeToneConfidence } from "./confidence";

export const TONE_MEMORY_STORAGE_KEY = "cora_tone_memory";
export const TONE_MEMORY_MAX_RECIPIENT_ENTRIES = 500;

const STORE_VERSION = 1 as const;

function nowIso(): string {
  return new Date().toISOString();
}

function migratePreference(raw: unknown): ToneMemory | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  const scope = r.scope as ToneMemory["scope"];
  if (scope !== "global" && scope !== "recipient" && scope !== "relationship") {
    return null;
  }

  const usageCount = typeof r.usageCount === "number" ? r.usageCount : 0;
  const confirmedByUser = Boolean(r.confirmedByUser);
  const createdAt = String(r.createdAt ?? r.lastUsedAt ?? nowIso());
  const updatedAt = String(r.updatedAt ?? r.lastUsedAt ?? createdAt);

  let confidence: number;
  if (typeof r.confidence === "number") {
    confidence = clampConfidence(r.confidence);
  } else {
    confidence = computeToneConfidence({ confirmedByUser, usageCount });
  }

  return {
    id: String(r.id ?? `tm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    scope,
    target: typeof r.target === "string" ? r.target : undefined,
    tone: isToneType(r.tone) ? r.tone : undefined,
    emailLength: isEmailLength(r.emailLength) ? r.emailLength : undefined,
    greeting: typeof r.greeting === "string" ? r.greeting : undefined,
    signoff: typeof r.signoff === "string" ? r.signoff : undefined,
    confidence,
    usageCount,
    confirmedByUser: confirmedByUser || undefined,
    lastUsedAt: typeof r.lastUsedAt === "string" ? r.lastUsedAt : undefined,
    createdAt,
    updatedAt,
  };
}

function isToneType(value: unknown): value is ToneMemory["tone"] {
  return (
    value === "professional" ||
    value === "friendly" ||
    value === "casual" ||
    value === "formal" ||
    value === "warm" ||
    value === "concise"
  );
}

function isEmailLength(value: unknown): value is ToneMemory["emailLength"] {
  return value === "short" || value === "medium" || value === "long";
}

function emptyStore(): ToneMemoryStoreV1 {
  return { version: STORE_VERSION, preferences: [] };
}

export function loadToneMemoryStore(): ToneMemoryStoreV1 {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(TONE_MEMORY_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ToneMemoryStoreV1>;
    if (!Array.isArray(parsed.preferences)) return emptyStore();

    return {
      version: STORE_VERSION,
      preferences: parsed.preferences
        .map((p) => migratePreference(p))
        .filter((p): p is ToneMemory => p !== null),
    };
  } catch {
    return emptyStore();
  }
}

export function persistToneMemoryStore(store: ToneMemoryStoreV1): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    TONE_MEMORY_STORAGE_KEY,
    JSON.stringify({ ...store, version: STORE_VERSION })
  );
}

export function loadAllTonePreferences(): ToneMemory[] {
  return loadToneMemoryStore().preferences;
}
