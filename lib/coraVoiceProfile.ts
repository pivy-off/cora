/**
 * Cora voice profile — browser voice ranking + OpenAI TTS settings.
 * See docs/CORA_VISION.md (personality: warm, calm, professional).
 */

import type { CoraTtsProvider } from "./types";

export type { CoraTtsProvider };

/** Ranked browser voices (macOS / Windows / Chrome). First match wins. */
export const CORA_BROWSER_VOICE_NAMES = [
  "Samantha", // macOS — warm, natural
  "Karen", // macOS en-AU
  "Moira", // macOS en-IE
  "Tessa", // macOS en-ZA
  "Allison", // legacy macOS
  "Ava", // macOS premium
  "Zoe", // macOS premium
  "Microsoft Aria Online", // Windows neural
  "Microsoft Jenny Online",
  "Microsoft Aria",
  "Microsoft Jenny",
  "Google US English",
  "Daniel", // macOS en-GB fallback
] as const;

export const CORA_BROWSER_UTTERANCE = {
  rate: 0.98,
  pitch: 1.02,
  volume: 0.92,
} as const;

/** OpenAI TTS — Cora's cloud voice when API key is configured. */
export const CORA_OPENAI_TTS = {
  model: "tts-1-hd" as const,
  voice: "nova" as const, // warm, conversational
  speed: 1.0,
  responseFormat: "mp3" as const,
};

export function pickCoraBrowserVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  for (const preferred of CORA_BROWSER_VOICE_NAMES) {
    const match = voices.find(
      (v) =>
        v.name.includes(preferred) ||
        v.name.replace(/ \(.*\)$/, "").includes(preferred)
    );
    if (match) return match;
  }

  const enLocal = voices.find(
    (v) => v.lang.startsWith("en") && v.localService && !v.name.toLowerCase().includes("compact")
  );
  if (enLocal) return enLocal;

  return (
    voices.find((v) => v.lang.startsWith("en-US")) ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null
  );
}

export function resolveTtsProvider(
  preference: CoraTtsProvider | undefined,
  openAiAvailable: boolean
): "browser" | "openai" {
  if (preference === "browser") return "browser";
  if (preference === "openai" && openAiAvailable) return "openai";
  if (preference === "openai" && !openAiAvailable) return "browser";
  return openAiAvailable ? "openai" : "browser";
}
