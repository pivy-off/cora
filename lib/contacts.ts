import type { Contact } from "./types";

/** Mock contacts for V1. Replace with Google Contacts API search later. */
export const MOCK_CONTACTS: Contact[] = [
  { id: "1", name: "Sabrina Moser", email: "sabrina.moser@example.com", source: "mock" },
  { id: "2", name: "Kadija Ismail", email: "kadija.ismail@example.com", source: "mock" },
  { id: "3", name: "Basant Phuyal", email: "basant.phuyal@example.com", source: "mock" },
  { id: "4", name: "Nicole Ingold", email: "nicole.ingold@example.com", source: "mock" },
  { id: "5", name: "Rashmi Capece", email: "rashmi.capece@example.com", source: "mock" },
  { id: "6", name: "Celeste Faaiuaso", email: "celeste.faaiuaso@example.com", source: "mock" },
];

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, " ");
}

/** Search mock contacts by name (fuzzy partial match). */
export function searchContacts(query: string): Contact[] {
  const q = normalize(query);
  if (!q) return [];

  return MOCK_CONTACTS.filter((c) => {
    const name = normalize(c.name);
    const parts = q.split(" ");
    return parts.every(
      (p) =>
        name.split(" ").some((token) => token === p || token.startsWith(p)) ||
        name === q
    );
  }).sort((a, b) => {
    const aName = normalize(a.name);
    const bName = normalize(b.name);
    if (aName === q) return -1;
    if (bName === q) return 1;
    if (aName.startsWith(q)) return -1;
    if (bName.startsWith(q)) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function findBestContact(recipientName: string): Contact | null {
  const results = searchContacts(recipientName);
  return results[0] ?? null;
}

// TODO: Google Contacts API — OAuth + contacts.people.searchContacts
