import type { UserMemorySettings, MemoryStoreV2 } from "../types";
import type { MemoryStorageAdapter } from "./interface";
import { emptyMemoryStore } from "./memoryAdapter";

export const USER_MEMORY_STORAGE_KEY = "cora_user_memory_v2";
const MAX_MEMORIES = 500;

function loadStore(): MemoryStoreV2 {
  if (typeof window === "undefined") return emptyMemoryStore();
  try {
    const raw = localStorage.getItem(USER_MEMORY_STORAGE_KEY);
    if (!raw) return emptyMemoryStore();
    const parsed = JSON.parse(raw) as Partial<MemoryStoreV2>;
    if (parsed.version !== 2 || !Array.isArray(parsed.memories)) {
      return emptyMemoryStore();
    }
    return {
      version: 2,
      memories: parsed.memories,
      settings: Array.isArray(parsed.settings) ? parsed.settings : [],
    };
  } catch {
    return emptyMemoryStore();
  }
}

function persistStore(store: MemoryStoreV2): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    USER_MEMORY_STORAGE_KEY,
    JSON.stringify({
      ...store,
      memories: store.memories.slice(0, MAX_MEMORIES),
    })
  );
}

export function createLocalStorageMemoryAdapter(): MemoryStorageAdapter {
  function getOrCreateSettings(
    store: MemoryStoreV2,
    userId: string
  ): UserMemorySettings {
    let settings = store.settings.find((s) => s.userId === userId);
    if (!settings) {
      settings = {
        userId,
        memoryEnabled: true,
        updatedAt: new Date().toISOString(),
      };
      store.settings.push(settings);
    }
    return settings;
  }

  return {
    loadMemories(userId) {
      const store = loadStore();
      return store.memories.filter(
        (m) => m.userId === userId && m.active && !m.supersededBy
      );
    },

    saveMemory(memory) {
      const store = loadStore();
      store.memories = [
        memory,
        ...store.memories.filter((m) => m.id !== memory.id),
      ].slice(0, MAX_MEMORIES);
      persistStore(store);
      return memory;
    },

    updateMemory(userId, memoryId, patch) {
      const store = loadStore();
      const idx = store.memories.findIndex(
        (m) => m.id === memoryId && m.userId === userId
      );
      if (idx < 0) return null;
      store.memories[idx] = { ...store.memories[idx], ...patch };
      persistStore(store);
      return store.memories[idx];
    },

    deleteMemory(userId, memoryId) {
      const store = loadStore();
      const before = store.memories.length;
      store.memories = store.memories.filter(
        (m) => !(m.userId === userId && m.id === memoryId)
      );
      if (store.memories.length === before) return false;
      persistStore(store);
      return true;
    },

    clearMemories(userId) {
      const store = loadStore();
      store.memories = store.memories.filter((m) => m.userId !== userId);
      persistStore(store);
    },

    getSettings(userId) {
      const store = loadStore();
      return getOrCreateSettings(store, userId);
    },

    setSettings(settings) {
      const store = loadStore();
      const idx = store.settings.findIndex((s) => s.userId === settings.userId);
      if (idx >= 0) store.settings[idx] = settings;
      else store.settings.push(settings);
      persistStore(store);
      return settings;
    },
  };
}
