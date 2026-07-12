import type { DraftEmailIntent, WorkflowAction } from "@/lib/types";
import { isOpenAIQuotaOrRateLimitStatus } from "@/lib/openaiQuota";
import {
  isDraftEmailIntent,
  isReadStyleEmailUtterance,
  classifyEmailIntent,
} from "@/services/orchestration/classifyEmailIntent";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function extractIntent(transcript: string): Promise<DraftEmailIntent> {
  const emailSubIntent = classifyEmailIntent(transcript);
  if (!isDraftEmailIntent(emailSubIntent) || isReadStyleEmailUtterance(transcript)) {
    throw new Error(
      `extractIntent blocked for read/summarize utterance: ${emailSubIntent}`
    );
  }

  if (hasOpenAIKey()) {
    try {
      return await extractIntentWithOpenAI(transcript);
    } catch (e) {
      console.error("[ai/intent] OpenAI failed:", e);
    }
  }
  return mockExtractIntent(transcript);
}

async function extractIntentWithOpenAI(
  transcript: string
): Promise<DraftEmailIntent> {
  const system = `You extract email workflow sub-intent for COMPOSE and REPLY only.
The user wants to draft or send — not read or summarize.
Respond ONLY with valid JSON.
Schema:
{
  "action": "draft_email" | "follow_up" | "reply" | "schedule_meeting" | "unknown",
  "recipientName": string,
  "tone": string,
  "messageSummary": string,
  "needsClarification": boolean,
  "clarifyingQuestion": string | null,
  "isFollowUp": boolean
}
Actions:
- draft_email (new email)
- follow_up (continue prior thread)
- reply (respond to someone)
- schedule_meeting (calendar — extract details if present)
If user says "follow up with X" or "reply to X" without message, use context hints in the transcript.
If missing critical info, set needsClarification true with a short question.`;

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
        { role: "system", content: system },
        { role: "user", content: transcript },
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
  const parsed = JSON.parse(
    data.choices?.[0]?.message?.content ?? "{}"
  ) as DraftEmailIntent;

  return normalizeIntent(parsed);
}

function normalizeIntent(parsed: Partial<DraftEmailIntent>): DraftEmailIntent {
  const action = (parsed.action ?? "draft_email") as WorkflowAction;
  return {
    action,
    recipientName: parsed.recipientName ?? "",
    tone: parsed.tone ?? "professional",
    messageSummary: parsed.messageSummary ?? "",
    needsClarification: Boolean(parsed.needsClarification),
    clarifyingQuestion: parsed.clarifyingQuestion ?? null,
    isFollowUp:
      parsed.isFollowUp ?? (action === "follow_up" || action === "reply"),
    contextInteractionId: parsed.contextInteractionId ?? null,
  };
}

export function mockExtractIntent(transcript: string): DraftEmailIntent {
  const emailSubIntent = classifyEmailIntent(transcript);
  if (!isDraftEmailIntent(emailSubIntent) || isReadStyleEmailUtterance(transcript)) {
    throw new Error(
      `mockExtractIntent blocked for read/summarize utterance: ${emailSubIntent}`
    );
  }

  const text = transcript.trim();
  const lower = text.toLowerCase();

  let action: WorkflowAction = "draft_email";
  if (/\bfollow\s*up\b/i.test(lower)) action = "follow_up";
  else if (/\breply\s+to\b/i.test(lower)) action = "reply";
  else if (/\bschedule\b/i.test(lower)) action = "schedule_meeting";

  const emailMatch = text.match(
    /(?:email|e-mail|write (?:an )?email to|send (?:an )?email to|follow\s*up\s+with|reply\s+to|tell)\s+([A-Za-z]+(?:\s+[A-Za-z]+)?)/i
  );

  let recipientName = "";
  let messageSummary = "";
  let tone = "professional";

  if (emailMatch) recipientName = emailMatch[1].trim();

  const tellMatch = lower.match(
    /(?:and\s+)?tell\s+(?:her|him|them)\s+(?:that\s+)?(?:i\s+)?(.+?)(?:\.|,|\s+make it|$)/i
  );
  if (tellMatch) messageSummary = tellMatch[1].trim();

  const aboutMatch = lower.match(/about\s+(.+?)(?:\.|,|\s+make it|$)/i);
  if (aboutMatch && !messageSummary) messageSummary = aboutMatch[1].trim();

  const completedMatch = lower.match(
    /(?:i\s+)?completed?\s+(?:the\s+)?(.+?)(?:\.|,|\s+make it|$)/i
  );
  if (completedMatch && !messageSummary) {
    messageSummary = `I completed the ${completedMatch[1].trim()}`;
  }

  const meetingMatch = lower.match(
    /(?:meeting\s+)?works\s+for\s+me|confirm(?:ing)?\s+(.+)/i
  );
  if (meetingMatch && !messageSummary) {
    messageSummary = meetingMatch[0].includes("works")
      ? "The meeting time works for me"
      : meetingMatch[1]?.trim() ?? "";
  }

  if (/professional|formal/i.test(lower)) tone = "professional";
  else if (/friendly|warm/i.test(lower)) tone = "friendly";

  const isFollowUp = action === "follow_up" || action === "reply";

  const needsClarification = false;

  return {
    action,
    recipientName,
    tone,
    messageSummary,
    needsClarification,
    clarifyingQuestion: null,
    isFollowUp,
    contextInteractionId: null,
  };
}
