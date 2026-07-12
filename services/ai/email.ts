import { mockGenerateEmail } from "@/lib/email";
import type { GeneratedEmail } from "@/lib/types";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

type GenerateEmailInput = {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
  isFollowUp?: boolean;
  senderName?: string;
};

export async function generateEmailContent(
  input: GenerateEmailInput
): Promise<GeneratedEmail> {
  if (hasOpenAIKey()) {
    try {
      return await generateEmailWithOpenAI(input);
    } catch (e) {
      console.error("[ai/email] OpenAI failed:", e);
    }
  }
  return mockGenerateEmail(input);
}

async function generateEmailWithOpenAI(
  input: GenerateEmailInput
): Promise<GeneratedEmail> {
  const system = `You write polished, professional email drafts. Respond ONLY with JSON: {"subject":"...","body":"..."}.
Rules:
- Rewrite the user's dictation into clear prose; never copy it verbatim.
- Include a greeting, a concise body, and a closing with the sender's name when provided.
- Preserve the requested tone (professional, casual, concise, warm, urgent, formal).
- Do not invent facts, commitments, dates, or details the user did not state.
- Keep it brief. Plain text body with line breaks. ${input.isFollowUp ? "This is a follow-up — reference prior context naturally." : ""}`;

  const user = `Recipient: ${input.recipientName}
Message: ${input.messageSummary}
Tone: ${input.tone}
${input.senderName ? `Sender: ${input.senderName}` : ""}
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
