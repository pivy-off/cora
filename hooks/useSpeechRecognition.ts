"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  extractSpeechErrorCode,
  mapSpeechRecognitionError,
} from "@/lib/speechErrors";

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

async function requestMicrophoneAccess(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { ok: true };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "unknown";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return { ok: false, error: "not-allowed" };
    }
    if (name === "NotFoundError") {
      return { ok: false, error: "audio-capture" };
    }
    return { ok: false, error: "audio-capture" };
  }
}

function stopExistingRecognition(
  recognition: SpeechRecognitionInstance | null
): Promise<void> {
  if (!recognition) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      recognition.onend = () => resolve();
      recognition.abort();
    } catch {
      try {
        recognition.stop();
      } catch {
        /* ignore */
      }
      resolve();
    }
    setTimeout(resolve, 150);
  });
}

export function useSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const startingRef = useRef(false);

  useEffect(() => {
    const Ctor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    setSupported(Boolean(Ctor));
  }, []);

  const abort = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
    }
    recognitionRef.current = null;
    setListening(false);
    setInterimTranscript("");
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  const start = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (startingRef.current) return { ok: false, error: "Already starting" };
    startingRef.current = true;

    setError(null);
    setTranscript("");
    setInterimTranscript("");

    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      const msg = "Speech recognition not supported in this browser";
      setError(msg);
      startingRef.current = false;
      return { ok: false, error: msg };
    }

    await stopExistingRecognition(recognitionRef.current);
    recognitionRef.current = null;

    const mic = await requestMicrophoneAccess();
    if (!mic.ok) {
      const code = mic.error ?? "not-allowed";
      const msg = mapSpeechRecognitionError(code);
      setError(msg);
      startingRef.current = false;
      return { ok: false, error: msg };
    }

    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      const combined = (final || interim).trim();
      setTranscript(final.trim() || combined);
      setInterimTranscript(combined);
    };

    recognition.onerror = (ev: SpeechRecognitionErrorEvent) => {
      const code = extractSpeechErrorCode(ev);

      if (code !== "aborted") {
        console.warn("Cora Debug: speech-recognition error", {
          code,
          message: ev.message ?? null,
        });
        setError(mapSpeechRecognitionError(code));
      }
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
      startingRef.current = false;
      return { ok: true };
    } catch (err) {
      console.warn("Cora Debug: speech-recognition.start failed", err);
      const msg = "Could not start listening";
      setError(msg);
      startingRef.current = false;
      return { ok: false, error: msg };
    }
  }, []);

  return {
    supported,
    listening,
    transcript,
    interimTranscript,
    error,
    start,
    stop,
    abort,
    setTranscript,
    setInterimTranscript,
  };
}
