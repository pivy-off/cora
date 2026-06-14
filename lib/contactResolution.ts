import type { Contact, ContactSource } from "./types";
import { isRealRecipientEmail } from "./emailValidation";
import { MOCK_CONTACTS } from "./contacts";
import { getConversationContext } from "./interactionMemory";
import { searchConfirmedContacts } from "./contactMemory";
import { scoreNameMatch } from "./nameMatch";
import {
  askForEmail,
  disambiguationPrompt,
  fuzzyMatchPrompt,
  whoToEmail,
} from "./assistantCopy";

export type ContactResolutionResult =
  | { status: "found"; contact: Contact }
  | { status: "not_found"; recipientName: string; question: string }
  | { status: "ambiguous"; recipientName: string; candidates: Contact[]; question: string };

export { scoreNameMatch } from "./nameMatch";

const MATCH_THRESHOLD = 85;
const AMBIGUOUS_THRESHOLD = 50;

function withSource(contact: Contact, source: ContactSource): Contact {
  return { ...contact, source };
}

type ScoredContact = { contact: Contact; score: number };

function rankContacts(
  recipientName: string,
  contacts: Contact[],
  source: ContactSource
): ScoredContact[] {
  return contacts
    .filter((c) => isRealRecipientEmail(c.email) && c.source !== "mock")
    .map((c) => ({
      contact: withSource(c, c.source ?? source),
      score: scoreNameMatch(recipientName, c.name),
    }))
    .filter((x) => x.score >= AMBIGUOUS_THRESHOLD)
    .sort((a, b) => b.score - a.score);
}

function searchMemoryContacts(recipientName: string): ScoredContact[] {
  const interactions = getConversationContext(recipientName);
  const seen = new Set<string>();
  const results: ScoredContact[] = [];

  for (const item of interactions) {
    if (!isRealRecipientEmail(item.recipientEmail)) continue;
    const key = item.recipientEmail.toLowerCase();
    if (seen.has(key)) continue;
    const score = scoreNameMatch(recipientName, item.recipientName);
    if (score < AMBIGUOUS_THRESHOLD) continue;
    seen.add(key);
    results.push({
      score,
      contact: withSource(
        {
          id: `mem_${key}`,
          name: item.recipientName,
          email: item.recipientEmail,
        },
        "memory"
      ),
    });
  }
  return results.sort((a, b) => b.score - a.score);
}

function searchMockContacts(recipientName: string): ScoredContact[] {
  return MOCK_CONTACTS.map((c) => ({
    contact: withSource({ ...c, source: "mock" }, "mock"),
    score: scoreNameMatch(recipientName, c.name),
  }))
    .filter((x) => x.score >= MATCH_THRESHOLD)
    .sort((a, b) => b.score - a.score);
}

function splitMatches(scored: ScoredContact[]): {
  exact: Contact[];
  fuzzy: Contact[];
} {
  const exact = scored
    .filter((x) => x.score >= MATCH_THRESHOLD)
    .map((x) => x.contact);
  const fuzzy = scored
    .filter((x) => x.score >= 55 && x.score < MATCH_THRESHOLD)
    .map((x) => x.contact);
  return { exact, fuzzy };
}

function dedupeContacts(contacts: Contact[]): Contact[] {
  const map = new Map<string, Contact>();
  const priority: ContactSource[] = ["gmail", "manual", "memory", "mock"];
  for (const c of contacts) {
    const key = c.email.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, c);
      continue;
    }
    const existingPri = priority.indexOf(existing.source ?? "mock");
    const newPri = priority.indexOf(c.source ?? "mock");
    if (newPri < existingPri) map.set(key, c);
  }
  return Array.from(map.values());
}

function formatCandidateList(candidates: Contact[]): string {
  return candidates.map((c) => c.name).join(" and ");
}

export function resolveRecipientContact(
  recipientName: string,
  options: {
    gmailConnected: boolean;
    gmailContacts?: Contact[];
  }
): ContactResolutionResult {
  const name = recipientName.trim();
  if (!name) {
    return {
      status: "not_found",
      recipientName: name,
      question: whoToEmail(),
    };
  }

  if (options.gmailConnected) {
    const confirmedScored = searchConfirmedContacts(name).map((c) => ({
      contact: c,
      score: scoreNameMatch(name, c.name),
    }));
    const gmailScored = rankContacts(name, options.gmailContacts ?? [], "gmail");
    const memoryScored = searchMemoryContacts(name);
    const allScored = [...confirmedScored, ...gmailScored, ...memoryScored];
    const { exact, fuzzy } = splitMatches(allScored);
    const realMatches = dedupeContacts(exact);

    if (realMatches.length === 1) {
      return { status: "found", contact: realMatches[0] };
    }

    if (realMatches.length > 1) {
      return {
        status: "ambiguous",
        recipientName: name,
        candidates: realMatches,
        question: disambiguationPrompt(),
      };
    }

    const fuzzyMatches = dedupeContacts(fuzzy);
    if (fuzzyMatches.length > 1) {
      return {
        status: "ambiguous",
        recipientName: name,
        candidates: fuzzyMatches,
        question: disambiguationPrompt(),
      };
    }

    if (fuzzyMatches.length === 1) {
      return {
        status: "ambiguous",
        recipientName: name,
        candidates: fuzzyMatches,
        question: fuzzyMatchPrompt(name, fuzzyMatches[0].name),
      };
    }

    return {
      status: "not_found",
      recipientName: name,
      question: askForEmail(name),
    };
  }

  const mockScored = searchMockContacts(name);
  const mockMatches = mockScored.map((x) => x.contact);
  if (mockMatches.length === 1) {
    return { status: "found", contact: mockMatches[0] };
  }
  if (mockMatches.length > 1) {
    return {
      status: "ambiguous",
      recipientName: name,
      candidates: mockMatches,
      question: `I found ${formatCandidateList(mockMatches)}. Which one did you mean?`,
    };
  }

  return {
    status: "not_found",
    recipientName: name,
    question: `I couldn't find ${name} in your contacts. Try the full name?`,
  };
}

export function contactSourceLabel(source?: ContactSource): string {
  switch (source) {
    case "gmail":
      return "Gmail";
    case "memory":
      return "Memory";
    case "manual":
      return "Manual";
    case "mock":
    default:
      return "Demo";
  }
}

export function isDemoContact(contact: Contact): boolean {
  return contact.source === "mock" || !isRealRecipientEmail(contact.email);
}

/** Ensure mock contacts are tagged for demo mode searches */
export function getMockContactsForDemo(): Contact[] {
  return MOCK_CONTACTS.map((c) => ({ ...c, source: "mock" as const }));
}
