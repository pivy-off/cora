import type { GeneratedEmail } from "./types";

type GenerateEmailInput = {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
};

/** Mock email generation when no LLM key is available. */
export function mockGenerateEmail(input: GenerateEmailInput): GeneratedEmail {
  const { recipientName, messageSummary, tone } = input;
  const firstName = recipientName.split(" ")[0] || recipientName;

  const toneOpeners: Record<string, string> = {
    professional: "I hope this message finds you well.",
    friendly: "Hope you're having a great day!",
    casual: "Hey!",
    formal: "Dear colleague,",
  };

  const opener = toneOpeners[tone.toLowerCase()] ?? toneOpeners.professional;

  const subjectMap: Record<string, string> = {
    professional: `Update: ${capitalizeFirst(messageSummary)}`,
    friendly: `Quick note — ${messageSummary}`,
    casual: messageSummary,
    formal: `Regarding: ${capitalizeFirst(messageSummary)}`,
  };

  const subject =
    subjectMap[tone.toLowerCase()] ??
    `Re: ${capitalizeFirst(messageSummary)}`;

  const body = `Hi ${firstName},

${opener}

I wanted to let you know that ${messageSummary}.

Please let me know if you have any questions.

Best regards`;

  return { subject, body };
}

function capitalizeFirst(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
