import type {
  Contact,
  DailyBriefingData,
  DraftEmailIntent,
  MemoryInteraction,
  WorkflowResult,
} from "@/lib/types";
import { isRealRecipientEmail } from "@/lib/emailValidation";
import { parseJsonResponse } from "@/lib/fetchJson";
import {
  mergeContextIntoIntent,
  resolveContext,
  formatContextForApi,
} from "@/lib/context";
import {
  getConversationContext,
  getPreferredTone,
} from "@/lib/memory";
import { loadPreferences } from "@/lib/storage";
import { inferToneForRecipient } from "@/lib/toneInference";
import {
  formatBriefingTaskSummary,
  generateBriefingTaskSummary,
} from "@/lib/taskRecall";
import {
  continueAdaptiveEmailFlow,
  runAdaptiveEmailWorkflow,
} from "./adaptiveEmailFlow";

export type WorkflowInput = {
  transcript: string;
  priorIntent?: DraftEmailIntent;
  memoryContext?: MemoryInteraction[];
  gmailContacts?: Contact[];
  gmailConnected?: boolean;
  resolvedContact?: Contact;
  /** True when answering an in-progress email clarify step */
  isEmailContinuation?: boolean;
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

  const intentPayload = await parseJsonResponse<DraftEmailIntent & { error?: string }>(
    res
  );
  if (!res.ok) {
    throw new Error(intentPayload.error ?? "Intent extraction failed");
  }

  let intent = mergeContextIntoIntent(intentPayload, resolution);

  if (input.priorIntent && !input.resolvedContact) {
    intent = {
      ...input.priorIntent,
      messageSummary: input.transcript.trim(),
      needsClarification: false,
      clarifyingQuestion: null,
    };
  } else if (!input.priorIntent) {
    intent = {
      ...intent,
      messageSummary: intent.messageSummary?.trim() ?? "",
      needsClarification: false,
      clarifyingQuestion: null,
    };
  }

  if (!intent.tone || intent.tone === "professional") {
    intent.tone =
      inferToneForRecipient(intent.recipientName) ||
      getPreferredTone(intent.recipientName) ||
      loadPreferences().preferredTone ||
      "professional";
  }

  return { intent, speak: "Got it." };
}

/** Real Gmail/recent contacts only — mock contacts are excluded. */
export function mergeContactSources(gmailContacts: Contact[]): Contact[] {
  return gmailContacts.filter(
    (c) => isRealRecipientEmail(c.email) && c.source !== "mock"
  );
}

export async function continueEmailWithContact(
  intent: DraftEmailIntent,
  contact: Contact,
  input: WorkflowInput
): Promise<WorkflowResult> {
  return continueAdaptiveEmailFlow(intent, contact, input, {
    recordContact: contact.source === "manual",
  });
}

async function runDailyBriefingPhase(userName: string): Promise<WorkflowResult> {
  const res = await fetch("/api/daily-briefing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName }),
  });

  const briefing = await parseJsonResponse<DailyBriefingData & { error?: string }>(res);
  if (!res.ok) {
    throw new Error(briefing.error ?? "Daily briefing failed");
  }

  const taskSummary = generateBriefingTaskSummary();
  const taskLines = formatBriefingTaskSummary(taskSummary);
  const mergedPriorities = [
    ...taskLines,
    ...briefing.priorities,
  ].filter(Boolean);

  const hasContent =
    briefing.events.length > 0 ||
    mergedPriorities.length > 0 ||
    (briefing.deadlines?.length ?? 0) > 0;

  const enrichedBriefing: DailyBriefingData = {
    ...briefing,
    priorities:
      mergedPriorities.length > 0
        ? mergedPriorities
        : hasContent
          ? briefing.priorities
          : ["Your calendar looks light right now. I can still help you plan the day."],
  };

  return {
    type: "daily_briefing",
    briefing: enrichedBriefing,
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

async function runEmailWorkflow(input: WorkflowInput): Promise<WorkflowResult> {
  const { intent } = await runIntentPhase(input);
  return runAdaptiveEmailWorkflow(intent, input);
}

/**
 * Adaptive email orchestrator — daily briefing or adaptive email workflow.
 * Top-level intent routing added in a follow-up commit.
 */
export async function runCoraWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  if (input.priorIntent && input.isEmailContinuation) {
    return runEmailWorkflow(input);
  }

  if (input.resolvedContact && input.priorIntent) {
    return continueEmailWithContact(
      input.priorIntent,
      input.resolvedContact,
      input
    );
  }

  const { intent } = await runIntentPhase(input);

  if (intent.action === "daily_briefing") {
    const userName = loadPreferences().userName || "Pierre";
    return runDailyBriefingPhase(userName);
  }

  return runAdaptiveEmailWorkflow(intent, input);
}

export async function runFullEmailWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  return runCoraWorkflow(input);
}
