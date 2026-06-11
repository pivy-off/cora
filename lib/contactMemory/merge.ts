import type {
  ContactMemory,
  ContactMemorySource,
  ExternalContactCandidate,
} from "./types";
import {
  baseConfidenceForSource,
  computeContactConfidence,
  FUZZY_INFERRED_CONFIDENCE,
} from "./confidence";
import { normalizeAliases } from "./crud";
import { loadAllContacts } from "./storage";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Lower number = higher merge priority */
export const MERGE_SOURCE_PRIORITY: Record<ContactMemorySource, number> = {
  manual: 0,
  memory: 1,
  google_contacts: 2,
  gmail_history: 3,
};

export function mergePriority(contact: ContactMemory): number {
  if (contact.confirmedByUser) return -1;
  return MERGE_SOURCE_PRIORITY[contact.source] ?? 99;
}

function pickPreferred(
  existing: ContactMemory,
  incoming: ContactMemory
): ContactMemory {
  return mergePriority(existing) <= mergePriority(incoming)
    ? existing
    : incoming;
}

function candidateToMemory(
  candidate: ExternalContactCandidate,
  existing?: ContactMemory
): ContactMemory {
  const ts = new Date().toISOString();
  const confirmedByUser = existing?.confirmedByUser ?? false;
  const usageCount = existing?.usageCount ?? 0;

  return {
    id: existing?.id ?? `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: candidate.name.trim(),
    email: candidate.email.trim(),
    aliases: normalizeAliases(candidate.name, [
      ...(existing?.aliases ?? []),
      ...(candidate.aliases ?? []),
    ]),
    relationship: candidate.relationship ?? existing?.relationship,
    organization: candidate.organization ?? existing?.organization,
    source: candidate.source,
    confirmedByUser,
    usageCount,
    confidence:
      candidate.confidence ??
      computeContactConfidence({
        source: candidate.source,
        confirmedByUser,
        usageCount,
      }),
    lastUsedAt: existing?.lastUsedAt,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
}

export function mergeContactPair(
  a: ContactMemory,
  b: ContactMemory
): ContactMemory {
  const preferred = pickPreferred(a, b);
  const other = preferred === a ? b : a;
  const ts = new Date().toISOString();

  return {
    ...preferred,
    name: preferred.name || other.name,
    aliases: normalizeAliases(preferred.name || other.name, [
      ...preferred.aliases,
      ...other.aliases,
      other.name,
    ]),
    relationship: preferred.relationship ?? other.relationship,
    organization: preferred.organization ?? other.organization,
    confirmedByUser: preferred.confirmedByUser || other.confirmedByUser,
    usageCount: Math.max(preferred.usageCount, other.usageCount),
    confidence: Math.max(preferred.confidence, other.confidence),
    lastUsedAt: preferred.lastUsedAt ?? other.lastUsedAt,
    updatedAt: ts,
  };
}

export type MergeMatchSignal = "email" | "exact_name" | "alias";

export function contactsMatch(
  a: Pick<ContactMemory, "email" | "name" | "aliases">,
  b: Pick<ContactMemory, "email" | "name" | "aliases">
): MergeMatchSignal | null {
  if (normalizeEmail(a.email) === normalizeEmail(b.email)) return "email";

  const aNames = new Set(
    [a.name, ...a.aliases].map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  const bNames = [b.name, ...b.aliases].map((n) => n.trim().toLowerCase());

  for (const name of bNames) {
    if (aNames.has(name)) {
      return name === b.name.trim().toLowerCase() ? "exact_name" : "alias";
    }
  }

  return null;
}

/** Deduplicate an array — email is primary key; name/alias merges secondary */
export function dedupeContacts(contacts: ContactMemory[]): ContactMemory[] {
  const byEmail = new Map<string, ContactMemory>();

  for (const contact of contacts) {
    const key = normalizeEmail(contact.email);
    if (!key) continue;

    const existing = byEmail.get(key);
    if (!existing) {
      byEmail.set(key, contact);
      continue;
    }
    byEmail.set(key, mergeContactPair(existing, contact));
  }

  const deduped = Array.from(byEmail.values());
  const consumed = new Set<string>();

  for (let i = 0; i < deduped.length; i++) {
    const a = deduped[i];
    if (consumed.has(a.id)) continue;

    for (let j = i + 1; j < deduped.length; j++) {
      const b = deduped[j];
      if (consumed.has(b.id)) continue;
      if (normalizeEmail(a.email) === normalizeEmail(b.email)) continue;

      const signal = contactsMatch(a, b);
      if (!signal) continue;

      const merged = mergeContactPair(a, b);
      deduped[i] = merged;
      consumed.add(b.id);
    }
  }

  return deduped.filter((c) => !consumed.has(c.id));
}

/**
 * Merge Contact Memory (canonical) with external candidates.
 * Priority: user-confirmed memory > Google Contacts > Gmail history.
 */
export function mergeExternalContacts(
  memoryContacts: ContactMemory[],
  external: ExternalContactCandidate[]
): ContactMemory[] {
  const externalAsMemory = external.map((c) => candidateToMemory(c));
  return dedupeContacts([...memoryContacts, ...externalAsMemory]);
}

/** Build a fuzzy-inferred candidate for future workflow use */
export function createFuzzyContactCandidate(input: {
  name: string;
  email: string;
  aliases?: string[];
}): ExternalContactCandidate {
  return {
    name: input.name,
    email: input.email,
    source: "memory",
    aliases: input.aliases,
    confidence: FUZZY_INFERRED_CONFIDENCE,
  };
}

export function confidenceForExternalSource(
  source: ContactMemorySource,
  confirmedByUser = false
): number {
  return baseConfidenceForSource(source, confirmedByUser);
}

/** Read canonical memory and merge with fresh external data without persisting */
export function buildMergedContactIndex(
  external: ExternalContactCandidate[]
): ContactMemory[] {
  return mergeExternalContacts(loadAllContacts(), external);
}
