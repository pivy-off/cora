import { captureTaskFromText } from "@/lib/taskCapture";
import { applyMemoryTeaching } from "@/lib/memoryTeaching";
import { writeMemoryFromTeaching } from "@/lib/memory";
import { getDefaultUserId } from "@/lib/memory";
import {
  respondToGoodNews,
  respondToHowAreYou,
  respondToUnknownConversational,
} from "@/lib/conversationalResponses";
import type { WorkflowResult, PendingCalendarIntent, Contact } from "@/lib/types";
import { getUserTimezone } from "@/lib/calendarDateResolution";
import { runAdaptiveCalendarWorkflow } from "./adaptiveCalendarFlow";

export function handleConversationIntent(transcript: string): WorkflowResult {
  const lower = transcript.toLowerCase();

  if (/\bi'?m good\b|\bi am good\b|\bdoing good\b|\bpretty good\b/.test(lower)) {
    return { type: "speak", message: respondToGoodNews() };
  }

  if (/\bhow are you\b/.test(lower)) {
    return { type: "speak", message: respondToHowAreYou() };
  }

  return { type: "speak", message: respondToUnknownConversational() };
}

export function handleTaskCaptureIntent(transcript: string): WorkflowResult {
  const result = captureTaskFromText(transcript, { source: "voice" });
  if (!result) {
    return {
      type: "speak",
      message: "I missed that — say it again?",
    };
  }

  const { task, created, matchedExisting } = result;
  const title = task.title;

  if (task.dueAt || task.reminderAt) {
    const when = task.reminderAt ?? task.dueAt;
    const due = when ? new Date(when) : null;
    const isTomorrow =
      due &&
      due.toDateString() ===
        new Date(Date.now() + 86400000).toDateString();

    if (isTomorrow) {
      return {
        type: "speak",
        message: created
          ? `Got it — I'll remind you about ${title} tomorrow.`
          : `Still on it — ${title} for tomorrow.`,
      };
    }

    return {
      type: "speak",
      message: created
        ? `Got it. I saved ${title}.`
        : matchedExisting
          ? `Still tracking ${title}.`
          : `Got it. I saved ${title}.`,
    };
  }

  if (task.category === "research") {
    return {
      type: "speak",
      message: created
        ? `Saved that under research — ${title}.`
        : `Still tracking ${title}.`,
    };
  }

  return {
    type: "speak",
    message: created ? `Got it — ${title}.` : `Still tracking ${title}.`,
  };
}

export function handleMemoryTeachingIntent(transcript: string): WorkflowResult {
  writeMemoryFromTeaching(getDefaultUserId(), transcript);
  const message = applyMemoryTeaching(transcript);
  return {
    type: "speak",
    message: message ?? "Got it — I'll remember that.",
  };
}

export function handleCalendarIntent(
  transcript: string,
  input: {
    pendingCalendar?: PendingCalendarIntent | null;
    gmailContacts?: Contact[];
    timezone?: string;
    gmailConnected?: boolean;
  }
): WorkflowResult {
  if (!input.gmailConnected) {
    return {
      type: "speak",
      message: "Connect Google to schedule calendar events.",
    };
  }

  return runAdaptiveCalendarWorkflow({
    transcript,
    pendingCalendar: input.pendingCalendar,
    gmailContacts: input.gmailContacts,
    timezone: input.timezone ?? getUserTimezone(),
    gmailConnected: input.gmailConnected,
  });
}

export function handleUnknownIntent(): WorkflowResult {
  return {
    type: "speak",
    message: respondToUnknownConversational(),
  };
}
