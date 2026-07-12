/**
 * Deterministic routing for in-progress workflows.
 *
 * The voice transcript router must decide whether an utterance is:
 *   1. an answer to a pending clarification question, or
 *   2. an edit/confirmation of a ready draft, or
 *   3. a brand-new top-level command.
 *
 * This decision MUST be based on persisted workflow state — not on the volatile
 * `flow` value, which `beginListening` overwrites with "listening_for_command"
 * every time the mic reopens. Basing it on `flow` alone is what caused
 * clarification answers to be reclassified as new top-level requests.
 */
import type { ActionCardData, ClarifyKind, CoraFlowState, DraftEmailIntent } from "./types";
import { isDemoEmail } from "./emailValidation";

/** Flow states that represent an open clarification question. */
export const CLARIFY_FLOW_STATES: CoraFlowState[] = [
  "confirming_contact",
  "asking_for_email",
  "asking_for_message",
];

export type ClarifyRoutingState = {
  pendingIntent: DraftEmailIntent | null;
  clarifyKind: ClarifyKind | null;
  flow: CoraFlowState;
  actionCard?: ActionCardData | null;
};

/**
 * True when the next utterance should be treated as a clarification answer,
 * continuing the pending workflow instead of starting a new one.
 *
 * Robust to `flow` being clobbered to "listening_for_command" when the mic
 * reopens: a live `pendingIntent` + `clarifyKind` is authoritative.
 */
export function isAwaitingClarification(state: ClarifyRoutingState): boolean {
  if (state.pendingIntent && state.clarifyKind) return true;
  return CLARIFY_FLOW_STATES.includes(state.flow);
}

/**
 * True when a draft is ready and the utterance should be handled as an edit or
 * confirmation of that draft (recipient correction, "yes send it", "cancel"),
 * not as a new command. Survives `flow` being clobbered because it checks the
 * persisted action card.
 */
export function isAwaitingConfirmation(state: ClarifyRoutingState): boolean {
  if (isAwaitingClarification(state)) return false;
  return Boolean(state.actionCard) || state.flow === "awaiting_confirmation";
}

/**
 * Apply a recipient email correction to a ready draft, preserving subject/body.
 * Used for utterances like "Actually, use rachel.baugh@vanderbilt.edu".
 */
export function applyRecipientCorrectionToCard(
  card: ActionCardData,
  email: string
): ActionCardData {
  return {
    ...card,
    recipientEmail: email,
    isDemoContact: isDemoEmail(email),
  };
}
