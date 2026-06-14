import type { UserMemory, UserMemorySettings } from "../types";

export type MemoryStorageAdapter = {
  loadMemories(userId: string): UserMemory[];
  saveMemory(memory: UserMemory): UserMemory;
  updateMemory(
    userId: string,
    memoryId: string,
    patch: Partial<UserMemory>
  ): UserMemory | null;
  deleteMemory(userId: string, memoryId: string): boolean;
  clearMemories(userId: string): void;
  getSettings(userId: string): UserMemorySettings;
  setSettings(settings: UserMemorySettings): UserMemorySettings;
};
