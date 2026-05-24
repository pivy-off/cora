import type { MockDraft } from "./types";

const STORAGE_KEY = "cora_mock_drafts";

export function loadMockDrafts(): MockDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as MockDraft[];
  } catch {
    return [];
  }
}

export function saveMockDraft(draft: MockDraft): void {
  if (typeof window === "undefined") return;
  const existing = loadMockDrafts();
  const updated = [draft, ...existing].slice(0, 20);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function createMockDraftId(): string {
  return `draft_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
