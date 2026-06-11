/** User-facing copy for Web Speech API error codes */
export function mapSpeechRecognitionError(code: string): string {
  switch (code) {
    case "not-allowed":
      return "Microphone access denied. Allow mic access in browser settings, then try again.";
    case "network":
      return "Speech service unavailable. Check your internet connection and try again.";
    case "no-speech":
      return "I didn't catch that. Try speaking again.";
    case "audio-capture":
      return "No microphone found. Connect a mic or use Type instead.";
    case "service-not-allowed":
      return "Speech recognition isn't available in this browser or context.";
    case "aborted":
      return "";
    default:
      return code ? `Voice error: ${code}` : "Voice unavailable. Use Type instead.";
  }
}

export function extractSpeechErrorCode(ev: unknown): string {
  if (ev && typeof ev === "object" && "error" in ev) {
    const code = (ev as { error: unknown }).error;
    if (typeof code === "string") return code;
  }
  return "unknown";
}
