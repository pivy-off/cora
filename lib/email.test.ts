import { describe, expect, it } from "vitest";
import { mockGenerateEmail } from "./email";

describe("mockGenerateEmail (deterministic fallback)", () => {
  // Test 6 — fallback produces subject, greeting, body, and closing.
  it("produces a full professional draft without copying the transcript", () => {
    const email = mockGenerateEmail({
      recipientName: "Rachel Baugh",
      messageSummary:
        "Tell her I finished the poster and I'll send the final version tonight.",
      tone: "professional",
      senderName: "Pierre",
    });

    expect(email.subject.length).toBeGreaterThan(0);
    // Greeting.
    expect(email.body).toContain("Hi Rachel,");
    // Imperative dictation is rewritten to first person, not pasted verbatim.
    expect(email.body).not.toContain("Tell her");
    expect(email.body).toContain("finished the poster");
    // Closing + signature.
    expect(email.body).toContain("Best regards");
    expect(email.body).toContain("Pierre");
  });

  it("derives a topic-based subject rather than the raw message", () => {
    const email = mockGenerateEmail({
      recipientName: "Rachel",
      messageSummary: "I finished the poster.",
      tone: "professional",
    });
    expect(email.subject).toBe("Poster Update");
  });

  it("preserves a casual tone in the closing", () => {
    const email = mockGenerateEmail({
      recipientName: "Sam",
      messageSummary: "Let's grab coffee this week.",
      tone: "casual",
    });
    expect(email.body).toContain("Thanks");
    expect(email.body).not.toContain("Best regards");
  });

  it("omits the signature name when none is provided", () => {
    const email = mockGenerateEmail({
      recipientName: "Sam",
      messageSummary: "The report is ready.",
      tone: "professional",
    });
    expect(email.body).toContain("Best regards,");
    expect(email.body.trim().endsWith("Best regards,")).toBe(true);
  });

  it("does not add generic filler openers", () => {
    const email = mockGenerateEmail({
      recipientName: "Sam",
      messageSummary: "The report is ready.",
      tone: "professional",
    });
    expect(email.body).not.toContain("I hope this message finds you well");
  });
});
