/**
 * Deterministic routing for in-progress calendar workflows.
 */
import type {
  CalendarActionCardData,
  CalendarClarifyKind,
  CoraFlowState,
  PendingCalendarIntent,
} from "./types";

export const CALENDAR_CLARIFY_FLOWS: CoraFlowState[] = [
  "asking_for_calendar_title",
  "asking_for_calendar_date",
  "asking_for_calendar_time",
  "asking_for_calendar_duration",
  "asking_for_calendar_attendee",
];

export type CalendarRoutingState = {
  pendingCalendarIntent: PendingCalendarIntent | null;
  calendarClarifyKind: CalendarClarifyKind | null;
  flow: CoraFlowState;
  calendarActionCard?: CalendarActionCardData | null;
};

export function isAwaitingCalendarClarification(
  state: CalendarRoutingState
): boolean {
  if (state.pendingCalendarIntent && state.calendarClarifyKind) return true;
  return CALENDAR_CLARIFY_FLOWS.includes(state.flow);
}

export function isAwaitingCalendarConfirmation(
  state: CalendarRoutingState
): boolean {
  if (isAwaitingCalendarClarification(state)) return false;
  return (
    Boolean(state.calendarActionCard) ||
    state.flow === "awaiting_calendar_confirmation"
  );
}

export function calendarClarifyFlowState(
  kind: CalendarClarifyKind
): CoraFlowState {
  switch (kind) {
    case "title":
      return "asking_for_calendar_title";
    case "date":
      return "asking_for_calendar_date";
    case "time":
      return "asking_for_calendar_time";
    case "duration":
      return "asking_for_calendar_duration";
    case "attendee":
      return "asking_for_calendar_attendee";
    default:
      return "asking_for_calendar_time";
  }
}
