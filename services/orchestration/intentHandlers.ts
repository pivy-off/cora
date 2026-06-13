import { captureTaskFromText } from "@/lib/taskCapture";
import { applyMemoryTeaching } from "@/lib/memoryTeaching";
import {
  respondToCasualGreeting,
  respondToDecisionHelp,
  respondToDistress,
  respondToGoodNews,
  respondToOverwhelmed,
  respondToUnknownConversational,
  respondToVentOrTalk,
} from "@/lib/conversationalResponses";
import type { WorkflowResult } from "@/lib/types";

export function handleConversationIntent(transcript: string): WorkflowResult {
  const lower = transcript.toLowerCase();

  if (/\bi'?m good\b|\bi am good\b|\bdoing good\b|\bpretty good\b/.test(lower)) {
    return { type: "speak", message: respondToGoodNews() };
  }

  if (/\bhow are you\b/.test(lower)) {
    return { type: "speak", message: respondToCasualGreeting() };
  }

  return { type: "speak", message: respondToUnknownConversational() };
}

export function handleThinkingPartnerIntent(transcript: string): WorkflowResult {
  const lower = transcript.toLowerCase();

  if (
    /\bi'?m\s+(?:so\s+)?(?:cooked|done|fried)\b|\bbro\s+i'?m\s+cooked\b|\bngl\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToDistress() };
  }

  if (
    /\bi'?m overwhelmed\b|\bi am overwhelmed\b|\bi'?m stressed\b|\bi am stressed\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToOverwhelmed() };
  }

  if (
    /\bhelp me decide\b|\bi need help deciding\b|\bshould i .+\s+or\s+.+/i.test(
      transcript
    ) ||
    /\bwhat should i do\b|\bi don'?t know what to focus on\b/.test(lower)
  ) {
    return { type: "speak", message: respondToDecisionHelp() };
  }

  if (/\bbrainstorm\b|\bcan we brainstorm\b/.test(lower)) {
    return { type: "speak", message: respondToVentOrTalk() };
  }

  if (
    /\bi need advice\b|\bhelp me think\b|\btalk me through\b|\bthink through\b|\bcan we talk\b|\bi need to talk\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToVentOrTalk() };
  }

  return { type: "speak", message: respondToDistress() };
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
  const message = applyMemoryTeaching(transcript);
  return {
    type: "speak",
    message: message ?? "Got it — I'll remember that.",
  };
}

export function handleCalendarIntent(): WorkflowResult {
  return {
    type: "speak",
    message:
      "Calendar's not wired up yet — but I can help you think through the timing.",
  };
}

export function handleUnknownIntent(): WorkflowResult {
  return {
    type: "speak",
    message: respondToUnknownConversational(),
  };
}
