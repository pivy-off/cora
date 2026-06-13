/**
 * Cora's five primary modes — product framing (not routing intents).
 * Email lives under Act, not at the center of the product.
 */

export type CoraModeId = "talk" | "remember" | "plan" | "act" | "review";

export type CoraMode = {
  id: CoraModeId;
  label: string;
  hint: string;
};

export const CORA_MODES: CoraMode[] = [
  { id: "talk", label: "Talk", hint: "Think it through" },
  { id: "remember", label: "Remember", hint: "Tasks & reminders" },
  { id: "plan", label: "Plan", hint: "Your day" },
  { id: "act", label: "Act", hint: "Email & follow-ups" },
  { id: "review", label: "Review", hint: "Catch up" },
];

/** Example utterances mapped to modes — homepage & onboarding */
export const MODE_EXAMPLE_UTTERANCES: Record<CoraModeId, string> = {
  talk: "I'm overwhelmed — help me think through tonight.",
  remember: "Remind me to submit the form tomorrow.",
  plan: "What do I have today?",
  act: "Email Sabrina and tell her I completed the onboarding form.",
  review: "What should I focus on right now?",
};

/** Short suggestions for the idle homepage (subset for space) */
export const HOME_QUICK_SUGGESTIONS: { mode: CoraModeId; text: string }[] = [
  { mode: "talk", text: MODE_EXAMPLE_UTTERANCES.talk },
  { mode: "plan", text: MODE_EXAMPLE_UTTERANCES.plan },
  { mode: "remember", text: "Don't let me forget the team standup." },
  { mode: "act", text: "Follow up with Kadija about the referral." },
];
