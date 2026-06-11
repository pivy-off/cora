import type {
  ActionCardData,
  Contact,
  DailyBriefingData,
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
import {
  getConversationContext,
  getInteractionById,
  getPreferredTone,
} from "@/lib/memory";
import { loadPreferences } from "@/lib/storage";

export type WorkflowInput = {
  transcript: string;
  priorIntent?: DraftEmailIntent;
  memoryContext?: MemoryInteraction[];
  gmailContacts?: Contact[];
  onPhase?: (phase: "intent" | "generate") => void;
};

export async function runIntentPhase(
  input: WorkflowInput
): Promise<{ intent: DraftEmailIntent; speak: string }> {
  input.onPhase?.("intent");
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

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: string }).error ?? "Intent extraction failed"
    );
  }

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

  if (!intent.tone || intent.tone === "professional") {
    intent.tone =
      getPreferredTone(intent.recipientName) ||
      loadPreferences().preferredTone ||
      "professional";
  }

  return { intent, speak: "Got it." };
}

export function resolveContact(
  recipientName: string,
  gmailContacts: Contact[] = []
): Contact | null {
  const q = recipientName.toLowerCase();
  const fromGmail = gmailContacts.find((c) =>
    c.name.toLowerCase().includes(q)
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

async function runEmailGenerationPhase(
  contact: Contact,
  intent: DraftEmailIntent,
  contextSummary?: string
): Promise<{ subject: string; body: string }> {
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

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: string }).error ?? "Email generation failed"
    );
  }
  return res.json();
}

async function runDailyBriefingPhase(userName: string): Promise<WorkflowResult> {
  const res = await fetch("/api/daily-briefing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: string }).error ?? "Daily briefing failed"
    );
  }

  const briefing = (await res.json()) as DailyBriefingData;

  return {
    type: "daily_briefing",
    briefing,
    intent: {
      action: "daily_briefing",
      recipientName: "",
      tone: "professional",
      messageSummary: "",
      needsClarification: false,
      clarifyingQuestion: null,
      isFollowUp: false,
    },
  };
}

async function runEmailWorkflowFromIntent(
  intent: DraftEmailIntent,
  input: WorkflowInput
): Promise<WorkflowResult> {
  if (intent.action === "schedule_meeting") {
    return {
      type: "error",
      message: "Calendar scheduling is coming soon. Try an email for now.",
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

  const prior = intent.contextInteractionId
    ? getInteractionById(intent.contextInteractionId)
    : getConversationContext(intent.recipientName)[0];

  input.onPhase?.("generate");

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

  return { type: "action_card", card, intent };
}

export async function runCoraWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  const { intent } = await runIntentPhase(input);

  if (intent.action === "daily_briefing") {
    const userName = loadPreferences().userName || "Pierre";
    return runDailyBriefingPhase(userName);
  }

  return runEmailWorkflowFromIntent(intent, input);
}

export async function runFullEmailWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  return runCoraWorkflow(input);
}

export { searchContacts };
