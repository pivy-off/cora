import type { ScoredMemory } from "./types";

export function formatMemoryContextBlock(
  scored: ScoredMemory[],
  maxItems = 6
): string {
  const items = scored.slice(0, maxItems);
  if (items.length === 0) return "";

  const lines = items.map((s) => {
    const text = s.memory.content.trim().replace(/\s+/g, " ");
    const bullet =
      text.endsWith(".") || text.endsWith("!") || text.endsWith("?")
        ? text
        : `${text}.`;
    return `* ${bullet}`;
  });

  return `Relevant user context:\n\n${lines.join("\n")}`;
}

export function formatMemoryContextForPrompt(scored: ScoredMemory[]): string {
  const block = formatMemoryContextBlock(scored, 6);
  if (!block) return "";
  return `${block}\n\nUse this context only when relevant. Do not mention that you are reading from memory unless helpful. Prefer direct, practical advice aligned with the user's constraints and preferences.`;
}
