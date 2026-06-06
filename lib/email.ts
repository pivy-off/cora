import type { GeneratedEmail } from "./types";

type GenerateEmailInput = {
  recipientName: string;
  messageSummary: string;
  tone: string;
  context?: string;
  isFollowUp?: boolean;
};

/** Mock email generation when no LLM key is available. */
export function mockGenerateEmail(input: GenerateEmailInput): GeneratedEmail {
  const { recipientName, messageSummary, tone, isFollowUp, context } = input;
  const firstName = recipientName.split(" ")[0] || recipientName;

  const toneOpeners: Record<string, string> = {
    professional: "I hope this message finds you well.",
    friendly: "Hope you're having a great day!",
    casual: "Hey!",
    formal: "Dear colleague,",
  };

  const opener = toneOpeners[tone.toLowerCase()] ?? toneOpeners.professional;

  let subject: string;
  if (isFollowUp) {
    subject = context?.includes("Prior interaction:")
      ? `Follow-up: ${messageSummary}`
      : `Following up — ${capitalizeFirst(messageSummary)}`;
  } else {
    const subjectMap: Record<string, string> = {
      professional: `Update: ${capitalizeFirst(messageSummary)}`,
      friendly: `Quick note — ${messageSummary}`,
      casual: messageSummary,
      formal: `Regarding: ${capitalizeFirst(messageSummary)}`,
    };
    subject =
      subjectMap[tone.toLowerCase()] ??
      `Re: ${capitalizeFirst(messageSummary)}`;
  }

  const followUpLine = isFollowUp
    ? "I wanted to follow up on my previous message.\n\n"
    : "";

  const body = `Hi ${firstName},

${opener}

${followUpLine}I wanted to let you know that ${messageSummary}.

Please let me know if you have any questions.

Best regards`;

  return { subject, body };
}

function capitalizeFirst(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
