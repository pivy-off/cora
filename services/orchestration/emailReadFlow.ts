import { parseJsonResponse } from "@/lib/fetchJson";
import type {
  EmailContext,
  EmailIntent,
  GmailMessageSummary,
  WorkflowResult,
} from "@/lib/types";
import { useCoraStore } from "@/store/coraStore";
import { logEmailIntentDecision } from "./classifyEmailIntent";
import type { WorkflowInput } from "./workflow";

type EmailInsightResponse = {
  status?: "insight" | "pick" | "not_found";
  message: string;
  context?: EmailContext;
  pickCandidates?: GmailMessageSummary[];
  usedDemo?: boolean;
  error?: string;
};

/**
 * Read → understand → summarize → recommend action.
 * Never enters draft mode or calls /api/generate-email.
 */
export async function runEmailInsightWorkflow(
  input: WorkflowInput,
  emailIntent: EmailIntent
): Promise<WorkflowResult> {
  logEmailIntentDecision(input.transcript, emailIntent);

  const store = useCoraStore.getState();
  const activeEmailContext = store.activeEmailContext;

  const res = await fetch("/api/email-insight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript: input.transcript,
      emailIntent,
      activeEmailContext,
    }),
  });

  const data = await parseJsonResponse<EmailInsightResponse>(res);
  if (!res.ok) {
    return {
      type: "speak",
      message: data.error ?? "I couldn't read that email right now.",
    };
  }

  if (data.status === "not_found") {
    store.setEmailPickCandidates(null);
    return { type: "speak", message: data.message };
  }

  if (data.status === "pick" && data.pickCandidates?.length) {
    store.setEmailPickCandidates(data.pickCandidates);
    return { type: "speak", message: data.message };
  }

  if (!data.context) {
    return { type: "speak", message: data.message };
  }

  store.setEmailPickCandidates(null);
  return {
    type: "email_insight",
    message: data.message,
    context: data.context,
  };
}
