import { mockGenerateEmail } from "@/lib/email";
import type { GeneratedEmail } from "@/lib/types";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function generateEmailContent(input: {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
  isFollowUp?: boolean;
}): Promise<GeneratedEmail> {
  if (hasOpenAIKey()) {
    try {
      return await generateEmailWithOpenAI(input);
    } catch (e) {
      console.error("[ai/email] OpenAI failed:", e);
    }
  }
  return mockGenerateEmail(input);
}

async function generateEmailWithOpenAI(input: {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
  isFollowUp?: boolean;
}): Promise<GeneratedEmail> {
  const system = `You write concise email drafts. Respond ONLY with JSON: {"subject":"...","body":"..."}.
Plain text body with line breaks. Match tone. ${input.isFollowUp ? "This is a follow-up — reference prior context naturally." : ""}`;

  const user = `Recipient: ${input.recipientName}
Message: ${input.messageSummary}
Tone: ${input.tone}
${input.context ? `Context: ${input.context}` : ""}`;

  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.5,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);

  const data = await res.json();
  return JSON.parse(data.choices?.[0]?.message?.content) as GeneratedEmail;
}
