import type { GeneratedEmail } from "./types";

type GenerateEmailInput = {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
  isFollowUp?: boolean;
  senderName?: string;
};

const TONE_CLOSINGS: Record<string, string> = {
  professional: "Best regards",
  formal: "Sincerely",
  friendly: "Warmly",
  warm: "Warmly",
  casual: "Thanks",
  concise: "Best",
  urgent: "Thanks",
};

/**
 * Deterministic email fallback used when no OpenAI key is available.
 *
 * Produces a real draft — subject, greeting, concise body, closing, signature —
 * without inventing facts beyond what the user said. It rewrites imperative
 * phrasing ("Tell her ...") into first person and never simply pastes the raw
 * transcript.
 */
export function mockGenerateEmail(input: GenerateEmailInput): GeneratedEmail {
  const { recipientName, messageSummary, tone, isFollowUp, senderName } = input;
  const firstName = recipientName.split(" ")[0] || recipientName;
  const normalizedTone = tone.trim().toLowerCase();

  const bodyText = normalizeMessageToBody(messageSummary);
  const subject = buildSubject(bodyText, normalizedTone, Boolean(isFollowUp));
  const closing = TONE_CLOSINGS[normalizedTone] ?? "Best regards";

  const followUpLine = isFollowUp
    ? "I wanted to follow up on my previous note.\n\n"
    : "";

  const signature = senderName?.trim()
    ? `${closing},\n${senderName.trim()}`
    : `${closing},`;

  const body = `Hi ${firstName},

${followUpLine}${bodyText}

${signature}`;

  return { subject, body };
}

/** Rewrite an imperative dictation into a concise first-person statement. */
function normalizeMessageToBody(summary: string): string {
  let s = (summary ?? "").trim();
  if (!s) return "I wanted to reach out.";

  s = s.replace(
    /^(?:please\s+)?(?:tell|let|remind|ask|inform|notify)\s+(?:her|him|them|[a-z]+)\s+(?:that\s+|about\s+)?/i,
    ""
  );
  s = s.replace(/^say\s+(?:that\s+)?/i, "");
  s = s.replace(/^(?:that\s+)/i, "");
  s = s.trim();
  s = capitalizeFirst(s);
  if (!/[.!?]$/.test(s)) s += ".";
  return s;
}

/** Derive a short, non-transcript subject line. */
function buildSubject(
  bodyText: string,
  tone: string,
  isFollowUp: boolean
): string {
  const topicMatch = bodyText.match(
    /\b(?:the|my|our|a|an|your)\s+([a-z][a-z-]{2,20})\b/i
  );
  const topic = topicMatch?.[1];

  if (isFollowUp) {
    return topic ? `Following Up: ${titleCase(topic)}` : "Following Up";
  }
  if (topic) {
    return `${titleCase(topic)} Update`;
  }
  if (tone === "urgent") return "Time-Sensitive";
  if (tone === "casual" || tone === "friendly" || tone === "warm") {
    return "Quick Note";
  }
  return "Quick Update";
}

function capitalizeFirst(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .map((w) => capitalizeFirst(w))
    .join(" ");
}
