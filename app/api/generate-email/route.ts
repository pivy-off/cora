import { NextResponse } from "next/server";
import { generateEmailContent } from "@/services/ai";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { recipientName, messageSummary, tone, context, isFollowUp, senderName } =
      body as {
        recipientName?: string;
        messageSummary?: string;
        tone?: string;
        context?: string;
        isFollowUp?: boolean;
        senderName?: string;
      };

    if (!recipientName?.trim() || !messageSummary?.trim()) {
      return NextResponse.json(
        { error: "recipientName and messageSummary are required" },
        { status: 400 }
      );
    }

    const email = await generateEmailContent({
      recipientName: recipientName.trim(),
      messageSummary: messageSummary.trim(),
      tone: tone?.trim() || "professional",
      context,
      isFollowUp,
      senderName: senderName?.trim() || undefined,
    });

    return NextResponse.json(email);
  } catch (e) {
    console.error("[api/generate-email]", e);
    return NextResponse.json(
      { error: "Failed to generate email" },
      { status: 500 }
    );
  }
}
