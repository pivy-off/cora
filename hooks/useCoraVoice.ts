"use client";

import { useCallback, useRef } from "react";
import { useSpeechRecognition } from "./useSpeechRecognition";
import { useSpeechSynthesis } from "./useSpeechSynthesis";

type UseCoraVoiceOptions = {
  voiceEnabled: boolean;
  onTranscript: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  listenTimeoutMs?: number;
};

export function useCoraVoice({
  voiceEnabled,
  onTranscript,
  onListeningChange,
  onSpeakingChange,
  listenTimeoutMs = 14000,
}: UseCoraVoiceOptions) {
  const stt = useSpeechRecognition();
  const tts = useSpeechSynthesis(voiceEnabled);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptHandledRef = useRef(false);

  const cancelListening = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    stt.abort();
    tts.cancel();
    transcriptHandledRef.current = true;
    onListeningChange?.(false);
  }, [stt, tts, onListeningChange]);

  const speak = useCallback(
    (message: string, onEnd?: () => void) => {
      onSpeakingChange?.(true);
      tts.speak(message, {
        onEnd: () => {
          onSpeakingChange?.(false);
          onEnd?.();
        },
      });
    },
    [tts, onSpeakingChange]
  );

  const startListening = useCallback(() => {
    transcriptHandledRef.current = false;
    tts.cancel();

    const started = stt.start();
    if (!started) return { ok: false as const, reason: "unsupported" as const };

    onListeningChange?.(true);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      stt.stop();
      onListeningChange?.(false);
    }, listenTimeoutMs);

    return { ok: true as const };
  }, [stt, tts, onListeningChange, listenTimeoutMs]);

  const handleListeningEnd = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    if (stt.transcript && !transcriptHandledRef.current) {
      transcriptHandledRef.current = true;
      onTranscript(stt.transcript);
    }
    // Do NOT call onListeningChange(false) here — causes infinite recursion
    // when parent wires onListeningChange -> handleListeningEnd
  }, [stt.transcript, onTranscript]);

  return {
    stt,
    tts,
    speak,
    startListening,
    cancelListening,
    handleListeningEnd,
    isListening: stt.listening,
    isSpeaking: tts.speaking,
  };
}
