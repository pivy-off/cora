import { NextResponse } from "next/server";
import { isAdviseAIAvailable } from "@/lib/adviseAi";
import { isOpenAIQuotaOrRateLimitError } from "@/lib/openaiQuota";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

const SYSTEM_PROMPT = `You are Cora, a calm, intelligent voice-first chief of staff.
The user is asking for thinking help or a decision — not task capture or email drafting.

Rules:
- Use the provided user context when relevant; ignore unrelated facts.
- Be direct, practical, and warm — not corporate or therapy-speak.
- 2–4 sentences max unless comparing clear options.
- One follow-up question at most.
- Never invent facts not in context or the user's message.
- If context is empty, answer from the question alone with honest uncertainty.
- Do not mention "memory" or "context block" to the user.`;

export async function POST(request: Request) {
  try {
    if (!isAdviseAIAvailable()) {
      return NextResponse.json({ available: false });
    }

    const body = (await request.json()) as {
      transcript?: string;
      memoryContext?: string;
    };

    const transcript = body.transcript?.trim() ?? "";
    const memoryContext = body.memoryContext?.trim() ?? "";

    if (!transcript) {
      return NextResponse.json({ error: "Transcript is required" }, { status: 400 });
    }

    const userContent = memoryContext
      ? `${memoryContext}\n\nUser message:\n${transcript}`
      : transcript;

    const res = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.6,
        max_tokens: 220,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!res.ok) {
      if (isOpenAIQuotaOrRateLimitError(res.status)) {
        return NextResponse.json(
          { available: false, quotaExceeded: true },
          { status: 429 }
        );
      }
      throw new Error(`OpenAI error: ${res.status}`);
    }

    const data = await res.json();
    const message =
      data.choices?.[0]?.message?.content?.trim() ??
      "I'm not sure yet — say a bit more?";

    return NextResponse.json({ available: true, message });
  } catch (e) {
    console.error("[api/advise]", e);
    return NextResponse.json(
      { available: true, error: "Advise failed" },
      { status: 500 }
    );
  }
}
