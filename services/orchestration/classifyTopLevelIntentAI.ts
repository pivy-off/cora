import type { TopLevelAIClassification, TopLevelIntent } from "@/lib/types";
import { isOpenAIQuotaOrRateLimitStatus } from "@/lib/openaiQuota";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export const AI_CONFIDENCE_THRESHOLD = 0.75;

const VALID_INTENTS: readonly TopLevelIntent[] = [
  "conversation",
  "thinking_partner",
  "task_capture",
  "daily_briefing",
  "calendar",
  "email",
  "memory_teaching",
  "unknown",
];

export function isTopLevelIntentAIAvailable(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

const SYSTEM_PROMPT = `You classify voice transcripts for Cora, a voice-first personal Chief of Staff and life operating system.
Cora is NOT an email app — email is one capability under "Act". Prefer talk, remember, plan, and review when the user is not clearly asking to reach out to someone.

Respond ONLY with valid JSON matching this schema:
{
  "intent": "conversation" | "thinking_partner" | "task_capture" | "daily_briefing" | "calendar" | "email" | "memory_teaching" | "unknown",
  "confidence": number between 0 and 1,
  "reasoning": string,
  "normalizedMeaning": string,
  "extracted": {
    "taskTitle": string optional,
    "recipientName": string optional,
    "timeframe": string optional,
    "emotion": string optional,
    "memoryFact": string optional
  }
}

Understand casual, slang, incomplete, and emotional language — not just formal commands.

Intent definitions:
- conversation: greetings, small talk, "what's up", "how are you"
- thinking_partner: emotional distress, overwhelm, advice, brainstorming, decision help, venting ("I'm cooked", "I'm so behind", "what should I do tonight" as life advice)
- task_capture: reminders, todos, commitments ("gotta finish X", "don't let me forget", "remember to email Rachel tomorrow")
- daily_briefing: schedule/day overview ("what do I have today", "what's my day looking like", "what am I forgetting today")
- calendar: scheduling meetings, checking availability, moving events
- email: reading/checking inbox ("check my email", "read the email from X", "what did X send"), summarizing ("summarize that email"), OR drafting/sending ("email Rachel about…", "send email to X")
- NEVER classify read/check/find/look-at email requests as compose — they are still email top-level; sub-intent handles read vs compose
- memory_teaching: teaching Cora facts/preferences ("remember that Rachel is my supervisor", "I prefer short emails")
- unknown: genuinely unclear

Safety rules (critical):
- NEVER classify as email unless there is a clear communication target OR email-like action (hit up, reach out, message, email, tell X that...)
- NEVER classify emotional distress as task_capture — use thinking_partner
- "remember to ..." is task_capture, NOT memory_teaching
- "remember that ..." is memory_teaching
- If uncertain, use unknown with confidence below 0.75
- NEVER default to email

Examples:
"bro im cooked ngl" → thinking_partner, emotion: overwhelmed
"i gotta lock in on my notebook tonight" → task_capture, taskTitle: finish notebook, timeframe: tonight
"check the email from Egencia" → email
"read my email from MLT" → email
"summarize that email" → email
"email Egencia about my booking" → email
"can you hit up Sabrina" → email, recipientName: Sabrina
"what's the move today" → daily_briefing if asking about schedule/tasks; thinking_partner if asking for life advice
"don't let me forget Rachel tomorrow" → task_capture (reminder about Rachel, not email)
"remember Rachel is my Vanderbilt supervisor" → memory_teaching`;

function isValidIntent(value: string): value is TopLevelIntent {
  return (VALID_INTENTS as readonly string[]).includes(value);
}

function clampConfidence(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function hasEmailActionSignal(text: string): boolean {
  return (
    /\b(?:check|read|find|look\s+at)\s+(?:the\s+)?(?:my\s+)?(?:e-?mail|mail|inbox)\b/i.test(
      text
    ) ||
    /\b(?:email|e-mail|hit up|reach out|message|write to|send|tell|draft|compose|follow up|reply to|text)\b/i.test(
      text
    )
  );
}

function hasRememberToReminder(text: string): boolean {
  return /\bremember\s+to\b/i.test(text);
}

function hasRememberThatTeaching(text: string): boolean {
  return /\bremember\s+that\b/i.test(text);
}

/** Post-process AI output with deterministic safety overrides */
export function sanitizeAIClassification(
  raw: TopLevelAIClassification,
  transcript: string
): TopLevelAIClassification {
  let { intent, confidence } = raw;
  const lower = transcript.toLowerCase();

  if (hasRememberToReminder(transcript) && intent === "memory_teaching") {
    intent = "task_capture";
    confidence = Math.max(confidence, 0.85);
  }

  if (hasRememberThatTeaching(transcript) && intent === "task_capture") {
    intent = "memory_teaching";
    confidence = Math.max(confidence, 0.85);
  }

  const emotion = raw.extracted?.emotion?.toLowerCase() ?? "";
  const distressSignals =
    /\b(cooked|overwhelmed|stressed|anxious|freaking|panicking|burned out|so behind|ngl)\b/i.test(
      lower
    ) || ["overwhelmed", "stressed", "anxious", "distressed", "cooked"].includes(emotion);

  if (intent === "task_capture" && distressSignals) {
    intent = "thinking_partner";
    confidence = Math.max(confidence, 0.8);
  }

  if (intent === "email") {
    const hasRecipient =
      Boolean(raw.extracted?.recipientName?.trim()) ||
      /\b(?:to|up)\s+[A-Z][a-z]+/i.test(transcript);
    if (!hasRecipient && !hasEmailActionSignal(transcript)) {
      intent = "unknown";
      confidence = Math.min(confidence, 0.4);
    } else if (!hasRecipient) {
      confidence = Math.min(confidence, 0.65);
    }
  }

  return { ...raw, intent, confidence };
}

function parseAIResponse(content: string, transcript: string): TopLevelAIClassification {
  const parsed = JSON.parse(content) as Partial<TopLevelAIClassification>;
  const intent = isValidIntent(parsed.intent ?? "")
    ? parsed.intent!
    : "unknown";

  const classification: TopLevelAIClassification = {
    intent,
    confidence: clampConfidence(parsed.confidence),
    reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : undefined,
    normalizedMeaning:
      typeof parsed.normalizedMeaning === "string"
        ? parsed.normalizedMeaning
        : undefined,
    extracted:
      parsed.extracted && typeof parsed.extracted === "object"
        ? {
            taskTitle:
              typeof parsed.extracted.taskTitle === "string"
                ? parsed.extracted.taskTitle
                : undefined,
            recipientName:
              typeof parsed.extracted.recipientName === "string"
                ? parsed.extracted.recipientName
                : undefined,
            timeframe:
              typeof parsed.extracted.timeframe === "string"
                ? parsed.extracted.timeframe
                : undefined,
            emotion:
              typeof parsed.extracted.emotion === "string"
                ? parsed.extracted.emotion
                : undefined,
            memoryFact:
              typeof parsed.extracted.memoryFact === "string"
                ? parsed.extracted.memoryFact
                : undefined,
          }
        : undefined,
  };

  return sanitizeAIClassification(classification, transcript);
}

/**
 * Server-side OpenAI top-level intent classification.
 * Called from /api/classify-intent — not from client bundles.
 */
export async function classifyTopLevelIntentAI(
  transcript: string
): Promise<TopLevelAIClassification> {
  if (!isTopLevelIntentAIAvailable()) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  const text = transcript.trim();
  if (!text) {
    return { intent: "unknown", confidence: 0 };
  }

  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
    }),
  });

  if (!res.ok) {
    if (isOpenAIQuotaOrRateLimitStatus(res.status)) {
      throw new Error(`OpenAI quota/rate limit: ${res.status}`);
    }
    throw new Error(`OpenAI error: ${res.status}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return parseAIResponse(content, text);
}
