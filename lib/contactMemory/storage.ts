import type { ContactMemory, ContactMemoryStoreV2 } from "./types";
import { clampConfidence, computeContactConfidence } from "./confidence";

export const CONTACT_MEMORY_STORAGE_KEY = "cora_contact_memory";
export const CONTACT_MEMORY_MAX_ENTRIES = 500;

const STORE_VERSION = 2 as const;

type LegacyTrustLevel = "low" | "medium" | "high";

function nowIso(): string {
  return new Date().toISOString();
}

function mapLegacySource(raw: unknown): ContactMemory["source"] {
  const s = String(raw ?? "memory");
  switch (s) {
    case "google_contacts":
      return "google_contacts";
    case "gmail_history":
    case "gmail":
      return "gmail_history";
    case "manual":
      return "manual";
    case "memory":
    default:
      return "memory";
  }
}

function migrateLegacyContact(raw: unknown): ContactMemory | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const email = String(r.email ?? "").trim();
  const name = String(r.name ?? "").trim();
  if (!email || !name) return null;

  const createdAt = String(r.createdAt ?? r.lastUsedAt ?? nowIso());
  const updatedAt = String(r.updatedAt ?? r.lastUsedAt ?? createdAt);
  const confirmedByUser = Boolean(r.confirmedByUser);
  const source = mapLegacySource(r.source);
  const usageCount = typeof r.usageCount === "number" ? r.usageCount : 0;

  let confidence: number;
  if (typeof r.confidence === "number") {
    confidence = clampConfidence(r.confidence);
  } else if (typeof r.confidence === "string") {
    const trust = r.confidence as LegacyTrustLevel;
    confidence =
      trust === "high" ? 0.98 : trust === "medium" ? 0.85 : 0.65;
  } else {
    confidence = computeContactConfidence({
      source,
      confirmedByUser,
      usageCount,
    });
  }

  const aliases = Array.isArray(r.aliases)
    ? r.aliases.map(String).filter(Boolean)
    : [];

  return {
    id: String(r.id ?? `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    name,
    email,
    aliases,
    relationship:
      typeof r.relationship === "string" ? r.relationship : undefined,
    organization:
      typeof r.organization === "string" ? r.organization : undefined,
    source,
    confirmedByUser,
    usageCount,
    confidence,
    lastUsedAt: typeof r.lastUsedAt === "string" ? r.lastUsedAt : undefined,
    createdAt,
    updatedAt,
  };
}

function emptyStore(): ContactMemoryStoreV2 {
  return { version: STORE_VERSION, contacts: [] };
}

export function loadContactMemoryStore(): ContactMemoryStoreV2 {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(CONTACT_MEMORY_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ContactMemoryStoreV2> & {
      contacts?: unknown[];
    };

    if (parsed.version === STORE_VERSION && Array.isArray(parsed.contacts)) {
      return {
        version: STORE_VERSION,
        contacts: parsed.contacts
          .map((c) => migrateLegacyContact(c))
          .filter((c): c is ContactMemory => c !== null),
      };
    }

    if (Array.isArray(parsed.contacts)) {
      return {
        version: STORE_VERSION,
        contacts: parsed.contacts
          .map((c) => migrateLegacyContact(c))
          .filter((c): c is ContactMemory => c !== null),
      };
    }

    return emptyStore();
  } catch {
    return emptyStore();
  }
}

export function persistContactMemoryStore(store: ContactMemoryStoreV2): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    CONTACT_MEMORY_STORAGE_KEY,
    JSON.stringify({ ...store, version: STORE_VERSION })
  );
}

export function loadAllContacts(): ContactMemory[] {
  return loadContactMemoryStore().contacts;
}
