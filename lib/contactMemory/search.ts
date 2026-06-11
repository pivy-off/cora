import { isRealRecipientEmail } from "@/lib/emailValidation";
import { scoreNameMatch } from "@/lib/nameMatch";
import type { Contact } from "@/lib/types";
import type { ContactMatchResult, ContactMemory } from "./types";
import { loadAllContacts } from "./storage";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function getContactByEmail(email: string): ContactMemory | null {
  const key = normalizeEmail(email);
  if (!key) return null;
  return (
    loadAllContacts().find((c) => normalizeEmail(c.email) === key) ?? null
  );
}

export function getContactByName(
  name: string,
  options?: { confirmedOnly?: boolean }
): ContactMemory | null {
  const match = findBestContactMatch(name, options);
  return match?.contact ?? null;
}

export function searchContactsByName(
  name: string,
  options?: { confirmedOnly?: boolean; minScore?: number }
): ContactMatchResult[] {
  const q = name.trim();
  if (!q) return [];

  const minScore = options?.minScore ?? 50;
  const results: ContactMatchResult[] = [];

  for (const contact of loadAllContacts()) {
    if (options?.confirmedOnly && !contact.confirmedByUser) continue;
    if (!isRealRecipientEmail(contact.email)) continue;

    let bestScore = 0;
    let matchedOn: ContactMatchResult["matchedOn"] = "name";

    for (const alias of [contact.name, ...contact.aliases]) {
      const score = scoreNameMatch(q, alias);
      if (score > bestScore) {
        bestScore = score;
        matchedOn = alias === contact.name ? "name" : "alias";
      }
    }

    if (bestScore >= minScore) {
      results.push({ contact, score: bestScore, matchedOn });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

export function searchContactsByAlias(alias: string): ContactMemory[] {
  const q = normalizeQuery(alias);
  if (!q) return [];

  return loadAllContacts().filter((contact) =>
    [contact.name, ...contact.aliases].some(
      (a) => normalizeQuery(a) === q || normalizeQuery(a).includes(q)
    )
  );
}

export function searchContactsByEmailFragment(fragment: string): ContactMemory[] {
  const q = normalizeEmail(fragment);
  if (!q) return [];
  return loadAllContacts().filter((c) => normalizeEmail(c.email).includes(q));
}

export function findBestContactMatch(
  query: string,
  options?: { confirmedOnly?: boolean }
): ContactMatchResult | null {
  const emailHit = getContactByEmail(query);
  if (emailHit && isRealRecipientEmail(emailHit.email)) {
    if (options?.confirmedOnly && !emailHit.confirmedByUser) {
      // fall through to name search
    } else {
      return {
        contact: emailHit,
        score: 100,
        matchedOn: "email",
      };
    }
  }

  const nameMatches = searchContactsByName(query, {
    confirmedOnly: options?.confirmedOnly,
    minScore: 85,
  });
  return nameMatches[0] ?? null;
}

/** Legacy — confirmed contacts only, high-confidence name match */
export function findConfirmedContact(
  recipientName: string
): ContactMemory | null {
  return getContactByName(recipientName, { confirmedOnly: true });
}

export function contactMemoryToContact(record: ContactMemory): Contact {
  let source: Contact["source"] = "memory";
  switch (record.source) {
    case "google_contacts":
    case "gmail_history":
      source = "gmail";
      break;
    case "manual":
      source = "manual";
      break;
    case "memory":
    default:
      source = "memory";
      break;
  }

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    source,
  };
}

export function getAllConfirmedContacts(): ContactMemory[] {
  return loadAllContacts().filter((c) => c.confirmedByUser);
}

export function searchConfirmedContacts(recipientName: string): Contact[] {
  const results: Contact[] = [];
  const seen = new Set<string>();

  for (const match of searchContactsByName(recipientName, {
    confirmedOnly: true,
    minScore: 50,
  })) {
    const key = normalizeEmail(match.contact.email);
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(contactMemoryToContact(match.contact));
  }

  return results;
}
