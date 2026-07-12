import { describe, expect, it } from "vitest";
import {
  classifyEmailIntent,
  extractEmailSearchHints,
  isDraftEmailIntent,
  isEmailTopLevelUtterance,
  isReadStyleEmailUtterance,
} from "@/services/orchestration/classifyEmailIntent";

describe("classifyEmailIntent", () => {
  it("classifies read intents with sender", () => {
    expect(classifyEmailIntent("check the email from Egencia")).toBe("email_read");
    expect(classifyEmailIntent("read the email from MLT")).toBe("email_read");
    expect(classifyEmailIntent("read my email from MLT")).toBe("email_read");
    expect(classifyEmailIntent("what did MLT send me")).toBe("email_read");
    expect(classifyEmailIntent("find the latest email from Rachel")).toBe("email_read");
    expect(classifyEmailIntent("look at the email about my flight")).toBe("email_read");
  });

  it("classifies summarize intents", () => {
    expect(classifyEmailIntent("summarize that email")).toBe("email_summarize");
    expect(classifyEmailIntent("what is this about")).toBe("email_summarize");
    expect(classifyEmailIntent("what is this email about?")).toBe("email_summarize");
  });

  it("classifies reply intents", () => {
    expect(classifyEmailIntent("reply to that email")).toBe("email_reply");
    expect(classifyEmailIntent("reply to them")).toBe("email_reply");
    expect(classifyEmailIntent("respond")).toBe("email_reply");
    expect(classifyEmailIntent("write back")).toBe("email_reply");
  });

  it("classifies compose intents", () => {
    expect(classifyEmailIntent("email Egencia about my booking")).toBe("email_compose");
    expect(classifyEmailIntent("send an email to Rachel")).toBe("email_compose");
    expect(classifyEmailIntent("write an email to MLT")).toBe("email_compose");
    expect(classifyEmailIntent("email Rachel about the project update")).toBe("email_compose");
    expect(classifyEmailIntent("follow up with Dr. Lee")).toBe("email_compose");
  });

  it("does not treat read phrases as compose", () => {
    expect(isReadStyleEmailUtterance("read the email from MLT")).toBe(true);
    expect(classifyEmailIntent("read the email from MLT")).not.toBe("email_compose");
    expect(isDraftEmailIntent(classifyEmailIntent("check the email from Egencia"))).toBe(
      false
    );
  });

  it("extracts search hints", () => {
    expect(extractEmailSearchHints("check the email from Egencia").sender).toBe("Egencia");
    expect(extractEmailSearchHints("look at the email about my flight").topic).toBe(
      "my flight"
    );
  });

  it("detects email top-level utterances", () => {
    expect(isEmailTopLevelUtterance("read my email from MLT")).toBe(true);
    expect(isEmailTopLevelUtterance("hello cora")).toBe(false);
  });
});
