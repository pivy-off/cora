import { loadPreferences } from "@/lib/storage";
import { captureTaskFromText } from "@/lib/taskCapture";
import { applyMemoryTeaching } from "@/lib/memoryTeaching";
import type { WorkflowResult } from "@/lib/types";

function userFirstName(): string {
  const name = loadPreferences().userName?.trim() || "there";
  return name.split(/\s+/)[0] || name;
}

export function handleConversationIntent(transcript: string): WorkflowResult {
  const lower = transcript.toLowerCase();

  if (/\bhow are you\b/.test(lower)) {
    return {
      type: "speak",
      message: `I'm here and ready to help, ${userFirstName()}. What can I do for you?`,
    };
  }

  return {
    type: "speak",
    message: `Hey ${userFirstName()}. What can I help you with?`,
  };
}

export function handleThinkingPartnerIntent(transcript: string): WorkflowResult {
  const lower = transcript.toLowerCase();

  if (
    /\bi'?m overwhelmed\b|\bi am overwhelmed\b|\bi'?m stressed\b|\bi am stressed\b/.test(
      lower
    )
  ) {
    return {
      type: "speak",
      message: "I'm here. What's weighing on you most?",
    };
  }

  if (
    /\bhelp me decide\b|\bi need help deciding\b|\bshould i .+\s+or\s+.+/i.test(
      transcript
    ) ||
    /\bwhat should i do\b|\bi don'?t know what to focus on\b/.test(lower)
  ) {
    return {
      type: "speak",
      message: "Let's think it through. What's the main decision?",
    };
  }

  if (/\bbrainstorm\b|\bcan we brainstorm\b/.test(lower)) {
    return {
      type: "speak",
      message: "Of course. Tell me what's going on.",
    };
  }

  if (
    /\bi need advice\b|\bhelp me think\b|\btalk me through\b|\bthink through\b|\bcan we talk\b|\bi need to talk\b/.test(
      lower
    )
  ) {
    return {
      type: "speak",
      message: "Of course. Tell me what's going on.",
    };
  }

  return {
    type: "speak",
    message: "I'm here. What's weighing on you most?",
  };
}

export function handleTaskCaptureIntent(transcript: string): WorkflowResult {
  const result = captureTaskFromText(transcript, { source: "voice" });
  if (!result) {
    return {
      type: "speak",
      message: "I didn't quite catch that. Want to try again?",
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
          ? `Got it. I'll remind you about ${title} tomorrow.`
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
        ? `I saved that under research — ${title}.`
        : `Still tracking ${title}.`,
    };
  }

  return {
    type: "speak",
    message: created ? `Got it. I saved ${title}.` : `Still tracking ${title}.`,
  };
}

export function handleMemoryTeachingIntent(transcript: string): WorkflowResult {
  const message = applyMemoryTeaching(transcript);
  return {
    type: "speak",
    message: message ?? "Got it. I'll remember that.",
  };
}

export function handleCalendarIntent(): WorkflowResult {
  return {
    type: "speak",
    message:
      "Calendar scheduling is coming soon, but I can still help you think through it.",
  };
}

export function handleUnknownIntent(): WorkflowResult {
  return {
    type: "speak",
    message:
      "I'm not sure what you want me to do yet. Do you want me to make a reminder, draft an email, or talk it through?",
  };
}
