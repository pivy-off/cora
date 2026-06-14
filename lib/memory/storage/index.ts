import type { MemoryStorageAdapter } from "./interface";
import { createInMemoryAdapter } from "./memoryAdapter";
import { createLocalStorageMemoryAdapter } from "./localStorageAdapter";

let adapter: MemoryStorageAdapter | null = null;
let testAdapter: MemoryStorageAdapter | null = null;

/** Swap storage backend — for tests or future Postgres/Supabase adapters */
export function setMemoryStorageAdapter(next: MemoryStorageAdapter | null): void {
  testAdapter = next;
  adapter = next;
}

export function getMemoryStorage(): MemoryStorageAdapter {
  if (testAdapter) return testAdapter;
  if (adapter) return adapter;
  if (typeof window === "undefined") {
    adapter = createInMemoryAdapter();
    return adapter;
  }
  adapter = createLocalStorageMemoryAdapter();
  return adapter;
}

export { createInMemoryAdapter } from "./memoryAdapter";
export type { MemoryStorageAdapter } from "./interface";
