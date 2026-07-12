import type { Contact, DraftEmailIntent } from "@/lib/types";
import { askForEmail } from "@/lib/assistantCopy";
import { isDemoContact } from "@/lib/contactResolution";
import { parseJsonResponse } from "@/lib/fetchJson";
import {
  getConversationContext,
  getInteractionById,
} from "@/lib/interactionMemory";
import { loadPreferences } from "@/lib/storage";
import type { WorkflowInput } from "./workflow";

export function blockDemoContactForGmail(
  intent: DraftEmailIntent,
  contact: Contact,
  gmailConnected: boolean
): { type: "clarify"; question: string; intent: DraftEmailIntent; clarifyKind: "email" } | null {
  if (!gmailConnected || !isDemoContact(contact)) return null;
  return {
    type: "clarify",
    question: askForEmail(intent.recipientName),
    intent,
    clarifyKind: "email",
  };
}

export async function runEmailGenerationPhase(
  contact: Contact,
  intent: DraftEmailIntent,
  contextSummary?: string
): Promise<{ subject: string; body: string }> {
  const prior = intent.contextInteractionId
    ? getInteractionById(intent.contextInteractionId)
    : getConversationContext(intent.recipientName)[0];

  const summary =
    contextSummary ??
    (prior
      ? `Prior interaction: ${prior.messageSummary} (${prior.tone})`
      : undefined);

  const senderName = loadPreferences().userName?.trim() || undefined;

  const res = await fetch("/api/generate-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipientName: contact.name,
      messageSummary: intent.messageSummary,
      tone: intent.tone,
      context: summary,
      isFollowUp: intent.isFollowUp,
      senderName,
    }),
  });

  const email = await parseJsonResponse<{ subject: string; body: string; error?: string }>(
    res
  );
  if (!res.ok) {
    throw new Error(email.error ?? "Email generation failed");
  }
  return email;
}
