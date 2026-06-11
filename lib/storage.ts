import type { DockEdge, OrbPosition, UserPreferences } from "./types";

const KEYS = {
  orbPosition: "cora_orb_position",
  orbHidden: "cora_orb_hidden",
  dockEdge: "cora_dock_edge",
  preferences: "cora_preferences",
} as const;

const DEFAULT_PREFS: UserPreferences = {
  assistantName: "Cora",
  userName: "Pierre",
  preferredTone: "professional",
  setupComplete: false,
  voiceEnabled: true,
  soundsEnabled: false,
  onboardingVersion: 2,
};

export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(KEYS.preferences);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: Partial<UserPreferences>): void {
  if (typeof window === "undefined") return;
  const current = loadPreferences();
  localStorage.setItem(
    KEYS.preferences,
    JSON.stringify({ ...current, ...prefs })
  );
}

export function loadOrbPosition(): OrbPosition | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEYS.orbPosition);
    if (!raw) return null;
    return JSON.parse(raw) as OrbPosition;
  } catch {
    return null;
  }
}

export function saveOrbPosition(pos: OrbPosition): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.orbPosition, JSON.stringify(pos));
}

export function loadOrbHidden(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(KEYS.orbHidden) === "true";
}

export function saveOrbHidden(hidden: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.orbHidden, hidden ? "true" : "false");
}

export function loadDockEdge(): DockEdge {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(KEYS.dockEdge);
  if (v === "left" || v === "right" || v === "top" || v === "bottom") return v;
  return null;
}

export function saveDockEdge(edge: DockEdge): void {
  if (typeof window === "undefined") return;
  if (edge) localStorage.setItem(KEYS.dockEdge, edge);
  else localStorage.removeItem(KEYS.dockEdge);
}
