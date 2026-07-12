import type { TopLevelIntent, EmailIntent } from "@/lib/types";

export type CostDebugSnapshot = {
  transcript: string;
  topLevelIntent?: TopLevelIntent;
  topLevelSource?: "ai" | "regex";
  confidence?: number;
  willCallEmailIntentApi?: boolean;
  classifyIntentCalled: boolean;
  emailIntentCalled: boolean;
  ttsCalled: boolean;
  ttsCacheHit: boolean;
  fallbackUsed?: boolean;
};

let session: CostDebugSnapshot = {
  transcript: "",
  classifyIntentCalled: false,
  emailIntentCalled: false,
  ttsCalled: false,
  ttsCacheHit: false,
};

export function resetCostDebugSession(transcript: string): void {
  session = {
    transcript: transcript.trim(),
    classifyIntentCalled: false,
    emailIntentCalled: false,
    ttsCalled: false,
    ttsCacheHit: false,
  };
}

export function markClassifyIntentCalled(): void {
  session.classifyIntentCalled = true;
}

export function markEmailIntentCalled(): void {
  session.emailIntentCalled = true;
}

export function markTtsCalled(cacheHit = false): void {
  session.ttsCalled = true;
  if (cacheHit) session.ttsCacheHit = true;
}

export function setTopLevelRouting(
  intent: TopLevelIntent,
  options?: {
    fallbackUsed?: boolean;
    source?: "ai" | "regex";
    confidence?: number;
    willCallEmailIntentApi?: boolean;
  }
): void {
  session.topLevelIntent = intent;
  session.fallbackUsed = options?.fallbackUsed;
  session.topLevelSource = options?.source;
  session.confidence = options?.confidence;
  session.willCallEmailIntentApi = options?.willCallEmailIntentApi;
}

/** Log routing decision before workflow dispatch (development only). */
export function logRoutingDecision(payload: {
  topLevelIntent: TopLevelIntent;
  source?: "ai" | "regex";
  confidence?: number;
  willCallEmailIntentApi: boolean;
  fallbackUsed?: boolean;
  emailSubIntent?: EmailIntent;
}): void {
  setTopLevelRouting(payload.topLevelIntent, {
    source: payload.source,
    confidence: payload.confidence,
    willCallEmailIntentApi: payload.willCallEmailIntentApi,
    fallbackUsed: payload.fallbackUsed,
  });

  if (process.env.NODE_ENV !== "development") return;
  console.debug("[cora-cost] routing", {
    topLevelIntent: payload.topLevelIntent,
    emailSubIntent: payload.emailSubIntent,
    source: payload.source,
    confidence: payload.confidence,
    willCallEmailIntentApi: payload.willCallEmailIntentApi,
    fallbackUsed: payload.fallbackUsed,
  });
}

export function logCostDebugSummary(context?: string): void {
  if (process.env.NODE_ENV !== "development") return;
  console.debug("[cora-cost] summary", {
    context,
    transcript: session.transcript,
    topLevelIntent: session.topLevelIntent,
    topLevelSource: session.topLevelSource,
    confidence: session.confidence,
    willCallEmailIntentApi: session.willCallEmailIntentApi,
    classifyIntentCalled: session.classifyIntentCalled,
    emailIntentCalled: session.emailIntentCalled,
    ttsCalled: session.ttsCalled,
    ttsCacheHit: session.ttsCacheHit,
    fallbackUsed: session.fallbackUsed,
  });
}

export function getCostDebugSnapshot(): Readonly<CostDebugSnapshot> {
  return { ...session };
}
