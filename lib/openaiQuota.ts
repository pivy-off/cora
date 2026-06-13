/** Shared OpenAI quota / rate-limit detection for graceful fallbacks */

export function isOpenAIQuotaOrRateLimitStatus(status: number): boolean {
  return status === 429 || status === 402;
}

export function isOpenAIQuotaOrRateLimitError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("429") ||
      msg.includes("402") ||
      msg.includes("quota") ||
      msg.includes("rate limit") ||
      msg.includes("insufficient")
    );
  }
  return false;
}
