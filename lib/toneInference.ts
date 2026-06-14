import type { Contact } from "./types";
import { loadPreferences } from "./storage";
import { getPreferredTone } from "./interactionMemory";

const CASUAL_HINTS = /\b(friend|buddy|mom|dad|bro|sis|mate|casual|hey)\b/i;
const PROFESSIONAL_HINTS =
  /\b(professor|prof|dr\.|doctor|client|manager|director|ceo|hr|recruiter|interview)\b/i;

/** Infer tone from memory + recipient context. Defaults to professional when uncertain. */
export function inferToneForRecipient(
  recipientName: string,
  contact?: Contact
): string {
  const fromMemory = getPreferredTone(recipientName);
  const globalDefault = loadPreferences().preferredTone || "professional";

  const label = `${recipientName} ${contact?.name ?? ""} ${contact?.email ?? ""}`;

  if (PROFESSIONAL_HINTS.test(label)) return "professional";
  if (CASUAL_HINTS.test(label)) return "friendly";

  if (fromMemory && fromMemory !== "professional") return fromMemory;

  return globalDefault || "professional";
}
