import { useShallow } from "zustand/react/shallow";
import { useCoraStore } from "@/store/coraStore";

/** Grouped selectors to reduce page-level re-renders */
export function useCoraWorkflowState() {
  return useCoraStore(
    useShallow((s) => ({
      flow: s.flow,
      actionCard: s.actionCard,
      calendarActionCard: s.calendarActionCard,
      dailyBriefing: s.dailyBriefing,
      pendingIntent: s.pendingIntent,
      pendingCalendarIntent: s.pendingCalendarIntent,
      clarifyQuestion: s.clarifyQuestion,
      clarifyKind: s.clarifyKind,
      calendarClarifyQuestion: s.calendarClarifyQuestion,
      calendarClarifyKind: s.calendarClarifyKind,
      contactCandidates: s.contactCandidates,
      disambiguateQuestion: s.disambiguateQuestion,
      pendingContact: s.pendingContact,
      resolvedContact: s.resolvedContact,
      statusMessage: s.statusMessage,
      errorMessage: s.errorMessage,
      showTextFallback: s.showTextFallback,
      voiceFallbackMessage: s.voiceFallbackMessage,
      voiceSessionPhase: s.voiceSessionPhase,
      lastUserUtterance: s.lastUserUtterance,
      lastCoraResponse: s.lastCoraResponse,
      liveTranscript: s.liveTranscript,
      sessionCoraLine: s.sessionCoraLine,
      sessionContextLine: s.sessionContextLine,
      readyHint: s.readyHint,
      voiceSessionActive: s.voiceSessionActive,
      conversationTurns: s.conversationTurns,
      draftLoading: s.draftLoading,
    }))
  );
}

export function useCoraOrbState() {
  return useCoraStore(
    useShallow((s) => ({
      orbHidden: s.orbHidden,
      dockEdge: s.dockEdge,
      orbPosition: s.orbPosition,
    }))
  );
}

export function useCoraAuthState() {
  return useCoraStore(
    useShallow((s) => ({
      gmailConnected: s.gmailConnected,
      gmailConfigured: s.gmailConfigured,
      gmailEmail: s.gmailEmail,
      authStatus: s.authStatus,
      authMessage: s.authMessage,
    }))
  );
}

export function useCoraPrefsState() {
  return useCoraStore(
    useShallow((s) => ({
      voiceEnabled: s.voiceEnabled,
      soundsEnabled: s.soundsEnabled,
      showDraftHistory: s.showDraftHistory,
      draftRefreshKey: s.draftRefreshKey,
    }))
  );
}
