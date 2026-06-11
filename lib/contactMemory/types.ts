/**
 * Contact Memory — canonical schema for people Cora knows.
 * Independent from Gmail, Google Contacts API, and OpenAI (those are data sources).
 */

/** Where a contact record originated before landing in Contact Memory */
export type ContactMemorySource =
  | "google_contacts"
  | "gmail_history"
  | "manual"
  | "memory";

/** Relationship labels for future natural-language resolution ("email my advisor") */
export type RelationshipType =
  | "professor"
  | "advisor"
  | "research_mentor"
  | "recruiter"
  | "friend"
  | "family"
  | "classmate"
  | "coworker"
  | "professional_contact"
  | "vendor"
  | "other";

export const RELATIONSHIP_TYPES: readonly RelationshipType[] = [
  "professor",
  "advisor",
  "research_mentor",
  "recruiter",
  "friend",
  "family",
  "classmate",
  "coworker",
  "professional_contact",
  "vendor",
  "other",
] as const;

export const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  professor: "Professor",
  advisor: "Advisor",
  research_mentor: "Research Mentor",
  recruiter: "Recruiter",
  friend: "Friend",
  family: "Family",
  classmate: "Classmate",
  coworker: "Coworker",
  professional_contact: "Professional Contact",
  vendor: "Vendor",
  other: "Other",
};

export interface ContactMemory {
  id: string;
  name: string;
  email: string;
  aliases: string[];
  relationship?: RelationshipType | string;
  organization?: string;
  source: ContactMemorySource;
  confirmedByUser: boolean;
  usageCount: number;
  /** 0.0–1.0 — higher means safer to suggest or prefill */
  confidence: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ContactMemoryStoreV2 = {
  version: 2;
  contacts: ContactMemory[];
};

/** @deprecated Use ContactMemory — kept for existing imports */
export type ContactMemoryRecord = ContactMemory;

export type SaveContactInput = {
  name: string;
  email: string;
  source: ContactMemorySource;
  aliases?: string[];
  relationship?: RelationshipType | string;
  organization?: string;
  confirmedByUser?: boolean;
  confidence?: number;
};

export type UpdateContactInput = Partial<
  Omit<ContactMemory, "id" | "createdAt" | "updatedAt">
>;

/** External candidate from Google Contacts, Gmail history, etc. (merge utilities) */
export type ExternalContactCandidate = {
  name: string;
  email: string;
  source: ContactMemorySource;
  aliases?: string[];
  organization?: string;
  relationship?: RelationshipType | string;
  confidence?: number;
};

export type ContactMatchResult = {
  contact: ContactMemory;
  score: number;
  matchedOn: "email" | "name" | "alias";
};
