import type {
  ActionCardData,
  Contact,
  DraftEmailIntent,
  MemoryInteraction,
  WorkflowResult,
} from "@/lib/types";
import { findBestContact, MOCK_CONTACTS, searchContacts } from "@/lib/contacts";
import {
  mergeContextIntoIntent,
  resolveContext,
  formatContextForApi,
} from "@/lib/context";
import { getConversationContext } from "@/lib/memory";

export type WorkflowInput = {
  transcript: string;
  priorIntent?: DraftEmailIntent;
  memoryContext?: MemoryInteraction[];
  gmailContacts?: Contact[];
};

/** Client-side workflow steps after transcript is ready */
export async function runIntentPhase(
  input: WorkflowInput
): Promise<{ intent: DraftEmailIntent; speak: string }> {
  const resolution = resolveContext(input.transcript);
  const memoryCtx =
    input.memoryContext ??
    getConversationContext(resolution.intent.recipientName);

  const res = await fetch("/api/intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript: resolution.enrichedTranscript ?? input.transcript,
      context: formatContextForApi(memoryCtx),
      priorIntent: input.priorIntent,
    }),
  });

  if (!res.ok) throw new Error("Intent extraction failed");

  let intent = mergeContextIntoIntent(
    (await res.json()) as DraftEmailIntent,
    resolution
  );

  if (input.priorIntent) {
    intent = {
      ...input.priorIntent,
      messageSummary: input.transcript,
      needsClarification: false,
      clarifyingQuestion: null,
    };
  }

  return { intent, speak: "Got it." };
}

export function resolveContact(
  recipientName: string,
  gmailContacts: Contact[] = []
): Contact | null {
  const fromGmail = gmailContacts.find((c) =>
    c.name.toLowerCase().includes(recipientName.toLowerCase())
  );
  if (fromGmail) return fromGmail;

  const memoryRecent = getConversationContext(recipientName)[0];
  if (memoryRecent) {
    return {
      id: `mem_${memoryRecent.recipientEmail}`,
      name: memoryRecent.recipientName,
      email: memoryRecent.recipientEmail,
      source: "memory",
    };
  }

  return findBestContact(recipientName);
}

export function mergeContactSources(gmailContacts: Contact[]): Contact[] {
  const map = new Map<string, Contact>();
  for (const c of MOCK_CONTACTS) map.set(c.email.toLowerCase(), c);
  for (const c of gmailContacts) map.set(c.email.toLowerCase(), c);
  return Array.from(map.values());
}

export async function runEmailGenerationPhase(
  contact: Contact,
  intent: DraftEmailIntent,
  contextSummary?: string
): Promise<GeneratedEmailResult> {
  const res = await fetch("/api/generate-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipientName: contact.name,
      messageSummary: intent.messageSummary,
      tone: intent.tone,
      context: contextSummary,
      isFollowUp: intent.isFollowUp,
    }),
  });

  if (!res.ok) throw new Error("Email generation failed");
  return res.json();
}

type GeneratedEmailResult = { subject: string; body: string };

export async function runFullEmailWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  const { intent, speak } = await runIntentPhase(input);

  if (intent.action === "schedule_meeting") {
    return {
      type: "error",
      message: "Calendar scheduling is coming soon. Try an email command for now.",
    };
  }

  if (!intent.recipientName?.trim()) {
    return {
      type: "error",
      message: "I didn't catch who to email. Try again?",
    };
  }

  if (intent.needsClarification && intent.clarifyingQuestion) {
    return {
      type: "clarify",
      question: intent.clarifyingQuestion,
      intent,
    };
  }

  const contact = resolveContact(
    intent.recipientName,
    input.gmailContacts ?? []
  );

  if (!contact) {
    return {
      type: "error",
      message: `I couldn't find ${intent.recipientName} in your contacts.`,
    };
  }

  const firstName = contact.name.split(" ")[0];
  const prior = intent.contextInteractionId
    ? getConversationContext(intent.recipientName)[0]
    : null;

  const email = await runEmailGenerationPhase(
    contact,
    intent,
    prior
      ? `Prior interaction: ${prior.messageSummary} (${prior.tone})`
      : undefined
  );

  const card: ActionCardData = {
    recipientName: contact.name,
    recipientEmail: contact.email,
    subject: email.subject,
    body: email.body,
    tone: intent.tone,
  };

  const speakMsg = intent.isFollowUp
    ? `I found ${firstName}. Here's your follow-up.`
    : `I found ${firstName}. Here's the draft.`;

  return { type: "action_card", card, intent };
}

export { searchContacts };
