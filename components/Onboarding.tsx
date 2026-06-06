"use client";

import { motion } from "framer-motion";

const EXAMPLES = [
  "Email my professor and make it professional.",
  "Follow up with Kadija about the Amazon referral.",
  "Email Sabrina again about the onboarding form.",
  "Tell Nicole the meeting time works for me.",
];

const DEMO_COMMAND =
  "Email Sabrina Moser and tell her I completed the onboarding form. Make it professional.";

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
              "linear-gradient(145deg, rgba(255,255,255,0.9), rgba(158,197,232,0.6), rgba(184,180,232,0.5))",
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
          Your voice-first AI assistant for getting things done.
        </p>
        <p className="mt-3 text-center text-sm leading-relaxed text-[var(--cora-text-muted)]">
          Draft emails from voice, remember who you write to, and follow up with
          context — you always review before anything is saved.
        </p>

        <p className="mt-6 text-center text-xs text-[var(--cora-text-muted)]">
          Siri can answer questions.{" "}
          <span className="font-medium text-[var(--cora-text)]">
            Cora completes workflows.
          </span>
        </p>

        <ul className="mt-6 space-y-2.5">
          {EXAMPLES.map((ex) => (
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
            Try Demo Mode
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
              Connect Gmail to create real drafts in your account once OAuth is
              configured on the server.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onTryDemo}
          className="mt-4 w-full text-center text-xs text-[var(--cora-blue)] underline-offset-2 hover:underline"
        >
          Try: &ldquo;{DEMO_COMMAND.slice(0, 48)}…&rdquo;
        </button>
      </motion.div>
    </motion.div>
  );
}

export const DEMO_SUGGESTION = DEMO_COMMAND;
