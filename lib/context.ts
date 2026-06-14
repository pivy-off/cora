import type {
  ConversationContext,
  DraftEmailIntent,
  MemoryInteraction,
} from "./types";
import {
  getConversationContext,
  getLastInteractionForRecipient,
  getPreferredTone,
} from "./interactionMemory";

const FOLLOW_UP_PATTERNS = [
  /\bfollow\s*up\b/i,
  /\breply\s+to\b/i,
  /\bemail\s+again\b/i,
  /\btell\s+(?:her|him|them)\s+again\b/i,
  /\bcheck\s+in\b/i,
];

const REPLY_PATTERNS = [/\breply\s+to\b/i, /\brespond\s+to\b/i];

export type ContextResolution = {
  intent: Partial<DraftEmailIntent>;
  context: ConversationContext;
  enrichedTranscript?: string;
};

/** Resolve follow-up / reply commands using interaction memory */
export function resolveContext(transcript: string): ContextResolution {
  const lower = transcript.toLowerCase();
  const isFollowUp = FOLLOW_UP_PATTERNS.some((p) => p.test(lower));
  const isReply = REPLY_PATTERNS.some((p) => p.test(lower));

  const recipientName = extractRecipientFromFollowUp(transcript);
  const prior = recipientName
    ? getLastInteractionForRecipient(recipientName)
    : getConversationContext()[0] ?? null;

  const context: ConversationContext = {
    interaction: prior,
    inferredTone: recipientName
      ? getPreferredTone(recipientName)
      : prior?.tone ?? "professional",
    inferredSummary: prior?.messageSummary ?? null,
    confidence: prior ? (recipientName ? "high" : "medium") : "low",
  };

  const intent: Partial<DraftEmailIntent> = {
    action: isReply ? "reply" : isFollowUp ? "follow_up" : "draft_email",
    isFollowUp: isFollowUp || isReply,
    contextInteractionId: prior?.id ?? null,
  };

  if (recipientName) {
    intent.recipientName = recipientName;
  }

  if ((isFollowUp || isReply) && prior && !hasExplicitMessage(lower)) {
    intent.tone = context.inferredTone;
    intent.messageSummary =
      isReply && prior.subject
        ? `Follow up regarding: ${prior.subject}`
        : `Follow up on: ${prior.messageSummary}`;
    intent.needsClarification = false;
  } else if ((isFollowUp || isReply) && !prior) {
    intent.needsClarification = true;
    intent.clarifyingQuestion = recipientName
      ? `I don't have recent context for ${recipientName}. What should I say?`
      : "Who would you like to follow up with?";
  }

  const enrichedTranscript =
    prior && (isFollowUp || isReply)
      ? `${transcript} [context: prior email to ${prior.recipientName} about "${prior.messageSummary}", tone ${prior.tone}]`
      : transcript;

  return { intent, context, enrichedTranscript };
}

function extractRecipientFromFollowUp(transcript: string): string {
  const patterns = [
    /(?:follow\s*up\s+with|reply\s+to|email|tell|message)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
    /(?:with|to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  ];

  for (const p of patterns) {
    const m = transcript.match(p);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

function hasExplicitMessage(lower: string): boolean {
  return (
    /\btell\b/.test(lower) ||
    /\babout\b/.test(lower) ||
    /\bthat\b/.test(lower) ||
    /\bsay\b/.test(lower) ||
    /\bcompleted\b/.test(lower) ||
    /\bworks\s+for\s+me\b/.test(lower)
  );
}

/** Merge context resolution into API intent response */
export function mergeContextIntoIntent(
  apiIntent: DraftEmailIntent,
  resolution: ContextResolution
): DraftEmailIntent {
  const { intent, context } = resolution;

  if (!intent.isFollowUp && apiIntent.action === "draft_email") {
    return apiIntent;
  }

  const recipientName =
    apiIntent.recipientName || intent.recipientName || context.interaction?.recipientName || "";

  return {
    ...apiIntent,
    action: intent.action ?? apiIntent.action,
    recipientName,
    tone: apiIntent.tone || intent.tone || context.inferredTone,
    messageSummary:
      apiIntent.messageSummary ||
      intent.messageSummary ||
      context.inferredSummary ||
      "",
    needsClarification:
      apiIntent.needsClarification ?? intent.needsClarification ?? false,
    clarifyingQuestion:
      apiIntent.clarifyingQuestion ?? intent.clarifyingQuestion ?? null,
    contextInteractionId:
      intent.contextInteractionId ?? context.interaction?.id ?? null,
    isFollowUp: intent.isFollowUp,
  };
}

export function formatContextForApi(
  interactions: MemoryInteraction[]
): string {
  if (!interactions.length) return "";
  return interactions
    .slice(0, 3)
    .map(
      (i) =>
        `- ${i.timestamp}: emailed ${i.recipientName} (${i.tone}) about "${i.messageSummary}"`
    )
    .join("\n");
}
