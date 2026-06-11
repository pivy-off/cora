"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { extractSpeechErrorCode } from "@/lib/speechErrors";

type SpeakOptions = {
  onStart?: () => void;
  onEnd?: () => void;
  rate?: number;
  pitch?: number;
};

function waitForVoices(timeoutMs = 800): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve([]);
      return;
    }

    const synth = window.speechSynthesis;
    const existing = synth.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }

    const done = () => {
      synth.removeEventListener("voiceschanged", onChange);
      resolve(synth.getVoices());
    };
    const onChange = () => done();

    synth.addEventListener("voiceschanged", onChange);
    setTimeout(done, timeoutMs);
  });
}

export function useSpeechSynthesis(enabled: boolean) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const queueRef = useRef<string[]>([]);
  const activeRef = useRef(false);
  const voicesReadyRef = useRef(false);

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
  }, []);

  useEffect(() => {
    if (!supported) return;
    void waitForVoices().then(() => {
      voicesReadyRef.current = true;
    });
  }, [supported]);

  const cancel = useCallback(() => {
    if (typeof window === "undefined") return;
    window.speechSynthesis.cancel();
    queueRef.current = [];
    activeRef.current = false;
    setSpeaking(false);
  }, []);

  const processQueue = useCallback(
    async (options?: SpeakOptions) => {
      if (!supported || !enabled || queueRef.current.length === 0) {
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
        return;
      }

      const voices = await waitForVoices();
      const text = queueRef.current.shift()!;
      activeRef.current = true;
      setSpeaking(true);
      options?.onStart?.();

      const synth = window.speechSynthesis;
      if (synth.paused) synth.resume();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = options?.rate ?? 1.05;
      utterance.pitch = options?.pitch ?? 1;
      utterance.volume = 0.9;

      const preferred =
        voices.find((v) => v.name.includes("Samantha")) ||
        voices.find((v) => v.lang.startsWith("en") && v.localService) ||
        voices.find((v) => v.lang.startsWith("en"));
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => {
        if (queueRef.current.length > 0) {
          void processQueue(options);
        } else {
          activeRef.current = false;
          setSpeaking(false);
          options?.onEnd?.();
        }
      };

      utterance.onerror = (ev: SpeechSynthesisErrorEvent) => {
        const code = extractSpeechErrorCode(ev);
        console.warn("Cora Debug: speech-synthesis error", { code });
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
      };

      synth.speak(utterance);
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
        void processQueue(options);
      }
    },
    [supported, enabled, processQueue]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    return () => {
      cancel();
    };
  }, [cancel]);

  return { speak, cancel, speaking, supported };
}
