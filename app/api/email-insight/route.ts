import { NextResponse } from "next/server";
import {
  buildEmailInsight,
  formatEmailInsightSpeech,
} from "@/services/ai/emailInsight";
import {
  buildGmailSearchQuery,
  extractEmailSearchHints,
  logEmailIntentDecision,
} from "@/services/orchestration/classifyEmailIntent";
import {
  getDemoInboxEmail,
  getDemoInboxEmails,
  getGmailAuthStatus,
  searchInboxEmails,
} from "@/services/gmail";
import type { EmailContext, EmailIntent, GmailMessageSummary } from "@/lib/types";

type EmailInsightRequest = {
  transcript?: string;
  emailIntent?: EmailIntent;
  activeEmailContext?: EmailContext | null;
};

type ResolveResult =
  | { status: "single"; email: GmailMessageSummary; usedDemo: boolean }
  | { status: "pick"; emails: GmailMessageSummary[]; usedDemo: boolean }
  | { status: "not_found"; sender?: string; topic?: string };

function toContext(
  email: GmailMessageSummary,
  summary: string
): EmailContext {
  return {
    messageId: email.id,
    threadId: email.threadId,
    from: email.from,
    fromName: email.fromName,
    subject: email.subject,
    summary,
    snippet: email.snippet,
  };
}

function formatPickMessage(emails: GmailMessageSummary[]): string {
  const lines = emails.slice(0, 3).map((e, i) => {
    const from = e.fromName || e.from;
    const subject = e.subject?.trim() || "No subject";
    return `${i + 1}. ${from} — "${subject}"`;
  });
  return `I found ${emails.length} emails. ${lines.join(" ")} Which one — say the number or describe it?`;
}

function formatNotFoundMessage(hints: { sender?: string; topic?: string }): string {
  if (hints.sender && hints.topic) {
    return `I couldn't find an email from ${hints.sender} about ${hints.topic}. Try a sender, date, or topic?`;
  }
  if (hints.sender) {
    return `I couldn't find an email from ${hints.sender}. Try a date or subject?`;
  }
  if (hints.topic) {
    return `I couldn't find an email about ${hints.topic}. Who was it from, or when?`;
  }
  return "I couldn't find a matching email. Who was it from, or what was the subject?";
}

async function resolveEmails(
  transcript: string,
  emailIntent: EmailIntent,
  activeEmailContext?: EmailContext | null
): Promise<ResolveResult> {
  const hints = extractEmailSearchHints(transcript);
  const auth = await getGmailAuthStatus();

  if (
    emailIntent === "email_summarize" &&
    activeEmailContext?.messageId &&
    !hints.sender &&
    !hints.topic
  ) {
    return {
      status: "single",
      email: {
        id: activeEmailContext.messageId,
        threadId: activeEmailContext.threadId,
        from: activeEmailContext.from,
        fromName: activeEmailContext.fromName,
        subject: activeEmailContext.subject,
        snippet: activeEmailContext.snippet ?? "",
        body: activeEmailContext.summary,
        date: new Date().toISOString(),
      },
      usedDemo: activeEmailContext.messageId.startsWith("demo_"),
    };
  }

  if (auth.connected) {
    const query = buildGmailSearchQuery(hints);
    const emails = await searchInboxEmails(query, 5);

    if (emails.length === 1) {
      return { status: "single", email: emails[0], usedDemo: false };
    }
    if (emails.length > 1) {
      return { status: "pick", emails, usedDemo: false };
    }
  }

  const demoEmails = getDemoInboxEmails(hints.sender, hints.topic);
  if (demoEmails.length === 1) {
    return { status: "single", email: demoEmails[0], usedDemo: true };
  }
  if (demoEmails.length > 1) {
    return { status: "pick", emails: demoEmails, usedDemo: true };
  }

  if (!hints.sender && !hints.topic) {
    const fallback = getDemoInboxEmail(hints.sender);
    return { status: "single", email: fallback, usedDemo: true };
  }

  return { status: "not_found", sender: hints.sender, topic: hints.topic };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as EmailInsightRequest;
    const transcript = body.transcript?.trim() ?? "";
    const emailIntent = body.emailIntent ?? "email_read";

    logEmailIntentDecision(transcript, emailIntent);

    if (!transcript) {
      return NextResponse.json({ error: "Transcript is required" }, { status: 400 });
    }

    if (emailIntent !== "email_read" && emailIntent !== "email_summarize") {
      return NextResponse.json(
        { error: "Email insight only supports read and summarize intents" },
        { status: 400 }
      );
    }

    const resolved = await resolveEmails(
      transcript,
      emailIntent,
      body.activeEmailContext
    );

    if (resolved.status === "not_found") {
      return NextResponse.json({
        status: "not_found",
        message: formatNotFoundMessage(resolved),
      });
    }

    if (resolved.status === "pick") {
      return NextResponse.json({
        status: "pick",
        message: formatPickMessage(resolved.emails),
        pickCandidates: resolved.emails,
        usedDemo: resolved.usedDemo,
      });
    }

    const insight = await buildEmailInsight(resolved.email);
    const mode = emailIntent === "email_summarize" ? "summarize" : "read";
    const message = formatEmailInsightSpeech(resolved.email, insight, mode);
    const context = toContext(resolved.email, insight.summary);

    return NextResponse.json({
      status: "insight",
      message,
      context,
      insight,
      usedDemo: resolved.usedDemo,
      email: {
        id: resolved.email.id,
        fromName: resolved.email.fromName,
        subject: resolved.email.subject,
      },
    });
  } catch (e) {
    console.error("[api/email-insight]", e);
    return NextResponse.json(
      { error: "Failed to read email" },
      { status: 500 }
    );
  }
}
