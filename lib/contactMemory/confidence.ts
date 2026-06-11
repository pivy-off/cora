import type { ContactMemory, ContactMemorySource } from "./types";

/** Base confidence by provenance (before usage adjustments) */
export const SOURCE_BASE_CONFIDENCE: Record<ContactMemorySource, number> = {
  manual: 1.0,
  memory: 0.85,
  google_contacts: 0.95,
  gmail_history: 0.8,
};

export const FUZZY_INFERRED_CONFIDENCE = 0.5;

export const CONFIRMED_USER_CONFIDENCE = 1.0;

/** Max boost from repeated successful use (+0.05 per use after first, cap +0.15) */
export const USAGE_CONFIDENCE_BOOST_PER_USE = 0.05;
export const USAGE_CONFIDENCE_BOOST_CAP = 0.15;

export function baseConfidenceForSource(
  source: ContactMemorySource,
  confirmedByUser: boolean
): number {
  if (confirmedByUser) return CONFIRMED_USER_CONFIDENCE;
  return SOURCE_BASE_CONFIDENCE[source] ?? FUZZY_INFERRED_CONFIDENCE;
}

export function computeContactConfidence(contact: {
  source: ContactMemorySource;
  confirmedByUser: boolean;
  usageCount: number;
  confidence?: number;
}): number {
  if (contact.confirmedByUser) {
    const usageBoost = Math.min(
      Math.max(0, contact.usageCount - 1) * USAGE_CONFIDENCE_BOOST_PER_USE,
      USAGE_CONFIDENCE_BOOST_CAP
    );
    return Math.min(1, CONFIRMED_USER_CONFIDENCE - 0.02 + usageBoost);
  }

  const base = baseConfidenceForSource(contact.source, false);
  const usageBoost = Math.min(
    Math.max(0, contact.usageCount - 1) * 0.03,
    0.1
  );
  return Math.min(1, Math.max(contact.confidence ?? base, base + usageBoost));
}

export function updateContactConfidence(contact: ContactMemory): number {
  return computeContactConfidence(contact);
}

export function clampConfidence(value: number): number {
  if (Number.isNaN(value)) return FUZZY_INFERRED_CONFIDENCE;
  return Math.min(1, Math.max(0, value));
}
