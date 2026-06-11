import type { DraftEmailIntent, WorkflowAction } from "@/lib/types";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function extractIntent(transcript: string): Promise<DraftEmailIntent> {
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
  const system = `You extract workflow intent from voice commands. Respond ONLY with valid JSON.
Schema:
{
  "action": "draft_email" | "follow_up" | "reply" | "schedule_meeting" | "daily_briefing" | "unknown",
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
- daily_briefing (user asks about their day, schedule today, briefing, priorities)
Examples of daily_briefing: "What do I have today?", "Brief me for today", "What's my day looking like?"
If user says "follow up with X" or "reply to X" without message, use context hints in the transcript.
If missing critical info, set needsClarification true with a short question.
For daily_briefing, set needsClarification false and leave recipientName empty.`;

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

  if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);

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
  const text = transcript.trim();
  const lower = text.toLowerCase();

  let action: WorkflowAction = "draft_email";
  if (
    /\b(what do i have today|what'?s my schedule(?:\s+today)?|brief me(?:\s+for\s+today)?|what'?s my day(?:\s+looking\s+like)?|daily briefing|my day today)\b/i.test(
      lower
    )
  ) {
    action = "daily_briefing";
  } else if (/\bfollow\s*up\b/i.test(lower)) action = "follow_up";
  else if (/\breply\s+to\b/i.test(lower)) action = "reply";
  else if (/\bschedule\b/i.test(lower)) action = "schedule_meeting";

  const emailMatch = text.match(
    /(?:email|e-mail|write to|send (?:an )?email to|follow\s*up\s+with|reply\s+to|tell)\s+([A-Za-z]+(?:\s+[A-Za-z]+)?)/i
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

  if (action === "daily_briefing") {
    return {
      action,
      recipientName: "",
      tone: "professional",
      messageSummary: "",
      needsClarification: false,
      clarifyingQuestion: null,
      isFollowUp: false,
      contextInteractionId: null,
    };
  }

  const needsClarification =
    Boolean(recipientName) &&
    !messageSummary.trim() &&
    action !== "schedule_meeting";

  return {
    action,
    recipientName,
    tone,
    messageSummary,
    needsClarification,
    clarifyingQuestion: needsClarification
      ? `What would you like to tell ${recipientName.split(" ")[0] || recipientName}?`
      : null,
    isFollowUp,
    contextInteractionId: null,
  };
}
