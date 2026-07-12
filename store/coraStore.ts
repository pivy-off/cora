import { create } from "zustand";
import { getErrorMessage } from "@/lib/coraError";
import type {
  ActionCardData,
  CalendarActionCardData,
  CalendarClarifyKind,
  ClarifyKind,
  Contact,
  CoraFlowState,
  DailyBriefingData,
  DraftEmailIntent,
  DockEdge,
  OrbPosition,
  ConversationTurn,
  EmailContext,
  GmailMessageSummary,
  PendingCalendarIntent,
  VoiceSessionPhase,
} from "@/lib/types";

export type AuthStatus =
  | "unknown"
  | "unconfigured"
  | "disconnected"
  | "connecting"
  | "connected"
  | "failed";

type CoraState = {
  flow: CoraFlowState;
  statusMessage: string | null;
  orbStatus: string | null;
  errorMessage: string | null;
  actionCard: ActionCardData | null;
  calendarActionCard: CalendarActionCardData | null;
  dailyBriefing: DailyBriefingData | null;
  pendingIntent: DraftEmailIntent | null;
  pendingCalendarIntent: PendingCalendarIntent | null;
  clarifyQuestion: string | null;
  clarifyKind: ClarifyKind | null;
  calendarClarifyQuestion: string | null;
  calendarClarifyKind: CalendarClarifyKind | null;
  contactCandidates: Contact[];
  disambiguateQuestion: string | null;
  pendingContact: Contact | null;
  resolvedContact: Contact | null;
  gmailContacts: Contact[];
  gmailConnected: boolean;
  gmailConfigured: boolean;
  gmailEmail: string | null;
  authStatus: AuthStatus;
  authMessage: string | null;
  showTextFallback: boolean;
  voiceFallbackMessage: string | null;
  voiceSessionPhase: VoiceSessionPhase;
  lastUserUtterance: string | null;
  lastCoraResponse: string | null;
  liveTranscript: string | null;
  sessionCoraLine: string | null;
  sessionContextLine: string | null;
  readyHint: string | null;
  sessionGreeted: boolean;
  activeEmailContext: EmailContext | null;
  emailPickCandidates: GmailMessageSummary[] | null;
  voiceSessionActive: boolean;
  conversationTurns: ConversationTurn[];
  draftLoading: boolean;
  showDraftHistory: boolean;
  draftRefreshKey: number;

  orbHidden: boolean;
  dockEdge: DockEdge;
  orbPosition: OrbPosition | null;

  voiceEnabled: boolean;
  soundsEnabled: boolean;

  setFlow: (flow: CoraFlowState) => void;
  setStatusMessage: (msg: string | null) => void;
  setErrorMessage: (msg: string | null) => void;
  setActionCard: (card: ActionCardData | null) => void;
  setCalendarActionCard: (card: CalendarActionCardData | null) => void;
  setDailyBriefing: (briefing: DailyBriefingData | null) => void;
  setPendingIntent: (intent: DraftEmailIntent | null) => void;
  setPendingCalendarIntent: (intent: PendingCalendarIntent | null) => void;
  setClarifyQuestion: (q: string | null) => void;
  setClarifyKind: (kind: ClarifyKind | null) => void;
  setCalendarClarifyQuestion: (q: string | null) => void;
  setCalendarClarifyKind: (kind: CalendarClarifyKind | null) => void;
  setContactCandidates: (candidates: Contact[]) => void;
  setDisambiguateQuestion: (question: string | null) => void;
  setPendingContact: (contact: Contact | null) => void;
  setResolvedContact: (contact: Contact | null) => void;
  setGmailContacts: (contacts: Contact[]) => void;
  setGmailAuth: (
    connected: boolean,
    email?: string | null,
    configured?: boolean
  ) => void;
  setAuthStatus: (status: AuthStatus, message?: string | null) => void;
  setOrbStatus: (status: string | null) => void;
  setShowTextFallback: (show: boolean) => void;
  setVoiceFallbackMessage: (message: string | null) => void;
  setVoiceSessionPhase: (phase: VoiceSessionPhase) => void;
  setLastUserUtterance: (text: string | null) => void;
  setLastCoraResponse: (text: string | null) => void;
  setLiveTranscript: (text: string | null) => void;
  setSessionCoraLine: (text: string | null) => void;
  setSessionContextLine: (text: string | null) => void;
  setReadyHint: (text: string | null) => void;
  setSessionGreeted: (greeted: boolean) => void;
  setActiveEmailContext: (context: EmailContext | null) => void;
  setEmailPickCandidates: (candidates: GmailMessageSummary[] | null) => void;
  setVoiceSessionActive: (active: boolean) => void;
  appendConversationTurn: (turn: ConversationTurn) => void;
  setDraftLoading: (loading: boolean) => void;
  setShowDraftHistory: (show: boolean) => void;
  bumpDraftRefresh: () => void;
  setOrbHidden: (hidden: boolean) => void;
  setDockEdge: (edge: DockEdge) => void;
  setOrbPosition: (pos: OrbPosition | null) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  resetWorkflow: () => void;
  endVoiceSession: () => void;
  /** Clear email/briefing workflow artifacts before a fresh top-level command */
  clearStaleWorkflowState: () => void;
};

export const useCoraStore = create<CoraState>((set) => ({
  flow: "idle",
  statusMessage: null,
  orbStatus: null,
  errorMessage: null,
  actionCard: null,
  calendarActionCard: null,
  dailyBriefing: null,
  pendingIntent: null,
  pendingCalendarIntent: null,
  clarifyQuestion: null,
  clarifyKind: null,
  calendarClarifyQuestion: null,
  calendarClarifyKind: null,
  contactCandidates: [],
  disambiguateQuestion: null,
  pendingContact: null,
  resolvedContact: null,
  gmailContacts: [],
  gmailConnected: false,
  gmailConfigured: false,
  gmailEmail: null,
  authStatus: "unknown",
  authMessage: null,
  showTextFallback: false,
  voiceFallbackMessage: null,
  voiceSessionPhase: "idle",
  lastUserUtterance: null,
  lastCoraResponse: null,
  liveTranscript: null,
  sessionCoraLine: null,
  sessionContextLine: null,
  readyHint: null,
  sessionGreeted: false,
  activeEmailContext: null,
  emailPickCandidates: null,
  voiceSessionActive: false,
  conversationTurns: [],
  draftLoading: false,
  showDraftHistory: false,
  draftRefreshKey: 0,
  orbHidden: false,
  dockEdge: null,
  orbPosition: null,
  voiceEnabled: true,
  soundsEnabled: false,

  setFlow: (flow) => set({ flow }),
  setStatusMessage: (statusMessage) => set({ statusMessage }),
  setErrorMessage: (errorMessage) =>
    set({
      errorMessage:
        errorMessage == null
          ? null
          : typeof errorMessage === "string"
            ? errorMessage
            : getErrorMessage(errorMessage),
    }),
  setActionCard: (actionCard) => set({ actionCard }),
  setCalendarActionCard: (calendarActionCard) => set({ calendarActionCard }),
  setDailyBriefing: (dailyBriefing) => set({ dailyBriefing }),
  setPendingIntent: (pendingIntent) => set({ pendingIntent }),
  setPendingCalendarIntent: (pendingCalendarIntent) =>
    set({ pendingCalendarIntent }),
  setClarifyQuestion: (clarifyQuestion) => set({ clarifyQuestion }),
  setClarifyKind: (clarifyKind) => set({ clarifyKind }),
  setCalendarClarifyQuestion: (calendarClarifyQuestion) =>
    set({ calendarClarifyQuestion }),
  setCalendarClarifyKind: (calendarClarifyKind) => set({ calendarClarifyKind }),
  setContactCandidates: (contactCandidates) => set({ contactCandidates }),
  setDisambiguateQuestion: (disambiguateQuestion) => set({ disambiguateQuestion }),
  setPendingContact: (pendingContact) => set({ pendingContact }),
  setResolvedContact: (resolvedContact) => set({ resolvedContact }),
  setGmailContacts: (gmailContacts) => set({ gmailContacts }),
  setGmailAuth: (gmailConnected, gmailEmail, gmailConfigured) =>
    set((state) => {
      const configured = gmailConfigured ?? state.gmailConfigured;
      return {
        gmailConnected,
        gmailEmail: gmailEmail ?? null,
        gmailConfigured: configured,
        authStatus: gmailConnected
          ? "connected"
          : configured
            ? "disconnected"
            : "unconfigured",
      };
    }),
  setAuthStatus: (authStatus, authMessage) =>
    set({ authStatus, authMessage: authMessage ?? null }),
  setOrbStatus: (orbStatus) => set({ orbStatus }),
  setShowTextFallback: (showTextFallback) => set({ showTextFallback }),
  setVoiceFallbackMessage: (voiceFallbackMessage) => set({ voiceFallbackMessage }),
  setVoiceSessionPhase: (voiceSessionPhase) => set({ voiceSessionPhase }),
  setLastUserUtterance: (lastUserUtterance) => set({ lastUserUtterance }),
  setLastCoraResponse: (lastCoraResponse) => set({ lastCoraResponse }),
  setLiveTranscript: (liveTranscript) => set({ liveTranscript }),
  setSessionCoraLine: (sessionCoraLine) => set({ sessionCoraLine }),
  setSessionContextLine: (sessionContextLine) => set({ sessionContextLine }),
  setReadyHint: (readyHint) => set({ readyHint }),
  setSessionGreeted: (sessionGreeted) => set({ sessionGreeted }),
  setActiveEmailContext: (activeEmailContext) => set({ activeEmailContext }),
  setEmailPickCandidates: (emailPickCandidates) => set({ emailPickCandidates }),
  setVoiceSessionActive: (voiceSessionActive) => set({ voiceSessionActive }),
  appendConversationTurn: (turn) =>
    set((s) => ({
      conversationTurns: [...s.conversationTurns, turn].slice(-12),
      lastUserUtterance: turn.role === "user" ? turn.text : s.lastUserUtterance,
      lastCoraResponse: turn.role === "cora" ? turn.text : s.lastCoraResponse,
    })),
  setDraftLoading: (draftLoading) => set({ draftLoading }),
  setShowDraftHistory: (showDraftHistory) => set({ showDraftHistory }),
  bumpDraftRefresh: () =>
    set((s) => ({ draftRefreshKey: s.draftRefreshKey + 1 })),
  setOrbHidden: (orbHidden) => set({ orbHidden }),
  setDockEdge: (dockEdge) => set({ dockEdge }),
  setOrbPosition: (orbPosition) => set({ orbPosition }),
  setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
  setSoundsEnabled: (soundsEnabled) => set({ soundsEnabled }),
  resetWorkflow: () =>
    set({
      flow: "idle",
      actionCard: null,
      calendarActionCard: null,
      dailyBriefing: null,
      pendingIntent: null,
      pendingCalendarIntent: null,
      clarifyQuestion: null,
      clarifyKind: null,
      calendarClarifyQuestion: null,
      calendarClarifyKind: null,
      contactCandidates: [],
      disambiguateQuestion: null,
      pendingContact: null,
      resolvedContact: null,
      errorMessage: null,
      showTextFallback: false,
      voiceFallbackMessage: null,
      voiceSessionPhase: "idle",
      lastUserUtterance: null,
      lastCoraResponse: null,
      liveTranscript: null,
      sessionCoraLine: null,
      sessionContextLine: null,
      readyHint: null,
      sessionGreeted: false,
      activeEmailContext: null,
      emailPickCandidates: null,
      voiceSessionActive: false,
      conversationTurns: [],
      draftLoading: false,
    }),
  endVoiceSession: () =>
    set({
      flow: "idle",
      voiceSessionPhase: "idle",
      voiceSessionActive: false,
      lastUserUtterance: null,
      lastCoraResponse: null,
      liveTranscript: null,
      sessionCoraLine: null,
      sessionContextLine: null,
      readyHint: null,
      sessionGreeted: false,
      activeEmailContext: null,
      emailPickCandidates: null,
      conversationTurns: [],
      showTextFallback: false,
      voiceFallbackMessage: null,
      orbStatus: null,
      statusMessage: null,
      errorMessage: null,
    }),
  clearStaleWorkflowState: () =>
    set({
      actionCard: null,
      calendarActionCard: null,
      dailyBriefing: null,
      pendingIntent: null,
      pendingCalendarIntent: null,
      clarifyQuestion: null,
      clarifyKind: null,
      calendarClarifyQuestion: null,
      calendarClarifyKind: null,
      contactCandidates: [],
      disambiguateQuestion: null,
      pendingContact: null,
      resolvedContact: null,
      errorMessage: null,
      showTextFallback: false,
      voiceFallbackMessage: null,
      draftLoading: false,
    }),
}));
