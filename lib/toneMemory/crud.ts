import type {
  SaveTonePreferenceInput,
  ToneMemory,
  ToneScope,
  UpdateTonePreferenceInput,
} from "./types";
import {
  baseConfidenceForPreference,
  computeToneConfidence,
  updateToneConfidence,
} from "./confidence";
import {
  TONE_MEMORY_MAX_RECIPIENT_ENTRIES,
  loadToneMemoryStore,
  persistToneMemoryStore,
} from "./storage";
import {
  generateToneId,
  normalizeEmailTarget,
  normalizeRelationshipTarget,
} from "./normalize";

function nowIso(): string {
  return new Date().toISOString();
}

function findByScopeTarget(
  scope: ToneScope,
  target?: string
): ToneMemory | undefined {
  const store = loadToneMemoryStore();
  return store.preferences.find((p) => {
    if (p.scope !== scope) return false;
    if (scope === "global") return !p.target;
    return p.target === target;
  });
}

function upsertPreference(
  scope: ToneScope,
  target: string | undefined,
  input: SaveTonePreferenceInput
): ToneMemory {
  const store = loadToneMemoryStore();
  const ts = nowIso();
  const explicit = input.explicit ?? false;

  const existing = store.preferences.find((p) => {
    if (p.scope !== scope) return false;
    if (scope === "global") return !p.target;
    return p.target === target;
  });

  if (existing) {
    if (input.tone !== undefined) existing.tone = input.tone;
    if (input.emailLength !== undefined) existing.emailLength = input.emailLength;
    if (input.greeting !== undefined) existing.greeting = input.greeting;
    if (input.signoff !== undefined) existing.signoff = input.signoff;
    if (explicit) existing.confirmedByUser = true;
    existing.updatedAt = ts;
    existing.confidence = computeToneConfidence({
      confirmedByUser: existing.confirmedByUser,
      usageCount: existing.usageCount,
      confidence: input.confidence ?? existing.confidence,
    });
    persistToneMemoryStore(store);
    return existing;
  }

  const record: ToneMemory = {
    id: generateToneId(scope),
    scope,
    target,
    tone: input.tone,
    emailLength: input.emailLength,
    greeting: input.greeting,
    signoff: input.signoff,
    confirmedByUser: explicit || undefined,
    usageCount: 0,
    confidence:
      input.confidence ??
      baseConfidenceForPreference(explicit),
    createdAt: ts,
    updatedAt: ts,
  };

  store.preferences = [record, ...store.preferences];

  if (scope === "recipient") {
    const recipientCount = store.preferences.filter(
      (p) => p.scope === "recipient"
    ).length;
    if (recipientCount > TONE_MEMORY_MAX_RECIPIENT_ENTRIES) {
      const recipients = store.preferences.filter((p) => p.scope === "recipient");
      const others = store.preferences.filter((p) => p.scope !== "recipient");
      const trimmed = recipients
        .sort((a, b) => {
          const aTime = a.lastUsedAt ?? a.updatedAt;
          const bTime = b.lastUsedAt ?? b.updatedAt;
          return bTime.localeCompare(aTime);
        })
        .slice(0, TONE_MEMORY_MAX_RECIPIENT_ENTRIES);
      store.preferences = [...others, ...trimmed];
    }
  }

  persistToneMemoryStore(store);
  return record;
}

export function getGlobalTonePreferences(): ToneMemory | null {
  return findByScopeTarget("global") ?? null;
}

export function saveGlobalTonePreferences(
  input: SaveTonePreferenceInput
): ToneMemory {
  return upsertPreference("global", undefined, input);
}

export function getRecipientTonePreferences(
  email: string
): ToneMemory | null {
  const target = normalizeEmailTarget(email);
  if (!target) return null;
  return findByScopeTarget("recipient", target) ?? null;
}

export function saveRecipientTonePreferences(
  email: string,
  input: SaveTonePreferenceInput
): ToneMemory {
  const target = normalizeEmailTarget(email);
  return upsertPreference("recipient", target, input);
}

export function getRelationshipTonePreferences(
  relationship: string
): ToneMemory | null {
  const target = normalizeRelationshipTarget(relationship);
  if (!target) return null;
  return findByScopeTarget("relationship", target) ?? null;
}

export function saveRelationshipTonePreferences(
  relationship: string,
  input: SaveTonePreferenceInput
): ToneMemory {
  const target = normalizeRelationshipTarget(relationship);
  return upsertPreference("relationship", target, input);
}

export function getTonePreferenceById(id: string): ToneMemory | null {
  return loadToneMemoryStore().preferences.find((p) => p.id === id) ?? null;
}

export function updateTonePreference(
  id: string,
  patch: UpdateTonePreferenceInput
): ToneMemory | null {
  const store = loadToneMemoryStore();
  const preference = store.preferences.find((p) => p.id === id);
  if (!preference) return null;

  if (patch.target !== undefined) preference.target = patch.target;
  if (patch.tone !== undefined) preference.tone = patch.tone;
  if (patch.emailLength !== undefined) preference.emailLength = patch.emailLength;
  if (patch.greeting !== undefined) preference.greeting = patch.greeting;
  if (patch.signoff !== undefined) preference.signoff = patch.signoff;
  if (patch.confidence !== undefined) preference.confidence = patch.confidence;
  if (patch.confirmedByUser !== undefined) {
    preference.confirmedByUser = patch.confirmedByUser;
  }
  if (patch.usageCount !== undefined) preference.usageCount = patch.usageCount;
  if (patch.lastUsedAt !== undefined) preference.lastUsedAt = patch.lastUsedAt;

  preference.updatedAt = nowIso();
  preference.confidence = updateToneConfidence(preference);
  persistToneMemoryStore(store);
  return preference;
}

export function updateToneUsage(id: string): ToneMemory | null {
  const store = loadToneMemoryStore();
  const preference = store.preferences.find((p) => p.id === id);
  if (!preference) return null;

  preference.usageCount += 1;
  preference.lastUsedAt = nowIso();
  preference.updatedAt = preference.lastUsedAt;
  preference.confidence = updateToneConfidence(preference);
  persistToneMemoryStore(store);
  return preference;
}

export function deleteTonePreference(id: string): boolean {
  const store = loadToneMemoryStore();
  const before = store.preferences.length;
  store.preferences = store.preferences.filter((p) => p.id !== id);
  if (store.preferences.length === before) return false;
  persistToneMemoryStore(store);
  return true;
}

export function ensureDefaultGlobalPreferences(): ToneMemory {
  const existing = getGlobalTonePreferences();
  if (existing) return existing;
  return saveGlobalTonePreferences({
    tone: "professional",
    emailLength: "medium",
  });
}
