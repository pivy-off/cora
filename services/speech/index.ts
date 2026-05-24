/**
 * Speech service layer (client hooks live in /hooks).
 * Future: cloud STT/TTS providers, wake word, streaming.
 */
export type SpeechProvider = "browser" | "openai-realtime";

// TODO: Pluggable STT/TTS backends for production voice quality
