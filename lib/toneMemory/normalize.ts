import { RELATIONSHIP_LABELS, type RelationshipType } from "@/lib/contactMemory/types";

const RELATIONSHIP_LABEL_TO_KEY = Object.fromEntries(
  Object.entries(RELATIONSHIP_LABELS).map(([key, label]) => [
    label.toLowerCase(),
    key,
  ])
) as Record<string, RelationshipType>;

export function normalizeEmailTarget(email: string): string {
  return email.trim().toLowerCase();
}

/** Accept relationship key ("professor") or label ("Professor") */
export function normalizeRelationshipTarget(
  relationship: string
): RelationshipType | string {
  const trimmed = relationship.trim();
  if (!trimmed) return trimmed;

  const lower = trimmed.toLowerCase().replace(/\s+/g, "_");
  const asKey = lower as RelationshipType;
  if (RELATIONSHIP_LABELS[asKey]) return asKey;

  const fromLabel = RELATIONSHIP_LABEL_TO_KEY[trimmed.toLowerCase()];
  if (fromLabel) return fromLabel;

  return trimmed;
}

export function relationshipTargetLabel(target: string): string {
  const key = target as RelationshipType;
  return RELATIONSHIP_LABELS[key] ?? target;
}

function generateToneId(scope: string): string {
  return `tm_${scope}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export { generateToneId };
