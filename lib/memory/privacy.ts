import { getMemoryStorage } from "./storage";
import type { UserMemory, UserMemorySettings } from "./types";

export function listMemories(userId: string): UserMemory[] {
  return getMemoryStorage().loadMemories(userId);
}

export function deleteMemory(userId: string, memoryId: string): boolean {
  return getMemoryStorage().deleteMemory(userId, memoryId);
}

export function clearMemories(userId: string): void {
  getMemoryStorage().clearMemories(userId);
}

export function disableMemory(userId: string): UserMemorySettings {
  const storage = getMemoryStorage();
  return storage.setSettings({
    userId,
    memoryEnabled: false,
    updatedAt: new Date().toISOString(),
  });
}

export function enableMemory(userId: string): UserMemorySettings {
  const storage = getMemoryStorage();
  return storage.setSettings({
    userId,
    memoryEnabled: true,
    updatedAt: new Date().toISOString(),
  });
}

export function isMemoryEnabled(userId: string): boolean {
  return getMemoryStorage().getSettings(userId).memoryEnabled;
}

export function getMemorySettings(userId: string): UserMemorySettings {
  return getMemoryStorage().getSettings(userId);
}
