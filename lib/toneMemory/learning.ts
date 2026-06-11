import type { ToneMemory, ToneScope, ToneUsageRecord } from "./types";
import {
  EXPLICIT_USER_CONFIDENCE,
  PROMOTE_CONFIDENCE_THRESHOLD,
  bumpConfidenceFromUsage,
  updateToneConfidence,
} from "./confidence";
import {
  getGlobalTonePreferences,
  getRecipientTonePreferences,
  getRelationshipTonePreferences,
  getTonePreferenceById,
  saveGlobalTonePreferences,
  saveRecipientTonePreferences,
  saveRelationshipTonePreferences,
  updateTonePreference,
  updateToneUsage,
} from "./crud";
import { normalizeEmailTarget, normalizeRelationshipTarget } from "./normalize";

export type RecordToneUsageInput = ToneUsageRecord & {
  scope: ToneScope;
  /** Recipient email or relationship key/label */
  target?: string;
};

function findPreferenceForScope(scope: ToneScope, target?: string) {
  switch (scope) {
    case "global":
      return getGlobalTonePreferences();
    case "recipient":
      return target ? getRecipientTonePreferences(target) : null;
    case "relationship":
      return target ? getRelationshipTonePreferences(target) : null;
    default:
      return null;
  }
}

function saveForScope(
  scope: ToneScope,
  target: string | undefined,
  record: ToneUsageRecord
) {
  const input = {
    tone: record.tone,
    emailLength: record.emailLength,
    greeting: record.greeting,
    signoff: record.signoff,
    explicit: record.explicit,
    confidence: record.explicit ? EXPLICIT_USER_CONFIDENCE : undefined,
  };

  switch (scope) {
    case "global":
      return saveGlobalTonePreferences(input);
    case "recipient":
      if (!target) return null;
      return saveRecipientTonePreferences(target, input);
    case "relationship":
      if (!target) return null;
      return saveRelationshipTonePreferences(target, input);
    default:
      return null;
  }
}

/**
 * Record tone/greeting/signoff/length usage for future learning.
 * Creates or updates the preference at the given scope, then increments usage.
 */
export function recordToneUsage(input: RecordToneUsageInput) {
  const target =
    input.scope === "recipient" && input.target
      ? normalizeEmailTarget(input.target)
      : input.scope === "relationship" && input.target
        ? normalizeRelationshipTarget(input.target)
        : input.target;

  let preference: ToneMemory | null = findPreferenceForScope(
    input.scope,
    target
  );

  if (!preference) {
    preference = saveForScope(input.scope, target, input);
  } else if (
    input.tone !== undefined ||
    input.emailLength !== undefined ||
    input.greeting !== undefined ||
    input.signoff !== undefined
  ) {
    preference = saveForScope(input.scope, target, input) ?? preference;
  }

  if (!preference) return null;
  return updateToneUsage(preference.id);
}

/** Bump confidence on an existing preference after repeated successful use */
export function incrementToneConfidence(id: string) {
  const preference = getTonePreferenceById(id);
  if (!preference) return null;

  const next = bumpConfidenceFromUsage(
    preference.confidence,
    preference.usageCount + 1
  );
  return updateTonePreference(id, { confidence: next });
}

/**
 * Promote an inferred preference toward explicit status when confidence is high enough.
 * Future workflows call this after repeated consistent behavior.
 */
export function promoteTonePreference(id: string) {
  const preference = getTonePreferenceById(id);
  if (!preference) return null;

  if (preference.confidence < PROMOTE_CONFIDENCE_THRESHOLD) {
    return updateTonePreference(id, {
      confidence: Math.min(
        PROMOTE_CONFIDENCE_THRESHOLD,
        bumpConfidenceFromUsage(preference.confidence, preference.usageCount)
      ),
    });
  }

  return updateTonePreference(id, {
    confirmedByUser: true,
    confidence: updateToneConfidence({
      ...preference,
      confirmedByUser: true,
    }),
  });
}
