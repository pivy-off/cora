import type {
  ActionCardData,
  Contact,
  DraftEmailIntent,
  TrustLevel,
  WorkflowResult,
} from "@/lib/types";
import {
  contactMemoryToContact,
  findConfirmedContact,
  saveConfirmedContact,
} from "@/lib/contactMemory";
import {
  isDemoContact,
  resolveRecipientContact,
} from "@/lib/contactResolution";
import { inferToneForRecipient } from "@/lib/toneInference";
import { getTrustLevel } from "@/lib/trust";
import type { WorkflowInput } from "./workflow";
import {
  blockDemoContactForGmail,
  runEmailGenerationPhase,
} from "./workflowHelpers";
import {
  askForEmail,
  askForMessage,
  confirmRememberedEmail,
  didntCatchWho,
} from "@/lib/assistantCopy";
import {
  getConversationContext,
  getInteractionById,
} from "@/lib/interactionMemory";

export function hasMessageContent(intent: DraftEmailIntent): boolean {
  return Boolean(intent.messageSummary?.trim());
}

function freshIntent(intent: DraftEmailIntent): DraftEmailIntent {
  return {
    ...intent,
    messageSummary: intent.messageSummary?.trim() ?? "",
    needsClarification: false,
    clarifyingQuestion: null,
  };
}

function messageClarify(intent: DraftEmailIntent, contact?: Contact): WorkflowResult {
  return {
    type: "clarify",
    question: askForMessage(intent.recipientName),
    intent: freshIntent({ ...intent, messageSummary: "" }),
    clarifyKind: "message",
    pendingContact: contact,
  };
}

function contactConfirmClarify(
  intent: DraftEmailIntent,
  contact: Contact,
  email: string
): WorkflowResult {
  return {
    type: "clarify",
    question: confirmRememberedEmail(intent.recipientName, email),
    intent: freshIntent(intent),
    clarifyKind: "yes_no",
    pendingContact: contact,
  };
}

async function buildActionCardResult(
  contact: Contact,
  intent: DraftEmailIntent,
  input: WorkflowInput,
  trustLevel: TrustLevel
): Promise<WorkflowResult> {
  const prior = intent.contextInteractionId
    ? getInteractionById(intent.contextInteractionId)
    : getConversationContext(intent.recipientName)[0];

  input.onPhase?.("generate");

  const tone = inferToneForRecipient(intent.recipientName, contact);
  const email = await runEmailGenerationPhase(
    contact,
    { ...intent, tone },
    prior
      ? `Prior interaction: ${prior.messageSummary} (${prior.tone})`
      : undefined
  );

  const source = contact.source ?? "mock";
  const card: ActionCardData = {
    recipientName: contact.name,
    recipientEmail: contact.email,
    subject: email.subject,
    body: email.body,
    tone: inferToneForRecipient(intent.recipientName, contact),
    contactSource: source,
    isDemoContact: isDemoContact(contact),
    trustLevel,
    toneInferred: true,
  };

  return {
    type: "action_card",
    card,
    intent: { ...intent, tone: card.tone },
  };
}

/** After contact is confirmed — require message before generating. */
export async function continueAdaptiveEmailFlow(
  intent: DraftEmailIntent,
  contact: Contact,
  input: WorkflowInput,
  options?: { trustLevel?: TrustLevel; recordContact?: boolean }
): Promise<WorkflowResult> {
  const blocked = blockDemoContactForGmail(
    intent,
    contact,
    Boolean(input.gmailConnected)
  );
  if (blocked) return blocked;

  if (options?.recordContact && !isDemoContact(contact)) {
    saveConfirmedContact({
      name: contact.name,
      email: contact.email,
      source: contact.source ?? "manual",
      alias: intent.recipientName,
    });
  }

  if (!hasMessageContent(intent)) {
    return messageClarify(intent, contact);
  }

  const record = findConfirmedContact(intent.recipientName);
  const trustLevel =
    options?.trustLevel ?? getTrustLevel(record?.usageCount ?? 1);

  intent = {
    ...freshIntent(intent),
    tone: inferToneForRecipient(intent.recipientName, contact),
  };

  return buildActionCardResult(contact, intent, input, trustLevel);
}

/** Adaptive contact resolution with memory trust levels. */
export async function runAdaptiveEmailWorkflow(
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
    return { type: "error", message: didntCatchWho() };
  }

  intent = freshIntent(intent);

  if (input.resolvedContact) {
    return continueAdaptiveEmailFlow(intent, input.resolvedContact, input, {
      recordContact: input.resolvedContact.source === "manual",
    });
  }

  const confirmed = findConfirmedContact(intent.recipientName);
  if (confirmed && confirmed.confirmedByUser) {
    const contact = contactMemoryToContact(confirmed);
    const trust = getTrustLevel(confirmed.usageCount);

    if (trust === "high") {
      return continueAdaptiveEmailFlow(intent, contact, input, {
        trustLevel: "high",
      });
    }

    return contactConfirmClarify(intent, contact, confirmed.email);
  }

  const resolution = resolveRecipientContact(intent.recipientName, {
    gmailConnected: Boolean(input.gmailConnected),
    gmailContacts: input.gmailContacts ?? [],
  });

  if (resolution.status === "not_found") {
    return {
      type: "clarify",
      question: resolution.question,
      intent,
      clarifyKind: "email",
    };
  }

  if (resolution.status === "ambiguous") {
    return {
      type: "disambiguate",
      question: resolution.question,
      candidates: resolution.candidates,
      intent,
    };
  }

  if (input.gmailConnected && isDemoContact(resolution.contact)) {
    return {
      type: "clarify",
      question: askForEmail(intent.recipientName),
      intent,
      clarifyKind: "email",
    };
  }

  if (!isDemoContact(resolution.contact)) {
    const existing = findConfirmedContact(intent.recipientName);
    if (existing && getTrustLevel(existing.usageCount) === "high") {
      return continueAdaptiveEmailFlow(intent, resolution.contact, input, {
        trustLevel: "high",
      });
    }
    if (existing && existing.email.toLowerCase() === resolution.contact.email.toLowerCase()) {
      return contactConfirmClarify(intent, resolution.contact, existing.email);
    }
  }

  return continueAdaptiveEmailFlow(intent, resolution.contact, input, {
    trustLevel: "low",
  });
}
