"use client";

import { useCallback, useEffect, useRef } from "react";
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
  const listeningLockedRef = useRef(false);

  const stopListening = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    listeningLockedRef.current = false;
    try {
      stt.abort();
    } catch {
      /* ignore */
    }
    transcriptHandledRef.current = true;
    onListeningChange?.(false);
  }, [stt, onListeningChange]);

  const cancelListening = useCallback(() => {
    stopListening();
    tts.cancel();
  }, [stopListening, tts]);

  const speak = useCallback(
    (message: string, onEnd?: () => void) => {
      stopListening();
      onSpeakingChange?.(true);
      tts.speak(message, {
        onEnd: () => {
          onSpeakingChange?.(false);
          onEnd?.();
        },
      });
    },
    [tts, onSpeakingChange, stopListening]
  );

  const startListening = useCallback(async () => {
    if (tts.speaking) {
      return {
        ok: false as const,
        reason: "blocked" as const,
        error: "Cora is busy",
      };
    }
    if (listeningLockedRef.current) {
      return {
        ok: false as const,
        reason: "blocked" as const,
        error: "Already listening",
      };
    }

    transcriptHandledRef.current = false;
    tts.cancel();

    const started = await stt.start();
    if (!started.ok) {
      return {
        ok: false as const,
        reason: "failed" as const,
        error: started.error ?? "Voice unavailable",
      };
    }

    listeningLockedRef.current = true;
    onListeningChange?.(true);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      stt.stop();
      listeningLockedRef.current = false;
      onListeningChange?.(false);
    }, listenTimeoutMs);

    return { ok: true as const };
  }, [stt, tts, onListeningChange, listenTimeoutMs]);

  const handleListeningEnd = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    listeningLockedRef.current = false;

    if (stt.transcript && !transcriptHandledRef.current) {
      transcriptHandledRef.current = true;
      onTranscript(stt.transcript);
    }
  }, [stt.transcript, onTranscript]);

  useEffect(() => {
    if (stt.listening) return;
    handleListeningEnd();
  }, [stt.listening, handleListeningEnd]);

  return {
    stt,
    tts,
    speak,
    startListening,
    stopListening,
    cancelListening,
    handleListeningEnd,
    isListening: stt.listening,
    isSpeaking: tts.speaking,
  };
}
