/**
 * Tone Memory — canonical schema for communication preferences.
 * Independent from Gmail, contact resolution, and email generation.
 */

export type ToneScope = "global" | "recipient" | "relationship";

export type ToneType =
  | "professional"
  | "friendly"
  | "casual"
  | "formal"
  | "warm"
  | "concise";

export type EmailLength = "short" | "medium" | "long";

export const TONE_TYPES: readonly ToneType[] = [
  "professional",
  "friendly",
  "casual",
  "formal",
  "warm",
  "concise",
] as const;

export const EMAIL_LENGTHS: readonly EmailLength[] = [
  "short",
  "medium",
  "long",
] as const;

export interface ToneMemory {
  id: string;
  scope: ToneScope;
  /** Recipient email or relationship key/label — omitted for global */
  target?: string;
  tone?: ToneType;
  emailLength?: EmailLength;
  greeting?: string;
  signoff?: string;
  /** 0.0–1.0 — higher means safer to auto-apply */
  confidence: number;
  usageCount: number;
  /** True when the user explicitly chose these preferences */
  confirmedByUser?: boolean;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ToneMemoryStoreV1 = {
  version: 1;
  preferences: ToneMemory[];
};

export type TonePreferenceFields = {
  tone?: ToneType;
  emailLength?: EmailLength;
  greeting?: string;
  signoff?: string;
};

export type SaveTonePreferenceInput = TonePreferenceFields & {
  confidence?: number;
  /** User explicitly chose these values */
  explicit?: boolean;
};

export type UpdateTonePreferenceInput = Partial<
  Omit<ToneMemory, "id" | "scope" | "createdAt" | "updatedAt">
>;

export type ToneUsageRecord = TonePreferenceFields & {
  explicit?: boolean;
};

export type ResolvedTonePreferences = TonePreferenceFields & {
  confidence: number;
  resolvedFrom: "recipient" | "relationship" | "global" | "none";
  /** Which stored records contributed to the resolution */
  sources: {
    recipient?: ToneMemory;
    relationship?: ToneMemory;
    global?: ToneMemory;
  };
};
