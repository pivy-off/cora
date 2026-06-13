"use client";

import { motion } from "framer-motion";
import { CORA_MODES, MODE_EXAMPLE_UTTERANCES } from "@/lib/coraModes";

const ONBOARDING_EXAMPLES = [
  MODE_EXAMPLE_UTTERANCES.talk,
  MODE_EXAMPLE_UTTERANCES.remember,
  MODE_EXAMPLE_UTTERANCES.plan,
  MODE_EXAMPLE_UTTERANCES.act,
];

const DEMO_COMMAND = MODE_EXAMPLE_UTTERANCES.act;

type OnboardingProps = {
  onTryDemo: () => void;
  onConnectGmail: () => void;
  gmailConfigured: boolean;
};

export function Onboarding({
  onTryDemo,
  onConnectGmail,
  gmailConfigured,
}: OnboardingProps) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-white/30 backdrop-blur-xl" aria-hidden />

      <motion.div
        className="glass-panel relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[28px] p-8 sm:p-10"
        initial={{ scale: 0.96, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 24, stiffness: 280 }}
      >
        <motion.div
          className="mx-auto mb-6 flex h-[68px] w-[68px] items-center justify-center rounded-full"
          style={{
            background:
              "linear-gradient(145deg, rgba(255,255,255,0.9), rgba(232,196,184,0.45), rgba(184,180,232,0.5))",
            boxShadow: "var(--cora-shadow-orb), var(--cora-glow)",
          }}
          animate={{ scale: [1, 1.02, 1] }}
          transition={{ duration: 4, repeat: Infinity }}
        >
          <span className="h-3.5 w-3.5 rounded-full bg-white/95 shadow-inner" />
        </motion.div>

        <p className="text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--cora-blue)]">
          Cora
        </p>
        <h1 className="mt-2 text-center text-[28px] font-semibold tracking-tight text-[var(--cora-text)]">
          Meet Cora.
        </h1>
        <p className="mt-2 text-center text-[15px] leading-relaxed text-[var(--cora-text-muted)]">
          Your personal chief of staff — a life operating system that makes
          every day easier.
        </p>
        <p className="mt-3 text-center text-sm leading-relaxed text-[var(--cora-text-muted)]">
          Talk through what&apos;s on your mind, remember what matters, plan your
          day, take action when you&apos;re ready — and review what needs
          attention. You always stay in control.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {CORA_MODES.map((mode) => (
            <span
              key={mode.id}
              className="glass-pill rounded-full px-3 py-1 text-[11px] text-[var(--cora-text-muted)]"
            >
              <span className="font-medium text-[var(--cora-text)]">{mode.label}</span>
              <span className="mx-1 opacity-40">·</span>
              {mode.hint}
            </span>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-[var(--cora-text-muted)]">
          Not just answers —{" "}
          <span className="font-medium text-[var(--cora-text)]">
            real help across your life.
          </span>
        </p>

        <ul className="mt-6 space-y-2.5">
          {ONBOARDING_EXAMPLES.map((ex) => (
            <li
              key={ex}
              className="glass-pill rounded-2xl px-4 py-3 text-sm leading-snug text-[var(--cora-text)]"
            >
              &ldquo;{ex}&rdquo;
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={onTryDemo}
            className="glass-button-primary w-full rounded-2xl py-3.5 text-sm font-semibold transition active:scale-[0.98]"
          >
            Get started
          </button>
          {gmailConfigured ? (
            <button
              type="button"
              onClick={onConnectGmail}
              className="glass-button-secondary w-full rounded-2xl py-3.5 text-sm font-medium transition active:scale-[0.98]"
            >
              Connect Gmail
            </button>
          ) : (
            <p className="text-center text-[11px] leading-relaxed text-[var(--cora-text-muted)]">
              Optional: connect Gmail to save email drafts from Act mode once
              OAuth is configured on the server.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onTryDemo}
          className="mt-4 w-full text-center text-xs text-[var(--cora-blue)] underline-offset-2 hover:underline"
        >
          Try: &ldquo;{DEMO_COMMAND.slice(0, 52)}…&rdquo;
        </button>
      </motion.div>
    </motion.div>
  );
}

export const DEMO_SUGGESTION = DEMO_COMMAND;
