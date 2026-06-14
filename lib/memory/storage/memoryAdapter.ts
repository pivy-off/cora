import type { UserMemorySettings, MemoryStoreV2 } from "../types";
import type { MemoryStorageAdapter } from "./interface";

const STORE_VERSION = 2 as const;

export function emptyMemoryStore(): MemoryStoreV2 {
  return { version: STORE_VERSION, memories: [], settings: [] };
}

export function createInMemoryAdapter(
  initial?: Partial<MemoryStoreV2>
): MemoryStorageAdapter & { dump(): MemoryStoreV2 } {
  const store: MemoryStoreV2 = {
    ...emptyMemoryStore(),
    ...initial,
    version: STORE_VERSION,
  };

  function getOrCreateSettings(userId: string): UserMemorySettings {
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
      return store.memories.filter(
        (m) => m.userId === userId && m.active && !m.supersededBy
      );
    },

    saveMemory(memory) {
      store.memories = [memory, ...store.memories.filter((m) => m.id !== memory.id)];
      return memory;
    },

    updateMemory(userId, memoryId, patch) {
      const idx = store.memories.findIndex(
        (m) => m.id === memoryId && m.userId === userId
      );
      if (idx < 0) return null;
      store.memories[idx] = { ...store.memories[idx], ...patch };
      return store.memories[idx];
    },

    deleteMemory(userId, memoryId) {
      const before = store.memories.length;
      store.memories = store.memories.filter(
        (m) => !(m.userId === userId && m.id === memoryId)
      );
      return store.memories.length < before;
    },

    clearMemories(userId) {
      store.memories = store.memories.filter((m) => m.userId !== userId);
    },

    getSettings(userId) {
      return getOrCreateSettings(userId);
    },

    setSettings(settings) {
      const idx = store.settings.findIndex((s) => s.userId === settings.userId);
      if (idx >= 0) store.settings[idx] = settings;
      else store.settings.push(settings);
      return settings;
    },

    dump() {
      return structuredClone(store);
    },
  };
}
