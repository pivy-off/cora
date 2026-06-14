import type { MemoryInteraction, PreferenceMemory, WorkflowAction } from "./types";

const STORAGE_KEY = "cora_memory";
const PREFS_KEY = "cora_preference_memory";
const MAX_INTERACTIONS = 50;

export type MemoryStore = {
  interactions: MemoryInteraction[];
  recipientFrequency: Record<string, number>;
  toneByRecipient: Record<string, string>;
  /** Future: vector embeddings keyed by interaction id */
  embeddings?: Record<string, number[]>;
};

function loadStore(): MemoryStore {
  if (typeof window === "undefined") {
    return { interactions: [], recipientFrequency: {}, toneByRecipient: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    return { ...emptyStore(), ...JSON.parse(raw) };
  } catch {
    return emptyStore();
  }
}

function emptyStore(): MemoryStore {
  return { interactions: [], recipientFrequency: {}, toneByRecipient: {} };
}

function persist(store: MemoryStore): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function buildSemanticText(
  action: WorkflowAction,
  recipientName: string,
  messageSummary: string,
  tone: string,
  subject?: string
): string {
  return [
    `action:${action}`,
    `recipient:${recipientName}`,
    `tone:${tone}`,
    `summary:${messageSummary}`,
    subject ? `subject:${subject}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

/** Record a completed or in-progress workflow interaction */
export function saveInteraction(
  partial: Omit<MemoryInteraction, "id" | "timestamp" | "semanticText"> & {
    id?: string;
    subject?: string;
    body?: string;
    wasConfirmed?: boolean;
  }
): MemoryInteraction {
  const store = loadStore();
  const interaction: MemoryInteraction = {
    id: partial.id ?? `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    semanticText: buildSemanticText(
      partial.action,
      partial.recipientName,
      partial.messageSummary,
      partial.tone,
      partial.subject
    ),
    ...partial,
  };

  store.interactions = [interaction, ...store.interactions].slice(
    0,
    MAX_INTERACTIONS
  );

  const key = partial.recipientName.toLowerCase();
  store.recipientFrequency[key] = (store.recipientFrequency[key] ?? 0) + 1;
  store.toneByRecipient[key] = partial.tone;
  savePreferenceTone(partial.recipientName, partial.tone);

  persist(store);
  return interaction;
}

function loadPreferenceMemory(): PreferenceMemory {
  if (typeof window === "undefined") {
    return { defaultTone: "professional", toneByRecipient: {} };
  }
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { defaultTone: "professional", toneByRecipient: {} };
    return { defaultTone: "professional", toneByRecipient: {}, ...JSON.parse(raw) };
  } catch {
    return { defaultTone: "professional", toneByRecipient: {} };
  }
}

function persistPreferenceMemory(prefs: PreferenceMemory): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export function savePreferenceTone(recipientName: string, tone: string): void {
  const prefs = loadPreferenceMemory();
  prefs.toneByRecipient[recipientName.toLowerCase()] = tone;
  persistPreferenceMemory(prefs);
}

export function getPreferenceMemory(): PreferenceMemory {
  return loadPreferenceMemory();
}

export function saveDefaultTone(tone: string): void {
  const prefs = loadPreferenceMemory();
  prefs.defaultTone = tone;
  persistPreferenceMemory(prefs);
}

/** Recent contacts ranked by interaction frequency */
export function getRecentContacts(limit = 10): { name: string; email: string; count: number }[] {
  const store = loadStore();
  const seen = new Map<string, { name: string; email: string; count: number }>();

  for (const i of store.interactions) {
    const key = i.recipientEmail.toLowerCase();
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      seen.set(key, {
        name: i.recipientName,
        email: i.recipientEmail,
        count: store.recipientFrequency[i.recipientName.toLowerCase()] ?? 1,
      });
    }
  }

  return Array.from(seen.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function getPreferredTone(recipientName?: string): string {
  const store = loadStore();
  if (recipientName) {
    const t = store.toneByRecipient[recipientName.toLowerCase()];
    if (t) return t;
  }
  const recent = store.interactions[0];
  return recent?.tone ?? "professional";
}

/** Last N interactions as context for follow-ups */
export function getConversationContext(recipientName?: string): MemoryInteraction[] {
  const store = loadStore();
  if (!recipientName) return store.interactions.slice(0, 5);

  const q = recipientName.toLowerCase();
  return store.interactions
    .filter(
      (i) =>
        i.recipientName.toLowerCase().includes(q) ||
        q.includes(i.recipientName.toLowerCase().split(" ")[0] ?? "")
    )
    .slice(0, 5);
}

export function getInteractionById(id: string): MemoryInteraction | null {
  return loadStore().interactions.find((i) => i.id === id) ?? null;
}

export function getLastInteractionForRecipient(
  recipientName: string
): MemoryInteraction | null {
  const ctx = getConversationContext(recipientName);
  return ctx[0] ?? null;
}

/** Export store for debugging / future sync */
export function exportMemoryStore(): MemoryStore {
  return loadStore();
}

// TODO: Vector DB — embed semanticText via OpenAI embeddings API and query by similarity
