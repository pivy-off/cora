import { describe, expect, it } from "vitest";
import {
  extractEmailFromText,
  extractMessageFromClarification,
  parseClarificationAnswer,
} from "./clarifyParsing";

describe("extractEmailFromText", () => {
  it("finds a bare email", () => {
    expect(extractEmailFromText("rachel@example.com")).toBe("rachel@example.com");
  });

  it("finds an email inside a sentence and normalizes case", () => {
    expect(
      extractEmailFromText("Her email is Rachel.Baugh@Vanderbilt.edu.")
    ).toBe("rachel.baugh@vanderbilt.edu");
  });

  it("strips trailing punctuation", () => {
    expect(extractEmailFromText("use rachel@example.com!")).toBe(
      "rachel@example.com"
    );
  });

  it("returns null when there is no email", () => {
    expect(extractEmailFromText("Tell her I finished the poster.")).toBeNull();
  });
});

describe("parseClarificationAnswer", () => {
  // Test 1 — pending recipient email + user gives an email.
  it("parses a bare email as email with empty message", () => {
    const result = parseClarificationAnswer("rachel@example.com");
    expect(result.email).toBe("rachel@example.com");
    expect(result.message).toBe("");
  });

  // Test 2 — pending message + user gives the message.
  it("parses a plain message with no email", () => {
    const result = parseClarificationAnswer(
      "Tell her I finished the poster and I'll send the final version tonight."
    );
    expect(result.email).toBeNull();
    expect(result.message).toBe(
      "Tell her I finished the poster and I'll send the final version tonight."
    );
  });

  // Test 3 — user provides both email and message in one response.
  it("extracts both email and message from one sentence", () => {
    const result = parseClarificationAnswer(
      "Her email is rachel@example.com. Tell her I finished the poster and I'll send the final version tonight."
    );
    expect(result.email).toBe("rachel@example.com");
    expect(result.message).toContain("finished the poster");
    expect(result.message).not.toContain("rachel@example.com");
    expect(result.message.toLowerCase()).not.toContain("her email is");
  });

  // Test 5 — correction with no message.
  it("parses a correction as email with empty message", () => {
    const result = parseClarificationAnswer(
      "Actually, use rachel.baugh@vanderbilt.edu."
    );
    expect(result.email).toBe("rachel.baugh@vanderbilt.edu");
    expect(result.message).toBe("");
  });
});

describe("extractMessageFromClarification", () => {
  it("returns the full text when no email is present", () => {
    expect(
      extractMessageFromClarification("Tell her thanks", null)
    ).toBe("Tell her thanks");
  });
});
