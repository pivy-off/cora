export type YesNoAnswer = "yes" | "no" | "unknown";

/** Parse voice or text yes/no responses. */
export function parseYesNo(text: string): YesNoAnswer {
  const t = text.trim().toLowerCase();
  if (!t) return "unknown";

  if (
    /^(yes|yeah|yep|yup|sure|ok|okay|correct|right|affirmative|go ahead|please do|that's right|that is right|use that|sounds good)\b/.test(
      t
    ) ||
    /\b(yes|yeah)\b/.test(t)
  ) {
    return "yes";
  }

  if (
    /^(no|nope|nah|negative|don't|do not|wrong|incorrect|different|another)\b/.test(
      t
    ) ||
    /\b(not that|use a different|different email)\b/.test(t)
  ) {
    return "no";
  }

  return "unknown";
}
