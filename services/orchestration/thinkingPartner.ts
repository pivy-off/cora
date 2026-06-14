import { fetchJsonSafe } from "@/lib/fetchJson";
import {
  formatMemoryContextForPrompt,
  getDefaultUserId,
  getRelevantMemories,
  tryCaptureMemoryFromUtterance,
} from "@/lib/memory";
import {
  respondToCasualGreeting,
  respondToDecisionHelp,
  respondToDistress,
  respondToOverwhelmed,
  respondToVentOrTalk,
} from "@/lib/conversationalResponses";
import type { WorkflowResult } from "@/lib/types";

const DECISION_PATTERNS = [
  /\bshould i\b/i,
  /\bworth it\b/i,
  /\bhelp me decide\b/i,
  /\bwhich (?:one|option)\b/i,
  /\bwhat do you think\b/i,
  /\bis it a good idea\b/i,
];

function wantsDecisionHelp(transcript: string): boolean {
  return DECISION_PATTERNS.some((p) => p.test(transcript));
}

async function fetchAdvisedResponse(
  transcript: string,
  memoryContext: string
): Promise<string | null> {
  const result = await fetchJsonSafe<{ available?: boolean; message?: string }>(
    "/api/advise",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript, memoryContext }),
    }
  );

  if (!result.ok || !result.data.available || !result.data.message) {
    return null;
  }
  return result.data.message;
}

/**
 * Thinking partner with memory-aware advice when OpenAI is available.
 */
export async function handleThinkingPartnerIntent(
  transcript: string
): Promise<WorkflowResult> {
  const userId = getDefaultUserId();
  tryCaptureMemoryFromUtterance(userId, transcript);

  const retrieval = getRelevantMemories(userId, transcript);
  const memoryContext = formatMemoryContextForPrompt(retrieval.memories);

  const lower = transcript.toLowerCase();
  const useLlm =
    wantsDecisionHelp(transcript) ||
    /\bhelp me think\b|\badvice\b|\bpros and cons\b/i.test(transcript);

  if (useLlm) {
    const advised = await fetchAdvisedResponse(transcript, memoryContext);
    if (advised) {
      return { type: "speak", message: advised };
    }
  }

  if (
    /\bi'?m\s+(?:so\s+)?(?:cooked|done|fried)\b|\bbro\s+i'?m\s+cooked\b|\bngl\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToDistress() };
  }

  if (
    /\bi'?m overwhelmed\b|\bi am overwhelmed\b|\bi'?m stressed\b|\bi am stressed\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToOverwhelmed() };
  }

  if (
    /\bhelp me decide\b|\bi need help deciding\b|\bshould i .+\s+or\s+.+/i.test(
      transcript
    ) ||
    /\bwhat should i do\b|\bi don'?t know what to focus on\b/.test(lower)
  ) {
    return { type: "speak", message: respondToDecisionHelp() };
  }

  if (/\bbrainstorm\b|\bcan we brainstorm\b/.test(lower)) {
    return { type: "speak", message: respondToVentOrTalk() };
  }

  if (
    /\bi need advice\b|\bhelp me think\b|\btalk me through\b|\bthink through\b|\bcan we talk\b|\bi need to talk\b/.test(
      lower
    )
  ) {
    return { type: "speak", message: respondToVentOrTalk() };
  }

  if (/\bhow are you\b/.test(lower)) {
    return { type: "speak", message: respondToCasualGreeting() };
  }

  return { type: "speak", message: respondToDistress() };
}
