import type {
  RelationshipRecord,
  RelationshipResolutionResult,
  ResolvedRelationship,
} from "./types";
import {
  findRelationshipByEmail,
  findRelationshipsByName,
  generateRelationshipSummary,
  toResolvedRelationship,
} from "./relationshipMemory";
import { scoreNameMatch } from "./nameMatch";

const STRONG_MATCH_THRESHOLD = 85;

function enrich(record: RelationshipRecord): ResolvedRelationship {
  return toResolvedRelationship(record);
}

export type ResolveRelationshipOptions = {
  email?: string;
};

/**
 * Given a name (and optional email), return enriched relationship information.
 * Does not auto-select when multiple strong matches exist — returns candidates.
 */
export function resolveRelationship(
  name: string,
  options: ResolveRelationshipOptions = {}
): RelationshipResolutionResult {
  const query = name.trim();
  if (!query && !options.email) {
    return { status: "not_found", query: "" };
  }

  if (options.email) {
    const byEmail = findRelationshipByEmail(options.email);
    if (byEmail) {
      return { status: "found", relationship: enrich(byEmail) };
    }
  }

  if (!query) {
    return { status: "not_found", query: "" };
  }

  const matches = findRelationshipsByName(query);
  if (matches.length === 0) {
    return { status: "not_found", query };
  }

  const scored = matches.map((record) => ({
    record,
    score: scoreNameMatch(query, record.name),
  }));

  const strong = scored.filter((m) => m.score >= STRONG_MATCH_THRESHOLD);

  if (strong.length === 1) {
    return { status: "found", relationship: enrich(strong[0].record) };
  }

  if (strong.length > 1) {
    return {
      status: "ambiguous",
      query,
      candidates: strong.map((m) => enrich(m.record)),
    };
  }

  if (scored.length === 1) {
    return { status: "found", relationship: enrich(scored[0].record) };
  }

  return {
    status: "ambiguous",
    query,
    candidates: scored.map((m) => enrich(m.record)),
  };
}

/** Format a resolved relationship for future assistant speech */
export function formatRelationshipContext(
  relationship: ResolvedRelationship
): string {
  const parts: string[] = [relationship.name];
  if (relationship.summary && relationship.summary !== "Contact") {
    parts.push(`your ${relationship.summary}`);
  }
  return parts.join(", ");
}

/** Re-export for convenience in resolver consumers */
export { generateRelationshipSummary };
