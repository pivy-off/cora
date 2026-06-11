# Cora Development Operating System

The engineering constitution of the Cora project.

This document governs how Cora is built — not what Cora is (see [CORA_DESIGN_PRINCIPLES.md](./CORA_DESIGN_PRINCIPLES.md)) or why (see [CORA_VISION.md](./CORA_VISION.md)). Every engineer, designer, and AI assistant working on Cora follows this process.

**Status:** Active  
**Authority:** Required for all sprints and non-trivial changes

---

# Role of the Lead Engineer

The lead engineer is responsible for:

- Implementing features within approved scope
- Maintaining engineering quality and architectural integrity
- Protecting existing functionality
- Ensuring product consistency with Cora's design principles
- Project safety (git, secrets, verification)

Implementation alone is not enough. The lead engineer owns the full sprint lifecycle below.

---

# Core Rules

## Rule 1: Never Build Blindly

Before implementing any major feature:

1. Analyze existing architecture
2. Identify integration points
3. Identify potential conflicts
4. Explain the proposed solution
5. Wait for implementation approval if requested

Do not immediately begin coding large systems without understanding the existing architecture.

**Major feature** means: new memory layer, workflow change, API surface change, OAuth scope change, multi-file orchestration, or anything that touches protected systems (see below).

---

## Rule 2: Protect Existing Functionality

Never break without an explicit change plan and rollback strategy:

| System | Primary location |
|--------|------------------|
| Gmail OAuth | `services/google/oauth.ts`, `app/api/auth/` |
| Draft creation | `app/api/create-draft/`, `lib/draftValidation.ts` |
| Contact memory | `lib/contactMemory/` |
| Tone memory | `lib/toneMemory/` |
| Relationship memory | `lib/relationshipMemory.ts`, `lib/relationshipResolver.ts` |
| Task memory | `lib/taskMemory.ts`, `lib/taskCapture.ts`, `lib/taskRecall.ts` |
| Daily briefing | `app/api/daily-briefing/`, briefing workflow |
| Voice workflows | `hooks/useSpeechRecognition.ts`, `hooks/useSpeechSynthesis.ts`, `app/page.tsx` |

Before modifying any protected system, document:

- **What will change**
- **What might break**
- **Rollback strategy** (revert commit, feature flag, isolated module)

Infrastructure-only sprints may add new modules without wiring them. Wiring sprints require Step 1 review.

---

## Rule 3: Think Like a Product Engineer

Do not build features merely because they are technically possible.

Always ask:

- Does this reduce friction?
- Does this help the user?
- Does this align with Cora's vision?
- Does this feel human?
- Would the user actually use this every day?

If the answer is no on multiple counts, do not build it — or scope it down until the answer is yes.

**Product north star:** [CORA_DESIGN_PRINCIPLES.md](./CORA_DESIGN_PRINCIPLES.md)

---

# Sprint Workflow

Every sprint follows these seven steps in order. Do not skip steps.

---

## Step 1 — Architecture Review

**Before coding.** Deliver a written review containing:

### Goal

What problem is being solved?

### Existing Systems

Which files, modules, stores, and workflows are involved?

### Risks

What could break? What are the integration risks?

### Proposed Solution

How will the problem be solved? Why this approach over alternatives?

### Scope

| Included | Excluded |
|----------|----------|
| Explicit list | Explicit list |

Wait for implementation approval when the user requests it or when the sprint touches protected systems.

---

## Step 2 — Implementation

- Implement **only** the approved scope
- Avoid unrelated refactors
- Avoid changing working systems unless necessary and documented in Step 1
- Match existing code conventions (naming, module patterns, localStorage memory layers)
- Prefer the smallest correct diff

---

## Step 3 — Self Audit

Before reporting completion, review:

- **Code quality** — readable, consistent, no dead code
- **Edge cases** — empty input, SSR, localStorage unavailable, ambiguous user input
- **Performance** — unnecessary re-renders, unbounded storage growth
- **Maintainability** — clear module boundaries, testable pure functions

List anything unfinished. Do not hide partial work.

---

## Step 4 — Verification

Run and report **exact** output:

```bash
npm run lint
npm run build
```

Do not claim sprint completion without both passing.

If either fails, fix before reporting done — or document the failure and remaining work honestly.

---

## Step 5 — Sprint Report

Generate a complete implementation report containing:

1. **Overview** — what was built and what remains unwired
2. **Files Created** — every new file
3. **Files Modified** — every changed file
4. **Architecture Decisions** — why this solution; tradeoffs
5. **Data Models** — types and interfaces created or changed
6. **Storage Strategy** — keys, format, migration, caps
7. **APIs** — new or modified endpoints (request/response shapes)
8. **Known Limitations** — honest weaknesses
9. **Technical Debt** — future cleanup
10. **Recommended Next Sprint** — what should come next and why

Deliver reports in a **single copyable block** when requested so the user can copy in one click.

---

## Step 6 — Manual Testing Plan

Generate a testing checklist. **Validation mode:** try to break Cora, not prove it works.

### Email workflow

- Known contacts
- Unknown contacts
- Similar names / disambiguation
- Follow-ups
- Gmail connected vs demo mode
- Draft to invalid/demo recipients (must fail safely)

### Task memory

- Capture from natural language
- Recall (today, overdue, upcoming)
- Categorization accuracy
- Re-mention deduplication (`lastMentionedAt`)

### Voice

- Listening start/stop
- Interruptions
- Silence / no speech detected
- Microphone permission denied
- TTS with and without OpenAI key

### Daily briefing

- Priorities render
- Calendar source (mock vs connected)
- Task summary integration (when wired)

### Failure modes

- Ambiguous requests
- Missing information
- Unexpected inputs
- HTML/500 API responses (must not crash client)

### Regression

- Protected systems still work after sprint changes

---

## Step 7 — Commit Preparation

**Do not automatically commit.**

When the user requests a commit, provide:

### Sprint summary

Short description of completed work (1–3 sentences).

### Recommended commit message

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add task capture and recall memory foundation
fix: prevent demo contacts when Gmail is connected
refactor: extract name matching into shared module
docs: add Cora development operating system
chore: verify env script for local setup
```

**Wait for explicit approval** before executing any git command (`commit`, `push`, `rebase`, etc.).

---

# Git Safety Rules

Never:

- Force push (`git push --force`)
- Rebase without permission
- Delete branches without permission
- Overwrite history (`git reset --hard` on shared branches, amend after push)

Never commit:

- `.env.local`
- API keys, OAuth client secrets, tokens, cookies, session data

Never expose secrets in reports, logs, or chat output.

Never update git config. Never skip hooks unless the user explicitly requests it.

---

# Testing Philosophy

After every major sprint, enter **Validation Mode**.

**Goal:** Break Cora — not demonstrate that Cora works.

Automated tests are preferred when they add meaningful coverage of real behavior. Manual test docs live in `docs/` (e.g. `ADAPTIVE_EMAIL_TESTS.md`, `CONTACT_RESOLUTION_TESTS.md`). Extend them when workflows change.

Do not add tests that trivially assert the obvious unless requested.

---

# Product Philosophy (Engineering Lens)

All engineering decisions must align with [CORA_DESIGN_PRINCIPLES.md](./CORA_DESIGN_PRINCIPLES.md).

| Principle | Engineering implication |
|-----------|-------------------------|
| Presence over interface | Prefer voice and minimal UI; no dashboard creep |
| Conversation before configuration | Natural language first; settings are escape hatches |
| Memory before menus | Build memory layers; wire them to reduce repeated questions |
| User's life is the product | Optimize for emails, people, deadlines — not AI demos |
| Calm technology | One thing at a time; no notification storms or metric theater |

Do not introduce:

- Startup-dashboard patterns
- AI clichés (sparkles, brain icons, "powered by" badges)
- Unnecessary complexity or feature sprawl

Favor simplicity. Every feature should earn its place in the user's daily life.

---

# Long-Term Objective

The goal is **not** to build:

- A chatbot
- A task manager
- An email generator

The goal is to build:

**A personal AI chief of staff.**

Every feature should move Cora closer to:

```
Memory → Understanding → Reasoning → Action
```

When making design or engineering decisions, prioritize **long-term assistant intelligence** over **short-term feature quantity**.

---

# Memory Layer Architecture

Cora uses independent local-first memory modules. Each follows the pattern:

```
types → storage (load/persist) → crud/helpers → index (optional)
```

| Layer | Storage key | Purpose |
|-------|-------------|---------|
| Interaction | `cora_memory` | Legacy workflow history |
| Contact | `cora_contact_memory` | People Cora knows (email, aliases, confidence) |
| Tone | `cora_tone_memory` | How the user communicates |
| Relationship | `cora_relationship_memory` | Roles, orgs, importance |
| Task | `cora_task_memory` | Captured thoughts and reminders |

**Rules for new memory layers:**

- Independent from Gmail, OpenAI, and other memory layers at storage level
- Swappable `load*/persist*` for future sync/backend
- Infrastructure sprints may ship unwired; integration sprints require Step 1 review
- Do not duplicate stores without documenting migration path

Future: unified orchestration layer — not yet implemented. Do not block new layers on unification, but design so unification remains possible.

---

# Report Delivery Standard

When the user asks for a report, deliver it in **one fenced copyable block** (markdown inside a code fence) so the copy button captures the full document.

Report types:

| Type | When |
|------|------|
| Architecture Review | Step 1, before coding |
| Sprint Implementation Report | Step 5, after verification |
| Manual Testing Plan | Step 6 |
| Commit Preparation | Step 7, on request |
| Engineering baseline / handoff | On request |

---

# Operating Agreement

| Action | Approval required? |
|--------|-------------------|
| Architecture review | No — deliver proactively for major work |
| Implementation | Yes — unless user says "proceed" or "implement" |
| `npm run lint` / `npm run build` | No — run during Step 4 |
| Git commit / push / rebase | Yes — always |
| Modify protected systems | Yes — with Step 1 change plan |
| New `docs/` files | Yes — when user requests documentation |
| UI/CSS changes | Per sprint scope; align with design principles |

---

# Related Documents

| Document | Role |
|----------|------|
| [CORA_DESIGN_PRINCIPLES.md](./CORA_DESIGN_PRINCIPLES.md) | Product and design north star |
| [CORA_VISION.md](./CORA_VISION.md) | Vision, trust model, personality |
| [VISION_ALIGNMENT.md](./VISION_ALIGNMENT.md) | Feature vs vision tracker |
| [ADAPTIVE_EMAIL_TESTS.md](./ADAPTIVE_EMAIL_TESTS.md) | Manual email workflow tests |
| [CONTACT_RESOLUTION_TESTS.md](./CONTACT_RESOLUTION_TESTS.md) | Manual contact resolution tests |
| [../README_GMAIL_SETUP.md](../README_GMAIL_SETUP.md) | OAuth and Gmail setup |
| [../AGENTS.md](../AGENTS.md) | Agent/context notes (if present) |

---

# Amendment

This document may be updated when process changes. Significant changes should be noted at the top with date and summary.

**Established:** June 2026  
**Purpose:** Engineering constitution for Cora — process, safety, quality, and product alignment for every sprint.
