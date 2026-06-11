import type { ToneMemory } from "./types";

export const EXPLICIT_USER_CONFIDENCE = 1.0;

/** Starting confidence for inferred preferences */
export const INFERRED_BASE_CONFIDENCE = 0.5;

/** System default when nothing is stored yet */
export const DEFAULT_FALLBACK_CONFIDENCE = 0.4;

/** +0.06 per use after first, cap +0.35 for inferred */
export const INFERRED_USAGE_BOOST_PER_USE = 0.06;
export const INFERRED_USAGE_BOOST_CAP = 0.35;

/** +0.04 per use after first, cap +0.2 for confirmed (already near 1.0) */
export const EXPLICIT_USAGE_BOOST_PER_USE = 0.04;
export const EXPLICIT_USAGE_BOOST_CAP = 0.2;

/** Confidence threshold for future promote-to-explicit workflows */
export const PROMOTE_CONFIDENCE_THRESHOLD = 0.85;

export function clampConfidence(value: number): number {
  if (Number.isNaN(value)) return INFERRED_BASE_CONFIDENCE;
  return Math.min(1, Math.max(0, value));
}

export function baseConfidenceForPreference(explicit: boolean): number {
  return explicit ? EXPLICIT_USER_CONFIDENCE : INFERRED_BASE_CONFIDENCE;
}

export function computeToneConfidence(preference: {
  confirmedByUser?: boolean;
  usageCount: number;
  confidence?: number;
}): number {
  if (preference.confirmedByUser) {
    const boost = Math.min(
      Math.max(0, preference.usageCount - 1) * EXPLICIT_USAGE_BOOST_PER_USE,
      EXPLICIT_USAGE_BOOST_CAP
    );
    return clampConfidence(EXPLICIT_USER_CONFIDENCE - 0.01 + boost);
  }

  const base = preference.confidence ?? INFERRED_BASE_CONFIDENCE;
  const boost = Math.min(
    Math.max(0, preference.usageCount - 1) * INFERRED_USAGE_BOOST_PER_USE,
    INFERRED_USAGE_BOOST_CAP
  );
  return clampConfidence(Math.max(base, INFERRED_BASE_CONFIDENCE) + boost);
}

export function bumpConfidenceFromUsage(
  current: number,
  usageCount: number
): number {
  const boost =
    usageCount <= 1
      ? 0
      : Math.min(
          (usageCount - 1) * INFERRED_USAGE_BOOST_PER_USE,
          INFERRED_USAGE_BOOST_CAP
        );
  return clampConfidence(Math.max(current, INFERRED_BASE_CONFIDENCE) + boost);
}

export function updateToneConfidence(preference: ToneMemory): number {
  return computeToneConfidence(preference);
}
