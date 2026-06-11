/**
 * Normalize unknown thrown/rejected values into real Error instances.
 * Next.js dev overlay shows "[object Event]" when a raw DOM Event is rejected.
 */
export function logCoraError(error: unknown, context?: string): void {
  if (context) {
    console.error("Cora Debug:", error, `[${context}]`);
  } else {
    console.error("Cora Debug:", error);
  }
}

export function normalizeError(error: unknown, context?: string): Error {
  logCoraError(error, context);

  if (error instanceof Error) {
    return error;
  }

  if (error instanceof Event) {
    const errorEvent = error as ErrorEvent;
    const detail =
      errorEvent.message ||
      (errorEvent.error instanceof Error ? errorEvent.error.message : null);

    if (detail) {
      return new Error(detail);
    }

    const target = error.target as { src?: string; href?: string } | null;
    const resource = target?.src || target?.href;

    return new Error(
      resource
        ? `Browser ${error.type} event while loading ${resource}`
        : `Browser ${error.type} event occurred`
    );
  }

  if (typeof error === "string") {
    return new Error(error);
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as { message: unknown }).message === "string"
  ) {
    return new Error((error as { message: string }).message);
  }

  const asString = String(error);
  if (asString === "[object Object]" || asString === "[object Event]") {
    return new Error("An unexpected browser or runtime error occurred");
  }

  return new Error(asString);
}

export function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong."
): string {
  if (error == null) return fallback;
  return normalizeError(error).message;
}
