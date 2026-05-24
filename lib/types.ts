export type OrbVisualState = "idle" | "listening" | "thinking" | "speaking" | "done";

export type CoraFlowState =
  | "idle"
  | "listening"
  | "processing_intent"
  | "clarifying"
  | "generating_email"
  | "awaiting_confirmation"
  | "creating_draft"
  | "done"
  | "error";

export type WorkflowAction =
  | "draft_email"
  | "follow_up"
  | "reply"
  | "schedule_meeting"
  | "unknown";

export type DraftEmailIntent = {
  action: WorkflowAction;
  recipientName: string;
  tone: string;
  messageSummary: string;
  needsClarification: boolean;
  clarifyingQuestion: string | null;
  /** Linked prior interaction id from memory */
  contextInteractionId?: string | null;
  isFollowUp?: boolean;
};

export type Contact = {
  id: string;
  name: string;
  email: string;
  source?: "mock" | "gmail" | "memory";
};

export type GeneratedEmail = {
  subject: string;
  body: string;
};

export type MockDraft = {
  id: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
  createdAt: string;
  gmailDraftId?: string;
};

export type OrbPosition = { x: number; y: number };

export type DockEdge = "left" | "right" | "top" | "bottom" | null;

export type UserPreferences = {
  assistantName: string;
  preferredTone: string;
  setupComplete: boolean;
  voiceEnabled: boolean;
  soundsEnabled: boolean;
  onboardingVersion: number;
};

export type ActionCardData = {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
};

/** Stored interaction for memory + context */
export type MemoryInteraction = {
  id: string;
  timestamp: string;
  action: WorkflowAction;
  recipientName: string;
  recipientEmail: string;
  tone: string;
  messageSummary: string;
  subject?: string;
  /** Embedding-ready text blob for future vector search */
  semanticText: string;
};

export type ConversationContext = {
  interaction: MemoryInteraction | null;
  inferredTone: string;
  inferredSummary: string | null;
  confidence: "high" | "medium" | "low";
};

export type GoogleSession = {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  email?: string;
};

export type WorkflowResult =
  | { type: "clarify"; question: string; intent: DraftEmailIntent }
  | { type: "error"; message: string }
  | { type: "action_card"; card: ActionCardData; intent: DraftEmailIntent }
  | { type: "speak"; message: string };
