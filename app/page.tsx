"use client";

import { AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionCard } from "@/components/ActionCard";
import { AuthStatusBadge } from "@/components/AuthStatus";
import { ClarifyCard } from "@/components/ClarifyCard";
import { CoraOrb } from "@/components/CoraOrb";
import { DraftHistory } from "@/components/DraftHistory";
import { DemoSuggestions } from "@/components/DemoSuggestions";
import { ProductControls } from "@/components/ProductControls";
import { DockHandle } from "@/components/DockHandle";
import { GlassBackground } from "@/components/GlassBackground";
import { Onboarding } from "@/components/Onboarding";
import { OrbStatus } from "@/components/OrbStatus";
import { StatusPill } from "@/components/StatusPill";
import { TextFallback } from "@/components/TextFallback";
import { useCoraVoice } from "@/hooks/useCoraVoice";
import { connectGmail } from "@/lib/connectGmail";
import { saveInteraction } from "@/lib/memory";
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
import type { CoraFlowState, DraftEmailIntent, OrbVisualState } from "@/lib/types";
import { runFullEmailWorkflow } from "@/services/orchestration/workflow";
import { useCoraStore } from "@/store/coraStore";

function flowToOrbVisual(flow: CoraFlowState, isSpeaking: boolean): OrbVisualState {
  if (isSpeaking) return "speaking";
  switch (flow) {
    case "listening":
      return "listening";
    case "processing_intent":
    case "generating_email":
    case "creating_draft":
      return "thinking";
    case "clarifying":
    case "awaiting_confirmation":
      return "speaking";
    case "done":
      return "done";
    default:
      return "idle";
  }
}

function flowToOrbLabel(flow: CoraFlowState, gmailConnected: boolean): string | null {
  switch (flow) {
    case "listening":
      return "Listening…";
    case "processing_intent":
      return "Thinking…";
    case "generating_email":
      return "Writing draft…";
    case "creating_draft":
      return "Saving draft…";
    case "awaiting_confirmation":
      return "Review draft";
    case "done":
      return "Draft ready";
    case "error":
      return "Try again";
    case "idle":
      return gmailConnected ? null : "Demo mode · tap orb";
    default:
      return null;
  }
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);

  const flow = useCoraStore((s) => s.flow);
  const actionCard = useCoraStore((s) => s.actionCard);
  const pendingIntent = useCoraStore((s) => s.pendingIntent);
  const clarifyQuestion = useCoraStore((s) => s.clarifyQuestion);
  const statusMessage = useCoraStore((s) => s.statusMessage);
  const errorMessage = useCoraStore((s) => s.errorMessage);
  const showTextFallback = useCoraStore((s) => s.showTextFallback);
  const draftLoading = useCoraStore((s) => s.draftLoading);
  const orbHidden = useCoraStore((s) => s.orbHidden);
  const dockEdge = useCoraStore((s) => s.dockEdge);
  const orbPosition = useCoraStore((s) => s.orbPosition);
  const voiceEnabled = useCoraStore((s) => s.voiceEnabled);
  const gmailConnected = useCoraStore((s) => s.gmailConnected);
  const gmailConfigured = useCoraStore((s) => s.gmailConfigured);
  const gmailEmail = useCoraStore((s) => s.gmailEmail);
  const authStatus = useCoraStore((s) => s.authStatus);
  const authMessage = useCoraStore((s) => s.authMessage);
  const showDraftHistory = useCoraStore((s) => s.showDraftHistory);
  const draftRefreshKey = useCoraStore((s) => s.draftRefreshKey);
  const soundsEnabled = useCoraStore((s) => s.soundsEnabled);

  const flowRef = useRef(flow);
  const doneTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listenSilenceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  flowRef.current = flow;

  const refreshAuth = useCallback(async () => {
    try {
      const [authRes, contactsRes] = await Promise.all([
        fetch("/api/auth/status"),
        fetch("/api/contacts"),
      ]);
      const auth = await authRes.json();
      const contactsData = await contactsRes.json();
      const s = useCoraStore.getState();
      s.setGmailAuth(auth.connected, auth.email, auth.configured);
      s.setGmailContacts(contactsData.contacts ?? []);
      s.setAuthStatus(
        auth.connected
          ? "connected"
          : auth.configured
            ? "disconnected"
            : "unconfigured",
        auth.message
      );
    } catch {
      useCoraStore.getState().setAuthStatus("failed", "Could not check Gmail status");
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

  const announce = useCallback((msg: string, doSpeak = true) => {
    const s = useCoraStore.getState();
    s.setStatusMessage(msg);
    setTimeout(() => useCoraStore.getState().setStatusMessage(null), 2600);
    if (doSpeak && s.voiceEnabled) voiceRef.current?.speak(msg);
  }, []);

  const processTranscript = useCallback(
    async (transcript: string, priorIntent?: DraftEmailIntent) => {
      const s = useCoraStore.getState();
      s.setFlow("processing_intent");
      s.setOrbStatus("Thinking…");
      if (s.soundsEnabled) playListenEnd();
      announce("Got it.");

      try {
        const result = await runFullEmailWorkflow({
          transcript,
          priorIntent,
          gmailContacts: s.gmailContacts,
          onPhase: (phase) => {
            if (phase === "generate") {
              useCoraStore.getState().setFlow("generating_email");
              useCoraStore.getState().setOrbStatus("Writing draft…");
            }
          },
        });

        if (result.type === "error") {
          s.setFlow("error");
          s.setErrorMessage(result.message);
          s.setOrbStatus(null);
          announce(result.message, true);
          setTimeout(() => s.resetWorkflow(), 4000);
          return;
        }

        if (result.type === "clarify") {
          s.setPendingIntent(result.intent);
          s.setClarifyQuestion(result.question);
          s.setFlow("clarifying");
          s.setOrbStatus(null);
          announce("I need one more detail.", true);
          return;
        }

        if (result.type === "action_card") {
          s.setActionCard(result.card);
          s.setPendingIntent(result.intent);
          s.setFlow("awaiting_confirmation");
          const first = result.card.recipientName.split(" ")[0];
          announce(
            result.intent.isFollowUp
              ? `Here's your follow-up for ${first}.`
              : `I found ${first}. Here's the draft.`,
            true
          );
        }
      } catch (e) {
        s.setFlow("error");
        const msg = e instanceof Error ? e.message : "Something went wrong.";
        s.setErrorMessage(msg);
        announce(msg, true);
        setTimeout(() => s.resetWorkflow(), 3500);
      }
    },
    [announce]
  );

  const processTranscriptRef = useRef(processTranscript);
  processTranscriptRef.current = processTranscript;

  const voice = useCoraVoice({
    voiceEnabled,
    onTranscript: (text) => void processTranscriptRef.current(text),
    listenTimeoutMs: 14000,
  });
  voiceRef.current = voice;

  useEffect(() => {
    if (flow !== "listening") return;
    if (!voice.isListening && voice.stt.transcript) {
      void processTranscriptRef.current(voice.stt.transcript);
      return;
    }
    if (!voice.isListening && !voice.stt.transcript && voice.stt.error) {
      const s = useCoraStore.getState();
      s.setShowTextFallback(true);
      s.setFlow("idle");
      s.setOrbStatus(null);
      s.setErrorMessage(
        voice.stt.error === "not-allowed"
          ? "Microphone access denied. Type your command instead."
          : "Voice unavailable. Type your command instead."
      );
    }
  }, [flow, voice.isListening, voice.stt.transcript, voice.stt.error]);

  const startListening = useCallback(() => {
    const s = useCoraStore.getState();
    if (s.flow !== "idle" && s.flow !== "error") return;

    s.setErrorMessage(null);
    s.setFlow("listening");
    s.setOrbStatus("Listening…");
    if (s.soundsEnabled) playListenStart();
    announce("I'm listening.", false);

    const result = voice.startListening();
    if (!result.ok) {
      s.setShowTextFallback(true);
      s.setFlow("idle");
      s.setOrbStatus(null);
      s.setErrorMessage("Voice unavailable in this browser. Type your command.");
    } else {
      if (listenSilenceRef.current) clearTimeout(listenSilenceRef.current);
      listenSilenceRef.current = setTimeout(() => {
        if (useCoraStore.getState().flow === "listening" && !voice.stt.transcript) {
          voice.cancelListening();
          const st = useCoraStore.getState();
          st.setFlow("idle");
          st.setOrbStatus(null);
          announce("I didn't catch that. Try again or type instead.", false);
        }
      }, 12000);
    }
  }, [voice, announce]);

  const handleDisconnectGmail = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    const s = useCoraStore.getState();
    s.setGmailAuth(false, null, s.gmailConfigured);
    s.setGmailContacts([]);
    s.setAuthStatus("disconnected", "Signed out of Gmail.");
    announce("Signed out.", false);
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

  const handleCreateDraft = async (edited: { subject: string; body: string }) => {
    const s = useCoraStore.getState();
    const card = s.actionCard;
    if (!card) return;

    s.setDraftLoading(true);
    s.setFlow("creating_draft");
    s.setOrbStatus("Saving…");

    try {
      const res = await fetch("/api/create-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: card.recipientEmail,
          subject: edited.subject,
          body: edited.body,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? "Draft failed");
      }
      const result = await res.json();

      if (result.requiresAuth) {
        s.setGmailAuth(false, null, s.gmailConfigured);
        s.setAuthStatus("disconnected", result.message);
        s.setErrorMessage(result.message);
        announce("Reconnect Gmail to save drafts.", true);
        return;
      }

      saveMockDraft({
        id: createMockDraftId(),
        recipientName: card.recipientName,
        recipientEmail: card.recipientEmail,
        subject: edited.subject,
        body: edited.body,
        tone: card.tone,
        createdAt: new Date().toISOString(),
        gmailDraftId: result.draftId,
      });

      saveInteraction({
        action: s.pendingIntent?.action ?? "draft_email",
        recipientName: card.recipientName,
        recipientEmail: card.recipientEmail,
        tone: card.tone,
        messageSummary: s.pendingIntent?.messageSummary ?? "",
        subject: edited.subject,
      });

      s.bumpDraftRefresh();

      s.setActionCard(null);
      s.setFlow("done");
      s.setOrbStatus("Draft ready");
      if (s.soundsEnabled) playSuccess();

      announce(
        result.source === "gmail" ? "Draft ready in Gmail." : "Draft ready.",
        true
      );

      if (doneTimeoutRef.current) clearTimeout(doneTimeoutRef.current);
      doneTimeoutRef.current = setTimeout(() => {
        s.resetWorkflow();
        s.setOrbStatus(null);
        voice.stt.setTranscript("");
      }, 2200);
    } catch {
      s.setFlow("error");
      s.setErrorMessage("Couldn't save the draft.");
      announce("Couldn't save the draft.", true);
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

  const orbVisual = flowToOrbVisual(flow, voice.isSpeaking);
  const orbLabel = flowToOrbLabel(flow, gmailConnected);
  const orbDisabled =
    flow !== "idle" &&
    flow !== "error" &&
    flow !== "done" &&
    flow !== "awaiting_confirmation" &&
    flow !== "listening";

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

      <header className="relative z-10 flex flex-col items-center px-6 pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="mb-3 flex items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cora-blue)]">
            Cora
          </p>
          {!gmailConnected && (
            <span className="glass-pill rounded-full px-2 py-0.5 text-[10px] font-medium text-[var(--cora-text-muted)]">
              Demo
            </span>
          )}
        </div>
        <h2 className="max-w-sm text-center text-xl font-semibold tracking-tight text-[var(--cora-text)]">
          A better Siri for real work.
        </h2>
        <p className="mt-2 max-w-xs text-center text-sm leading-relaxed text-[var(--cora-text-muted)]">
          Tap the orb. Say what you need. Cora drafts it — you review and send.
        </p>

        <div className="mt-4">
          <AuthStatusBadge
            status={authStatus}
            email={gmailEmail}
            message={authMessage}
            onConnect={() => void handleConnectGmail()}
            onDisconnect={() => void handleDisconnectGmail()}
          />
        </div>

        {errorMessage && (
          <p className="mt-3 max-w-sm text-center text-sm text-red-500/85">{errorMessage}</p>
        )}
      </header>

      <StatusPill message={statusMessage} />
      <OrbStatus label={orbLabel} />

      <DemoSuggestions
        visible={flow === "idle" && setupComplete && !showTextFallback && !actionCard}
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
          startListening();
        }}
        onCancelListen={() => {
          voice.cancelListening();
          const s = useCoraStore.getState();
          s.setFlow("idle");
          s.setOrbStatus(null);
          announce("Cancelled.", false);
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

      <DraftHistory
        open={showDraftHistory}
        refreshKey={draftRefreshKey}
        onClose={() => useCoraStore.getState().setShowDraftHistory(false)}
      />

      <AnimatePresence>
        {showTextFallback && flow === "idle" && (
          <TextFallback
            onSubmit={(text) => {
              useCoraStore.getState().setShowTextFallback(false);
              void processTranscript(text);
            }}
            onClose={() => useCoraStore.getState().setShowTextFallback(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flow === "clarifying" && clarifyQuestion && (
          <ClarifyCard
            question={clarifyQuestion}
            onSubmit={(answer) => {
              useCoraStore.getState().setClarifyQuestion(null);
              if (pendingIntent) {
                void processTranscript(answer, {
                  ...pendingIntent,
                  messageSummary: answer,
                  needsClarification: false,
                  clarifyingQuestion: null,
                });
              }
            }}
            onCancel={() => {
              voice.cancelListening();
              useCoraStore.getState().resetWorkflow();
            }}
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
