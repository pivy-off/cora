"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { CoraFlowState, VoiceSessionPhase } from "@/lib/types";

type StepStatus = "pending" | "active" | "done";

type WorkflowStep = {
  id: string;
  label: string;
  status: StepStatus;
};

type WorkflowKind = "email" | "calendar" | "briefing" | null;

const EMAIL_STAGES = [
  "listening",
  "understanding",
  "drafting",
  "confirm",
  "created",
] as const;

const CALENDAR_STAGES = [
  "listening",
  "understanding",
  "preparing",
  "confirm",
  "created",
] as const;

const BRIEFING_STAGES = ["listening", "understanding", "briefing"] as const;

const EMAIL_LABELS: Record<string, string> = {
  listening: "Listening",
  understanding: "Understanding",
  drafting: "Drafting email",
  confirm: "Waiting for confirmation",
  created: "Gmail draft created",
};

const CALENDAR_LABELS: Record<string, string> = {
  listening: "Listening",
  understanding: "Understanding",
  preparing: "Preparing event",
  confirm: "Waiting for confirmation",
  created: "Added to calendar",
};

const BRIEFING_LABELS: Record<string, string> = {
  listening: "Listening",
  understanding: "Understanding",
  briefing: "Your briefing",
};

const EMAIL_FLOWS: CoraFlowState[] = [
  "resolving_contact",
  "confirming_contact",
  "asking_for_email",
  "asking_for_message",
  "disambiguating",
  "inferring_tone",
  "generating_email",
  "awaiting_confirmation",
  "creating_draft",
];

const CALENDAR_FLOWS: CoraFlowState[] = [
  "asking_for_calendar_title",
  "asking_for_calendar_date",
  "asking_for_calendar_time",
  "asking_for_calendar_duration",
  "asking_for_calendar_attendee",
  "awaiting_calendar_confirmation",
  "creating_calendar_event",
];

function deriveKind(flow: CoraFlowState): WorkflowKind {
  if (CALENDAR_FLOWS.includes(flow)) return "calendar";
  if (EMAIL_FLOWS.includes(flow)) return "email";
  if (flow === "showing_briefing") return "briefing";
  return null;
}

/** Returns the index of the active stage within the given stage list. */
function emailActiveIndex(flow: CoraFlowState): number {
  switch (flow) {
    case "resolving_contact":
    case "confirming_contact":
    case "asking_for_email":
    case "asking_for_message":
    case "disambiguating":
    case "inferring_tone":
      return 1; // understanding
    case "generating_email":
      return 2; // drafting
    case "awaiting_confirmation":
      return 3; // confirm
    case "creating_draft":
      return 4; // created (in progress)
    default:
      return 1;
  }
}

function calendarActiveIndex(flow: CoraFlowState): number {
  switch (flow) {
    case "asking_for_calendar_title":
    case "asking_for_calendar_date":
    case "asking_for_calendar_time":
    case "asking_for_calendar_duration":
    case "asking_for_calendar_attendee":
      return 1; // understanding
    case "awaiting_calendar_confirmation":
      return 3; // confirm
    case "creating_calendar_event":
      return 4; // created (in progress)
    default:
      return 1;
  }
}

function buildSteps(
  kind: WorkflowKind,
  flow: CoraFlowState,
  phase: VoiceSessionPhase
): WorkflowStep[] {
  if (!kind) return [];

  const isDone = flow === "done";

  if (kind === "briefing") {
    const activeIndex = isDone ? 2 : phase === "listening" ? 0 : 1;
    return BRIEFING_STAGES.map((id, i) => ({
      id,
      label: BRIEFING_LABELS[id],
      status:
        isDone || i < activeIndex ? "done" : i === activeIndex ? "active" : "pending",
    }));
  }

  const stages = kind === "calendar" ? CALENDAR_STAGES : EMAIL_STAGES;
  const labels = kind === "calendar" ? CALENDAR_LABELS : EMAIL_LABELS;
  const activeIndex =
    kind === "calendar" ? calendarActiveIndex(flow) : emailActiveIndex(flow);

  return stages.map((id, i) => {
    let status: StepStatus;
    if (isDone) {
      status = "done";
    } else if (i < activeIndex) {
      status = "done";
    } else if (i === activeIndex) {
      status = "active";
    } else {
      status = "pending";
    }
    return { id, label: labels[id], status };
  });
}

type WorkflowTimelineProps = {
  flow: CoraFlowState;
  phase: VoiceSessionPhase;
  visible: boolean;
};

function WorkflowTimelineInner({ flow, phase, visible }: WorkflowTimelineProps) {
  const kind = deriveKind(flow);
  const steps = buildSteps(kind, flow, phase);
  const show = visible && kind !== null && steps.length > 0;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="workflow-timeline"
          className="cora-workflow pointer-events-none fixed left-1/2 top-[max(5rem,calc(env(safe-area-inset-top)+4rem))] z-20 w-[min(280px,calc(100vw-2.5rem))] -translate-x-1/2"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          role="status"
          aria-live="polite"
        >
          <div className="glass-sheet rounded-[20px] px-4 py-3.5">
            <p className="cora-section-label mb-2.5 text-[9px] opacity-70">
              Cora is working
            </p>
            <ol className="space-y-0.5">
              {steps.map((step, i) => (
                <li key={step.id} className="flex items-center gap-2.5">
                  <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                    {i < steps.length - 1 && (
                      <span
                        className={`cora-workflow-line ${
                          step.status === "done" ? "is-done" : ""
                        }`}
                        aria-hidden
                      />
                    )}
                    <span
                      className={`cora-workflow-dot ${
                        step.status === "done"
                          ? "is-done"
                          : step.status === "active"
                            ? "is-active"
                            : ""
                      }`}
                      aria-hidden
                    >
                      {step.status === "done" && (
                        <svg
                          viewBox="0 0 12 12"
                          className="h-2.5 w-2.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path
                            d="M2.5 6.5l2.5 2.5 4.5-5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                  </span>
                  <span
                    className={`py-[3px] text-[12.5px] leading-tight tracking-[-0.01em] transition-colors ${
                      step.status === "active"
                        ? "font-medium text-[var(--cora-text)]"
                        : step.status === "done"
                          ? "text-[var(--cora-text-muted)]"
                          : "text-[var(--cora-text-muted)]/55"
                    }`}
                  >
                    {step.label}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const WorkflowTimeline = memo(WorkflowTimelineInner);
