/** Varied human responses — avoids repeating canned assistant lines */

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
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
    "Rough day?",
    "That sounds like a lot. What happened?",
    "I'm listening — what's going on?",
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

export function respondToCasualGreeting(): string {
  return pick([
    "Hey. What's up?",
    "Hi. What's going on?",
    "Hey — what's on your mind?",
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
