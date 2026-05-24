import { NextResponse } from "next/server";
import { createDraft } from "@/services/gmail";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { to, subject, body: emailBody, recipientName, tone } = body as {
      to?: string;
      subject?: string;
      body?: string;
      recipientName?: string;
      tone?: string;
    };

    if (!to?.trim() || !subject?.trim() || !emailBody?.trim()) {
      return NextResponse.json(
        { error: "to, subject, and body are required" },
        { status: 400 }
      );
    }

    const result = await createDraft({
      to: to.trim(),
      subject: subject.trim(),
      body: emailBody.trim(),
    });

    return NextResponse.json({
      ...result,
      recipientName,
      tone,
    });
  } catch (e) {
    console.error("[api/create-draft]", e);
    return NextResponse.json(
      { error: "Failed to create draft" },
      { status: 500 }
    );
  }
}
