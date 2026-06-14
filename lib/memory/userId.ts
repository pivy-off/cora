import { loadPreferences } from "@/lib/storage";

const LOCAL_USER_ID = "local";

export function getDefaultUserId(): string {
  if (typeof window === "undefined") return LOCAL_USER_ID;
  const prefs = loadPreferences();
  const name = prefs.userName?.trim().toLowerCase().replace(/\s+/g, "_");
  return name ? `user_${name}` : LOCAL_USER_ID;
}
