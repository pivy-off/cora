"use client";

import { AnimatePresence, MotionConfig } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionCard } from "@/components/ActionCard";
import { CalendarActionCard } from "@/components/CalendarActionCard";
import { AuthStatusBadge } from "@/components/AuthStatus";
import { ClarifyCard } from "@/components/ClarifyCard";
import { ContactDisambiguationCard } from "@/components/ContactDisambiguationCard";
import { CoraOrb } from "@/components/CoraOrb";
import { DailyBriefingCard } from "@/components/DailyBriefingCard";
import { DraftHistory } from "@/components/DraftHistory";
import { CommandCenter, type CommandCenterContext } from "@/components/CommandCenter";
import { WorkflowTimeline } from "@/components/WorkflowTimeline";
import { ProductControls } from "@/components/ProductControls";
import { MemoryDebugPanel } from "@/components/MemoryDebugPanel";
import { DockHandle } from "@/components/DockHandle";
import { GlassBackground } from "@/components/GlassBackground";
import { Onboarding } from "@/components/Onboarding";
import { OrbStatus } from "@/components/OrbStatus";
import { StatusPill } from "@/components/StatusPill";
import { TextFallback } from "@/components/TextFallback";
import { VoiceSessionPanel } from "@/components/VoiceSessionPanel";
import {
  useCoraAuthState,
  useCoraOrbState,
  useCoraPrefsState,
  useCoraWorkflowState,
} from "@/hooks/useCoraPageState";
import { useCoraVoice } from "@/hooks/useCoraVoice";
import { connectGmail } from "@/lib/connectGmail";
import { saveConfirmedContact } from "@/lib/contactMemory";
import { saveInteraction, savePreferenceTone } from "@/lib/interactionMemory";
import { parseYesNo } from "@/lib/parseYesNo";
import { createMockDraftId, saveMockDraft } from "@/lib/mockDrafts";
import { playListenEnd, playListenStart, playSuccess, playTap } from "@/lib/sounds";
import {
  loadDockEdge,
  loadOrbHidden,
  loadOrbPosition,
  loadPreferences,
  saveDockEdge,
  saveOrbHidden,
  saveOrbPosition,
  savePreferences,
} from "@/lib/storage";
import type {
  Contact,
  CoraFlowState,
  CalendarActionCardData,
  DailyBriefingData,
  DraftEmailIntent,
  OrbVisualState,
  VoiceSessionPhase,
  WorkflowResult,
} from "@/lib/types";
import { getErrorMessage, logCoraError } from "@/lib/coraError";
import { resetCostDebugSession } from "@/lib/costDebug";
import { fetchJsonSafe, parseJsonResponse } from "@/lib/fetchJson";
import {
  askForEmailPossessive,
  draftReady,
  followUpReady,
  VOICE_FALLBACK_MESSAGE,
} from "@/lib/assistantCopy";
import { isValidEmail } from "@/lib/emailValidation";
import { parseClarificationAnswer, extractEmailFromText } from "@/lib/clarifyParsing";
import {
  isAwaitingClarification,
  isAwaitingConfirmation,
  applyRecipientCorrectionToCard,
} from "@/lib/clarifyContinuation";
import {
  CALENDAR_CLARIFY_FLOWS,
  calendarClarifyFlowState,
  isAwaitingCalendarClarification,
  isAwaitingCalendarConfirmation,
} from "@/lib/calendarContinuation";
import { getUserTimezone } from "@/lib/calendarDateResolution";
import {
  spoken,
  spokenClarifyQuestion,
  spokenDisambiguation,
  spokenDraftReady,
  spokenFollowUpReady,
  spokenWorkflowError,
} from "@/lib/spokenCopy";
import { classifyTopLevelIntent } from "@/services/orchestration/classifyTopLevelIntent";
import {
  classifyEmailIntent,
  isDraftEmailIntent,
} from "@/services/orchestration/classifyEmailIntent";
import {
  pickReadyHint,
  respondToMissedThat,
  respondToOpeningGreeting,
} from "@/lib/conversationalResponses";
import {
  continueEmailWithContact,
  runCoraWorkflow,
  type WorkflowInput,
} from "@/services/orchestration/workflow";
import { useCoraStore } from "@/store/coraStore";

function flowToOrbVisual(
  flow: CoraFlowState,
  sessionPhase: VoiceSessionPhase,
  isSpeaking: boolean
): OrbVisualState {
  if (isSpeaking || sessionPhase === "speaking") return "speaking";
  if (sessionPhase === "listening" || flow === "listening_for_command") return "listening";
  if (
    sessionPhase === "understanding" ||
    sessionPhase === "thinking" ||
    flow === "resolving_contact" ||
    flow === "inferring_tone" ||
    flow === "generating_email" ||
    flow === "creating_draft" ||
    flow === "creating_calendar_event"
  ) {
    return "thinking";
  }
  switch (flow) {
    case "confirming_contact":
    case "asking_for_email":
    case "asking_for_message":
    case "asking_for_calendar_title":
    case "asking_for_calendar_date":
    case "asking_for_calendar_time":
    case "asking_for_calendar_duration":
    case "asking_for_calendar_attendee":
    case "disambiguating":
    case "awaiting_confirmation":
    case "awaiting_calendar_confirmation":
    case "showing_briefing":
    case "assistant_greeting":
      return sessionPhase === "greeting" ? "speaking" : "thinking";
    case "done":
      return sessionPhase === "ready" ? "idle" : "done";
    default:
      return "idle";
  }
}

function flowToOrbLabel(
  flow: CoraFlowState,
  sessionPhase: VoiceSessionPhase
): string | null {
  if (sessionPhase === "listening" || flow === "listening_for_command") {
    return null;
  }
  if (sessionPhase === "understanding") return null;
  if (sessionPhase === "thinking") return "Working that out…";
  if (sessionPhase === "speaking") return null;
  if (sessionPhase === "ready") return null;
  if (sessionPhase === "fallback") return null;
  switch (flow) {
    case "assistant_greeting":
      return null;
    case "resolving_contact":
      return "Finding them…";
    case "confirming_contact":
      return "Quick check";
    case "asking_for_email":
      return "I just need one detail";
    case "asking_for_message":
      return "I just need one detail";
    case "inferring_tone":
      return "Working that out…";
    case "generating_email":
      return "Working that out…";
    case "creating_draft":
      return "Creating your draft…";
    case "creating_calendar_event":
      return "Creating your event…";
    case "awaiting_confirmation":
      return "Ready when you are";
    case "awaiting_calendar_confirmation":
      return "Ready when you are";
    case "disambiguating":
      return "Which one?";
    case "showing_briefing":
      return "Your day";
    case "done":
      return "Draft created";
    case "error":
      return "Let's try that again";
    case "idle":
      return null;
    default:
      return null;
  }
}

function homeGreeting(name: string): string {
  const h = new Date().getHours();
  const part = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}.` : `${part}.`;
}

function buildHomeItems(b: DailyBriefingData): string[] {
  const items: string[] = [];
  const synthetic = /^(next up|open|conflict|\d+ event)/i;

  for (const e of b.events) {
    if (items.length >= 3) break;
    items.push(e.time ? `${e.title} · ${e.time}` : e.title);
  }
  for (const d of b.deadlines ?? []) {
    if (items.length >= 4) break;
    items.push(d.due ? `${d.title} — due ${d.due}` : d.title);
  }
  for (const p of b.priorities) {
    if (items.length >= 4) break;
    if (synthetic.test(p) || items.includes(p)) continue;
    items.push(p);
  }
  return items.slice(0, 4);
}

function homeStatusLine(b: DailyBriefingData): string {
  const hasDeadlines = (b.deadlines?.length ?? 0) > 0;
  const hasConflicts = (b.calendarSummary?.conflicts.length ?? 0) > 0;
  if (hasConflicts) return "There's a scheduling conflict to resolve.";
  if (hasDeadlines) return "A few things need your attention.";
  return "Everything is up to date.";
}

function clarifyFlowState(kind: string | null): CoraFlowState {
  if (kind === "email") return "asking_for_email";
  if (kind === "yes_no") return "confirming_contact";
  return "asking_for_message";
}

const CLARIFY_FLOWS: CoraFlowState[] = [
  "confirming_contact",
  "asking_for_email",
  "asking_for_message",
];

type UiMode = "idle" | "briefing" | "action";

function flowToUiMode(
  flow: CoraFlowState,
  hasActionCard: boolean,
  hasCalendarCard: boolean,
  hasBriefing: boolean
): UiMode {
  if (flow === "showing_briefing" && hasBriefing) return "briefing";
  if (flow === "awaiting_confirmation" && hasActionCard) return "action";
  if (flow === "awaiting_calendar_confirmation" && hasCalendarCard) return "action";
  return "idle";
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const [memoryDebugOpen, setMemoryDebugOpen] = useState(false);
  const [homeContext, setHomeContext] = useState<CommandCenterContext | null>(
    null
  );
  const isDev = process.env.NODE_ENV === "development";

  const {
    flow,
    actionCard,
    calendarActionCard,
    dailyBriefing,
    clarifyQuestion,
    clarifyKind,
    calendarClarifyQuestion,
    calendarClarifyKind,
    contactCandidates,
    disambiguateQuestion,
    statusMessage,
    errorMessage,
    showTextFallback,
    voiceFallbackMessage,
    voiceSessionPhase,
    voiceSessionActive,
    sessionCoraLine,
    sessionContextLine,
    readyHint,
    liveTranscript,
    draftLoading,
  } = useCoraWorkflowState();
  const { orbHidden, dockEdge, orbPosition } = useCoraOrbState();
  const { gmailConnected, gmailConfigured, gmailEmail, authStatus, authMessage } =
    useCoraAuthState();
  const { voiceEnabled, soundsEnabled, showDraftHistory, draftRefreshKey } =
    useCoraPrefsState();

  const flowRef = useRef(flow);
  const doneTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listenSilenceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  flowRef.current = flow;

  const refreshAuth = useCallback(async () => {
    const s = useCoraStore.getState();

    const [authResult, contactsResult] = await Promise.all([
      fetchJsonSafe<{
        connected?: boolean;
        email?: string | null;
        configured?: boolean;
        message?: string;
      }>("/api/auth/status"),
      fetchJsonSafe<{ contacts?: Contact[] }>("/api/contacts"),
    ]);

    if (!authResult.ok) {
      logCoraError(new Error(authResult.error), "refreshAuth:auth");
      s.setAuthStatus("failed", authResult.error);
      if (contactsResult.ok) {
        s.setGmailContacts(contactsResult.data.contacts ?? []);
      }
      return;
    }

    const auth = authResult.data;
    s.setGmailAuth(Boolean(auth.connected), auth.email ?? null, Boolean(auth.configured));
    s.setAuthStatus(
      auth.connected
        ? "connected"
        : auth.configured
          ? "disconnected"
          : "unconfigured",
      auth.message ?? ""
    );

    if (contactsResult.ok) {
      s.setGmailContacts(contactsResult.data.contacts ?? []);
    } else {
      logCoraError(new Error(contactsResult.error), "refreshAuth:contacts");
    }
  }, []);

  useEffect(() => {
    const prefs = loadPreferences();
    setSetupComplete(prefs.setupComplete);
    const s = useCoraStore.getState();
    s.setVoiceEnabled(prefs.voiceEnabled ?? true);
    s.setSoundsEnabled(prefs.soundsEnabled ?? false);
    s.setOrbHidden(loadOrbHidden());
    s.setDockEdge(loadDockEdge());
    s.setOrbPosition(loadOrbPosition());
    setMounted(true);
    void refreshAuth();
  }, [refreshAuth]);

  // Ambient home context — Cora already knows your world before you speak.
  useEffect(() => {
    if (!setupComplete) return;
    let cancelled = false;
    const userName = loadPreferences().userName?.trim() || "";

    setHomeContext((prev) =>
      prev ?? {
        greeting: homeGreeting(userName),
        statusLine: "",
        items: [],
        googleConnected: useCoraStore.getState().gmailConnected,
        loading: true,
      }
    );

    void (async () => {
      const res = await fetchJsonSafe<DailyBriefingData>("/api/daily-briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName: userName || "there" }),
      });
      if (cancelled) return;
      const connected = useCoraStore.getState().gmailConnected;
      if (res.ok) {
        setHomeContext({
          greeting: homeGreeting(userName),
          statusLine: homeStatusLine(res.data),
          items: buildHomeItems(res.data),
          googleConnected: connected,
          loading: false,
        });
      } else {
        setHomeContext({
          greeting: homeGreeting(userName),
          statusLine: "Everything is up to date.",
          items: [],
          googleConnected: connected,
          loading: false,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [setupComplete, gmailConnected]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth_success")) {
      useCoraStore.getState().setStatusMessage("Gmail connected.");
      void refreshAuth();
      window.history.replaceState({}, "", window.location.pathname);
    }
    const authError = params.get("auth_error");
    if (authError) {
      useCoraStore.getState().setAuthStatus("failed", decodeURIComponent(authError));
      useCoraStore.getState().setErrorMessage(decodeURIComponent(authError));
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [refreshAuth]);

  const voiceRef = useRef<ReturnType<typeof useCoraVoice> | null>(null);
  const beginListeningRef = useRef<(() => Promise<void>) | null>(null);

  const announce = useCallback(
    (displayMsg: string, doSpeak = true, speakMsg?: string) => {
      const s = useCoraStore.getState();
      s.setStatusMessage(displayMsg);
      setTimeout(() => useCoraStore.getState().setStatusMessage(null), 2600);
      if (doSpeak && s.voiceEnabled) {
        voiceRef.current?.speak(speakMsg ?? displayMsg);
      }
    },
    []
  );

  const dismissVoiceFallback = useCallback(() => {
    const s = useCoraStore.getState();
    s.setShowTextFallback(false);
    s.setVoiceFallbackMessage(null);
  }, []);

  const activateVoiceFallback = useCallback(
    (displayMsg: string, speakMsg?: string) => {
      const s = useCoraStore.getState();
      if (s.voiceSessionPhase === "fallback") return;
      if (listenSilenceRef.current) {
        clearTimeout(listenSilenceRef.current);
        listenSilenceRef.current = null;
      }
      voiceRef.current?.stopListening();
      s.setVoiceFallbackMessage(displayMsg);
      s.setVoiceSessionPhase("fallback");
      s.setShowTextFallback(true);
      s.setFlow("idle");
      s.setOrbStatus(null);
      s.setErrorMessage(null);
      s.setLiveTranscript(null);
      announce(displayMsg, true, speakMsg ?? displayMsg);
    },
    [announce]
  );

  const stopMic = useCallback(() => {
    if (listenSilenceRef.current) {
      clearTimeout(listenSilenceRef.current);
      listenSilenceRef.current = null;
    }
    voiceRef.current?.stopListening();
  }, []);

  const endVoiceSession = useCallback(() => {
    stopMic();
    voiceRef.current?.tts.cancel();
    const s = useCoraStore.getState();
    s.endVoiceSession();
    voiceRef.current?.stt.setTranscript("");
    voiceRef.current?.stt.setInterimTranscript("");
  }, [stopMic]);

  const speakSessionResponse = useCallback(
    (displayMsg: string, speakMsg?: string) => {
      const s = useCoraStore.getState();
      s.setSessionCoraLine(displayMsg);
      s.setLastCoraResponse(displayMsg);
      s.appendConversationTurn({ role: "cora", text: displayMsg });
      const heard = s.liveTranscript?.trim() || s.lastUserUtterance;
      if (heard) {
        s.setSessionContextLine(heard);
      }
      s.setLiveTranscript(null);
      s.setVoiceSessionPhase("speaking");
      s.setStatusMessage(displayMsg);
      setTimeout(() => useCoraStore.getState().setStatusMessage(null), 4000);

      const resumeListening = () => {
        const st = useCoraStore.getState();
        if (!st.voiceSessionActive || !st.voiceEnabled) {
          st.setVoiceSessionPhase("ready");
          st.setReadyHint(pickReadyHint());
          return;
        }
        st.setReadyHint(pickReadyHint());
        setTimeout(() => void beginListeningRef.current?.(), 150);
      };

      if (s.voiceEnabled) {
        voiceRef.current?.speak(speakMsg ?? displayMsg, resumeListening);
      } else {
        s.setVoiceSessionPhase("ready");
        s.setReadyHint(pickReadyHint());
      }
    },
    []
  );

  const applyWorkflowResult = useCallback(
    (result: WorkflowResult) => {
      const s = useCoraStore.getState();

      if (result.type === "daily_briefing") {
        s.setDailyBriefing(result.briefing);
        s.setPendingIntent(result.intent);
        s.setFlow("showing_briefing");
        s.setOrbStatus("Your day");
        announce("Here's your briefing for today.", true, spoken.briefingIntro);
        return;
      }

      if (result.type === "error") {
        s.setFlow("error");
        activateVoiceFallback(result.message, spokenWorkflowError(result.message));
        return;
      }

      if (result.type === "clarify") {
        s.setPendingIntent(result.intent);
        s.setClarifyQuestion(result.question);
        s.setClarifyKind(result.clarifyKind ?? "message");
        s.setPendingContact(result.pendingContact ?? null);
        if (result.pendingContact) {
          s.setResolvedContact(result.pendingContact);
        }
        s.setFlow(clarifyFlowState(result.clarifyKind ?? "message"));
        s.setOrbStatus(null);
        const spokenQuestion = spokenClarifyQuestion(
          result.clarifyKind,
          result.question,
          result.intent.recipientName
        );
        // In an active voice session, keep the turn going: ask, then reopen the
        // mic so the user can answer without tapping. The pending clarify state
        // (pendingIntent + clarifyKind) routes the answer back here.
        if (s.voiceSessionActive && s.voiceEnabled) {
          s.setSessionCoraLine(result.question);
          s.setLastCoraResponse(result.question);
          s.appendConversationTurn({ role: "cora", text: result.question });
          s.setVoiceSessionPhase("speaking");
          s.setStatusMessage(result.question);
          setTimeout(() => useCoraStore.getState().setStatusMessage(null), 4000);
          voiceRef.current?.speak(spokenQuestion, () => {
            setTimeout(() => void beginListeningRef.current?.(), 150);
          });
        } else {
          announce(result.question, true, spokenQuestion);
        }
        return;
      }

      if (result.type === "disambiguate") {
        s.setPendingIntent(result.intent);
        s.setContactCandidates(result.candidates);
        s.setDisambiguateQuestion(result.question);
        s.setFlow("disambiguating");
        s.setOrbStatus(null);
        announce(result.question, true, spokenDisambiguation());
        return;
      }

      if (result.type === "action_card") {
        s.setActionCard(result.card);
        s.setPendingIntent(result.intent);
        s.setFlow("awaiting_confirmation");
        announce(
          result.intent.isFollowUp
            ? followUpReady(result.card.recipientName)
            : draftReady(result.card.recipientName),
          true,
          result.intent.isFollowUp
            ? spokenFollowUpReady(result.card.recipientName)
            : spokenDraftReady(result.card.recipientName)
        );
        return;
      }

      if (result.type === "calendar_clarify") {
        s.setPendingCalendarIntent(result.intent);
        s.setCalendarClarifyQuestion(result.question);
        s.setCalendarClarifyKind(result.clarifyKind);
        s.setFlow(calendarClarifyFlowState(result.clarifyKind));
        s.setOrbStatus(null);
        if (s.voiceSessionActive && s.voiceEnabled) {
          s.setSessionCoraLine(result.question);
          s.setLastCoraResponse(result.question);
          s.appendConversationTurn({ role: "cora", text: result.question });
          s.setVoiceSessionPhase("speaking");
          s.setStatusMessage(result.question);
          setTimeout(() => useCoraStore.getState().setStatusMessage(null), 4000);
          voiceRef.current?.speak(result.question, () => {
            setTimeout(() => void beginListeningRef.current?.(), 150);
          });
        } else {
          announce(result.question, true, result.question);
        }
        return;
      }

      if (result.type === "calendar_action_card") {
        s.setCalendarActionCard(result.card);
        s.setPendingCalendarIntent(result.intent);
        s.setFlow("awaiting_calendar_confirmation");
        announce(
          "Here's what I have — ready when you are.",
          true,
          "Here's the event. Say yes to add it to your calendar, or review it first."
        );
        return;
      }

      if (result.type === "email_insight") {
        s.setActiveEmailContext(result.context);
        s.setEmailPickCandidates(null);
        s.setFlow("idle");
        s.setOrbStatus(null);
        speakSessionResponse(result.message, result.message);
        return;
      }

      if (result.type === "speak") {
        if (/cancel/i.test(result.message)) {
          s.setPendingCalendarIntent(null);
          s.setCalendarActionCard(null);
          s.setCalendarClarifyQuestion(null);
          s.setCalendarClarifyKind(null);
        }
        s.setFlow("idle");
        s.setOrbStatus(null);
        speakSessionResponse(result.message, result.message);
      }
    },
    [announce, speakSessionResponse, activateVoiceFallback]
  );

  const runWorkflow = useCallback(
    async (input: WorkflowInput) => {
      const s = useCoraStore.getState();

      const classification =
        !input.isEmailContinuation && !input.priorIntent
          ? await classifyTopLevelIntent(input.transcript)
          : undefined;

      const emailSubIntent =
        classification?.intent === "email"
          ? classifyEmailIntent(input.transcript)
          : null;

      const isDraftEmailPath =
        input.isEmailContinuation ||
        Boolean(input.priorIntent && input.resolvedContact) ||
        (classification?.intent === "email" &&
          emailSubIntent !== null &&
          isDraftEmailIntent(emailSubIntent));

      if (isDraftEmailPath) {
        s.setFlow("resolving_contact");
      }
      s.setVoiceSessionPhase("thinking");
      s.setOrbStatus("Thinking…");
      if (s.soundsEnabled) playListenEnd();

      const result = await runCoraWorkflow({
        ...input,
        topLevelClassification: classification,
        gmailConnected: s.gmailConnected,
        gmailContacts: s.gmailContacts,
        onPhase: (phase) => {
          if (phase === "generate") {
            const st = useCoraStore.getState();
            st.setFlow("generating_email");
            st.setOrbStatus("Working on it…");
            if (st.voiceEnabled) {
              voiceRef.current?.speak(spoken.giveMeASecond);
            }
          }
        },
      });
      applyWorkflowResult(result);
    },
    [applyWorkflowResult]
  );

  const processTranscript = useCallback(
    async (
      transcript: string,
      priorIntent?: DraftEmailIntent,
      resolvedContact?: Contact
    ) => {
      const s = useCoraStore.getState();
      const isEmailContinuation = Boolean(priorIntent);
      const isCalendarContinuation = Boolean(
        useCoraStore.getState().pendingCalendarIntent &&
          useCoraStore.getState().calendarClarifyKind
      );

      stopMic();
      s.setLastUserUtterance(transcript);
      s.setLiveTranscript(null);
      s.setVoiceSessionPhase("thinking");

      if (!isEmailContinuation && !isCalendarContinuation) {
        s.clearStaleWorkflowState();
        resetCostDebugSession(transcript);
      }
      if (!s.voiceSessionActive) {
        s.setVoiceSessionActive(true);
      }

      try {
        await runWorkflow({
          transcript,
          priorIntent,
          resolvedContact,
          isEmailContinuation,
        });
      } catch (e) {
        logCoraError(e, "processTranscript");
        const msg = getErrorMessage(e);
        activateVoiceFallback(msg, spokenWorkflowError(msg));
      }
    },
    [runWorkflow, stopMic, activateVoiceFallback]
  );

  const continueWithContact = useCallback(
    async (contact: Contact, intentOverride?: DraftEmailIntent) => {
      const s = useCoraStore.getState();
      const intent = intentOverride ?? s.pendingIntent;
      if (!intent) return;

      s.setResolvedContact(contact);
      s.setContactCandidates([]);
      s.setDisambiguateQuestion(null);
      s.setFlow("resolving_contact");
      s.setOrbStatus("Thinking…");

      try {
        const result = await continueEmailWithContact(intent, contact, {
          transcript: "",
          gmailConnected: s.gmailConnected,
          gmailContacts: s.gmailContacts,
          resolvedContact: contact,
          onPhase: (phase) => {
            if (phase === "generate") {
              const st = useCoraStore.getState();
              st.setFlow("generating_email");
              st.setOrbStatus("Working on it…");
              if (st.voiceEnabled) {
                voiceRef.current?.speak(spoken.giveMeASecond);
              }
            }
          },
        });
        applyWorkflowResult(result);
      } catch (e) {
        logCoraError(e, "continueWithContact");
        s.setFlow("error");
        s.setErrorMessage(getErrorMessage(e));
      }
    },
    [applyWorkflowResult]
  );

  const handleClarifyAnswer = useCallback(
    (answer: string) => {
      const s = useCoraStore.getState();
      const intent = s.pendingIntent;
      if (!intent) return;

      if (s.clarifyKind === "yes_no") {
        const yn = parseYesNo(answer);
        const contact = s.pendingContact;
        s.setClarifyQuestion(null);
        s.setClarifyKind(null);
        s.setPendingContact(null);

        if (yn === "yes" && contact) {
          saveConfirmedContact({
            name: contact.name,
            email: contact.email,
            source: contact.source ?? "memory",
            alias: intent.recipientName,
          });
          void continueWithContact(contact);
          return;
        }
        if (yn === "no") {
          s.setClarifyQuestion(askForEmailPossessive(intent.recipientName));
          s.setClarifyKind("email");
          s.setFlow("asking_for_email");
          announce(
            askForEmailPossessive(intent.recipientName),
            true,
            spokenClarifyQuestion("email", "", intent.recipientName)
          );
          return;
        }
        s.setErrorMessage(spoken.sayYesOrNo);
        return;
      }

      if (s.clarifyKind === "email") {
        // The answer may carry the email alone, or the email plus the message
        // in one natural sentence ("Her email is x@y.com. Tell her ...").
        const { email, message } = parseClarificationAnswer(answer);
        if (!email || !isValidEmail(email)) {
          s.setErrorMessage(spoken.invalidEmail);
          return;
        }
        s.setClarifyQuestion(null);
        s.setClarifyKind(null);
        const contact: Contact = {
          id: `manual_${email}`,
          name: intent.recipientName,
          email,
          source: "manual",
        };
        saveConfirmedContact({
          name: contact.name,
          email: contact.email,
          source: "manual",
          alias: intent.recipientName,
        });
        const updatedIntent: DraftEmailIntent = message
          ? {
              ...intent,
              messageSummary: message,
              needsClarification: false,
              clarifyingQuestion: null,
            }
          : intent;
        s.setPendingIntent(updatedIntent);
        void continueWithContact(contact, updatedIntent);
        return;
      }

      // Message clarification. The answer may also contain an inline email
      // (correction) alongside the message.
      s.setClarifyQuestion(null);
      s.setClarifyKind(null);
      const { email: inlineEmail, message: parsedMessage } =
        parseClarificationAnswer(answer);
      let contact = s.resolvedContact;

      if (inlineEmail && isValidEmail(inlineEmail)) {
        contact = {
          id: `manual_${inlineEmail}`,
          name: contact?.name ?? intent.recipientName,
          email: inlineEmail,
          source: "manual",
        };
        s.setResolvedContact(contact);
        saveConfirmedContact({
          name: contact.name,
          email: contact.email,
          source: "manual",
          alias: intent.recipientName,
        });
      }

      const finalMessage = parsedMessage || answer.trim();
      const updatedIntent: DraftEmailIntent = {
        ...intent,
        messageSummary: finalMessage,
        needsClarification: false,
        clarifyingQuestion: null,
      };
      s.setPendingIntent(updatedIntent);

      if (contact) {
        void continueWithContact(contact, updatedIntent);
      } else {
        void processTranscript(finalMessage, updatedIntent);
      }
    },
    [announce, continueWithContact, processTranscript]
  );

  const handleClarifyAnswerRef = useRef(handleClarifyAnswer);
  handleClarifyAnswerRef.current = handleClarifyAnswer;

  const handleCalendarClarifyAnswer = useCallback(
    async (answer: string) => {
      const s = useCoraStore.getState();
      const intent = s.pendingCalendarIntent;
      const kind = s.calendarClarifyKind;
      if (!intent || !kind) return;

      s.setCalendarClarifyQuestion(null);
      s.setCalendarClarifyKind(null);
      s.setVoiceSessionPhase("thinking");
      s.setOrbStatus("Working that out…");

      try {
        const result = await runCoraWorkflow({
          transcript: answer,
          pendingCalendar: intent,
          isCalendarContinuation: true,
          calendarClarifyKind: kind,
          gmailContacts: s.gmailContacts,
          gmailConnected: s.gmailConnected,
          timezone: getUserTimezone(),
        });
        applyWorkflowResult(result);
      } catch (e) {
        logCoraError(e, "handleCalendarClarifyAnswer");
        const msg = getErrorMessage(e);
        activateVoiceFallback(msg, spokenWorkflowError(msg));
      }
    },
    [applyWorkflowResult, activateVoiceFallback]
  );

  const handleCalendarClarifyAnswerRef = useRef(handleCalendarClarifyAnswer);
  handleCalendarClarifyAnswerRef.current = handleCalendarClarifyAnswer;

  const processTranscriptRef = useRef(processTranscript);
  processTranscriptRef.current = processTranscript;

  const handleCreateDraftRef = useRef<
    (edited: { subject: string; body: string }) => void
  >(() => {});

  const handleCreateCalendarEventRef = useRef<
    (card: CalendarActionCardData) => void
  >(() => {});

  const handleCalendarConfirmationVoice = useCallback(
    (text: string) => {
      const s = useCoraStore.getState();
      const card = s.calendarActionCard;
      if (!card) return;

      const yn = parseYesNo(text);
      if (yn === "yes") {
        handleCreateCalendarEventRef.current(card);
        return;
      }
      if (yn === "no") {
        s.resetWorkflow();
        voiceRef.current?.stt.setTranscript("");
        return;
      }

      announce(
        "Review the event, or say yes to add it to your calendar.",
        true,
        "You can review it on screen, or say yes to add it to your calendar."
      );
    },
    [announce]
  );

  const handleCalendarConfirmationVoiceRef = useRef(handleCalendarConfirmationVoice);
  handleCalendarConfirmationVoiceRef.current = handleCalendarConfirmationVoice;

  // Voice interaction while a draft is on screen: recipient correction or a
  // spoken confirmation. Never sends — only creates a Gmail draft.
  const handleConfirmationVoice = useCallback(
    (text: string) => {
      const s = useCoraStore.getState();
      const card = s.actionCard;
      if (!card) return;

      const correctionEmail = extractEmailFromText(text);
      if (correctionEmail && isValidEmail(correctionEmail)) {
        const updatedCard = applyRecipientCorrectionToCard(card, correctionEmail);
        s.setActionCard(updatedCard);
        s.setResolvedContact({
          id: `manual_${correctionEmail}`,
          name: card.recipientName,
          email: correctionEmail,
          source: "manual",
        });
        saveConfirmedContact({
          name: card.recipientName,
          email: correctionEmail,
          source: "manual",
          alias: card.recipientName,
        });
        s.setFlow("awaiting_confirmation");
        announce(
          `Updated to ${correctionEmail}.`,
          true,
          `Okay, I'll use ${correctionEmail}. Ready when you are.`
        );
        return;
      }

      const yn = parseYesNo(text);
      if (yn === "yes") {
        s.setFlow("awaiting_confirmation");
        handleCreateDraftRef.current({ subject: card.subject, body: card.body });
        return;
      }
      if (yn === "no") {
        s.resetWorkflow();
        voiceRef.current?.stt.setTranscript("");
        return;
      }

      s.setFlow("awaiting_confirmation");
      announce(
        "You can review it, say a new email address, or say yes to save the draft.",
        true,
        "You can review it, give me a different email address, or say yes to save the draft."
      );
    },
    [announce]
  );

  const handleConfirmationVoiceRef = useRef(handleConfirmationVoice);
  handleConfirmationVoiceRef.current = handleConfirmationVoice;

  const routeTranscript = useCallback((text: string) => {
    const s = useCoraStore.getState();
    if (
      s.voiceSessionPhase === "speaking" ||
      s.voiceSessionPhase === "thinking" ||
      s.voiceSessionPhase === "understanding"
    ) {
      return;
    }
    stopMic();
    s.setLastUserUtterance(text);
    s.setLiveTranscript(text);
    s.setVoiceSessionPhase("understanding");
    s.appendConversationTurn({ role: "user", text });

    window.setTimeout(() => {
      const st = useCoraStore.getState();
      if (st.voiceSessionPhase !== "understanding") return;
      // Route on persisted workflow state, NOT on `flow` (which beginListening
      // overwrites with "listening_for_command" when the mic reopens).
      if (isAwaitingCalendarClarification(st)) {
        void handleCalendarClarifyAnswerRef.current(text);
        return;
      }
      if (isAwaitingCalendarConfirmation(st)) {
        handleCalendarConfirmationVoiceRef.current(text);
        return;
      }
      if (isAwaitingClarification(st)) {
        handleClarifyAnswerRef.current(text);
        return;
      }
      if (isAwaitingConfirmation(st)) {
        handleConfirmationVoiceRef.current(text);
        return;
      }
      void processTranscriptRef.current(text).catch((err) => {
        logCoraError(err, "onTranscript");
        activateVoiceFallback(getErrorMessage(err), spokenWorkflowError(getErrorMessage(err)));
      });
    }, 200);
  }, [stopMic, activateVoiceFallback]);

  const voice = useCoraVoice({
    voiceEnabled,
    onTranscript: routeTranscript,
    listenTimeoutMs: 14000,
  });
  voiceRef.current = voice;

  useEffect(() => {
    if (voiceSessionPhase !== "listening") return;
    const text = voice.stt.interimTranscript || voice.stt.transcript;
    useCoraStore.getState().setLiveTranscript(text || null);
  }, [
    voiceSessionPhase,
    voice.stt.interimTranscript,
    voice.stt.transcript,
    voice,
  ]);

  useEffect(() => {
    if (flow !== "listening_for_command") return;
    if (voice.isListening) return;
    if (voice.stt.transcript) return;
    if (!voice.stt.error) return;
    const msg = voice.stt.error.trim();
    if (!msg || useCoraStore.getState().voiceSessionPhase === "fallback") return;
    activateVoiceFallback(msg, spoken.didntCatch);
  }, [
    flow,
    voice.isListening,
    voice.stt.transcript,
    voice.stt.error,
    activateVoiceFallback,
  ]);

  const handleMissedListening = useCallback(() => {
    const st = useCoraStore.getState();
    if (!st.voiceSessionActive) {
      activateVoiceFallback(VOICE_FALLBACK_MESSAGE, spoken.didntCatch);
      return;
    }
    const msg = respondToMissedThat();
    st.setVoiceFallbackMessage(msg);
    st.setVoiceSessionPhase("fallback");
    st.setShowTextFallback(false);
    if (st.voiceEnabled) {
      voiceRef.current?.speak(msg, () => {
        setTimeout(() => void beginListeningRef.current?.(), 150);
      });
    } else {
      setTimeout(() => void beginListeningRef.current?.(), 150);
    }
  }, [activateVoiceFallback]);

  const beginListening = useCallback(async () => {
    if (voice.isSpeaking || voice.tts.speaking) {
      setTimeout(() => void beginListeningRef.current?.(), 150);
      return;
    }

    const s = useCoraStore.getState();
    s.setErrorMessage(null);
    s.setVoiceFallbackMessage(null);
    s.setVoiceSessionPhase("listening");
    s.setReadyHint(pickReadyHint());
    s.setLiveTranscript("");
    voice.stt.setTranscript("");
    voice.stt.setInterimTranscript("");
    s.setFlow("listening_for_command");
    s.setOrbStatus(null);
    if (s.soundsEnabled) playListenStart();

    const result = await voice.startListening();
    if (!result.ok) {
      if (result.reason === "blocked") {
        setTimeout(() => void beginListeningRef.current?.(), 200);
        return;
      }
      activateVoiceFallback(
        result.error ?? VOICE_FALLBACK_MESSAGE,
        spoken.didntCatch
      );
    } else {
      if (listenSilenceRef.current) clearTimeout(listenSilenceRef.current);
      listenSilenceRef.current = setTimeout(() => {
        const st = useCoraStore.getState();
        if (st.voiceSessionPhase !== "listening") return;
        const currentTranscript = voiceRef.current?.stt.transcript?.trim();
        if (currentTranscript) return;
        voiceRef.current?.stopListening();
        handleMissedListening();
      }, 12000);
    }
  }, [voice, activateVoiceFallback, handleMissedListening]);

  beginListeningRef.current = beginListening;

  const startListening = useCallback(async () => {
    const s = useCoraStore.getState();
    if (voice.isSpeaking || voice.tts.speaking) {
      setTimeout(() => void startListening(), 150);
      return;
    }

    if (s.flow === "showing_briefing") {
      s.resetWorkflow();
    }
    if (CLARIFY_FLOWS.includes(s.flow)) {
      void beginListening();
      return;
    }

    if (s.voiceSessionActive && s.sessionGreeted) {
      void beginListening();
      return;
    }

    s.resetWorkflow();
    s.setVoiceSessionActive(true);
    s.setSessionGreeted(true);
    s.setErrorMessage(null);
    s.setVoiceSessionPhase("greeting");
    s.setFlow("assistant_greeting");
    s.setOrbStatus(null);

    const greeting = respondToOpeningGreeting();
    s.setSessionCoraLine(greeting);
    s.setLastCoraResponse(greeting);
    s.appendConversationTurn({ role: "cora", text: greeting });

    if (s.voiceEnabled) {
      voice.speak(greeting, () => {
        setTimeout(() => void beginListening(), 150);
      });
    } else {
      void beginListening();
    }
  }, [voice, beginListening]);

  const dismissBriefing = useCallback(() => {
    const s = useCoraStore.getState();
    s.resetWorkflow();
    s.setOrbStatus(null);
    voice.stt.setTranscript("");
  }, [voice.stt]);

  const handleDisconnectGmail = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    const s = useCoraStore.getState();
    s.setGmailAuth(false, null, s.gmailConfigured);
    s.setGmailContacts([]);
    s.setAuthStatus("disconnected", "Signed out of Gmail.");
    announce("Signed out.", false, spoken.signedOut);
  }, [announce]);

  const handleConnectGmail = useCallback(async () => {
    const s = useCoraStore.getState();
    s.setAuthStatus("connecting");
    const result = await connectGmail();
    if (!result.ok) {
      s.setAuthStatus(result.status, result.message);
      s.setErrorMessage(result.message);
    }
  }, []);

  const finishDraftSaved = (
    card: NonNullable<ReturnType<typeof useCoraStore.getState>["actionCard"]>,
    edited: { subject: string; body: string },
    gmailDraftId?: string,
    source: "gmail" | "local" = "local"
  ) => {
    const s = useCoraStore.getState();
    saveMockDraft({
      id: createMockDraftId(),
      recipientName: card.recipientName,
      recipientEmail: card.recipientEmail,
      subject: edited.subject,
      body: edited.body,
      tone: card.tone,
      createdAt: new Date().toISOString(),
      gmailDraftId,
    });

    saveInteraction({
      action: s.pendingIntent?.action ?? "draft_email",
      recipientName: card.recipientName,
      recipientEmail: card.recipientEmail,
      tone: card.tone,
      messageSummary: s.pendingIntent?.messageSummary ?? "",
      subject: edited.subject,
      body: edited.body,
      wasConfirmed: true,
    });

    if (!card.isDemoContact) {
      saveConfirmedContact({
        name: card.recipientName,
        email: card.recipientEmail,
        source: card.contactSource === "mock" ? "manual" : card.contactSource,
        alias: card.recipientName,
      });
      savePreferenceTone(card.recipientName, card.tone);
    }

    s.bumpDraftRefresh();
    s.setActionCard(null);
    s.setFlow("done");
    s.setOrbStatus("Draft ready");
    if (s.soundsEnabled) playSuccess();

    announce(
      source === "gmail" ? "Draft ready in Gmail." : "Draft saved locally.",
      true,
      source === "gmail" ? spoken.draftReadyGmail : spoken.draftSavedLocally
    );

    if (doneTimeoutRef.current) clearTimeout(doneTimeoutRef.current);
    doneTimeoutRef.current = setTimeout(() => {
      s.resetWorkflow();
      s.setOrbStatus(null);
      voice.stt.setTranscript("");
    }, 2200);
  };

  const handleCreateDraft = async (edited: { subject: string; body: string }) => {
    const s = useCoraStore.getState();
    const card = s.actionCard;
    if (!card) return;

    s.setDraftLoading(true);
    s.setFlow("creating_draft");
    s.setOrbStatus("Saving…");

    const canCreateGmailDraft = s.gmailConnected && !card.isDemoContact;

    try {
      if (!canCreateGmailDraft) {
        finishDraftSaved(card, edited);
        return;
      }

      const res = await fetch("/api/create-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: card.recipientEmail,
          subject: edited.subject,
          body: edited.body,
          contactSource: card.contactSource,
        }),
      });
      const result = await parseJsonResponse<{
        error?: string;
        draftId?: string;
        source?: string;
        requiresAuth?: boolean;
        message?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(result.error ?? "Draft failed");
      }

      if (result.requiresAuth) {
        s.setGmailAuth(false, null, s.gmailConfigured);
        s.setAuthStatus("disconnected", result.message ?? "Reconnect Gmail.");
        s.setErrorMessage(result.message ?? "Reconnect Gmail to save drafts.");
        announce("Reconnect Gmail to save drafts.", true, spoken.reconnectGmail);
        return;
      }

      finishDraftSaved(
        card,
        edited,
        result.draftId,
        result.source === "gmail" ? "gmail" : "local"
      );
    } catch (err) {
      logCoraError(err, "handleCreateDraft");
      s.setFlow("error");
      const msg = getErrorMessage(err, "Couldn't save the draft.");
      s.setErrorMessage(msg);
      announce(msg, true, spokenWorkflowError(msg));
    } finally {
      s.setDraftLoading(false);
    }
  };

  handleCreateDraftRef.current = handleCreateDraft;

  const handleCreateCalendarEvent = async (card: CalendarActionCardData) => {
    const s = useCoraStore.getState();
    if (!s.gmailConnected) {
      announce("Connect Google to create calendar events.", true, "Connect Google first.");
      return;
    }

    s.setDraftLoading(true);
    s.setFlow("creating_calendar_event");
    s.setOrbStatus("Creating your event…");

    try {
      const res = await fetch("/api/calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: card.title,
          start: card.start,
          end: card.end,
          timeZone: card.timezone,
          attendeeEmail: card.attendeeEmail,
          location: card.location,
          notes: card.notes,
        }),
      });
      const result = await parseJsonResponse<{
        error?: string;
        eventId?: string;
        requiresAuth?: boolean;
      }>(res);
      if (!res.ok) {
        if (result.requiresAuth) {
          s.setGmailAuth(false, null, s.gmailConfigured);
          s.setAuthStatus("disconnected", "Reconnect Google.");
          announce("Reconnect Google to create events.", true, "Please reconnect Google.");
          return;
        }
        throw new Error(result.error ?? "Could not create the event.");
      }

      s.setCalendarActionCard(null);
      s.setPendingCalendarIntent(null);
      s.setFlow("done");
      s.setOrbStatus("Added to calendar");
      if (s.soundsEnabled) playSuccess();
      announce(
        "Done — I added it to your calendar.",
        true,
        "Done. I added it to your calendar."
      );
      doneTimeoutRef.current = setTimeout(() => {
        useCoraStore.getState().setFlow("idle");
        useCoraStore.getState().setOrbStatus(null);
      }, 3200);
    } catch (err) {
      logCoraError(err, "handleCreateCalendarEvent");
      s.setFlow("error");
      const msg = getErrorMessage(err, "Couldn't create the event.");
      s.setErrorMessage(msg);
      announce(msg, true, spokenWorkflowError(msg));
    } finally {
      s.setDraftLoading(false);
    }
  };

  handleCreateCalendarEventRef.current = handleCreateCalendarEvent;

  if (!mounted) {
    return (
      <main className="cora-gradient-bg flex min-h-[100dvh] items-center justify-center">
        <div
          className="h-10 w-10 animate-pulse rounded-full"
          style={{ background: "var(--cora-cyan)", opacity: 0.5 }}
        />
      </main>
    );
  }

  const uiMode = flowToUiMode(
    flow,
    Boolean(actionCard),
    Boolean(calendarActionCard),
    Boolean(dailyBriefing)
  );
  const orbVisual = flowToOrbVisual(flow, voiceSessionPhase, voice.isSpeaking);
  const orbLabel = flowToOrbLabel(flow, voiceSessionPhase);
  const showVoiceSession =
    voiceSessionActive &&
    uiMode === "idle" &&
    !CLARIFY_FLOWS.includes(flow) &&
    !CALENDAR_CLARIFY_FLOWS.includes(flow);
  const orbDisabled =
    flow !== "idle" &&
    flow !== "error" &&
    flow !== "done" &&
    flow !== "awaiting_confirmation" &&
    flow !== "awaiting_calendar_confirmation" &&
    flow !== "showing_briefing" &&
    flow !== "listening_for_command" &&
    voiceSessionPhase !== "ready" &&
    voiceSessionPhase !== "fallback" &&
    !CLARIFY_FLOWS.includes(flow) &&
    !CALENDAR_CLARIFY_FLOWS.includes(flow);

  return (
    <MotionConfig reducedMotion="user">
    <main className="cora-gradient-bg relative min-h-[100dvh]">
      <GlassBackground />

      <AnimatePresence>
        {!setupComplete && (
          <Onboarding
            gmailConfigured={gmailConfigured}
            onTryDemo={() => {
              savePreferences({ setupComplete: true, onboardingVersion: 3 });
              setSetupComplete(true);
            }}
            onConnectGmail={() => void handleConnectGmail()}
          />
        )}
      </AnimatePresence>

      <header className="relative z-10 flex items-center justify-between px-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <p className="cora-label tracking-[0.24em]">Cora</p>
        <AuthStatusBadge
          status={authStatus}
          email={gmailEmail}
          message={authMessage}
          onConnect={() => void handleConnectGmail()}
          onDisconnect={() => void handleDisconnectGmail()}
        />
      </header>

      <AnimatePresence>
        {uiMode === "idle" &&
          setupComplete &&
          !voiceSessionActive &&
          homeContext && (
            <CommandCenter
              key="command-center"
              {...homeContext}
              onConnect={() => void handleConnectGmail()}
            />
          )}
      </AnimatePresence>

      <WorkflowTimeline
        flow={flow}
        phase={voiceSessionPhase}
        visible={setupComplete && !orbHidden}
      />

      {errorMessage && (
        <p className="glass-pill fixed left-1/2 top-[max(4.25rem,env(safe-area-inset-top))] z-20 w-[min(340px,calc(100vw-2rem))] -translate-x-1/2 px-4 py-2 text-center text-[13px] text-red-600/90">
          {errorMessage}
        </p>
      )}

      <StatusPill message={statusMessage} />
      <OrbStatus label={orbLabel} />

      <DockHandle
        edge={orbHidden ? dockEdge : null}
        onRestore={() => {
          useCoraStore.getState().setOrbHidden(false);
          saveOrbHidden(false);
        }}
      />

      <CoraOrb
        visualState={orbVisual}
        hidden={orbHidden}
        initialPosition={orbPosition}
        disabled={orbDisabled}
        onTap={() => {
          if (useCoraStore.getState().soundsEnabled) playTap();
          void startListening();
        }}
        onCancelListen={() => {
          stopMic();
          const s = useCoraStore.getState();
          s.setFlow("idle");
          s.setOrbStatus(null);
          s.setVoiceSessionPhase("ready");
        }}
        onPositionChange={(pos) => {
          useCoraStore.getState().setOrbPosition(pos);
          saveOrbPosition(pos);
        }}
        onDock={(edge) => {
          useCoraStore.getState().setDockEdge(edge);
          saveDockEdge(edge);
        }}
        onHide={(edge) => {
          endVoiceSession();
          const s = useCoraStore.getState();
          s.setOrbHidden(true);
          s.setDockEdge(edge);
          saveOrbHidden(true);
          saveDockEdge(edge);
        }}
      />

      {uiMode === "idle" && !voiceSessionActive && (
      <ProductControls
        voiceEnabled={voiceEnabled}
        soundsEnabled={soundsEnabled}
        onToggleVoice={() => {
          const next = !useCoraStore.getState().voiceEnabled;
          useCoraStore.getState().setVoiceEnabled(next);
          savePreferences({ voiceEnabled: next });
          if (!next) voice.tts.cancel();
        }}
        onToggleSounds={() => {
          const next = !useCoraStore.getState().soundsEnabled;
          useCoraStore.getState().setSoundsEnabled(next);
          savePreferences({ soundsEnabled: next });
          if (next) playTap();
        }}
        onOpenDrafts={() => useCoraStore.getState().setShowDraftHistory(true)}
        onTypeInstead={() => {
          const s = useCoraStore.getState();
          s.setVoiceSessionActive(true);
          s.setVoiceSessionPhase("ready");
        }}
        showTypeInstead={flow === "idle" && !voiceSessionActive}
        onOpenMemoryDebug={
          isDev ? () => setMemoryDebugOpen(true) : undefined
        }
      />
      )}

      {isDev && (
        <MemoryDebugPanel
          open={memoryDebugOpen}
          onClose={() => setMemoryDebugOpen(false)}
        />
      )}

      <DraftHistory
        open={showDraftHistory}
        refreshKey={draftRefreshKey}
        onClose={() => useCoraStore.getState().setShowDraftHistory(false)}
      />

      <AnimatePresence>
        {showVoiceSession && (
          <VoiceSessionPanel
            phase={voiceSessionPhase}
            liveTranscript={liveTranscript}
            sessionCoraLine={sessionCoraLine}
            sessionContextLine={sessionContextLine}
            readyHint={readyHint}
            fallbackMessage={voiceFallbackMessage}
            onSubmitText={(text) => {
              dismissVoiceFallback();
              const s = useCoraStore.getState();
              if (!s.voiceSessionActive) s.setVoiceSessionActive(true);
              routeTranscript(text);
            }}
            onTryAgain={() => {
              dismissVoiceFallback();
              voice.stt.setTranscript("");
              voice.stt.setInterimTranscript("");
              void beginListening();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTextFallback &&
          (CLARIFY_FLOWS.includes(flow) ||
            CALENDAR_CLARIFY_FLOWS.includes(flow)) && (
          <TextFallback
            message={voiceFallbackMessage}
            onSubmit={(text) => {
              dismissVoiceFallback();
              const st = useCoraStore.getState();
              if (CALENDAR_CLARIFY_FLOWS.includes(st.flow)) {
                void handleCalendarClarifyAnswer(text);
              } else if (CLARIFY_FLOWS.includes(st.flow)) {
                handleClarifyAnswer(text);
              } else {
                void processTranscript(text);
              }
            }}
            onTryAgain={() => {
              dismissVoiceFallback();
              voice.stt.setTranscript("");
              void beginListening();
            }}
            onClose={dismissVoiceFallback}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {CLARIFY_FLOWS.includes(flow) && clarifyQuestion && (
          <ClarifyCard
            question={clarifyQuestion}
            inputMode={
              clarifyKind === "email"
                ? "email"
                : clarifyKind === "yes_no"
                  ? "yes_no"
                  : "text"
            }
            placeholder={
              clarifyKind === "email" ? "name@company.com" : "Your message…"
            }
            onVoiceHint={() => void startListening()}
            onSubmit={handleClarifyAnswer}
            onCancel={() => {
              voice.cancelListening();
              useCoraStore.getState().resetWorkflow();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {CALENDAR_CLARIFY_FLOWS.includes(flow) && calendarClarifyQuestion && (
          <ClarifyCard
            question={calendarClarifyQuestion}
            inputMode="text"
            placeholder={
              calendarClarifyKind === "time"
                ? "e.g. 3 PM"
                : calendarClarifyKind === "duration"
                  ? "e.g. 30 minutes"
                  : calendarClarifyKind === "date"
                    ? "e.g. tomorrow"
                    : "Your answer…"
            }
            onVoiceHint={() => void startListening()}
            onSubmit={(text) => void handleCalendarClarifyAnswer(text)}
            onCancel={() => {
              voice.cancelListening();
              useCoraStore.getState().resetWorkflow();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flow === "disambiguating" && contactCandidates.length > 0 && disambiguateQuestion && (
          <ContactDisambiguationCard
            question={disambiguateQuestion}
            candidates={contactCandidates}
            onSelect={(contact) => void continueWithContact(contact)}
            onCancel={() => {
              useCoraStore.getState().resetWorkflow();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dailyBriefing && flow === "showing_briefing" && (
          <DailyBriefingCard
            briefing={dailyBriefing}
            onDismiss={dismissBriefing}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {actionCard && flow === "awaiting_confirmation" && (
          <ActionCard
            recipientName={actionCard.recipientName}
            recipientEmail={actionCard.recipientEmail}
            subject={actionCard.subject}
            body={actionCard.body}
            tone={actionCard.tone}
            contactSource={actionCard.contactSource}
            isDemoContact={actionCard.isDemoContact}
            trustLevel={actionCard.trustLevel}
            toneInferred={actionCard.toneInferred}
            gmailConnected={gmailConnected}
            loading={draftLoading}
            onCreateDraft={handleCreateDraft}
            onCancel={() => {
              useCoraStore.getState().resetWorkflow();
              voice.stt.setTranscript("");
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {calendarActionCard && flow === "awaiting_calendar_confirmation" && (
          <CalendarActionCard
            card={calendarActionCard}
            gmailConnected={gmailConnected}
            loading={draftLoading}
            onCreateEvent={handleCreateCalendarEvent}
            onCancel={() => {
              useCoraStore.getState().resetWorkflow();
              voice.stt.setTranscript("");
            }}
          />
        )}
      </AnimatePresence>
    </main>
    </MotionConfig>
  );
}
