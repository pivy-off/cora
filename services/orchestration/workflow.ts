import type {
  Contact,
  DailyBriefingData,
  DraftEmailIntent,
  MemoryInteraction,
  PendingCalendarIntent,
  TopLevelClassification,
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
} from "@/lib/interactionMemory";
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
import { classifyTopLevelIntent } from "./classifyTopLevelIntent";
import {
  logCostDebugSummary,
  logRoutingDecision,
  markEmailIntentCalled,
} from "@/lib/costDebug";
import {
  handleCalendarIntent,
  handleConversationIntent,
  handleMemoryTeachingIntent,
  handleTaskCaptureIntent,
  handleUnknownIntent,
} from "./intentHandlers";
import { handleThinkingPartnerIntent } from "./thinkingPartner";
import {
  classifyEmailIntent,
  isDraftEmailIntent,
  isReadStyleEmailUtterance,
  logEmailIntentDecision,
} from "./classifyEmailIntent";
import { runEmailInsightWorkflow } from "./emailReadFlow";
import {
  continueCalendarClarification,
  runAdaptiveCalendarWorkflow,
} from "./adaptiveCalendarFlow";
import { getUserTimezone } from "@/lib/calendarDateResolution";

export type WorkflowInput = {
  transcript: string;
  priorIntent?: DraftEmailIntent;
  pendingCalendar?: PendingCalendarIntent | null;
  memoryContext?: MemoryInteraction[];
  gmailContacts?: Contact[];
  gmailConnected?: boolean;
  resolvedContact?: Contact;
  /** True when answering an in-progress email clarify step */
  isEmailContinuation?: boolean;
  /** True when answering an in-progress calendar clarify step */
  isCalendarContinuation?: boolean;
  calendarClarifyKind?: string;
  /** Pre-computed classification to avoid duplicate AI calls */
  topLevelClassification?: TopLevelClassification;
  /** @internal Set only by runEmailWorkflow — gates /api/intent */
  emailIntentAllowed?: boolean;
  timezone?: string;
  onPhase?: (phase: "intent" | "generate") => void;
};

export async function runIntentPhase(
  input: WorkflowInput
): Promise<{ intent: DraftEmailIntent; speak: string }> {
  const isEmailContinuation = Boolean(input.isEmailContinuation && input.priorIntent);
  const topLevel = input.topLevelClassification?.intent;

  if (!input.emailIntentAllowed && !isEmailContinuation) {
    if (process.env.NODE_ENV === "development") {
      console.error("[cora-cost] BLOCKED /api/intent", {
        topLevelIntent: topLevel ?? "unset",
        emailIntentAllowed: false,
        isEmailContinuation: false,
      });
    }
    throw new Error("Email intent API blocked: non-email workflow");
  }

  if (!isEmailContinuation && topLevel !== undefined && topLevel !== "email") {
    if (process.env.NODE_ENV === "development") {
      console.error("[cora-cost] BLOCKED /api/intent", {
        topLevelIntent: topLevel,
        reason: "topLevelIntent is not email",
      });
    }
    throw new Error(`Email intent API blocked: topLevelIntent is "${topLevel}"`);
  }

  const emailSubIntent = classifyEmailIntent(input.transcript);
  if (!isDraftEmailIntent(emailSubIntent) || isReadStyleEmailUtterance(input.transcript)) {
    throw new Error(
      `Email intent API blocked: sub-intent is "${emailSubIntent}" (read/summarize must not draft)`
    );
  }

  input.onPhase?.("intent");
  markEmailIntentCalled();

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
      topLevelIntent: "email" as const,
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
  const emailSubIntent = classifyEmailIntent(input.transcript);
  logEmailIntentDecision(input.transcript, emailSubIntent);

  if (!isDraftEmailIntent(emailSubIntent)) {
    return runEmailInsightWorkflow(input, emailSubIntent);
  }

  const { intent } = await runIntentPhase({
    ...input,
    emailIntentAllowed: true,
  });
  return runAdaptiveEmailWorkflow(intent, input);
}

/**
 * Top-level orchestrator — classifies intent before workflow-specific logic.
 * Only email intents enter runIntentPhase (/api/intent).
 */
export async function runCoraWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  if (
    input.pendingCalendar &&
    input.isCalendarContinuation &&
    input.calendarClarifyKind
  ) {
    const result = continueCalendarClarification(
      input.transcript,
      input.pendingCalendar,
      input.calendarClarifyKind as import("@/lib/types").CalendarClarifyKind,
      input.gmailContacts,
      new Date(),
      input.gmailConnected
    );
    logCostDebugSummary("calendar-continuation");
    return result;
  }

  if (input.priorIntent && input.isEmailContinuation) {
    logRoutingDecision({
      topLevelIntent: "email",
      willCallEmailIntentApi: true,
    });
    const result = await runEmailWorkflow(input);
    logCostDebugSummary("email-continuation");
    return result;
  }

  if (input.resolvedContact && input.priorIntent) {
    const result = await continueEmailWithContact(
      input.priorIntent,
      input.resolvedContact,
      input
    );
    logCostDebugSummary("email-contact-continuation");
    return result;
  }

  let classification = input.topLevelClassification;
  if (!classification) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[cora-cost] top-level classification missing — calling classify-intent from workflow"
      );
    }
    classification = await classifyTopLevelIntent(input.transcript);
  }

  const topLevel = classification.intent;
  const emailSubIntent =
    topLevel === "email" ? classifyEmailIntent(input.transcript) : null;
  const willCallEmailIntentApi =
    topLevel === "email" && emailSubIntent !== null && isDraftEmailIntent(emailSubIntent);

  logRoutingDecision({
    topLevelIntent: topLevel,
    source: classification.source,
    confidence: classification.confidence,
    willCallEmailIntentApi,
    fallbackUsed: classification.fallbackUsed,
    emailSubIntent: emailSubIntent ?? undefined,
  });

  let result: WorkflowResult;

  switch (topLevel) {
    case "memory_teaching":
      result = handleMemoryTeachingIntent(input.transcript);
      break;
    case "thinking_partner":
      result = await handleThinkingPartnerIntent(input.transcript);
      break;
    case "task_capture":
      result = handleTaskCaptureIntent(input.transcript);
      break;
    case "daily_briefing": {
      const userName = loadPreferences().userName || "Pierre";
      result = await runDailyBriefingPhase(userName);
      break;
    }
    case "calendar":
      result = handleCalendarIntent(input.transcript, {
        pendingCalendar: input.pendingCalendar,
        gmailContacts: input.gmailContacts,
        timezone: input.timezone ?? getUserTimezone(),
        gmailConnected: input.gmailConnected,
      });
      break;
    case "conversation":
      result = handleConversationIntent(input.transcript);
      break;
    case "email": {
      const emailIntent = classifyEmailIntent(input.transcript);
      logEmailIntentDecision(input.transcript, emailIntent);
      if (emailIntent === "email_read" || emailIntent === "email_summarize") {
        result = await runEmailInsightWorkflow(input, emailIntent);
      } else {
        result = await runEmailWorkflow(input);
      }
      break;
    }
    case "unknown":
    default:
      result = handleUnknownIntent();
  }

  logCostDebugSummary(topLevel);
  return result;
}

export async function runFullEmailWorkflow(
  input: WorkflowInput
): Promise<WorkflowResult> {
  return runCoraWorkflow(input);
}
