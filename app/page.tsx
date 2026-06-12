"use client";

import { AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionCard } from "@/components/ActionCard";
import { AuthStatusBadge } from "@/components/AuthStatus";
import { ClarifyCard } from "@/components/ClarifyCard";
import { ContactDisambiguationCard } from "@/components/ContactDisambiguationCard";
import { CoraOrb } from "@/components/CoraOrb";
import { DailyBriefingCard } from "@/components/DailyBriefingCard";
import { DraftHistory } from "@/components/DraftHistory";
import { DemoSuggestions } from "@/components/DemoSuggestions";
import { ProductControls } from "@/components/ProductControls";
import { DockHandle } from "@/components/DockHandle";
import { GlassBackground } from "@/components/GlassBackground";
import { Onboarding } from "@/components/Onboarding";
import { OrbStatus } from "@/components/OrbStatus";
import { StatusPill } from "@/components/StatusPill";
import { TextFallback } from "@/components/TextFallback";
import {
  useCoraAuthState,
  useCoraOrbState,
  useCoraPrefsState,
  useCoraWorkflowState,
} from "@/hooks/useCoraPageState";
import { useCoraVoice } from "@/hooks/useCoraVoice";
import { connectGmail } from "@/lib/connectGmail";
import { saveConfirmedContact } from "@/lib/contactMemory";
import { saveInteraction, savePreferenceTone } from "@/lib/memory";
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
  DraftEmailIntent,
  OrbVisualState,
  WorkflowResult,
} from "@/lib/types";
import { getErrorMessage, logCoraError } from "@/lib/coraError";
import { fetchJsonSafe, parseJsonResponse } from "@/lib/fetchJson";
import {
  ASSISTANT_GREETING,
  askForEmailPossessive,
  draftReady,
  followUpReady,
} from "@/lib/assistantCopy";
import { isValidEmail } from "@/lib/emailValidation";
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
  continueEmailWithContact,
  runCoraWorkflow,
  type WorkflowInput,
} from "@/services/orchestration/workflow";
import { useCoraStore } from "@/store/coraStore";

function flowToOrbVisual(flow: CoraFlowState, isSpeaking: boolean): OrbVisualState {
  if (isSpeaking) return "speaking";
  switch (flow) {
    case "listening_for_command":
      return "listening";
    case "resolving_contact":
    case "inferring_tone":
    case "generating_email":
    case "creating_draft":
      return "thinking";
    case "confirming_contact":
    case "asking_for_email":
    case "asking_for_message":
    case "disambiguating":
    case "awaiting_confirmation":
    case "showing_briefing":
    case "assistant_greeting":
      return "speaking";
    case "done":
      return "done";
    default:
      return "idle";
  }
}

function flowToOrbLabel(flow: CoraFlowState): string | null {
  switch (flow) {
    case "assistant_greeting":
      return "What can I help you with?";
    case "listening_for_command":
      return "Listening…";
    case "resolving_contact":
      return "Finding contact…";
    case "confirming_contact":
      return "Confirm contact";
    case "asking_for_email":
      return "Need email";
    case "asking_for_message":
      return "What to say?";
    case "inferring_tone":
      return "Setting tone…";
    case "generating_email":
      return "Writing draft…";
    case "creating_draft":
      return "Saving draft…";
    case "awaiting_confirmation":
      return "Review draft";
    case "disambiguating":
      return "Pick a contact";
    case "showing_briefing":
      return "Your day";
    case "done":
      return "Draft ready";
    case "error":
      return "Try again";
    case "idle":
      return null;
    default:
      return null;
  }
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
  hasBriefing: boolean
): UiMode {
  if (flow === "showing_briefing" && hasBriefing) return "briefing";
  if (flow === "awaiting_confirmation" && hasActionCard) return "action";
  return "idle";
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);

  const {
    flow,
    actionCard,
    dailyBriefing,
    clarifyQuestion,
    clarifyKind,
    contactCandidates,
    disambiguateQuestion,
    statusMessage,
    errorMessage,
    showTextFallback,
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
        s.setErrorMessage(result.message);
        s.setOrbStatus(null);
        announce(result.message, true, spokenWorkflowError(result.message));
        setTimeout(() => s.resetWorkflow(), 4000);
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
        announce(
          result.question,
          true,
          spokenClarifyQuestion(
            result.clarifyKind,
            result.question,
            result.intent.recipientName
          )
        );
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

      if (result.type === "speak") {
        s.setFlow("done");
        s.setOrbStatus(null);
        announce(result.message, true, result.message);
        setTimeout(() => s.resetWorkflow(), 3500);
      }
    },
    [announce]
  );

  const runWorkflow = useCallback(
    async (input: WorkflowInput) => {
      const s = useCoraStore.getState();

      const classification =
        !input.isEmailContinuation && !input.priorIntent
          ? await classifyTopLevelIntent(input.transcript)
          : undefined;

      const isEmailPath =
        input.isEmailContinuation ||
        Boolean(input.priorIntent && input.resolvedContact) ||
        classification?.intent === "email";

      if (isEmailPath) {
        s.setFlow("resolving_contact");
      } else {
        s.setFlow("idle");
      }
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
            st.setOrbStatus("Writing draft…");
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

      if (!isEmailContinuation) {
        s.clearStaleWorkflowState();
      }

      announce("Got it.", false);
      try {
        await runWorkflow({
          transcript,
          priorIntent,
          resolvedContact,
          isEmailContinuation,
        });
      } catch (e) {
        logCoraError(e, "processTranscript");
        const s = useCoraStore.getState();
        s.setFlow("error");
        const msg = getErrorMessage(e);
        s.setErrorMessage(msg);
        announce(msg, true, spokenWorkflowError(msg));
        setTimeout(() => s.resetWorkflow(), 3500);
      }
    },
    [announce, runWorkflow]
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
              st.setOrbStatus("Writing draft…");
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
        if (!isValidEmail(answer)) {
          s.setErrorMessage(spoken.invalidEmail);
          return;
        }
        s.setClarifyQuestion(null);
        s.setClarifyKind(null);
        const contact: Contact = {
          id: `manual_${answer.trim()}`,
          name: intent.recipientName,
          email: answer.trim(),
          source: "manual",
        };
        saveConfirmedContact({
          name: contact.name,
          email: contact.email,
          source: "manual",
          alias: intent.recipientName,
        });
        void continueWithContact(contact);
        return;
      }

      s.setClarifyQuestion(null);
      s.setClarifyKind(null);
      const contact = s.resolvedContact;
      const updatedIntent: DraftEmailIntent = {
        ...intent,
        messageSummary: answer.trim(),
        needsClarification: false,
        clarifyingQuestion: null,
      };
      s.setPendingIntent(updatedIntent);

      if (contact) {
        void continueWithContact(contact, updatedIntent);
      } else {
        void processTranscript(answer, updatedIntent);
      }
    },
    [announce, continueWithContact, processTranscript]
  );

  const handleClarifyAnswerRef = useRef(handleClarifyAnswer);
  handleClarifyAnswerRef.current = handleClarifyAnswer;

  const processTranscriptRef = useRef(processTranscript);
  processTranscriptRef.current = processTranscript;

  const routeTranscript = useCallback((text: string) => {
    const s = useCoraStore.getState();
    if (CLARIFY_FLOWS.includes(s.flow)) {
      handleClarifyAnswerRef.current(text);
      return;
    }
    void processTranscriptRef.current(text).catch((err) => {
      logCoraError(err, "onTranscript");
      s.setFlow("error");
      s.setErrorMessage(getErrorMessage(err));
    });
  }, []);

  const voice = useCoraVoice({
    voiceEnabled,
    onTranscript: routeTranscript,
    listenTimeoutMs: 14000,
  });
  voiceRef.current = voice;

  useEffect(() => {
    if (flow !== "listening_for_command") return;
    if (!voice.isListening && voice.stt.transcript) {
      routeTranscript(voice.stt.transcript);
      return;
    }
    if (!voice.isListening && !voice.stt.transcript && voice.stt.error) {
      const s = useCoraStore.getState();
      const msg = voice.stt.error;
      const isNoSpeech = msg.includes("didn't catch");
      if (!isNoSpeech) {
        s.setShowTextFallback(true);
      }
      s.setFlow("idle");
      s.setOrbStatus(null);
      s.setErrorMessage(msg);
    }
  }, [flow, voice.isListening, voice.stt.transcript, voice.stt.error, routeTranscript]);

  const dismissBriefing = useCallback(() => {
    const s = useCoraStore.getState();
    s.resetWorkflow();
    s.setOrbStatus(null);
    voice.stt.setTranscript("");
  }, [voice.stt]);

  const beginListening = useCallback(async () => {
    const s = useCoraStore.getState();
    s.setErrorMessage(null);
    s.setFlow("listening_for_command");
    s.setOrbStatus("Listening…");
    if (s.soundsEnabled) playListenStart();

    const result = await voice.startListening();
    if (!result.ok) {
      s.setShowTextFallback(true);
      s.setFlow("idle");
      s.setOrbStatus(null);
      s.setErrorMessage(
        result.error ?? "Voice unavailable in this browser. Type your command."
      );
    } else {
      if (listenSilenceRef.current) clearTimeout(listenSilenceRef.current);
      listenSilenceRef.current = setTimeout(() => {
        if (
          useCoraStore.getState().flow === "listening_for_command" &&
          !voice.stt.transcript
        ) {
          voice.cancelListening();
          const st = useCoraStore.getState();
          st.setFlow("idle");
          st.setOrbStatus(null);
          announce(spoken.didntCatch, false);
        }
      }, 12000);
    }
  }, [voice, announce]);

  const startListening = useCallback(async () => {
    const s = useCoraStore.getState();
    if (s.flow === "showing_briefing") {
      s.resetWorkflow();
    }
    if (CLARIFY_FLOWS.includes(s.flow)) {
      void beginListening();
      return;
    }
    if (s.flow !== "idle" && s.flow !== "error") return;

    s.resetWorkflow();
    s.setErrorMessage(null);
    s.setFlow("assistant_greeting");
    s.setOrbStatus(null);

    const greeting = ASSISTANT_GREETING;

    if (s.voiceEnabled) {
      voice.speak(spoken.greeting, () => {
        void beginListening();
      });
    } else {
      announce(greeting, false);
      void beginListening();
    }
  }, [voice, announce, beginListening]);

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

  const uiMode = flowToUiMode(flow, Boolean(actionCard), Boolean(dailyBriefing));
  const orbVisual = flowToOrbVisual(flow, voice.isSpeaking);
  const orbLabel = flowToOrbLabel(flow);
  const orbDisabled =
    flow !== "idle" &&
    flow !== "error" &&
    flow !== "done" &&
    flow !== "awaiting_confirmation" &&
    flow !== "showing_briefing" &&
    flow !== "listening_for_command" &&
    !CLARIFY_FLOWS.includes(flow);

  return (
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

      {uiMode === "idle" && setupComplete && (
        <p className="cora-idle-prompt pointer-events-none fixed left-1/2 top-[44%] z-10 w-[min(260px,calc(100vw-3rem))] -translate-x-1/2 text-center">
          Tap the orb
          <span className="mx-2 opacity-30">·</span>
          say what&apos;s on your mind
        </p>
      )}

      {errorMessage && (
        <p className="glass-pill fixed left-1/2 top-[max(4.25rem,env(safe-area-inset-top))] z-20 w-[min(340px,calc(100vw-2rem))] -translate-x-1/2 px-4 py-2 text-center text-[13px] text-red-600/90">
          {errorMessage}
        </p>
      )}

      <StatusPill message={statusMessage} />
      <OrbStatus label={orbLabel} />

      <DemoSuggestions
        visible={
          uiMode === "idle" &&
          setupComplete &&
          !showTextFallback &&
          flow === "idle"
        }
        onSelect={(text) => void processTranscript(text)}
      />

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
          voice.cancelListening();
          const s = useCoraStore.getState();
          s.setFlow("idle");
          s.setOrbStatus(null);
          announce("Cancelled.", false, spoken.cancelled);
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
          const s = useCoraStore.getState();
          s.setOrbHidden(true);
          s.setDockEdge(edge);
          saveOrbHidden(true);
          saveDockEdge(edge);
        }}
      />

      {uiMode === "idle" && (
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
        onTypeInstead={() => useCoraStore.getState().setShowTextFallback(true)}
        showTypeInstead={flow === "idle" && !showTextFallback}
      />
      )}

      <DraftHistory
        open={showDraftHistory}
        refreshKey={draftRefreshKey}
        onClose={() => useCoraStore.getState().setShowDraftHistory(false)}
      />

      <AnimatePresence>
        {showTextFallback &&
          (flow === "idle" || CLARIFY_FLOWS.includes(flow)) && (
          <TextFallback
            onSubmit={(text) => {
              useCoraStore.getState().setShowTextFallback(false);
              if (CLARIFY_FLOWS.includes(useCoraStore.getState().flow)) {
                handleClarifyAnswer(text);
              } else {
                void processTranscript(text);
              }
            }}
            onClose={() => useCoraStore.getState().setShowTextFallback(false)}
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
    </main>
  );
}
