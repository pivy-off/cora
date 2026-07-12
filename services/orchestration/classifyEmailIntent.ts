import type { EmailIntent } from "@/lib/types";

export type EmailSearchHints = {
  sender?: string;
  topic?: string;
};

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

/**
 * Read / inspect inbox — never draft.
 * Must win over compose patterns like "email from X".
 */
const EMAIL_READ_PATTERNS = [
  /\b(?:check|read|find|look\s+at|open|get|show)\s+(?:me\s+)?(?:(?:the\s+)?(?:my\s+)?)?(?:(?:latest|last|newest|recent)\s+)?(?:e-?mail|mail|inbox)\b/i,
  /\b(?:check|read|find|look\s+at)\s+(?:the\s+)?(?:my\s+)?(?:e-?mail|mail)\s+from\b/i,
  /\b(?:check|read|find|look\s+at)\s+(?:the\s+)?(?:e-?mail|mail)\s+about\b/i,
  /\bfind\s+(?:the\s+)?(?:(?:latest|last|newest|recent)\s+)?(?:e-?mail|mail)\s+from\b/i,
  /\bwhat\s+did\s+[A-Za-z][A-Za-z0-9.'\s-]{1,40}\s+send(?:\s+me)?\b/i,
  /\bany\s+new\s+(?:e-?mail|mail|messages?)\b/i,
  /\bwhat'?s\s+in\s+my\s+inbox\b/i,
  /\bwho\s+emailed\s+me\b/i,
];

/** Summarize — never draft */
const EMAIL_SUMMARIZE_PATTERNS = [
  /\bsummarize\s+(?:that|the|this)\s+(?:e-?mail|mail)\b/i,
  /\bwhat\s+is\s+(?:that|the|this)\s+(?:e-?mail|mail)\s+about\b/i,
  /\bwhat'?s\s+(?:that|the|this)\s+(?:e-?mail|mail)\s+about\b/i,
  /\bgive\s+me\s+(?:a\s+)?summary\s+of\s+(?:that|the|this)\s+(?:e-?mail|mail)\b/i,
  /\bwhat(?:'s| is)\s+(?:this|that)\s+about\b/i,
  /\btl;?dr\b/i,
  /\bbreak\s+(?:that|the|this)\s+(?:e-?mail|mail)\s+down\b/i,
];

/** Reply — draft mode */
const EMAIL_REPLY_PATTERNS = [
  /\breply\s+to\s+(?:that|the|this)\s+(?:e-?mail|mail)\b/i,
  /\brespond\s+to\s+(?:that|the|this)\s+(?:e-?mail|mail)\b/i,
  /\breply\s+to\s+them\b/i,
  /\brespond\s+to\s+them\b/i,
  /\breply\s+to\b/i,
  /\brespond\s+to\b/i,
  /\bwrite\s+back\b/i,
  /\bsend\s+(?:a\s+)?reply\b/i,
  /^respond\b/i,
  /^reply\b/i,
];

/** Compose / send — draft mode. Must NOT match read-style "email from …" */
const EMAIL_COMPOSE_PATTERNS = [
  /\b(?:email|e-mail)\s+(?!from\b)[A-Za-z][A-Za-z0-9.'\s-]*\s+about\b/i,
  /\b(?:email|e-mail)\s+to\s+[A-Za-z]/i,
  /\bdraft\s+(?:an\s+)?(?:e-?mail|mail)\b/i,
  /\bsend\s+(?:a\s+)?(?:draft|e-?mail|mail)\s+to\b/i,
  /\bsend\s+[A-Za-z][A-Za-z\s.'-]*\s+a\s+note\b/i,
  /\bwrite\s+(?:an\s+)?(?:e-?mail|mail)\s+to\b/i,
  /\bwrite\s+[A-Za-z][A-Za-z\s.'-]*\s+a\s+note\b/i,
  /\bcompose\s+(?:a\s+)?(?:message|e-?mail|mail)\s+to\s+[A-Za-z]/i,
  /\bdraft\s+a\s+note\s+for\s+[A-Za-z]/i,
  /\breach\s+out\s+to\s+[A-Za-z]/i,
  /\bhit\s+up\s+[A-Za-z]/i,
  /\bfollow\s*up\s+with\b/i,
  /\bmessage\s+[A-Za-z]/i,
  /\btell\s+[A-Za-z]+\s+(?:that|about)\b/i,
];

export function isReadStyleEmailUtterance(transcript: string): boolean {
  return matchesAny(normalize(transcript), EMAIL_READ_PATTERNS);
}

export function isEmailTopLevelUtterance(transcript: string): boolean {
  const text = normalize(transcript);
  if (!text) return false;
  return (
    matchesAny(text, EMAIL_READ_PATTERNS) ||
    matchesAny(text, EMAIL_SUMMARIZE_PATTERNS) ||
    matchesAny(text, EMAIL_REPLY_PATTERNS) ||
    matchesAny(text, EMAIL_COMPOSE_PATTERNS)
  );
}

/**
 * Classify email sub-intent.
 * Order: summarize → read → reply → compose.
 */
export function classifyEmailIntent(transcript: string): EmailIntent {
  const text = normalize(transcript);
  if (!text) return "email_compose";

  if (matchesAny(text, EMAIL_SUMMARIZE_PATTERNS)) {
    return "email_summarize";
  }
  if (isReadStyleEmailUtterance(text)) {
    return "email_read";
  }
  if (matchesAny(text, EMAIL_REPLY_PATTERNS)) {
    return "email_reply";
  }
  if (matchesAny(text, EMAIL_COMPOSE_PATTERNS)) {
    return "email_compose";
  }
  return "email_compose";
}

export function isDraftEmailIntent(intent: EmailIntent): boolean {
  return intent === "email_reply" || intent === "email_compose";
}

export function logEmailIntentDecision(raw: string, emailIntent: EmailIntent): void {
  console.debug("[cora-email-intent]", {
    raw: raw.trim(),
    emailIntent,
    willDraft: isDraftEmailIntent(emailIntent),
    willRead: emailIntent === "email_read" || emailIntent === "email_summarize",
  });
}

/** Sender/topic hints for Gmail search */
export function extractEmailSearchHints(transcript: string): EmailSearchHints {
  const text = normalize(transcript);
  const hints: EmailSearchHints = {};

  const fromAfterMail = text.match(
    /\b(?:e-?mail|mail)\s+from\s+([A-Za-z][A-Za-z0-9.'\s-]{1,40})(?:\s+about\b|\s*$|[.,!?])/i
  );
  const fromGeneral = text.match(
    /\bfrom\s+([A-Za-z][A-Za-z0-9.'\s-]{1,40})(?:\s+about\b|\s*$|[.,!?])/i
  );
  const whatDidSend = text.match(
    /\bwhat\s+did\s+([A-Za-z][A-Za-z0-9.'\s-]{1,40})\s+send(?:\s+me)?\b/i
  );
  const aboutTopic = text.match(
    /\b(?:e-?mail|mail)\s+about\s+(.+?)(?:\s*$|[.,!?])/i
  );

  hints.sender =
    fromAfterMail?.[1]?.trim() ||
    whatDidSend?.[1]?.trim() ||
    fromGeneral?.[1]?.trim();

  if (aboutTopic?.[1]) {
    hints.topic = aboutTopic[1].trim();
  }

  return hints;
}

/** @deprecated Use extractEmailSearchHints */
export function extractSenderHint(transcript: string): string | null {
  return extractEmailSearchHints(transcript).sender ?? null;
}

export function buildGmailSearchQuery(hints: EmailSearchHints): string {
  const parts = ["in:inbox"];
  if (hints.sender) {
    parts.push(`from:${hints.sender.replace(/"/g, "")}`);
  }
  if (hints.topic) {
    parts.push(`subject:${hints.topic.replace(/"/g, "")}`);
  }
  return parts.join(" ");
}
