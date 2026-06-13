/**
 * Cora assistant voice — warm, calm, professional.
 * See docs/CORA_VISION.md. All user-facing clarify/speak strings should live here.
 */

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

export const ASSISTANT_GREETING = "I'm here. What's on your mind?";

export function askForEmail(recipientName: string): string {
  const first = firstName(recipientName);
  return `I couldn't find ${first} yet. Do you have their email?`;
}

export function askForEmailPossessive(recipientName: string): string {
  const first = firstName(recipientName);
  return `What's ${first}'s email address?`;
}

export function confirmRememberedEmail(recipientName: string, email: string): string {
  const first = firstName(recipientName);
  return `We've emailed ${first} before at ${email}. Should I use that address?`;
}

export function askForMessage(recipientName?: string): string {
  if (!recipientName?.trim()) return "What would you like to say?";
  const first = firstName(recipientName);
  return `Sure. What would you like to tell ${first}?`;
}

export function disambiguationPrompt(): string {
  return "I couldn't figure out who you meant. Which one?";
}

export function fuzzyMatchPrompt(name: string, suggestion: string): string {
  return `I don't have an exact match for "${name}". Did you mean ${suggestion}?`;
}

export function whoToEmail(): string {
  return "Who should I email?";
}

export function gotRightPerson(): string {
  return "Perfect. I've got the right person.";
}

export function draftReady(recipientName: string): string {
  const first = firstName(recipientName);
  return `Here's your draft for ${first}.`;
}

export function followUpReady(recipientName: string): string {
  const first = firstName(recipientName);
  return `Here's your follow-up for ${first}.`;
}

export function suggestFollowUpTopic(topic: string): string {
  return `About ${topic}?`;
}

export function toneInferredNote(tone: string): string {
  return `I'll keep it ${tone}. You can change this before sending.`;
}

export function didntCatchWho(): string {
  return "I didn't catch who to email. Try again?";
}

export const VOICE_FALLBACK_MESSAGE =
  "I missed that. Try again, or type it below.";

export function didntCatchSpeech(): string {
  return VOICE_FALLBACK_MESSAGE;
}
