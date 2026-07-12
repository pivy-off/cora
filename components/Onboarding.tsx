"use client";

import { motion } from "framer-motion";
import { MODE_EXAMPLE_UTTERANCES } from "@/lib/coraModes";

const EXAMPLE_COMMANDS = [
  "Draft an email to Rachel about the poster.",
  "What does my afternoon look like?",
  "Remind me to submit my application tonight.",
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

        <h1 className="text-center text-[32px] font-semibold tracking-tight text-[var(--cora-text)]">
          Cora
        </h1>
        <p className="mt-2 text-center text-[16px] font-medium leading-relaxed text-[var(--cora-text)]">
          Your voice-first AI chief of staff.
        </p>
        <p className="mt-2 text-center text-sm leading-relaxed text-[var(--cora-text-muted)]">
          Turn natural conversation into real actions across email, calendar,
          tasks, and memory.
        </p>

        <ul className="mt-7 space-y-2.5">
          {EXAMPLE_COMMANDS.map((ex) => (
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
            Try Demo
          </button>
          {gmailConfigured ? (
            <button
              type="button"
              onClick={onConnectGmail}
              className="glass-button-secondary w-full rounded-2xl py-3.5 text-sm font-medium transition active:scale-[0.98]"
            >
              Connect Google
            </button>
          ) : (
            <p className="text-center text-[11px] leading-relaxed text-[var(--cora-text-muted)]">
              Connect Google to save real drafts once OAuth is configured on the
              server.
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export const DEMO_SUGGESTION = DEMO_COMMAND;
