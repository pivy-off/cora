import type { WorkflowAction } from "@/lib/types";

/**
 * Tool router foundation — routes intents to agent handlers.
 * Future agents: EmailAgent, CalendarAgent, ResearchAgent, ProductivityAgent
 */
export type AgentId = "email" | "calendar" | "research" | "productivity";

const ACTION_AGENT_MAP: Record<WorkflowAction, AgentId | null> = {
  draft_email: "email",
  follow_up: "email",
  reply: "email",
  schedule_meeting: "calendar",
  daily_briefing: "productivity",
  unknown: null,
};

export function routeToAgent(action: WorkflowAction): AgentId | null {
  return ACTION_AGENT_MAP[action] ?? null;
}

export type ToolCall = {
  agent: AgentId;
  tool: string;
  params: Record<string, unknown>;
};

export function buildToolCall(
  action: WorkflowAction,
  params: Record<string, unknown>
): ToolCall | null {
  const agent = routeToAgent(action);
  if (!agent) return null;

  const toolMap: Record<AgentId, Record<WorkflowAction, string>> = {
    email: {
      draft_email: "create_draft",
      follow_up: "create_draft",
      reply: "create_draft",
      schedule_meeting: "",
      daily_briefing: "",
      unknown: "",
    },
    calendar: {
      schedule_meeting: "create_event",
      draft_email: "",
      follow_up: "",
      reply: "",
      daily_briefing: "",
      unknown: "",
    },
    research: {
      draft_email: "",
      follow_up: "",
      reply: "",
      schedule_meeting: "",
      daily_briefing: "",
      unknown: "",
    },
    productivity: {
      daily_briefing: "daily_briefing",
      draft_email: "",
      follow_up: "",
      reply: "",
      schedule_meeting: "",
      unknown: "",
    },
  };

  const tool = toolMap[agent][action];
  if (!tool) return null;

  return { agent, tool, params };
}

// TODO: Execute tool calls with confirmation gate + audit log
