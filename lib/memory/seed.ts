import { writeMemory } from "./writer";
import type { UserMemory } from "./types";

/** Demo memories for local testing — travel / car decision scenario */
export function seedTravelDemoMemories(userId: string): UserMemory[] {
  const facts: Parameters<typeof writeMemory>[0][] = [
    {
      userId,
      content: "User is budget-conscious and prefers low-cost options.",
      category: "constraints",
      source: "import",
      importanceScore: 0.9,
      tags: ["budget", "money", "frugal"],
    },
    {
      userId,
      content: "User is 20 years old.",
      category: "identity",
      source: "import",
      importanceScore: 0.85,
      tags: ["age", "identity"],
    },
    {
      userId,
      content: "User is in Nashville for Vanderbilt.",
      category: "identity",
      source: "import",
      importanceScore: 0.88,
      tags: ["nashville", "vanderbilt", "school"],
    },
    {
      userId,
      content: "User is planning a Nashville-to-Berea trip.",
      category: "active_projects",
      source: "import",
      importanceScore: 0.82,
      tags: ["berea", "nashville", "travel", "trip"],
    },
    {
      userId,
      content: "User is trying to avoid risky purchases.",
      category: "constraints",
      source: "import",
      importanceScore: 0.87,
      tags: ["risk", "budget", "purchase"],
    },
    {
      userId,
      content: "User recently injured their leg.",
      category: "recent_events",
      source: "import",
      importanceScore: 0.8,
      tags: ["injury", "leg", "health"],
    },
    {
      userId,
      content: "User takes detailed chemistry teaching notes.",
      category: "active_projects",
      source: "import",
      importanceScore: 0.5,
      tags: ["chemistry", "teaching", "notes", "school"],
    },
    {
      userId,
      content: "User is working on a music project in spare time.",
      category: "active_projects",
      source: "import",
      importanceScore: 0.45,
      tags: ["music", "creative", "hobby"],
    },
  ];

  return facts.map((f) => writeMemory(f)).filter((m): m is UserMemory => m !== null);
}
