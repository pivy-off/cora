import { isRealRecipientEmail } from "@/lib/emailValidation";
import { scoreNameMatch } from "@/lib/nameMatch";
import type {
  ContactMemory,
  SaveContactInput,
  UpdateContactInput,
} from "./types";
import {
  computeContactConfidence,
  updateContactConfidence,
} from "./confidence";
import {
  CONTACT_MEMORY_MAX_ENTRIES,
  loadContactMemoryStore,
  persistContactMemoryStore,
} from "./storage";

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeAliases(
  name: string,
  aliases: string[] = []
): string[] {
  const set = new Set<string>(
    [name.trim(), ...aliases.map((a) => a.trim())].filter(Boolean)
  );
  return Array.from(set);
}

function generateContactId(): string {
  return `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function saveContact(input: SaveContactInput): ContactMemory | null {
  if (!isRealRecipientEmail(input.email)) return null;

  const store = loadContactMemoryStore();
  const emailKey = normalizeEmail(input.email);
  const existing = store.contacts.find(
    (c) => normalizeEmail(c.email) === emailKey
  );
  const ts = nowIso();

  if (existing) {
    existing.name = input.name.trim() || existing.name;
    existing.source = input.source;
    existing.aliases = normalizeAliases(existing.name, [
      ...existing.aliases,
      ...(input.aliases ?? []),
      input.name,
    ]);
    if (input.relationship) existing.relationship = input.relationship;
    if (input.organization) existing.organization = input.organization;
    if (input.confirmedByUser !== undefined) {
      existing.confirmedByUser = input.confirmedByUser;
    }
    existing.updatedAt = ts;
    existing.confidence = computeContactConfidence({
      source: existing.source,
      confirmedByUser: existing.confirmedByUser,
      usageCount: existing.usageCount,
      confidence: input.confidence ?? existing.confidence,
    });
    persistContactMemoryStore(store);
    return existing;
  }

  const confirmedByUser = input.confirmedByUser ?? false;
  const usageCount = 0;
  const record: ContactMemory = {
    id: generateContactId(),
    name: input.name.trim(),
    email: input.email.trim(),
    aliases: normalizeAliases(input.name, input.aliases ?? []),
    relationship: input.relationship,
    organization: input.organization,
    source: input.source,
    confirmedByUser,
    usageCount,
    confidence:
      input.confidence ??
      computeContactConfidence({
        source: input.source,
        confirmedByUser,
        usageCount,
      }),
    createdAt: ts,
    updatedAt: ts,
  };

  store.contacts = [record, ...store.contacts].slice(
    0,
    CONTACT_MEMORY_MAX_ENTRIES
  );
  persistContactMemoryStore(store);
  return record;
}

export function updateContact(
  id: string,
  patch: UpdateContactInput
): ContactMemory | null {
  const store = loadContactMemoryStore();
  const contact = store.contacts.find((c) => c.id === id);
  if (!contact) return null;

  if (patch.name !== undefined) contact.name = patch.name.trim();
  if (patch.email !== undefined) {
    if (!isRealRecipientEmail(patch.email)) return null;
    contact.email = patch.email.trim();
  }
  if (patch.aliases !== undefined) {
    contact.aliases = normalizeAliases(contact.name, patch.aliases);
  }
  if (patch.relationship !== undefined) contact.relationship = patch.relationship;
  if (patch.organization !== undefined) contact.organization = patch.organization;
  if (patch.source !== undefined) contact.source = patch.source;
  if (patch.confirmedByUser !== undefined) {
    contact.confirmedByUser = patch.confirmedByUser;
  }
  if (patch.usageCount !== undefined) contact.usageCount = patch.usageCount;
  if (patch.lastUsedAt !== undefined) contact.lastUsedAt = patch.lastUsedAt;
  if (patch.confidence !== undefined) contact.confidence = patch.confidence;

  contact.updatedAt = nowIso();
  contact.confidence = updateContactConfidence(contact);
  persistContactMemoryStore(store);
  return contact;
}

export function deleteContact(id: string): boolean {
  const store = loadContactMemoryStore();
  const before = store.contacts.length;
  store.contacts = store.contacts.filter((c) => c.id !== id);
  if (store.contacts.length === before) return false;
  persistContactMemoryStore(store);
  return true;
}

export function incrementContactUsage(id: string): ContactMemory | null {
  const store = loadContactMemoryStore();
  const contact = store.contacts.find((c) => c.id === id);
  if (!contact) return null;

  contact.usageCount += 1;
  contact.lastUsedAt = nowIso();
  contact.updatedAt = contact.lastUsedAt;
  contact.confidence = updateContactConfidence(contact);
  persistContactMemoryStore(store);
  return contact;
}

export function incrementContactUsageByEmail(
  email: string
): ContactMemory | null {
  const store = loadContactMemoryStore();
  const key = normalizeEmail(email);
  const contact = store.contacts.find((c) => normalizeEmail(c.email) === key);
  if (!contact) return null;
  return incrementContactUsage(contact.id);
}

/** User explicitly confirmed this person — highest confidence */
export function saveConfirmedContact(input: {
  name: string;
  email: string;
  source: import("./types").ContactMemorySource | import("@/lib/types").ContactSource;
  alias?: string;
  aliases?: string[];
  relationship?: string;
  organization?: string;
}): ContactMemory | null {
  const source = mapWorkflowSource(input.source);
  const saved = saveContact({
    name: input.name,
    email: input.email,
    source,
    aliases: input.alias
      ? [input.alias, ...(input.aliases ?? [])]
      : input.aliases,
    relationship: input.relationship,
    organization: input.organization,
    confirmedByUser: true,
    confidence: 1.0,
  });
  if (!saved) return null;
  return incrementContactUsage(saved.id);
}

function mapWorkflowSource(
  source: import("./types").ContactMemorySource | import("@/lib/types").ContactSource
): import("./types").ContactMemorySource {
  switch (source) {
    case "google_contacts":
      return "google_contacts";
    case "gmail_history":
      return "gmail_history";
    case "gmail":
      return "gmail_history";
    case "manual":
      return "manual";
    case "memory":
      return "memory";
    default:
      return "manual";
  }
}

export function updateContactEmail(
  name: string,
  oldEmail: string,
  newEmail: string
): ContactMemory | null {
  if (!isRealRecipientEmail(newEmail)) return null;
  const store = loadContactMemoryStore();
  const oldKey = normalizeEmail(oldEmail);
  const contact =
    store.contacts.find((c) => normalizeEmail(c.email) === oldKey) ??
    store.contacts.find((c) => scoreNameMatch(name, c.name) >= 85) ??
    null;

  if (!contact) {
    return saveConfirmedContact({ name, email: newEmail, source: "manual" });
  }

  contact.email = newEmail.trim();
  contact.confirmedByUser = true;
  contact.updatedAt = nowIso();
  contact.confidence = updateContactConfidence(contact);
  persistContactMemoryStore(store);
  return incrementContactUsage(contact.id);
}
