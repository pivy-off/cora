import { getGoogleSession } from "@/services/google/session";
import { isGoogleConfigured } from "@/services/google/oauth";
import { isDemoEmail, isRealRecipientEmail, isValidEmail } from "./emailValidation";

export type DraftValidationError = {
  error: string;
  code: "missing_email" | "invalid_email" | "demo_email" | "mock_contact_gmail";
};

export async function validateDraftRecipient(
  to: string,
  contactSource?: string
): Promise<DraftValidationError | null> {
  const email = to?.trim() ?? "";
  if (!email) {
    return { error: "Recipient email is required", code: "missing_email" };
  }
  if (!isValidEmail(email)) {
    return { error: "Invalid recipient email address", code: "invalid_email" };
  }
  if (isDemoEmail(email)) {
    return {
      error: "Cannot create Gmail drafts to demo or example.com addresses",
      code: "demo_email",
    };
  }

  if (!isGoogleConfigured()) return null;

  const session = await getGoogleSession();
  if (!session?.accessToken) return null;

  if (contactSource === "mock" || !isRealRecipientEmail(email)) {
    return {
      error:
        "This is a demo contact. Add a real email address to create a Gmail draft.",
      code: "mock_contact_gmail",
    };
  }

  return null;
}
