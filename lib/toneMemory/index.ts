/**
 * Tone Memory — local-first communication preferences for Cora.
 *
 * Future layers (habit memory, preference memory) should follow the same
 * pattern: types + storage + crud + resolve, keyed by contact id or scope.
 */

export type {
  EmailLength,
  ResolvedTonePreferences,
  SaveTonePreferenceInput,
  ToneMemory,
  ToneMemoryStoreV1,
  TonePreferenceFields,
  ToneScope,
  ToneType,
  ToneUsageRecord,
  UpdateTonePreferenceInput,
} from "./types";

export type { ResolveTonePreferencesInput } from "./resolve";
export type { RecordToneUsageInput } from "./learning";

export { EMAIL_LENGTHS, TONE_TYPES } from "./types";

export {
  DEFAULT_FALLBACK_CONFIDENCE,
  EXPLICIT_USER_CONFIDENCE,
  INFERRED_BASE_CONFIDENCE,
  INFERRED_USAGE_BOOST_CAP,
  INFERRED_USAGE_BOOST_PER_USE,
  PROMOTE_CONFIDENCE_THRESHOLD,
  bumpConfidenceFromUsage,
  baseConfidenceForPreference,
  clampConfidence,
  computeToneConfidence,
  updateToneConfidence,
} from "./confidence";

export {
  TONE_MEMORY_MAX_RECIPIENT_ENTRIES,
  TONE_MEMORY_STORAGE_KEY,
  loadAllTonePreferences,
  loadToneMemoryStore,
  persistToneMemoryStore,
} from "./storage";

export {
  deleteTonePreference,
  ensureDefaultGlobalPreferences,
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

export { resolveTonePreferences } from "./resolve";

export {
  incrementToneConfidence,
  promoteTonePreference,
  recordToneUsage,
} from "./learning";

export {
  normalizeEmailTarget,
  normalizeRelationshipTarget,
  relationshipTargetLabel,
} from "./normalize";
