"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SpeakOptions = {
  onStart?: () => void;
  onEnd?: () => void;
  rate?: number;
  pitch?: number;
};

export function useSpeechSynthesis(enabled: boolean) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const queueRef = useRef<string[]>([]);
  const activeRef = useRef(false);

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
  }, []);

  const cancel = useCallback(() => {
    if (typeof window === "undefined") return;
    window.speechSynthesis.cancel();
    queueRef.current = [];
    activeRef.current = false;
    setSpeaking(false);
  }, []);

  const processQueue = useCallback(
    (options?: SpeakOptions) => {
      if (!supported || !enabled || queueRef.current.length === 0) {
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
        return;
      }

      const text = queueRef.current.shift()!;
      activeRef.current = true;
      setSpeaking(true);
      options?.onStart?.();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = options?.rate ?? 1.05;
      utterance.pitch = options?.pitch ?? 1;
      utterance.volume = 0.9;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.name.includes("Samantha")) ||
        voices.find((v) => v.lang.startsWith("en") && v.localService) ||
        voices.find((v) => v.lang.startsWith("en"));
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => {
        if (queueRef.current.length > 0) {
          processQueue(options);
        } else {
          activeRef.current = false;
          setSpeaking(false);
          options?.onEnd?.();
        }
      };

      utterance.onerror = () => {
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [supported, enabled]
  );

  const speak = useCallback(
    (text: string, options?: SpeakOptions) => {
      if (!text.trim() || !supported || !enabled) {
        options?.onEnd?.();
        return;
      }

      const short = text.length > 120 ? text.slice(0, 117) + "…" : text;
      queueRef.current.push(short);

      if (!activeRef.current) {
        window.speechSynthesis.cancel();
        processQueue(options);
      }
    },
    [supported, enabled, processQueue]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const loadVoices = () => window.speechSynthesis.getVoices();
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      cancel();
    };
  }, [cancel]);

  return { speak, cancel, speaking, supported };
}
