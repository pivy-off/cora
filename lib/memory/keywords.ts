import type { MemoryCategory } from "./types";

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "by",
  "from",
  "as",
  "is",
  "was",
  "are",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "will",
  "would",
  "could",
  "should",
  "may",
  "might",
  "can",
  "this",
  "that",
  "these",
  "those",
  "i",
  "me",
  "my",
  "you",
  "your",
  "we",
  "they",
  "it",
  "what",
  "when",
  "where",
  "who",
  "how",
  "why",
  "just",
  "like",
  "about",
  "cora",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s'-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ""))
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

export function extractKeywords(text: string): string[] {
  const tokens = tokenize(text);
  const expanded = new Set(tokens);

  const lower = text.toLowerCase();
  const ENTITY_HINTS: [RegExp, string][] = [
    [/\bnashville\b/i, "nashville"],
    [/\bberea\b/i, "berea"],
    [/\bvanderbilt\b/i, "vanderbilt"],
    [/\bturo\b/i, "turo"],
    [/\brent(?:al|ing)?\b/i, "rental"],
    [/\bcar\b/i, "car"],
    [/\btravel(?:ing|ing)?\b/i, "travel"],
    [/\btrip\b/i, "trip"],
    [/\bbudget\b/i, "budget"],
    [/\bchemistry\b/i, "chemistry"],
    [/\bmusic\b/i, "music"],
    [/\bleg\b|\binjur/i, "injury"],
    [/\binterview\b/i, "interview"],
    [/\bemail\b/i, "email"],
  ];

  for (const [pattern, tag] of ENTITY_HINTS) {
    if (pattern.test(lower)) expanded.add(tag);
  }

  return [...expanded];
}

export function inferQueryIntent(message: string): string {
  const lower = message.toLowerCase();
  if (/\bshould i\b|\bworth it\b|\bhelp me decide\b|\bwhich one\b/.test(lower)) {
    return "decision";
  }
  if (/\brent\b|\bturo\b|\bcar\b|\btravel\b|\btrip\b/.test(lower)) {
    return "travel_purchase";
  }
  if (/\boverwhelmed\b|\bstressed\b|\bcooked\b/.test(lower)) {
    return "emotional";
  }
  if (/\bemail\b|\bdraft\b|\bfollow up\b/.test(lower)) {
    return "communication";
  }
  if (/\bremind\b|\bremember to\b|\btask\b/.test(lower)) {
    return "task";
  }
  return "general";
}

/** Category boost by inferred query intent */
export function categoryRelevanceForIntent(
  category: MemoryCategory,
  intentHint: string,
  queryKeywords: string[]
): number {
  const maps: Record<string, Partial<Record<MemoryCategory, number>>> = {
    decision: {
      constraints: 1,
      preferences: 0.95,
      decision_patterns: 0.95,
      recent_events: 0.85,
      identity: 0.75,
      active_projects: 0.7,
      goals: 0.7,
      relationships: 0.35,
    },
    travel_purchase: {
      constraints: 1,
      preferences: 0.95,
      recent_events: 0.9,
      active_projects: 0.85,
      identity: 0.8,
      decision_patterns: 0.75,
      goals: 0.5,
      relationships: 0.3,
    },
    emotional: {
      recent_events: 0.9,
      constraints: 0.75,
      goals: 0.6,
      active_projects: 0.55,
      relationships: 0.5,
      preferences: 0.45,
      identity: 0.4,
      decision_patterns: 0.35,
    },
    communication: {
      relationships: 1,
      preferences: 0.85,
      active_projects: 0.6,
      recent_events: 0.55,
      identity: 0.4,
      constraints: 0.35,
      goals: 0.35,
      decision_patterns: 0.3,
    },
    task: {
      active_projects: 0.9,
      goals: 0.85,
      constraints: 0.7,
      recent_events: 0.65,
      preferences: 0.5,
      identity: 0.45,
      relationships: 0.4,
      decision_patterns: 0.35,
    },
    general: {
      identity: 0.7,
      preferences: 0.65,
      active_projects: 0.65,
      goals: 0.6,
      constraints: 0.6,
      recent_events: 0.55,
      relationships: 0.5,
      decision_patterns: 0.5,
    },
  };

  let base = maps[intentHint]?.[category] ?? maps.general[category] ?? 0.4;

  const kw = new Set(queryKeywords);
  if (category === "relationships" && kw.has("email")) base = Math.max(base, 0.8);
  if (
    category === "active_projects" &&
    (kw.has("vanderbilt") || kw.has("berea"))
  ) {
    base = Math.max(base, 0.85);
  }

  return base;
}

export function semanticSimilarity(
  queryText: string,
  memoryContent: string,
  memoryTags: string[]
): number {
  const queryTokens = new Set(tokenize(queryText));
  const memoryTokens = new Set([
    ...tokenize(memoryContent),
    ...memoryTags.map((t) => t.toLowerCase()),
  ]);

  if (queryTokens.size === 0 || memoryTokens.size === 0) return 0;

  let intersection = 0;
  for (const t of queryTokens) {
    if (memoryTokens.has(t)) intersection += 1;
  }

  const union = new Set([...queryTokens, ...memoryTokens]).size;
  const jaccard = intersection / union;

  const contentLower = memoryContent.toLowerCase();
  let phraseBoost = 0;
  for (const t of queryTokens) {
    if (t.length >= 4 && contentLower.includes(t)) phraseBoost += 0.05;
  }

  return Math.min(1, jaccard + Math.min(0.25, phraseBoost));
}
