import type { TrustLevel } from "./types";

/** High trust after 3+ confirmed uses — preselect contact, still review draft. */
export const HIGH_TRUST_USAGE = 3;

export function getTrustLevel(usageCount: number): TrustLevel {
  if (usageCount >= HIGH_TRUST_USAGE) return "high";
  if (usageCount >= 1) return "medium";
  return "low";
}

export function trustLabel(level: TrustLevel): string {
  switch (level) {
    case "high":
      return "Remembered";
    case "medium":
      return "Recognized";
    default:
      return "New";
  }
}
