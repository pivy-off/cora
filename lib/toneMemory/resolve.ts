import type {
  ResolvedTonePreferences,
  ToneMemory,
  TonePreferenceFields,
} from "./types";
import { DEFAULT_FALLBACK_CONFIDENCE } from "./confidence";
import {
  ensureDefaultGlobalPreferences,
  getGlobalTonePreferences,
  getRecipientTonePreferences,
  getRelationshipTonePreferences,
} from "./crud";
import { normalizeEmailTarget, normalizeRelationshipTarget } from "./normalize";

function firstDefined<T>(
  sources: ToneMemory[],
  getter: (s: ToneMemory) => T | undefined
): T | undefined {
  for (const source of sources) {
    const value = getter(source);
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return undefined;
}

function mergeFields(
  recipient: ToneMemory | null,
  relationship: ToneMemory | null,
  global: ToneMemory | null
): TonePreferenceFields {
  const order = [recipient, relationship, global].filter(Boolean) as ToneMemory[];

  return {
    tone: firstDefined(order, (s) => s.tone),
    emailLength: firstDefined(order, (s) => s.emailLength),
    greeting: firstDefined(order, (s) => s.greeting),
    signoff: firstDefined(order, (s) => s.signoff),
  };
}

function resolvePrimarySource(
  recipient: ToneMemory | null,
  relationship: ToneMemory | null,
  global: ToneMemory | null
): ResolvedTonePreferences["resolvedFrom"] {
  if (recipient && hasAnyField(recipient)) return "recipient";
  if (relationship && hasAnyField(relationship)) return "relationship";
  if (global && hasAnyField(global)) return "global";
  return "none";
}

function hasAnyField(preference: ToneMemory): boolean {
  return Boolean(
    preference.tone ||
      preference.emailLength ||
      preference.greeting ||
      preference.signoff
  );
}

function aggregateConfidence(
  recipient: ToneMemory | null,
  relationship: ToneMemory | null,
  global: ToneMemory | null,
  resolvedFrom: ResolvedTonePreferences["resolvedFrom"]
): number {
  if (resolvedFrom === "recipient" && recipient) return recipient.confidence;
  if (resolvedFrom === "relationship" && relationship) return relationship.confidence;
  if (resolvedFrom === "global" && global) return global.confidence;
  return DEFAULT_FALLBACK_CONFIDENCE;
}

export type ResolveTonePreferencesInput = {
  recipientEmail?: string;
  relationship?: string;
};

/**
 * Resolve the best available communication profile.
 * Priority: recipient-specific → relationship-specific → global default.
 */
export function resolveTonePreferences(
  input: ResolveTonePreferencesInput = {}
): ResolvedTonePreferences {
  const recipient =
    input.recipientEmail != null
      ? getRecipientTonePreferences(normalizeEmailTarget(input.recipientEmail))
      : null;

  const relationship =
    input.relationship != null
      ? getRelationshipTonePreferences(
          normalizeRelationshipTarget(input.relationship)
        )
      : null;

  let global = getGlobalTonePreferences();
  if (!global) {
    global = ensureDefaultGlobalPreferences();
  }

  const fields = mergeFields(recipient, relationship, global);
  const resolvedFrom = resolvePrimarySource(recipient, relationship, global);

  return {
    ...fields,
    confidence: aggregateConfidence(recipient, relationship, global, resolvedFrom),
    resolvedFrom,
    sources: {
      recipient: recipient ?? undefined,
      relationship: relationship ?? undefined,
      global: global ?? undefined,
    },
  };
}
