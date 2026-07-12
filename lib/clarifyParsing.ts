/**
 * Parsing helpers for clarification answers.
 *
 * When Cora asks a follow-up question ("What's her email?", "What should I
 * say?"), the user's reply may contain an email address, a message, or both in
 * a single natural sentence. These helpers extract each field deterministically
 * so a clarification answer never has to go back through top-level intent
 * classification.
 */
import { isValidEmail } from "./emailValidation";

/** Matches a single email token anywhere in free text. */
const EMAIL_TOKEN_RE = /[^\s@<>()[\],;:"']+@[^\s@<>()[\],;:"']+\.[^\s@<>()[\],;:"']+/;
const EMAIL_TOKEN_RE_GLOBAL = new RegExp(EMAIL_TOKEN_RE.source, "gi");

/**
 * Lead-in phrases that introduce an email address. Only stripped when an email
 * was actually found, so plain messages are never altered.
 */
const EMAIL_LEADIN_PATTERNS: RegExp[] = [
  /\b(?:her|his|their|the|my)\s+e-?mail\s+(?:address\s+)?is\b/gi,
  /\be-?mail\s+(?:address\s+)?is\b/gi,
  /\b(?:her|his|their)\s+(?:address|contact)\s+is\b/gi,
  /\byou\s+can\s+reach\s+(?:her|him|them)\s+at\b/gi,
  /\breach\s+(?:her|him|them)\s+at\b/gi,
  /\bsend\s+it\s+to\b/gi,
  /\b(?:it'?s|its)\b/gi,
  /\bactually\b/gi,
  /\buse\b/gi,
];

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Extract the first valid email address from free text, or null. */
export function extractEmailFromText(text: string): string | null {
  if (!text) return null;
  const match = text.match(EMAIL_TOKEN_RE);
  if (!match) return null;
  const raw = match[0].replace(/[.,;:!?)\]"']+$/, "");
  return isValidEmail(raw) ? raw.toLowerCase() : null;
}

/**
 * Remove the email token and its lead-in phrase, returning the residual
 * message. Only called when an email was found in the answer.
 */
export function extractMessageFromClarification(
  text: string,
  email: string | null
): string {
  if (!email) return text.trim();

  let out = text.replace(EMAIL_TOKEN_RE_GLOBAL, " ");
  for (const pattern of EMAIL_LEADIN_PATTERNS) {
    out = out.replace(pattern, " ");
  }
  out = out.replace(/\s+/g, " ");
  // Strip leading punctuation / dangling conjunctions left behind by removal.
  out = out.replace(/^[\s.,;:!?)\]\-]+/, "");
  out = out.replace(/^(?:and|so|then|also|please|okay|ok)\s+/i, "");
  out = out.replace(/^[\s.,;:!?)\]\-]+/, "");
  out = out.trim();
  if (out.length < 2) return "";
  return capitalizeFirst(out);
}

export type ParsedClarification = {
  email: string | null;
  message: string;
};

/**
 * Parse a clarification answer into its email and message parts.
 *
 * - "rachel@example.com"                         -> { email, message: "" }
 * - "Tell her I finished the poster."            -> { email: null, message }
 * - "Her email is rachel@x.com. Tell her hi."    -> { email, message: "Tell her hi." }
 * - "Actually, use rachel.baugh@vanderbilt.edu." -> { email, message: "" }
 */
export function parseClarificationAnswer(text: string): ParsedClarification {
  const trimmed = (text ?? "").trim();
  const email = extractEmailFromText(trimmed);
  if (!email) {
    return { email: null, message: trimmed };
  }
  return { email, message: extractMessageFromClarification(trimmed, email) };
}
