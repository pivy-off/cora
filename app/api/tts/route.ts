import { NextResponse } from "next/server";
import { CORA_OPENAI_TTS } from "@/lib/coraVoiceProfile";
import { isOpenAIQuotaOrRateLimitStatus } from "@/lib/openaiQuota";

function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function GET() {
  return NextResponse.json({
    available: hasOpenAIKey(),
    voice: CORA_OPENAI_TTS.voice,
    model: CORA_OPENAI_TTS.model,
  });
}

export async function POST(request: Request) {
  if (!hasOpenAIKey()) {
    return NextResponse.json(
      { error: "OpenAI TTS not configured" },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const text = (body as { text?: string }).text?.trim();
    if (!text) {
      return NextResponse.json({ error: "text is required" }, { status: 400 });
    }

    const input = text.slice(0, 4096);

    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: CORA_OPENAI_TTS.model,
        voice: CORA_OPENAI_TTS.voice,
        input,
        speed: CORA_OPENAI_TTS.speed,
        response_format: CORA_OPENAI_TTS.responseFormat,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[api/tts] OpenAI error:", res.status, errText);
      if (isOpenAIQuotaOrRateLimitStatus(res.status)) {
        return NextResponse.json(
          { error: "OpenAI quota exceeded", quotaExceeded: true },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: "TTS generation failed" },
        { status: 502 }
      );
    }

    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[api/tts]", e);
    return NextResponse.json({ error: "TTS failed" }, { status: 500 });
  }
}
