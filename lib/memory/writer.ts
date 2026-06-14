import { parseMemoryTeaching } from "@/lib/memoryTeaching";
import { extractKeywords, semanticSimilarity, tokenize } from "./keywords";
import { getMemoryStorage } from "./storage";
import type { MemoryCategory, MemorySource, UserMemory } from "./types";
import { setLastMemorySave } from "./debug";

const TRIVIAL_PATTERNS = [
  /^(?:hi|hey|hello|thanks|thank you|ok|okay|yes|no|yeah|yep|nope)[!.?\s]*$/i,
  /^(?:i'?m good|doing good|pretty good)[!.?\s]*$/i,
];

const SENSITIVE_PATTERNS = [
  /\bpassword\b/i,
  /\bssn\b/i,
  /\bsocial security\b/i,
  /\bcredit card\b/i,
  /\bbank account\b/i,
];

function nowIso(): string {
  return new Date().toISOString();
}

function generateMemoryId(): string {
  return `um_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function inferCategoryFromContent(content: string): MemoryCategory {
  const lower = content.toLowerCase();

  if (/\b(?:advisor|professor|supervisor|friend|mom|dad|recruiter|manager)\b/.test(lower)) {
    return "relationships";
  }
  if (/\b(?:goal|want to|trying to get|apply(?:ing)? to|internship)\b/.test(lower)) {
    return "goals";
  }
  if (/\b(?:project|semester|job search|research|album)\b/.test(lower)) {
    return "active_projects";
  }
  if (
    /\b(?:budget|avoid|can'?t afford|risky|injur|hurt|broken leg|constraint)\b/.test(
      lower
    )
  ) {
    return "constraints";
  }
  if (/\b(?:prefer|like to|usually|always|never|tone|style)\b/.test(lower)) {
    return "preferences";
  }
  if (/\b(?:decided|usually choose|tend to|pattern)\b/.test(lower)) {
    return "decision_patterns";
  }
  if (/\b(?:recently|just|today|yesterday|this week|booked|trip to)\b/.test(lower)) {
    return "recent_events";
  }
  if (/\b(?:i am|i'm|years old|student at|live in|based in)\b/.test(lower)) {
    return "identity";
  }

  return "preferences";
}

export function inferImportance(
  category: MemoryCategory,
  source: MemorySource
): number {
  const base: Record<MemoryCategory, number> = {
    identity: 0.85,
    goals: 0.8,
    constraints: 0.85,
    preferences: 0.75,
    relationships: 0.8,
    active_projects: 0.75,
    recent_events: 0.65,
    decision_patterns: 0.7,
  };
  let score = base[category] ?? 0.6;
  if (source === "user_explicit" || source === "memory_teaching") {
    score = Math.min(1, score + 0.1);
  }
  return score;
}

function isTrivialMessage(text: string): boolean {
  const t = text.trim();
  if (t.length < 8) return true;
  return TRIVIAL_PATTERNS.some((p) => p.test(t));
}

function isSensitive(content: string): boolean {
  return SENSITIVE_PATTERNS.some((p) => p.test(content));
}

function normalizeForDedup(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNearDuplicateContent(a: string, b: string): boolean {
  const na = normalizeForDedup(a);
  const nb = normalizeForDedup(b);
  if (!na || !nb) return false;
  if (na.includes(nb) || nb.includes(na)) return true;

  const ta = tokenize(a);
  const tb = tokenize(b);
  if (!ta.length || !tb.length) return false;
  const shared = ta.filter((t) => tb.includes(t)).length;
  return shared / Math.min(ta.length, tb.length) >= 0.75;
}

function findDuplicate(
  userId: string,
  category: MemoryCategory,
  content: string
): UserMemory | null {
  const storage = getMemoryStorage();
  const candidates = storage.loadMemories(userId).filter((m) => m.category === category);

  for (const m of candidates) {
    const sim = semanticSimilarity(content, m.content, m.tags);
    if (sim >= 0.88 || isNearDuplicateContent(content, m.content)) return m;
  }
  return null;
}

function findSupersedeTarget(
  userId: string,
  content: string,
  tags: string[]
): UserMemory | null {
  const lower = content.toLowerCase();
  const isResolution =
    /\bbooked\b|\bchose\b|\bdecided\b|\bconfirmed\b|\bgoing with\b|\brented\b/i.test(
      lower
    );
  if (!isResolution) return null;

  const storage = getMemoryStorage();
  const tagSet = new Set(tags.map((t) => t.toLowerCase()));

  for (const m of storage.loadMemories(userId)) {
    const overlap = m.tags.filter((t) => tagSet.has(t.toLowerCase())).length;
    const looking =
      /\blooking for\b|\bconsidering\b|\bneed to find\b|\bsearching\b/i.test(
        m.content
      );
    if (looking && overlap >= 1) return m;
    if (overlap >= 2 && semanticSimilarity(content, m.content, m.tags) >= 0.35) {
      return m;
    }
  }
  return null;
}

export type WriteMemoryInput = {
  userId: string;
  content: string;
  category?: MemoryCategory;
  source?: MemorySource;
  importanceScore?: number;
  tags?: string[];
};

export function writeMemory(input: WriteMemoryInput): UserMemory | null {
  const storage = getMemoryStorage();
  const settings = storage.getSettings(input.userId);
  if (!settings.memoryEnabled) {
    setLastMemorySave(null, "memory-disabled");
    return null;
  }

  const content = input.content.trim().replace(/\s+/g, " ");
  if (!content || content.length < 6) return null;
  if (isSensitive(content) && input.source !== "user_explicit") {
    setLastMemorySave(null, "sensitive-blocked");
    return null;
  }

  const category = input.category ?? inferCategoryFromContent(content);
  const tags = input.tags?.length
    ? input.tags
    : extractKeywords(content).slice(0, 12);
  const source = input.source ?? "inferred";
  const importanceScore =
    input.importanceScore ?? inferImportance(category, source);

  const duplicate = findDuplicate(input.userId, category, content);
  if (duplicate) {
    const updated = storage.updateMemory(input.userId, duplicate.id, {
      content,
      tags,
      importanceScore: Math.max(duplicate.importanceScore, importanceScore),
      updatedAt: nowIso(),
      source,
    });
    setLastMemorySave(updated?.id ?? null, "deduplicated-update");
    return updated;
  }

  const supersedeTarget = findSupersedeTarget(input.userId, content, tags);
  const id = generateMemoryId();
  const ts = nowIso();

  const memory: UserMemory = {
    id,
    userId: input.userId,
    category,
    content,
    importanceScore,
    createdAt: ts,
    updatedAt: ts,
    source,
    tags,
    active: true,
  };

  storage.saveMemory(memory);

  if (supersedeTarget) {
    storage.updateMemory(input.userId, supersedeTarget.id, {
      active: false,
      supersededBy: id,
      updatedAt: ts,
    });
    setLastMemorySave(id, "superseded-older");
  } else {
    setLastMemorySave(id, "created");
  }

  return memory;
}

export function writeMemoryFromTeaching(userId: string, text: string): UserMemory | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const rememberThat = trimmed.match(
    /remember\s+that\s+(.+?)(?:[.!?]|$)/i
  );
  if (rememberThat) {
    const fact = rememberThat[1].trim();
    return writeMemory({
      userId,
      content: fact.charAt(0).toUpperCase() + fact.slice(1),
      source: "memory_teaching",
      category: inferCategoryFromContent(fact),
    });
  }

  const parsed = parseMemoryTeaching(trimmed);
  if (!parsed) return null;

  if (parsed.kind === "tone") {
    const parts: string[] = [];
    if (parsed.tone) parts.push(`prefers ${parsed.tone} tone`);
    if (parsed.emailLength) parts.push(`prefers ${parsed.emailLength} emails`);
    if (!parts.length) return null;
    return writeMemory({
      userId,
      content: `User ${parts.join(" and ")}.`,
      category: "preferences",
      source: "memory_teaching",
      tags: ["email", "tone"],
    });
  }

  if (parsed.kind === "relationship") {
    const { input: rel } = parsed;
    const detail = [rel.role, rel.organization].filter(Boolean).join(" at ");
    const content = detail
      ? `${rel.name} is the user's ${rel.relationshipType ?? "contact"} — ${detail}.`
      : `${rel.name} is the user's ${rel.relationshipType ?? "contact"}.`;
    return writeMemory({
      userId,
      content,
      category: "relationships",
      source: "memory_teaching",
      tags: extractKeywords(content),
    });
  }

  return null;
}

export function tryCaptureMemoryFromUtterance(
  userId: string,
  text: string
): UserMemory | null {
  if (isTrivialMessage(text)) {
    setLastMemorySave(null, "trivial-skipped");
    return null;
  }

  if (/\bremember\s+that\b/i.test(text)) {
    return writeMemoryFromTeaching(userId, text);
  }

  const lower = text.toLowerCase();
  const explicitFacts: { pattern: RegExp; format: (m: RegExpMatchArray) => string; category: MemoryCategory }[] = [
    {
      pattern: /\bi'?m\s+(\d{1,2})\s*(?:years?\s*old)?\b/i,
      format: (m) => `User is ${m[1]} years old.`,
      category: "identity",
    },
    {
      pattern: /\b(?:i am|i'm)\s+budget[- ]conscious\b/i,
      format: () => "User is budget-conscious and prefers low-cost options.",
      category: "constraints",
    },
    {
      pattern: /\btrying to avoid risky purchases\b/i,
      format: () => "User is trying to avoid risky purchases.",
      category: "constraints",
    },
    {
      pattern: /\bin nashville for vanderbilt\b/i,
      format: () => "User is in Nashville for Vanderbilt.",
      category: "identity",
    },
    {
      pattern: /\b(?:injured|hurt)\s+(?:my\s+)?leg\b/i,
      format: () => "User recently injured their leg.",
      category: "recent_events",
    },
    {
      pattern: /\btravel(?:ing)?\s+(?:to\s+)?berea\b/i,
      format: () => "User is traveling to Berea.",
      category: "active_projects",
    },
  ];

  for (const rule of explicitFacts) {
    const m = text.match(rule.pattern);
    if (m) {
      return writeMemory({
        userId,
        content: rule.format(m),
        category: rule.category,
        source: "user_explicit",
        tags: extractKeywords(text),
      });
    }
  }

  if (/\bshould i\b/i.test(text)) {
    setLastMemorySave(null, "decision-query-no-save");
    return null;
  }

  if (
    /\b(?:i prefer|i usually|i always|i never|i am trying to|my goal is)\b/i.test(
      lower
    ) &&
    text.length >= 20
  ) {
    return writeMemory({
      userId,
      content: text.trim().charAt(0).toUpperCase() + text.trim().slice(1),
      category: inferCategoryFromContent(text),
      source: "user_explicit",
      importanceScore: 0.72,
      tags: extractKeywords(text),
    });
  }

  setLastMemorySave(null, "not-worth-saving");
  return null;
}
