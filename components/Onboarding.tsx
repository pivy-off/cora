"use client";

import { motion } from "framer-motion";
import { MODE_EXAMPLE_UTTERANCES } from "@/lib/coraModes";

const EXAMPLE_COMMANDS = [
  "Email Rachel the poster.",
  "Schedule lunch tomorrow.",
  "What changed today?",
  "Summarize my inbox.",
];

const GOOGLE_UNLOCKS = ["Gmail", "Calendar", "Contacts", "Daily briefings"];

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
      <div className="absolute inset-0 bg-white/25 backdrop-blur-2xl" aria-hidden />

      <motion.div
        className="glass-card relative max-h-[94dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] p-7 sm:p-9"
        initial={{ scale: 0.96, y: 18, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 26, stiffness: 280 }}
      >
        {/* Living orb mark */}
        <motion.div
          className="mx-auto mb-6 flex h-[72px] w-[72px] items-center justify-center rounded-full"
          style={{
            background:
              "linear-gradient(145deg, rgba(255,255,255,0.92), rgba(232,196,184,0.5), rgba(184,180,232,0.55))",
            boxShadow: "var(--cora-shadow-orb), var(--cora-glow)",
          }}
          animate={{ scale: [1, 1.035, 1] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <motion.span
            className="h-3 w-3 rounded-full bg-white shadow-inner"
            animate={{ opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>

        <h1 className="cora-hero-title text-center">Cora</h1>
        <p className="cora-hero-subtitle mt-2 text-center">
          Your voice-first AI chief of staff.
        </p>
        <p className="mx-auto mt-2.5 max-w-[340px] text-center text-[13.5px] leading-relaxed text-[var(--cora-text-muted)]">
          Turn natural conversation into real work across Gmail, Calendar,
          tasks, and memory.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2">
          {EXAMPLE_COMMANDS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={onTryDemo}
              className="cora-command-chip glass-sheet rounded-2xl px-3.5 py-2.5 text-left text-[12.5px] leading-snug text-[var(--cora-text)]"
            >
              &ldquo;{ex}&rdquo;
            </button>
          ))}
        </div>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={onTryDemo}
            className="glass-button-primary w-full rounded-2xl py-3.5 text-[15px] font-semibold transition active:scale-[0.98]"
          >
            Try Demo
          </button>

          {gmailConfigured ? (
            <div className="glass-sheet rounded-2xl p-4">
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {GOOGLE_UNLOCKS.map((item) => (
                  <div key={item} className="cora-value-row">
                    <span className="cora-value-check" aria-hidden>
                      <svg
                        viewBox="0 0 12 12"
                        className="h-2.5 w-2.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                      >
                        <path
                          d="M2.5 6.5l2.5 2.5 4.5-5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    {item}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onConnectGmail}
                className="glass-button-secondary mt-3.5 w-full rounded-xl py-3 text-sm font-medium transition active:scale-[0.98]"
              >
                Connect Google
              </button>
            </div>
          ) : (
            <div className="glass-sheet rounded-2xl px-4 py-3 text-center">
              <p className="text-[13px] font-medium text-[var(--cora-text)]">
                Google integration is currently in beta.
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--cora-text-muted)]">
                Try the full experience in demo mode — no account needed.
              </p>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export const DEMO_SUGGESTION = DEMO_COMMAND;
