import type { GmailMessageSummary } from "@/lib/types";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export type EmailInsightResult = {
  summary: string;
  recommendation: string;
};

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function truncateBody(body: string, max = 4000): string {
  const trimmed = body.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max)}…`;
}

export async function buildEmailInsight(
  email: GmailMessageSummary
): Promise<EmailInsightResult> {
  if (hasOpenAIKey()) {
    try {
      return await buildEmailInsightWithOpenAI(email);
    } catch (e) {
      console.error("[ai/emailInsight] OpenAI failed:", e);
    }
  }
  return mockEmailInsight(email);
}

async function buildEmailInsightWithOpenAI(
  email: GmailMessageSummary
): Promise<EmailInsightResult> {
  const system = `You help Cora, a voice-first chief of staff, understand an email for the user.
Respond ONLY with valid JSON:
{
  "summary": string,
  "recommendation": string
}

Rules:
- summary: 1-2 short sentences, plain language, what the email is about and any ask/deadline
- recommendation: one short sentence suggesting a sensible next step (reply, calendar, ignore, follow up) — do NOT draft the email
- No bullet lists, no jargon, contractions OK`;

  const user = `From: ${email.fromName} <${email.from}>
Subject: ${email.subject}

${truncateBody(email.body || email.snippet)}`;

  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI error: ${res.status}`);
  }

  const data = await res.json();
  const parsed = JSON.parse(
    data.choices?.[0]?.message?.content ?? "{}"
  ) as Partial<EmailInsightResult>;

  return {
    summary: parsed.summary?.trim() || mockEmailInsight(email).summary,
    recommendation:
      parsed.recommendation?.trim() || mockEmailInsight(email).recommendation,
  };
}

export function mockEmailInsight(email: GmailMessageSummary): EmailInsightResult {
  const from = email.fromName || email.from.split("@")[0];
  const subject = email.subject?.trim() || "No subject";
  const snippet = (email.snippet || email.body || "").trim().slice(0, 180);

  return {
    summary: snippet
      ? `${from} wrote about "${subject}". ${snippet}`
      : `${from} sent "${subject}".`,
    recommendation: "Want me to draft a reply?",
  };
}

export function formatEmailInsightSpeech(
  email: GmailMessageSummary,
  insight: EmailInsightResult,
  mode: "read" | "summarize"
): string {
  const from = email.fromName || email.from.split("@")[0];
  const subject = email.subject?.trim() || "No subject";

  if (mode === "summarize") {
    return `${insight.summary} ${insight.recommendation}`.trim();
  }

  return `From ${from} — "${subject}". ${insight.summary} ${insight.recommendation}`.trim();
}
