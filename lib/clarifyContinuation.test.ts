import { describe, expect, it } from "vitest";
import {
  applyRecipientCorrectionToCard,
  isAwaitingClarification,
  isAwaitingConfirmation,
} from "./clarifyContinuation";
import type { ActionCardData, DraftEmailIntent } from "./types";

const pendingIntent: DraftEmailIntent = {
  action: "draft_email",
  recipientName: "Rachel",
  tone: "professional",
  messageSummary: "",
  needsClarification: false,
  clarifyingQuestion: null,
};

const readyCard: ActionCardData = {
  recipientName: "Rachel",
  recipientEmail: "rachel@example.com",
  subject: "Poster Update",
  body: "Hi Rachel,\n\nI've finished the poster.\n\nBest regards,\nPierre",
  tone: "professional",
  contactSource: "manual",
  isDemoContact: true,
};

describe("isAwaitingClarification", () => {
  // Test 4 — the core regression: clarification answers must NOT be reclassified
  // as top-level requests even after `flow` is clobbered by beginListening.
  it("stays true when flow is clobbered to listening_for_command", () => {
    expect(
      isAwaitingClarification({
        pendingIntent,
        clarifyKind: "email",
        flow: "listening_for_command",
      })
    ).toBe(true);
  });

  it("is true for a clarify flow even without pending intent", () => {
    expect(
      isAwaitingClarification({
        pendingIntent: null,
        clarifyKind: null,
        flow: "asking_for_email",
      })
    ).toBe(true);
  });

  it("is false for a fresh idle listening turn", () => {
    expect(
      isAwaitingClarification({
        pendingIntent: null,
        clarifyKind: null,
        flow: "listening_for_command",
      })
    ).toBe(false);
  });
});

describe("isAwaitingConfirmation", () => {
  it("is true when a draft card is present and not clarifying", () => {
    expect(
      isAwaitingConfirmation({
        pendingIntent,
        clarifyKind: null,
        flow: "listening_for_command",
        actionCard: readyCard,
      })
    ).toBe(true);
  });

  it("defers to clarification when a clarify is pending", () => {
    expect(
      isAwaitingConfirmation({
        pendingIntent,
        clarifyKind: "email",
        flow: "listening_for_command",
        actionCard: readyCard,
      })
    ).toBe(false);
  });

  it("is false when no card and idle", () => {
    expect(
      isAwaitingConfirmation({
        pendingIntent: null,
        clarifyKind: null,
        flow: "listening_for_command",
        actionCard: null,
      })
    ).toBe(false);
  });
});

describe("applyRecipientCorrectionToCard", () => {
  // Test 5 — correction replaces a previously stored recipient.
  it("replaces the recipient email and preserves subject/body", () => {
    const updated = applyRecipientCorrectionToCard(
      readyCard,
      "rachel.baugh@vanderbilt.edu"
    );
    expect(updated.recipientEmail).toBe("rachel.baugh@vanderbilt.edu");
    expect(updated.subject).toBe(readyCard.subject);
    expect(updated.body).toBe(readyCard.body);
    // vanderbilt.edu is a real domain — no longer a demo contact.
    expect(updated.isDemoContact).toBe(false);
  });
});
