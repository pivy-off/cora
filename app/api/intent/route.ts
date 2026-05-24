import { NextResponse } from "next/server";
import { extractIntent } from "@/services/ai/intent";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { transcript, context, priorIntent } = body as {
      transcript?: string;
      context?: string;
      priorIntent?: unknown;
    };

    if (!transcript?.trim()) {
      return NextResponse.json(
        { error: "Transcript is required" },
        { status: 400 }
      );
    }

    const enriched = context
      ? `${transcript}\n\nRecent context:\n${context}`
      : transcript;

    const intent = await extractIntent(enriched.trim());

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
