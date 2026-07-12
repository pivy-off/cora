/** Varied human responses — avoids repeating canned assistant lines */

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

let lastReadyHintIndex = -1;

/** First greeting only — once per session */
export function respondToOpeningGreeting(): string {
  return pick([
    "Hi. What's going on?",
    "I'm here. What's on your mind?",
    "Hey. Talk to me.",
  ]);
}

/** After the user asks how Cora is doing — not another greeting */
export function respondToHowAreYou(): string {
  return pick([
    "I'm good. More importantly, what's going on with you?",
    "I'm here with you. What's on your mind?",
    "Doing alright. What about you — what's going on?",
  ]);
}

/** Varied ready/listening hints — avoid repeating the same line every turn */
export function pickReadyHint(): string {
  const hints = ["I'm listening.", "Go ahead.", "I'm with you.", "Your turn."];
  let idx: number;
  do {
    idx = Math.floor(Math.random() * hints.length);
  } while (idx === lastReadyHintIndex && hints.length > 1);
  lastReadyHintIndex = idx;
  return hints[idx]!;
}

export function respondToMissedThat(): string {
  return "I missed that. Try again or type it below.";
}

export function respondToGoodNews(): string {
  return pick([
    "Good to hear. What's been going on?",
    "Nice. What's on your mind?",
    "Glad to hear it. Tell me more.",
    "That's good. What happened?",
  ]);
}

export function respondToDistress(): string {
  return pick([
    "Yeah. What's hitting hardest right now?",
    "Rough day?",
    "That sounds like a lot. What happened?",
    "Tell me what's weighing on you.",
    "Yeah… talk me through it.",
  ]);
}

export function respondToOverwhelmed(): string {
  return pick([
    "That sounds like a lot. What's the biggest thing right now?",
    "Okay — one thing at a time. What's hitting you hardest?",
    "I hear you. What's going on?",
    "Rough spot. Want to walk through it?",
  ]);
}

export function respondToVentOrTalk(): string {
  return pick([
    "I'm listening.",
    "Go ahead — what's going on?",
    "Talk me through it.",
    "What's been on your mind?",
  ]);
}

export function respondToDecisionHelp(): string {
  return pick([
    "What's the call you're trying to make?",
    "Walk me through the options.",
    "What's making this hard to decide?",
    "Tell me what you're weighing.",
  ]);
}

/** Mid-session casual check-in — not the opening greeting */
export function respondToCasualGreeting(): string {
  return pick([
    "What's going on?",
    "Talk to me.",
    "I'm here — what's up?",
  ]);
}

export function respondToUnknownConversational(): string {
  return pick([
    "Say more — I'm listening.",
    "What's that about?",
    "Tell me a little more.",
    "I'm with you. Go on.",
  ]);
}
