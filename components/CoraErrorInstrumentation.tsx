"use client";

import { useEffect } from "react";
import { getErrorMessage, logCoraError, normalizeError } from "@/lib/coraError";

/**
 * Captures browser-level errors that bypass React try/catch — including
 * webpack chunk load failures that reject with raw Event objects.
 */
export function CoraErrorInstrumentation() {
  useEffect(() => {
    const onWindowError = (event: Event) => {
      const errorEvent = event as ErrorEvent;
      logCoraError(errorEvent.error ?? event, "window.error");
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      logCoraError(event.reason, "unhandledrejection");

      if (event.reason instanceof Event) {
        const normalized = normalizeError(event.reason, "unhandledrejection:Event");
        console.error(
          "Cora Debug: normalized Event rejection →",
          normalized.message
        );
      }
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return null;
}

export { getErrorMessage };
