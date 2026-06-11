import type { LearnRelationshipInput } from "@/lib/types";
import { learnRelationship } from "@/lib/relationshipMemory";
import { saveGlobalTonePreferences } from "@/lib/toneMemory";
import type { EmailLength, ToneType } from "@/lib/toneMemory/types";

const ORG_HINTS = ["vanderbilt", "berea", "google", "university", "college"];

function extractOrganization(phrase: string): { organization?: string; role?: string } {
  const lower = phrase.toLowerCase();
  for (const org of ORG_HINTS) {
    if (lower.includes(org)) {
      const role = phrase
        .replace(new RegExp(org, "i"), "")
        .trim()
        .replace(/^(at|from)\s+/i, "")
        .trim();
      const orgLabel =
        org === "vanderbilt"
          ? "Vanderbilt University"
          : org === "berea"
            ? "Berea College"
            : org.charAt(0).toUpperCase() + org.slice(1);
      return {
        organization: orgLabel,
        role: role || phrase.trim(),
      };
    }
  }
  return { role: phrase.trim() };
}

function mapRoleToRelationshipType(
  rolePhrase: string
): LearnRelationshipInput["relationshipType"] {
  const lower = rolePhrase.toLowerCase();
  if (/\badvisor\b/.test(lower)) return "advisor";
  if (/\bprofessor\b|\bprof\b/.test(lower)) return "professor";
  if (/\bmentor\b/.test(lower)) return "mentor";
  if (/\bsupervisor\b|\bcoordinator\b/.test(lower)) return "supervisor";
  if (/\bmanager\b/.test(lower)) return "manager";
  if (/\brecruiter\b/.test(lower)) return "recruiter";
  if (/\bfriend\b/.test(lower)) return "friend";
  return "other";
}

export type MemoryTeachingResult =
  | { kind: "relationship"; input: LearnRelationshipInput }
  | { kind: "tone"; tone?: ToneType; emailLength?: EmailLength }
  | null;

export function parseMemoryTeaching(text: string): MemoryTeachingResult {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const rememberThat = trimmed.match(
    /remember\s+that\s+([A-Za-z][A-Za-z\s.'-]*?)\s+is\s+my\s+(.+?)(?:[.!?]|$)/i
  );
  if (rememberThat) {
    const name = rememberThat[1].trim();
    const rolePhrase = rememberThat[2].trim();
    const { organization, role } = extractOrganization(rolePhrase);
    return {
      kind: "relationship",
      input: {
        name,
        role: role ?? rolePhrase,
        organization,
        relationshipType: mapRoleToRelationshipType(rolePhrase),
      },
    };
  }

  const isMy = trimmed.match(
    /^([A-Za-z][A-Za-z\s.'-]*?)\s+is\s+my\s+(.+?)(?:[.!?]|$)/i
  );
  if (isMy) {
    const name = isMy[1].trim();
    const rolePhrase = isMy[2].trim();
    const { organization, role } = extractOrganization(rolePhrase);
    return {
      kind: "relationship",
      input: {
        name,
        role: role ?? rolePhrase,
        organization,
        relationshipType: mapRoleToRelationshipType(rolePhrase),
      },
    };
  }

  if (/\bi prefer\b/i.test(trimmed)) {
    const lower = trimmed.toLowerCase();
    let tone: ToneType | undefined;
    let emailLength: EmailLength | undefined;

    if (/\bprofessional\b|\bformal\b/.test(lower)) tone = "professional";
    else if (/\bfriendly\b|\bwarm\b/.test(lower)) tone = "friendly";
    else if (/\bcasual\b/.test(lower)) tone = "casual";

    if (/\bshort\b|\bconcise\b/.test(lower)) emailLength = "short";
    else if (/\blong\b/.test(lower)) emailLength = "long";
    else if (/\bmedium\b/.test(lower)) emailLength = "medium";

    return { kind: "tone", tone, emailLength };
  }

  return null;
}

export function applyMemoryTeaching(text: string): string | null {
  const parsed = parseMemoryTeaching(text);
  if (!parsed) return "Got it. I'll remember that.";

  if (parsed.kind === "tone") {
    saveGlobalTonePreferences({
      tone: parsed.tone,
      emailLength: parsed.emailLength,
      explicit: true,
    });
    return "Got it. I'll remember how you like to write.";
  }

  const record = learnRelationship(parsed.input);
  if (!record) return "Got it. I'll remember that.";

  const who = record.name;
  const detail = record.role ?? record.organization;
  if (detail) {
    return `Got it. I'll remember ${who} — ${detail}.`;
  }
  return `Got it. I'll remember ${who}.`;
}
