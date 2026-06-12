"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CORA_BROWSER_UTTERANCE,
  pickCoraBrowserVoice,
  resolveTtsProvider,
  type CoraTtsProvider,
} from "@/lib/coraVoiceProfile";
import { forSpeech } from "@/lib/spokenCopy";
import { markTtsCalled } from "@/lib/costDebug";
import { isOpenAIQuotaOrRateLimitStatus } from "@/lib/openaiQuota";
import { extractSpeechErrorCode } from "@/lib/speechErrors";
import { loadPreferences } from "@/lib/storage";

type SpeakOptions = {
  onStart?: () => void;
  onEnd?: () => void;
  rate?: number;
  pitch?: number;
};

function waitForVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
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
  const [openAiAvailable, setOpenAiAvailable] = useState(false);
  const queueRef = useRef<string[]>([]);
  const activeRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastQueuedScriptRef = useRef<string>("");
  const ttsQuotaBlockedRef = useRef(false);
  const ttsCacheRef = useRef<Map<string, Blob>>(new Map());
  const TTS_CACHE_MAX = 24;

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
  }, []);

  useEffect(() => {
    void fetch("/api/tts")
      .then((r) => r.json())
      .then((data: { available?: boolean }) => {
        setOpenAiAvailable(Boolean(data.available));
      })
      .catch(() => setOpenAiAvailable(false));
  }, []);

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined") {
      window.speechSynthesis.cancel();
    }
    cleanupAudio();
    queueRef.current = [];
    activeRef.current = false;
    setSpeaking(false);
  }, [cleanupAudio]);

  const speakBrowser = useCallback(
    async (text: string, options?: SpeakOptions) => {
      const voices = await waitForVoices();
      const synth = window.speechSynthesis;
      if (synth.paused) synth.resume();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = options?.rate ?? CORA_BROWSER_UTTERANCE.rate;
      utterance.pitch = options?.pitch ?? CORA_BROWSER_UTTERANCE.pitch;
      utterance.volume = CORA_BROWSER_UTTERANCE.volume;

      const voice = pickCoraBrowserVoice(voices);
      if (voice) utterance.voice = voice;

      await new Promise<void>((resolve) => {
        utterance.onend = () => resolve();
        utterance.onerror = (ev: SpeechSynthesisErrorEvent) => {
          console.warn("Cora Debug: speech-synthesis error", {
            code: extractSpeechErrorCode(ev),
          });
          resolve();
        };
        synth.speak(utterance);
      });
    },
    []
  );

  const playBlob = useCallback(
    async (blob: Blob): Promise<boolean> => {
      try {
        cleanupAudio();
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error("audio playback failed"));
          void audio.play().catch(reject);
        });
        return true;
      } catch (e) {
        console.warn("Cora Debug: audio playback failed", e);
        return false;
      }
    },
    [cleanupAudio]
  );

  const speakOpenAI = useCallback(
    async (text: string): Promise<boolean> => {
      if (ttsQuotaBlockedRef.current) {
        return false;
      }

      const cached = ttsCacheRef.current.get(text);
      if (cached) {
        markTtsCalled(true);
        if (process.env.NODE_ENV === "development") {
          console.debug("[cora-cost] tts cache hit — skipped /api/tts POST");
        }
        return playBlob(cached);
      }

      try {
        markTtsCalled(false);
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (isOpenAIQuotaOrRateLimitStatus(res.status)) {
          ttsQuotaBlockedRef.current = true;
          if (process.env.NODE_ENV === "development") {
            console.debug("[cora-cost] tts quota/rate-limit — browser fallback");
          }
          return false;
        }

        if (!res.ok) return false;

        const blob = await res.blob();
        ttsCacheRef.current.set(text, blob);
        if (ttsCacheRef.current.size > TTS_CACHE_MAX) {
          const firstKey = ttsCacheRef.current.keys().next().value;
          if (firstKey) ttsCacheRef.current.delete(firstKey);
        }

        return playBlob(blob);
      } catch (e) {
        console.warn("Cora Debug: OpenAI TTS fallback", e);
        return false;
      }
    },
    [playBlob]
  );

  const processQueue = useCallback(
    async (options?: SpeakOptions) => {
      if (!enabled || queueRef.current.length === 0) {
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
        return;
      }

      const text = queueRef.current.shift()!;
      activeRef.current = true;
      setSpeaking(true);
      options?.onStart?.();

      const prefs = loadPreferences();
      const provider = resolveTtsProvider(
        prefs.ttsProvider as CoraTtsProvider | undefined,
        openAiAvailable
      );

      let spoken = false;
      if (provider === "openai") {
        spoken = await speakOpenAI(text);
      }
      if (!spoken && supported) {
        await speakBrowser(text, options);
      }

      if (queueRef.current.length > 0) {
        await processQueue(options);
      } else {
        activeRef.current = false;
        setSpeaking(false);
        options?.onEnd?.();
      }
    },
    [supported, enabled, openAiAvailable, speakBrowser, speakOpenAI]
  );

  const speak = useCallback(
    (text: string, options?: SpeakOptions) => {
      const script = forSpeech(text);
      if (!script.trim() || !enabled) {
        options?.onEnd?.();
        return;
      }

      if (
        script === lastQueuedScriptRef.current &&
        (activeRef.current || queueRef.current.includes(script))
      ) {
        if (process.env.NODE_ENV === "development") {
          console.debug("[cora-cost] skipped duplicate TTS for same message");
        }
        options?.onEnd?.();
        return;
      }

      lastQueuedScriptRef.current = script;
      queueRef.current.push(script);

      if (!activeRef.current) {
        if (typeof window !== "undefined") {
          window.speechSynthesis.cancel();
        }
        cleanupAudio();
        void processQueue(options);
      }
    },
    [enabled, processQueue, cleanupAudio]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    return () => {
      cancel();
    };
  }, [cancel]);

  return {
    speak,
    cancel,
    speaking,
    supported,
    openAiAvailable,
  };
}
