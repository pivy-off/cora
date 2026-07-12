# Cora — Technical Overview

**Generated:** May 2026 · v0.1.0  
**Workspace:** `/Users/pivy/Desktop/Cora`

> Open this file → **Select All (Cmd+A)** → **Copy (Cmd+C)**

---

## Architecture

Cora is a **Next.js 15 App Router** single-page app with a **fat client orchestrator** (`app/page.tsx`, ~1,300 lines) and **thin API routes** for AI + Google services.

```
User voice/text
  → useCoraVoice (STT/TTS)
  → routeTranscript (page.tsx)
  → classifyTopLevelIntent (AI + regex)
  → classifyEmailIntent (for email sub-routing)
  → runCoraWorkflow (services/orchestration/workflow.ts)
  → API routes (OpenAI, Gmail, Calendar)
  → Zustand store (flow + voice session state)
  → UI cards / spoken response
```

**State:** Zustand (`store/coraStore.ts`, ~295 lines)  
**Orchestration:** `services/orchestration/`  
**Domain logic:** `lib/` (65 TS files)  
**Google integrations:** `services/gmail/`, `services/google/`, `services/calendar/`  
**AI:** `services/ai/` + server-side fetch to OpenAI from API routes  

There is **1 user-facing page** — everything runs on `/`.

---

## Scale (counts)

| Layer | Count |
|-------|------:|
| **API routes** | **14** |
| **React components** | **21** |
| **Pages** | **1** (`app/page.tsx`) + `layout.tsx`, `error.tsx` |
| **Custom hooks** | **4** |
| **Service modules** | **20** |
| **Lib modules** | **65** |
| **Total TS/TSX source files** | **~128** |
| **Automated tests** | **14** (2 test files) |
| **Strategy/docs** | ~15 markdown docs (separate from runtime) |

### 14 API routes

| Route | Purpose |
|-------|---------|
| `/api/auth/google` | Start OAuth |
| `/api/auth/google/callback` | OAuth callback |
| `/api/auth/logout` | Sign out |
| `/api/auth/status` | Connection status |
| `/api/classify-intent` | Top-level intent (OpenAI) |
| `/api/intent` | Email draft sub-intent extraction |
| `/api/generate-email` | Email body generation |
| `/api/create-draft` | Gmail draft creation |
| `/api/email-insight` | Read/summarize inbox (no draft) |
| `/api/contacts` | Recent Gmail contacts |
| `/api/daily-briefing` | Day overview |
| `/api/calendar/events` | Calendar events |
| `/api/advise` | Thinking partner (memory-aware) |
| `/api/tts` | OpenAI TTS (optional) |

---

## Packages

**Runtime dependencies (7):**

- `next` 15 — framework
- `react` / `react-dom` 19 — UI
- `zustand` — global state
- `framer-motion` — orb/animations
- `googleapis` — Gmail + Calendar
- `jose` — encrypted session cookies

**Dev:** TypeScript, Tailwind v4, ESLint, Vitest

**Notable absences:** No vector DB, no Prisma, no Redis, no dedicated STT/TTS SDK — voice uses **browser Web Speech API** + optional OpenAI TTS.

---

## Engineering deep dives

### How voice works

Three layers:

1. **`useSpeechRecognition`** — Browser `SpeechRecognition` API  
   - `continuous: false`, interim results on  
   - Emits final transcript on `onend`

2. **`useSpeechSynthesis`** — Dual TTS  
   - **Browser TTS** (default) — picks best voice via `coraVoiceProfile`  
   - **OpenAI TTS** (`/api/tts`, voice `nova`) — with blob cache (24 entries)  
   - All spoken copy sanitized through `forSpeech()` in `lib/spokenCopy.ts`

3. **`useCoraVoice`** — Orchestrator  
   - `speak()` stops mic, runs TTS, calls `onEnd` → auto-resumes listening  
   - Session state machine: `idle → greeting → listening → understanding → thinking → speaking → ready`

**Turn-taking:** After Cora speaks, `beginListening()` restarts STT automatically (no Continue button). Silence timeout → "I missed that" + retry.

**Hard part:** Browser STT is flaky — requires explicit restart each turn, race conditions with TTS, and `listeningLockedRef` to prevent double-starts.

---

### How memory works

Two separate memory systems:

**1. Chief-of-staff memory (`lib/memory/`)** — long-term user facts

- **8 categories:** identity, goals, active_projects, constraints, preferences, relationships, recent_events, decision_patterns
- **Storage:** localStorage (adapter pattern, in-memory for tests)
- **Retrieval:** weighted ranking — semantic 45% + importance 25% + recency 15% + category 15%
- **Writer:** dedup, supersede, consent-based writes
- **Used by:** `/api/advise`, `thinkingPartner.ts`, MemoryDebugPanel (dev)

**2. Interaction memory (`lib/interactionMemory.ts`)** — workflow history

- Past emails, tone preferences per recipient
- Feeds email generation context

**Also:** contact memory, tone memory, task memory (localStorage), relationship memory — each separate module.

**Hard part:** Keeping memory layers distinct without conflating "remember Rachel is my supervisor" (teaching) vs "remember to email Rachel" (task capture).

---

### How Gmail OAuth works

1. User clicks Connect → `GET /api/auth/google` → redirects to Google consent
2. Scopes: `gmail.compose`, `gmail.readonly`, `userinfo.email`, calendar, contacts.readonly
3. Callback → `handleOAuthCallback()` exchanges code for tokens
4. Session stored as **encrypted JWT cookie** (`jose`, 30-day expiry) via `services/google/session.ts`
5. `getAuthenticatedClient()` refreshes access token when near expiry
6. Gmail ops use `googleapis` with that client

**Demo mode:** If OAuth not configured, drafts save locally (`lib/mockDrafts.ts`) and email read uses demo inbox data.

OAuth itself is solid. **Contact resolution** (matching "Rachel" → right person) is the harder problem downstream.

---

### How intent extraction works

**Two-stage router:**

**Stage 1 — Top-level** (`classifyTopLevelIntent`)  
Hybrid AI (GPT-4o-mini, confidence ≥ 0.75) + regex fallback:

```
memory_teaching → thinking_partner → task_capture → daily_briefing
  → calendar → conversation → email → unknown
```

**Stage 2 — Email sub-intent** (`classifyEmailIntent`) — only when top-level = `email`:

| Sub-intent | Behavior |
|------------|----------|
| `email_read` | Gmail search → summarize → recommend (no draft) |
| `email_summarize` | Summarize active/read email |
| `email_reply` | Draft reply flow |
| `email_compose` | Full draft flow |

**Stage 3 — Email draft extraction** (`/api/intent` → `services/ai/intent.ts`)  
Only for compose/reply. Extracts: recipient, tone, message summary, follow-up vs new.

**Hard parts:**

- Distinguishing read vs compose ("read the email **from** MLT" vs "email MLT **about** X") — regex `(?!from\b)` guard
- Preventing distress ("I'm cooked") from routing to task/email
- Cost control — gating `/api/intent` so casual chat never hits expensive email APIs (`lib/costDebug.ts`)

---

### What was technically difficult

1. **Voice turn-taking** — STT restart after TTS without dead states or double-listening
2. **Intent routing accuracy** — slang, emotional speech, read-vs-compose disambiguation
3. **Contact resolution** — fuzzy name matching across Gmail history, confirmed contacts, memory, mock demo contacts
4. **Cost gating** — ensuring only email workflows call `/api/intent` + `/api/generate-email`
5. **Product/UI tension** — moving from chatbot thread to voice-native surface while keeping email workflow cards
6. **Monolithic page.tsx** — ~1,300 lines orchestrating voice, workflow, Gmail, cards, session state

---

## Workflows Cora can automate today

### Fully working (production path)

| Workflow | What it does |
|----------|--------------|
| **Voice conversation** | Greeting, casual chat, distress, how-are-you — spoken only |
| **Thinking partner** | Advice/brainstorm with `/api/advise` + memory context |
| **Task capture** | "Remind me…", "don't forget…" → local task store |
| **Memory teaching** | "Remember that Rachel is my supervisor" → chief-of-staff memory |
| **Daily briefing** | "What's my day?" → calendar + tasks summary card |
| **Email read** | "Check the email from Egencia" → Gmail search → spoken summary |
| **Email summarize** | "Summarize that email" → uses active email context |
| **Email compose** | "Email Rachel about X" → intent → contact resolve → generate → draft card |
| **Email reply** | "Reply to that email" → reply draft flow |
| **Follow-up email** | "Follow up with Dr. Lee" → follow-up draft |
| **Gmail draft creation** | Action card → real Gmail draft or local mock |
| **Contact disambiguation** | "Which Rachel?" → pick from candidates |
| **Clarify loops** | Missing email, message, yes/no confirm |

### Partial / stub

| Workflow | Status |
|----------|--------|
| **Calendar read** | API exists (`getUpcomingEvents`), used in daily briefing |
| **Calendar create** | `createEvent()` exists, **not wired to voice** — voice says "coming soon" |
| **Schedule meeting** | Intent detected, stub response only |
| **Google Contacts API** | Scope requested, **fetch not implemented** — contacts come from Gmail sent-mail parsing |
| **Commitment graph** | Designed in docs, **not built** in runtime |
| **Life state score** | Designed in docs, **not computed** |
| **Weekly review** | Designed, **not implemented** |

---

## By capability area

| Area | Status |
|------|--------|
| **Email compose** | ✅ Full pipeline |
| **Email read/summarize** | ✅ Via `/api/email-insight` |
| **Email reply** | ✅ Draft flow |
| **Calendar** | ⚠️ Read only (briefing); no voice scheduling |
| **Memory** | ✅ Teaching + retrieval + advise integration |
| **Contacts** | ✅ Resolution from Gmail history + confirmed memory; no Google Contacts fetch |
| **Gmail search** | ✅ Inbox search by sender/topic for read flow |
| **Drafts** | ✅ Gmail + local mock |
| **Voice** | ✅ STT + dual TTS + auto turn-taking |

---

## Rough automation count

**~12 distinct automated workflows** end-to-end today:

1. Casual conversation
2. Thinking partner / advise
3. Task capture
4. Memory teaching
5. Daily briefing
6. Email read
7. Email summarize
8. Email compose + draft
9. Email reply + draft
10. Follow-up email
11. Contact disambiguation
12. Email clarify (missing info loops)

Plus **demo mode** for everything Gmail-related when OAuth isn't configured.

---

## Bottom line

Cora is a **voice-first Next.js MVP** with a surprisingly deep orchestration layer for email and a solid memory foundation — but still **one page, one main file, localStorage-backed**, with strategy docs ahead of the runtime (Commitment Graph, Life State, desktop shell are designed but not shipped).

The technical center of gravity is **`app/page.tsx` + `services/orchestration/workflow.ts` + the intent routers** — not the orb UI.

---

## Key file paths

| Area | Path |
|------|------|
| Main orchestration | `app/page.tsx` |
| Workflow engine | `services/orchestration/workflow.ts` |
| Top-level intent | `services/orchestration/classifyTopLevelIntent.ts` |
| Email sub-intent | `services/orchestration/classifyEmailIntent.ts` |
| Voice hooks | `hooks/useCoraVoice.ts`, `useSpeechRecognition.ts`, `useSpeechSynthesis.ts` |
| Global state | `store/coraStore.ts` |
| Chief-of-staff memory | `lib/memory/` |
| Gmail service | `services/gmail/index.ts` |
| OAuth | `services/google/oauth.ts`, `services/google/session.ts` |
| Email read (no draft) | `app/api/email-insight/route.ts` |
