import type {
  TopLevelAIClassification,
  TopLevelClassification,
  TopLevelIntent,
} from "@/lib/types";
import { parseJsonResponse } from "@/lib/fetchJson";
import {
  markClassifyIntentCalled,
  setTopLevelRouting,
} from "@/lib/costDebug";
import { isOpenAIQuotaOrRateLimitStatus } from "@/lib/openaiQuota";
import {
  AI_CONFIDENCE_THRESHOLD,
} from "./classifyTopLevelIntentAI";

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

/** Strong teaching signals — excludes "remember to …" reminders */
const MEMORY_TEACHING_PATTERNS = [
  /\bremember\s+that\b/i,
  /\bremember\s+this\s*:/i,
  /\bi want you to remember that\b/i,
  /\b(?:for\s+)?next time,?\s+i prefer\b/i,
  /\bi prefer\b/i,
  /\bi usually prefer\b/i,
  /\b(?!this|that|it|there|here\b)([A-Za-z][A-Za-z\s.'-]{0,40})\s+is\s+my\b/i,
];

const THINKING_PARTNER_PATTERNS = [
  /\bi'?m overwhelmed\b/i,
  /\bi am overwhelmed\b/i,
  /\bi'?m stressed\b/i,
  /\bi am stressed\b/i,
  /\bhelp me think through\b/i,
  /\bhelp me think\b/i,
  /\bcan we brainstorm\b/i,
  /\bbrainstorm\b/i,
  /\bwhat should i do\b/i,
  /\bshould i .+\s+or\s+.+/i,
  /\bi don'?t know what to focus on\b/i,
  /\btalk me through\b/i,
  /\bi need advice\b/i,
  /\bhelp me decide\b/i,
  /\bi need help deciding\b/i,
  /\bi need to think\b/i,
  /\bi need to talk\b/i,
  /\bi need to figure out\b/i,
  /\bthink through\b/i,
  /\bcan we talk\b/i,
];

const TASK_CAPTURE_PATTERNS = [
  /^remind me\b/i,
  /^don't forget\b/i,
  /^do not forget\b/i,
  /^don'?t let me forget\b/i,
  /^remember to\b/i,
  /^i need to\b/i,
  /^i have to\b/i,
  /^i should\b/i,
  /^i must\b/i,
  /^make sure to\b/i,
  /^add .+ to my tasks?\b/i,
  /^add .+ to my list\b/i,
  /\bi gotta\b/i,
  /\bi got to\b/i,
  /\bgotta finish\b/i,
  /\bneed to finish\b/i,
  /\block in on\b/i,
];

/** Phrases that start like tasks but are thinking-partner requests */
const TASK_CAPTURE_EXCLUSIONS = [
  /^i need to think\b/i,
  /^i need advice\b/i,
  /^i need help deciding\b/i,
  /^i need to talk\b/i,
  /^i need to figure out\b/i,
];

const DAILY_BRIEFING_PATTERNS = [
  /\bwhat do i have today\b/i,
  /\bwhat'?s on (?:my )?(?:schedule|plate|agenda)(?:\s+today)?\b/i,
  /\bwhat should i focus on\b/i,
  /\bbrief me\b/i,
  /\bdaily briefing\b/i,
  /\bwhat do i need to do\b/i,
  /\bwhat'?s my (?:day|schedule)(?:\s+today|\s+looking\s+like)?\b/i,
  /\bwhat am i doing today\b/i,
  /\bmy day today\b/i,
  /\bwhat am i forgetting\b/i,
  /\bwhat'?s the move today\b/i,
];

const CALENDAR_PATTERNS = [
  /\bschedule\s+(?:a\s+)?meeting\b/i,
  /\bwhen am i free\b/i,
  /\badd (?:this|it) to my calendar\b/i,
  /\bmove my meeting\b/i,
  /\bbook\s+(?:a\s+)?(?:meeting|time)\b/i,
  /\bput (?:this|it) on my calendar\b/i,
];

const CONVERSATION_PATTERNS = [
  /^(?:hi|hello|hey)(?:\s+cora|\s+there)?[!.?\s]*$/i,
  /\bhey\s+cora\b/i,
  /\bhi\s+cora\b/i,
  /\bhello\s+cora\b/i,
  /\bwhat'?s up\b/i,
  /\bhow are you\b/i,
  /\bwhat can you do\b/i,
];

const EMAIL_PATTERNS = [
  /\b(?:email|e-mail)\s+[A-Za-z]/i,
  /\bdraft\s+(?:an\s+)?email\s+(?:to\s+)?[A-Za-z]/i,
  /\bsend\s+(?:a\s+)?(?:draft|email)\s+to\b/i,
  /\bsend\s+[A-Za-z][A-Za-z\s.'-]*\s+a\s+note\b/i,
  /\bwrite\s+(?:an\s+)?email\s+to\b/i,
  /\bwrite\s+[A-Za-z][A-Za-z\s.'-]*\s+a\s+note\b/i,
  /\bcompose\s+(?:a\s+)?message\s+to\s+[A-Za-z]/i,
  /\bdraft\s+a\s+note\s+for\s+[A-Za-z]/i,
  /\breach\s+out\s+to\s+[A-Za-z]/i,
  /\bhit\s+up\s+[A-Za-z]/i,
  /\bfollow\s*up\s+with\b/i,
  /\breply\s+to\b/i,
  /\bmessage\s+[A-Za-z]/i,
  /\btell\s+[A-Za-z]+\s+(?:that|about)\b/i,
];

const THINKING_SLANG_PATTERNS = [
  /\bi'?m\s+(?:so\s+)?(?:cooked|done|fried)\b/i,
  /\bbro\s+i'?m\s+cooked\b/i,
  /\b(?:i am|i'm)\s+so\s+behind\b/i,
  /\bngl\b/i,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

function matchesTaskCapture(text: string): boolean {
  if (matchesAny(text, TASK_CAPTURE_EXCLUSIONS)) return false;
  return matchesAny(text, TASK_CAPTURE_PATTERNS);
}

function logRoutingDebug(payload: {
  transcript: string;
  aiIntent?: TopLevelIntent;
  aiConfidence?: number;
  finalIntent: TopLevelIntent;
  source: "ai" | "regex";
  fallbackUsed: boolean;
  reasoning?: string;
}): void {
  if (process.env.NODE_ENV !== "development") return;
  console.debug("[intent-router]", {
    transcript: payload.transcript,
    aiIntent: payload.aiIntent,
    aiConfidence: payload.aiConfidence,
    finalIntent: payload.finalIntent,
    source: payload.source,
    fallbackUsed: payload.fallbackUsed,
    reasoning: payload.reasoning,
  });
}

async function fetchAIClassification(
  transcript: string
): Promise<TopLevelAIClassification | null> {
  markClassifyIntentCalled();
  try {
    const res = await fetch("/api/classify-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
    });

    if (isOpenAIQuotaOrRateLimitStatus(res.status)) {
      if (process.env.NODE_ENV === "development") {
        console.debug("[cora-cost] classify-intent quota/rate-limit — regex fallback");
      }
      return null;
    }

    if (!res.ok) return null;

    const payload = await parseJsonResponse<{
      available?: boolean;
      classification?: TopLevelAIClassification;
      error?: string;
      quotaExceeded?: boolean;
    }>(res);

    if (payload.quotaExceeded || !payload.available || !payload.classification) {
      return null;
    }
    return payload.classification;
  } catch {
    return null;
  }
}

/**
 * Deterministic regex fallback classifier.
 * Order: memory_teaching → thinking_partner → task_capture → daily_briefing
 *        → calendar → conversation → email → unknown
 */
export function classifyTopLevelIntentRegex(
  transcript: string
): TopLevelClassification {
  const text = normalize(transcript);
  if (!text) {
    return { intent: "unknown", transcript: text, source: "regex" };
  }

  let intent: TopLevelIntent = "unknown";

  if (matchesAny(text, MEMORY_TEACHING_PATTERNS)) {
    intent = "memory_teaching";
  } else if (
    matchesAny(text, THINKING_PARTNER_PATTERNS) ||
    matchesAny(text, THINKING_SLANG_PATTERNS)
  ) {
    intent = "thinking_partner";
  } else if (matchesTaskCapture(text)) {
    intent = "task_capture";
  } else if (matchesAny(text, DAILY_BRIEFING_PATTERNS)) {
    intent = "daily_briefing";
  } else if (matchesAny(text, CALENDAR_PATTERNS)) {
    intent = "calendar";
  } else if (matchesAny(text, CONVERSATION_PATTERNS)) {
    intent = "conversation";
  } else if (matchesAny(text, EMAIL_PATTERNS)) {
    intent = "email";
  }

  return { intent, transcript: text, source: "regex" };
}

/**
 * Hybrid classifier: AI first (when available), regex fallback.
 * Never defaults to email.
 */
export async function classifyTopLevelIntent(
  transcript: string
): Promise<TopLevelClassification> {
  const text = normalize(transcript);
  if (!text) {
    return { intent: "unknown", transcript: text, source: "regex", fallbackUsed: true };
  }

  const ai = await fetchAIClassification(text);

  if (ai && ai.confidence >= AI_CONFIDENCE_THRESHOLD) {
    const result: TopLevelClassification = {
      intent: ai.intent,
      transcript: text,
      source: "ai",
      confidence: ai.confidence,
      reasoning: ai.reasoning,
      normalizedMeaning: ai.normalizedMeaning,
      fallbackUsed: false,
    };
    setTopLevelRouting(result.intent, {
      fallbackUsed: false,
      source: "ai",
      confidence: ai.confidence,
    });
    logRoutingDebug({
      transcript: text,
      aiIntent: ai.intent,
      aiConfidence: ai.confidence,
      finalIntent: result.intent,
      source: "ai",
      fallbackUsed: false,
      reasoning: ai.reasoning,
    });
    return result;
  }

  const regex = classifyTopLevelIntentRegex(text);
  const result: TopLevelClassification = {
    ...regex,
    fallbackUsed: true,
    confidence: ai?.confidence,
    reasoning: ai?.reasoning,
  };

  setTopLevelRouting(result.intent, {
    fallbackUsed: true,
    source: "regex",
    confidence: ai?.confidence,
  });

  logRoutingDebug({
    transcript: text,
    aiIntent: ai?.intent,
    aiConfidence: ai?.confidence,
    finalIntent: result.intent,
    source: "regex",
    fallbackUsed: true,
    reasoning: ai?.reasoning,
  });

  return result;
}
