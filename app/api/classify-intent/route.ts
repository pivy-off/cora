import { NextResponse } from "next/server";
import {
  classifyTopLevelIntentAI,
  isTopLevelIntentAIAvailable,
} from "@/services/orchestration/classifyTopLevelIntentAI";

export async function POST(request: Request) {
  try {
    if (!isTopLevelIntentAIAvailable()) {
      return NextResponse.json({ available: false });
    }

    const body = await request.json();
    const transcript = (body as { transcript?: string }).transcript?.trim() ?? "";

    if (!transcript) {
      return NextResponse.json(
        { error: "Transcript is required" },
        { status: 400 }
      );
    }

    const classification = await classifyTopLevelIntentAI(transcript);

    return NextResponse.json({
      available: true,
      classification,
    });
  } catch (e) {
    console.error("[api/classify-intent]", e);
    return NextResponse.json(
      { available: true, error: "Classification failed" },
      { status: 500 }
    );
  }
}
