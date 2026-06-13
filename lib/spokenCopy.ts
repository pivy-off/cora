/**
 * Spoken copy for TTS — max 1–2 sentences, contractions, no system jargon.
 * UI/clarify cards may use assistantCopy.ts (slightly more detail).
 * Everything Cora speaks should go through forSpeech() or these helpers.
 */

import type { ClarifyKind } from "./types";

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

function limitSentences(text: string, max = 2): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const parts = trimmed.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [trimmed];
  return parts.slice(0, max).join(" ").trim();
}

const ROBOTIC_REPLACEMENTS: [RegExp, string][] = [
  [/recipient resolution failed/i, "I couldn't find the right person."],
  [/please provide the recipient email address/i, "Do you have their email?"],
  [/generating email draft/i, "Give me a second."],
  [/generating email/i, "Give me a second."],
  [/processing intent/i, "Give me a second."],
  [/processing/i, "Give me a second."],
  [/writing draft/i, "Give me a second."],
  [/creating draft/i, "Give me a second."],
  [/contact selected/i, "Perfect. I've got the right person."],
  [/draft failed/i, "I couldn't save that draft."],
  [/intent extraction failed/i, "I didn't quite get that."],
  [/failed to create draft/i, "I couldn't save that draft."],
  [/server error \(\d+\)/i, "Something went wrong on my end."],
  [/invalid json/i, "Something went wrong."],
  [/request failed/i, "That didn't work. Let's try again."],
];

/** Sanitize any dynamic string before speaking. */
export function forSpeech(text: string): string {
  let t = text.trim();
  for (const [pattern, replacement] of ROBOTIC_REPLACEMENTS) {
    t = t.replace(pattern, replacement);
  }
  t = t
    .replace(/\bI am\b/g, "I'm")
    .replace(/\bI will\b/g, "I'll")
    .replace(/\bI have\b/g, "I've")
    .replace(/\bdo not\b/gi, "don't")
    .replace(/\bcannot\b/gi, "can't")
    .replace(/\bPlease provide\b/gi, "Can you share")
    .replace(/\bRecipient:/gi, "");

  return limitSentences(t, 2);
}

export const spoken = {
  greeting: "I'm here. What's on your mind?",
  giveMeASecond: "Give me a second.",
  gotIt: "Got it.",
  listening: "I'm listening…",
  briefingIntro: "Here's your day.",
  draftReadyGmail: "Your draft's ready in Gmail.",
  draftSavedLocally: "I've saved your draft.",
  signedOut: "You're signed out.",
  cancelled: "Okay, cancelled.",
  reconnectGmail: "You'll need to reconnect Gmail first.",
  didntCatch: "I missed that. Try again, or type it below.",
  didntCatchWho: "I didn't catch who to email.",
  sayYesOrNo: "Just say yes or no.",
  invalidEmail: "That email doesn't look right.",
  perfectPerson: "Perfect. I've got the right person.",
} as const;

export function spokenAskForEmail(recipientName: string): string {
  const first = firstName(recipientName);
  return `I couldn't find ${first} yet. Do you have their email?`;
}

export function spokenAskForEmailDirect(recipientName: string): string {
  const first = firstName(recipientName);
  return `What's ${first}'s email?`;
}

/** Spoken confirm — don't read the full email address aloud. */
export function spokenConfirmRememberedEmail(recipientName: string): string {
  const first = firstName(recipientName);
  return `We've emailed ${first} before. Should I use the same address?`;
}

export function spokenAskForMessage(recipientName?: string): string {
  if (!recipientName?.trim()) return "What would you like to say?";
  const first = firstName(recipientName);
  return `Sure. What should I tell ${first}?`;
}

export function spokenDisambiguation(): string {
  return "I couldn't figure out who you meant.";
}

export function spokenFuzzyMatch(suggestion: string): string {
  return `Did you mean ${suggestion}?`;
}

export function spokenDraftReady(recipientName: string): string {
  const first = firstName(recipientName);
  return `I've got a draft for ${first}.`;
}

export function spokenFollowUpReady(recipientName: string): string {
  const first = firstName(recipientName);
  return `Here's your follow-up for ${first}.`;
}

export function spokenFollowUpTopic(topic: string): string {
  return `About ${topic}?`;
}

/** Map clarify flow to short spoken prompt (display text may differ). */
export function spokenClarifyQuestion(
  kind: ClarifyKind | null | undefined,
  displayQuestion: string,
  recipientName?: string
): string {
  switch (kind) {
    case "email":
      return recipientName
        ? spokenAskForEmail(recipientName)
        : forSpeech(displayQuestion);
    case "yes_no":
      return recipientName
        ? spokenConfirmRememberedEmail(recipientName)
        : forSpeech(displayQuestion);
    case "message":
      return spokenAskForMessage(recipientName);
    default:
      return forSpeech(displayQuestion);
  }
}

export function spokenWorkflowError(message: string): string {
  return forSpeech(message);
}
