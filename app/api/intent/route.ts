import { NextResponse } from "next/server";
import { extractIntent, mockExtractIntent } from "@/services/ai/intent";
import { isOpenAIQuotaOrRateLimitError } from "@/lib/openaiQuota";
import {
  classifyEmailIntent,
  isDraftEmailIntent,
  isReadStyleEmailUtterance,
} from "@/services/orchestration/classifyEmailIntent";
import type { TopLevelIntent } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { transcript, context, priorIntent, topLevelIntent } = body as {
      transcript?: string;
      context?: string;
      priorIntent?: unknown;
      topLevelIntent?: TopLevelIntent;
    };

    if (topLevelIntent !== "email") {
      console.error("[api/intent] blocked — topLevelIntent is not email", {
        topLevelIntent: topLevelIntent ?? "missing",
      });
      return NextResponse.json(
        { error: "Email intent API is only available for email workflows" },
        { status: 403 }
      );
    }

    if (!transcript?.trim()) {
      return NextResponse.json(
        { error: "Transcript is required" },
        { status: 400 }
      );
    }

    const emailSubIntent = classifyEmailIntent(transcript);
    if (!isDraftEmailIntent(emailSubIntent) || isReadStyleEmailUtterance(transcript)) {
      console.error("[api/intent] blocked — read/summarize must not draft", {
        transcript,
        emailSubIntent,
      });
      return NextResponse.json(
        { error: "Intent API is only for compose/reply email workflows" },
        { status: 403 }
      );
    }

    const enriched = context
      ? `${transcript}\n\nRecent context:\n${context}`
      : transcript;

    let intent;
    try {
      intent = await extractIntent(enriched.trim());
    } catch (e) {
      if (isOpenAIQuotaOrRateLimitError(e)) {
        intent = mockExtractIntent(enriched.trim());
      } else {
        throw e;
      }
    }

    if (priorIntent && typeof priorIntent === "object") {
      return NextResponse.json({
        ...intent,
        ...(priorIntent as object),
      });
    }

    return NextResponse.json(intent);
  } catch (e) {
    console.error("[api/intent]", e);
    return NextResponse.json(
      { error: "Failed to extract intent" },
      { status: 500 }
    );
  }
}
