# Cora — Principal Engineer Design Review & Interview Defense Guide

**Audience:** Original developer preparing for software engineering interviews  
**Stance:** Every decision must survive repeated "Why?"  
**Version:** May 2026 · Codebase v0.1.0

> Open this file → **Select All (Cmd+A)** → **Copy (Cmd+C)**

---

# Table of Contents

1. [Project Overview](#1-project-overview)
2. [Overall System Architecture](#2-overall-system-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Frontend](#5-frontend)
6. [Backend](#6-backend)
7. [Voice Pipeline](#7-voice-pipeline)
8. [AI Pipeline](#8-ai-pipeline)
9. [Authentication](#9-authentication)
10. [Database & Persistence](#10-database--persistence)
11. [External APIs](#11-external-apis)
12. [Engineering Decisions](#12-engineering-decisions)
13. [Scalability](#13-scalability)
14. [Performance](#14-performance)
15. [Security](#15-security)
16. [Testing](#16-testing)
17. [Deployment](#17-deployment)
18. [Future Architecture](#18-future-architecture)
19. [Interview Preparation — 100 Questions](#19-interview-preparation--100-questions)
20. [Knowledge Gaps & Learning Roadmap](#20-knowledge-gaps--learning-roadmap)

---

# 1. Project Overview

## What Cora is

Cora is a **voice-first personal chief of staff** — a web application that lets users speak naturally to capture commitments, get orientation, draft emails, and receive thinking-partner advice. It is **not** a generic chatbot: it is an orchestration layer over Gmail, calendar, local memory, and OpenAI with explicit workflow state machines.

**Category being created:** Life State Infrastructure / voice-native life OS (strategy docs); **runtime today:** voice MVP with email + memory + briefing.

## Who it is for

**Primary persona (MVP):** Overloaded students and young professionals who:
- Live in Gmail for work/school communication
- Experience life as open loops and commitments, not tasks
- Want to **talk** rather than manage another productivity app
- Need trusted draft review before anything is sent

**Secondary:** Solo builders dogfooding voice-native UX before desktop control-center ships.

## Core value proposition

| User pain | Cora promise |
|-----------|--------------|
| "I can't hold everything in my head" | Externalize commitments + situational memory |
| "Email takes forever" | Voice → draft → review → Gmail in one flow |
| "Chatbots feel like software" | Voice-native presence, not transcript chat |
| "AI sends things I didn't mean" | Trust-gated actions; confirm before external acts |

**One-line pitch:** *Talk to Cora like a chief of staff; she orients you, remembers what matters, and drafts real work — you stay in control.*

## Major user workflows

```mermaid
flowchart LR
  subgraph talk [Talk]
    A1[Open app] --> A2[Tap orb]
    A2 --> A3[Speak]
    A3 --> A4[Presence response]
  end

  subgraph act [Act - Email]
    B1[Email Rachel about X] --> B2[Intent + contact resolve]
    B2 --> B3[Generate draft]
    B3 --> B4[Action card review]
    B4 --> B5[Gmail draft]
  end

  subgraph read [Read - Email]
    C1[Check email from MLT] --> C2[Gmail search]
    C2 --> C3[Summarize + recommend]
  end

  subgraph remember [Remember]
    D1[Remember that...] --> D2[Memory write]
    D1b[Remind me to...] --> D2b[Task capture]
  end
```

**12 automated workflows today:** conversation, thinking partner, task capture, memory teaching, daily briefing, email read, email summarize, email compose, email reply, follow-up email, contact disambiguation, clarify loops.

## Functional requirements (implemented vs planned)

| Requirement | Status |
|-------------|--------|
| Voice input (STT) | ✅ Browser Web Speech API |
| Voice output (TTS) | ✅ Browser + optional OpenAI |
| Top-level intent routing | ✅ AI + regex hybrid |
| Email draft to Gmail | ✅ OAuth + create draft |
| Email read/summarize | ✅ `/api/email-insight` |
| Contact resolution | ✅ Fuzzy match + disambiguation |
| Long-term memory | ✅ localStorage, 8 categories |
| Daily briefing | ✅ Calendar + tasks |
| Calendar scheduling via voice | ❌ Stub only |
| Multi-user accounts | ❌ Single-user local |
| Commitment graph | ❌ Docs only |

## Non-functional requirements

| NFR | Target (MVP) | Current reality |
|-----|----------------|-----------------|
| **Latency (voice turn)** | < 3s to first spoken word for talk | ~0.5–2s regex; +1–3s if OpenAI |
| **Availability** | Best-effort; demo mode without OAuth | ✅ Degrades gracefully |
| **Privacy** | User data stays local except Google/OpenAI | ⚠️ Memory in localStorage; no server DB |
| **Cost control** | Don't call email LLMs on casual chat | ✅ `costDebug` gating |
| **Accessibility** | Text fallback always available | ✅ Textarea backup |
| **Security** | OAuth, encrypted session cookie | ✅ jose JWT cookie |
| **Maintainability** | Modular lib/services | ⚠️ `page.tsx` ~1,300 lines |

### Interview defense — "Why build this?"

**Strong answer:** The bottleneck for overwhelmed users isn't email generation — it's **loss of coherence**. Cora optimizes for orientation and trusted action, not inbox zero. Email is a wedge because it's high-stakes and proves real utility.

**Weak answer:** "It's ChatGPT with voice and Gmail."

**Follow-up:** "Why not just use ChatGPT Voice?" → Cora holds workflow state, contact resolution, draft review, and persistent memory with explicit trust gates; ChatGPT resets and over-autonomizes.

---

# 2. Overall System Architecture

## Layered architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                                 │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  ┌───────────────┐ │
│  │ CoraOrb     │  │ VoiceSession │  │ ActionCard  │  │ Onboarding    │ │
│  │ Waveform    │  │ Panel        │  │ ClarifyCard │  │ DraftHistory  │ │
│  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘  └───────────────┘ │
│         │                 │                 │                            │
│  ┌──────┴─────────────────┴─────────────────┴────────────────────────┐ │
│  │ app/page.tsx — orchestrator (~1,300 lines)                          │ │
│  │  routeTranscript → runWorkflow → applyWorkflowResult                │ │
│  └──────┬──────────────────────────────────────────────────────────────┘ │
│         │                                                                  │
│  ┌──────┴──────┐  ┌──────────────┐  ┌─────────────────────────────────┐ │
│  │ useCoraVoice│  │ coraStore    │  │ localStorage (memory, tasks,    │ │
│  │ STT + TTS   │  │ (Zustand)    │  │ prefs, contacts, drafts)        │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────────────┘ │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ fetch() HTTPS
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    NEXT.JS API ROUTES (Serverless)                       │
│  /api/classify-intent  /api/intent  /api/generate-email                 │
│  /api/email-insight    /api/create-draft  /api/advise  /api/tts         │
│  /api/auth/*           /api/contacts     /api/daily-briefing            │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ services/     │     │ OpenAI API      │     │ Google APIs     │
│ orchestration │     │ gpt-4o-mini     │     │ Gmail, Calendar │
│ gmail, google │     │ TTS nova        │     │ OAuth2          │
└───────────────┘     └─────────────────┘     └─────────────────┘
```

**There is no traditional server-side database.** Persistence is:
- **Server:** Encrypted OAuth session cookie only
- **Client:** localStorage for memory, tasks, mock drafts, preferences

## Request flow — email compose (full path)

```
User speaks: "Email Rachel about the project update"
    │
    ▼
[Browser STT] useSpeechRecognition → final transcript
    │
    ▼
[page.tsx] routeTranscript()
    │ set phase: understanding → thinking
    │ isDraftEmailPath = true → flow: resolving_contact
    ▼
[Client] classifyTopLevelIntent()
    │ POST /api/classify-intent (if OPENAI_API_KEY)
    │ else classifyTopLevelIntentRegex()
    │ → intent: "email"
    ▼
[Client] classifyEmailIntent() → email_compose
    │ log: [cora-email-intent] willDraft: true
    ▼
[Client] runCoraWorkflow() → runEmailWorkflow()
    │
    ▼
[Client] runIntentPhase() → POST /api/intent
    │ Guards: emailIntentAllowed, isDraftEmailIntent
    │ services/ai/intent.ts → extractIntent (OpenAI or mock)
    │ Returns: { recipientName, messageSummary, action, tone }
    ▼
[Client] runAdaptiveEmailWorkflow()
    │ resolveRecipientContact() — Gmail history + memory + mock
    │ If ambiguous → disambiguate card
    │ If missing message → clarify card
    ▼
[Client] runEmailGenerationPhase() → POST /api/generate-email
    │ Returns subject + body
    ▼
[UI] ActionCard — user reviews
    │ User confirms → POST /api/create-draft
    ▼
[Server] services/gmail/createDraft() → Gmail API
    │
    ▼
[UI] Spoken confirmation + draft history refresh
```

## Request flow — email read (no draft)

```
User: "Check the email from Egencia"
    │
    ▼
classifyTopLevelIntent → email
classifyEmailIntent → email_read (NOT compose — "from" guard)
    │
    ▼
runEmailInsightWorkflow() → POST /api/email-insight
    │ extractEmailSearchHints → sender: Egencia
    │ buildGmailSearchQuery → in:inbox from:Egencia
    │ searchInboxEmails() OR demo fallback
    │ buildEmailInsight() — OpenAI summarize
    │
    ▼
WorkflowResult: email_insight (NOT action_card)
    │ setActiveEmailContext in store
    │ speakSessionResponse() — no /api/generate-email
    ▼
Auto-resume listening
```

### Why this architecture?

| Problem | Decision |
|---------|----------|
| Need fast MVP | Single Next.js app — no separate backend |
| Voice needs low latency for UI | Client-side orchestration + streaming TTS |
| Gmail secrets can't live in browser | API routes as BFF (Backend-for-Frontend) |
| OpenAI key must stay server-side | All LLM calls from Route Handlers |
| No ops team yet | No Postgres/Redis to deploy |

**Rejected:** Separate Express API (more deploy surface), Electron desktop (distribution cost), native mobile first (slower iteration).

**At scale:** Extract orchestration to a stateful voice gateway service; move persistence to Postgres + vector store; keep BFF pattern or use tRPC.

---

# 3. Technology Stack

## Summary table

| Technology | Role | Why chosen | Alternatives rejected | Replace difficulty |
|------------|------|------------|----------------------|-------------------|
| **Next.js 15** | Full-stack React framework | API routes + SSR + one deploy unit | Remix, Vite+Express, CRA | Medium — routing differs |
| **React 19** | UI | Ecosystem, hooks, team familiarity | Vue, Svelte | High — full rewrite |
| **TypeScript** | Type safety | Catch intent/workflow bugs at compile time | JavaScript | Low — incremental |
| **Tailwind v4** | Styling | Fast iteration, design tokens in CSS | CSS modules, styled-components | Medium |
| **Framer Motion** | Orb/wave animations | Declarative presence motion | CSS only, Rive | Low-Medium |
| **Zustand** | Global state | Minimal boilerplate vs Redux | Redux, Jotai, Context | Low |
| **googleapis** | Gmail/Calendar | Official Google client | Raw REST | Low |
| **jose** | JWT session cookies | Lightweight, edge-compatible | next-auth, iron-session | Low |
| **OpenAI API** | Intent, email, advise, TTS | Quality + JSON mode | Anthropic, local LLM | Medium — prompt re-tune |
| **Web Speech API** | STT/TTS in browser | Zero cost, zero infra | Deepgram, Whisper API, ElevenLabs | Medium-High for STT |
| **Vitest** | Unit tests | Fast, TS-native | Jest | Low |
| **localStorage** | Client persistence | No backend DB for MVP | IndexedDB, Postgres | High when migrating |

### Next.js — deep dive

**What it solves:** Single repo for UI + secure API routes; Vercel-compatible serverless.

**Why App Router:** Route Handlers (`app/api/*/route.ts`) colocate with frontend; no separate `pages/api` mental model.

**Tradeoffs:**
- (+) Fast shipping, great DX
- (-) `page.tsx` god-file temptation
- (-) Serverless cold starts on API routes
- (-) Long-running voice sessions don't fit serverless model (handled client-side)

**At 1M users:** Split voice WebSocket service out; Next.js serves static + light BFF; heavy work on workers.

### Zustand — deep dive

**Problem:** Voice session phase, workflow flow, Gmail auth, and UI mode change together; prop drilling through 21 components is unmaintainable.

**Why Zustand over Redux:** ~295 lines in `coraStore.ts`; no actions/reducers ceremony; `useCoraPageState` grouped selectors reduce re-renders.

**Tradeoffs:**
- (+) Simple, testable getters via `useCoraStore.getState()` in callbacks
- (-) No built-in devtools persistence
- (-) No middleware for optimistic updates (not needed yet)

**Rejected:** React Context alone (re-render storms on every transcript tick), Redux Toolkit (overkill).

### OpenAI — deep dive

**Uses:** `gpt-4o-mini` for classify, intent, email gen, advise, email insight; `tts-1` / `nova` optional.

**Why mini:** Cost/latency; tasks are structured extraction not novel writing.

**Fallback:** Regex classifiers + `mockExtractIntent()` when no API key or quota exceeded (`lib/openaiQuota.ts`).

**Risk:** Vendor lock-in, rate limits, prompt injection via transcript.

**Mitigation:** Regex safety nets, `sanitizeAIClassification()`, never auto-send email.

---

# 4. Project Structure

```
Cora/
├── app/                    # Next.js App Router
│   ├── page.tsx            # ENTIRE product UI + orchestration
│   ├── layout.tsx          # Root layout, metadata, error instrumentation
│   ├── error.tsx           # Error boundary
│   └── api/                # 14 serverless route handlers
├── components/             # 21 presentational + workflow UI components
├── hooks/                  # Voice + Zustand selector hooks
├── store/                  # Zustand coraStore
├── services/               # Server-safe + shared business logic
│   ├── orchestration/      # Workflow, intent, email flows
│   ├── ai/                 # OpenAI prompt callers
│   ├── gmail/              # Gmail read/write
│   ├── google/             # OAuth + session
│   └── calendar/           # Calendar read/create
├── lib/                    # Pure utilities, memory, contacts, copy
├── styles/                 # globals.css, design tokens
├── docs/                   # Strategy (not runtime)
└── public/                 # Static assets
```

## Dependency flow (allowed directions)

```
app/page.tsx  →  hooks, store, services/orchestration, lib
components    →  lib, hooks (not services directly except via page)
services      →  lib, other services
lib           →  lib only (no React, no services)
app/api/*     →  services, lib
```

**Why `services/` vs `lib/`:**
- `lib/` = pure functions, no side effects preferred, client+server safe
- `services/` = integrations (Google, OpenAI orchestration, workflow engines)

**Maintainability win:** Intent routing isolated in `services/orchestration/` — can unit test without React.

**Maintainability debt:** `app/page.tsx` violates single-responsibility; interview honest answer: "MVP velocity; extract `useCoraSession` and `CoraOrchestrator` class next."

---

# 5. Frontend

## Component hierarchy

```
<main> (page.tsx)
├── GlassBackground
├── Onboarding (first run)
├── AuthStatusBadge
├── CoraOrb (draggable, dockable)
│   └── Waveform (state-driven)
├── VoiceSessionPanel (voice-native surface)
├── AnimatePresence
│   ├── ClarifyCard
│   ├── ContactDisambiguationCard
│   ├── ActionCard (draft review)
│   ├── DailyBriefingCard
│   ├── TextFallback
│   ├── DraftHistory
│   └── MemoryDebugPanel (dev)
├── ProductControls / DemoSuggestions
└── StatusPill / OrbStatus
```

**21 components** — mostly workflow cards + presence chrome. No component library (no shadcn); custom glass aesthetic.

## State management

| State type | Where | Example |
|------------|-------|---------|
| Workflow flow | `coraStore.flow` | `resolving_contact`, `awaiting_confirmation` |
| Voice session | `coraStore.voiceSessionPhase` | `listening`, `speaking` |
| Session content | `sessionCoraLine`, `activeEmailContext` | Last read email |
| Gmail auth | `gmailConnected`, `authStatus` | OAuth state |
| Ephemeral UI | `useState` in page | `setupComplete`, `memoryDebugOpen` |
| Voice hardware | `useCoraVoice` refs | `listeningLockedRef` |

**Selector pattern:** `useCoraPageState()` splits store into workflow/orb/auth/prefs slices to limit re-renders.

## Routing

**Single page app** — `app/page.tsx` only. No `/settings`, no `/inbox`. All modes are flow-state driven, not URL-driven.

**Why:** Voice session is ephemeral; URL routing adds little for MVP.

**Scale:** Desktop shell will add `/today`, `/people` routes; voice session remains overlay.

## Rendering strategy

- `"use client"` on `page.tsx` — entire app is client-rendered (voice APIs need window).
- `layout.tsx` is server component (metadata only).
- API routes are server-only.

**Tradeoff:** No SSR for content; acceptable for authenticated voice tool.

## Hooks

| Hook | Responsibility |
|------|----------------|
| `useSpeechRecognition` | Browser STT lifecycle |
| `useSpeechSynthesis` | Browser + OpenAI TTS queue |
| `useCoraVoice` | Mic/speaker orchestration, timeouts |
| `useCoraPageState` | Zustand selectors |

## User interaction flow (orb tap)

```
Tap orb → startListening()
  → greeting (once per session) OR beginListening()
  → STT active, VoiceSessionPanel shows ephemeral "heard: ..."
  → transcript final → routeTranscript → understanding
  → runWorkflow → thinking → speak OR show card
  → speakSessionResponse → TTS → auto beginListening()
```

## Animation architecture

- **Framer Motion:** `CoraOrb` breath/listen/speak states, `VoiceSessionPanel` enter/exit, card `AnimatePresence`.
- **CSS:** `globals.css` — orb auras, glass panels, gradient background.
- **Waveform:** Pure CSS/Framer bars driven by `phase` prop — not audio FFT (decorative, not analytical).

## Loading & error handling

- `draftLoading` in store during Gmail draft create
- `activateVoiceFallback()` — spoken + text fallback on STT/API errors
- `CoraErrorInstrumentation` — global error capture in layout
- `logCoraError()` + `getErrorMessage()` — user-safe messages
- Gmail disconnect → `spoken.reconnectGmail`

---

# 6. Backend

## Every API route

| Route | Method | Input | Output | Auth |
|-------|--------|-------|--------|------|
| `/api/auth/google` | GET | — | Redirect to Google | — |
| `/api/auth/google/callback` | GET | `code` | Set session cookie | — |
| `/api/auth/logout` | POST | — | Clear cookie | — |
| `/api/auth/status` | GET | — | `{ connected, email }` | Cookie |
| `/api/classify-intent` | POST | `{ transcript }` | Top-level classification | Server OpenAI key |
| `/api/intent` | POST | `{ transcript, context }` | `DraftEmailIntent` | Blocked for read intents |
| `/api/generate-email` | POST | intent + contact | `{ subject, body }` | OpenAI |
| `/api/create-draft` | POST | email fields | Gmail draft id | Google session |
| `/api/email-insight` | POST | transcript, intent | summary + context | Google session or demo |
| `/api/contacts` | GET | — | Recent contacts | Google session |
| `/api/daily-briefing` | POST | `{ userName }` | Briefing DTO | Calendar + local |
| `/api/calendar/events` | GET | — | Events | Google session |
| `/api/advise` | POST | transcript + memory | advice text | OpenAI |
| `/api/tts` | GET/POST | text | audio blob | OpenAI |

## Business logic organization

**Thin routes, fat services:**
- Routes: parse body, call service, return JSON
- `services/orchestration/workflow.ts` — central dispatcher
- `services/gmail/`, `services/ai/` — integration boundaries

**Why not controllers/models/views?** Next.js convention is route-per-file; services layer gives MVC-like separation without ceremony.

## Validation

- Transcript required checks on all POST routes
- `lib/draftValidation.ts` — email format, demo contact blocks
- `lib/emailValidation.ts` — `isRealRecipientEmail`, `isDemoContact`
- Intent guards — `isDraftEmailIntent`, `isReadStyleEmailUtterance`

## Error handling pattern

```typescript
try {
  // work
} catch (e) {
  if (isOpenAIQuotaOrRateLimitError(e)) return fallback;
  console.error("[api/name]", e);
  return NextResponse.json({ error: "..." }, { status: 500 });
}
```

Client uses `parseJsonResponse()` + `getErrorMessage()` for consistent UX.

---

# 7. Voice Pipeline

## End-to-end sequence (mic → speaker)

```
┌──────────┐    ┌─────────────┐    ┌──────────────┐    ┌─────────────┐
│ User     │    │ useCoraVoice│    │ page.tsx     │    │ workflow    │
│ speaks   │───▶│ startListening│──▶│ routeTranscript│──▶│ runCora... │
└──────────┘    └──────┬──────┘    └──────┬───────┘    └──────┬──────┘
                       │                   │                    │
              useSpeechRecognition         │              OpenAI APIs
                       │                   │                    │
                       ▼                   ▼                    ▼
                 interim text        understanding         speak result
                 in store            thinking phase        │
                       │                   │                    │
                       ▼                   ▼                    ▼
                 onend → handle      applyWorkflowResult   speakSessionResponse
                 ListeningEnd              │                    │
                       │                   │                    ▼
                       └───────────────────┴──────────▶ useSpeechSynthesis
                                                          TTS onEnd →
                                                          beginListening()
```

### Step-by-step

1. **Orb tap** → `startListening()` — if first session, `respondToOpeningGreeting()` + TTS
2. **STT start** — `SpeechRecognition`, `continuous: false`, `interimResults: true`
3. **Live UI** — `setLiveTranscript(interim)` in VoiceSessionPanel as "heard: …"
4. **Utterance end** — browser `onend` → `handleListeningEnd` → `onTranscript(final)`
5. **routeTranscript** — phase `understanding` (200ms) → `processTranscript` → `runWorkflow`
6. **Intent** — classify top-level + email sub-intent
7. **Response** — `speak` type OR workflow cards
8. **TTS** — `forSpeech()` sanitization → browser or `/api/tts` blob playback
9. **Resume** — `onEnd` callback → 150ms delay → `beginListening()`

### Error cases

| Failure | Behavior |
|---------|----------|
| STT not supported | Text fallback prompt |
| STT `no-speech` | Silence timeout → "I missed that" |
| Mic permission denied | `activateVoiceFallback` |
| TTS interrupted | `stopListening` already called; queue cleared |
| User speaks during TTS | `routeTranscript` blocks if phase `speaking` |

### Why browser STT?

**Problem:** Whisper API adds 500ms–2s+ latency and cost per turn.

**Decision:** Web Speech API free, instant start.

**Tradeoff:** Chrome-only quality; Safari quirks; no custom vocabulary.

**Scale:** Add Deepgram/Whisper streaming as premium tier with fallback chain.

---

# 8. AI Pipeline

## Prompt engineering layers

| Layer | File | Model | Output |
|-------|------|-------|--------|
| Top-level classify | `classifyTopLevelIntentAI.ts` | gpt-4o-mini JSON | `TopLevelIntent` |
| Email sub-intent | `classifyEmailIntent.ts` | **Regex** (deterministic) | `EmailIntent` |
| Draft extract | `services/ai/intent.ts` | gpt-4o-mini JSON | `DraftEmailIntent` |
| Email body | `services/ai/email.ts` | gpt-4o-mini | subject + body |
| Email insight | `services/ai/emailInsight.ts` | gpt-4o-mini JSON | summary + recommendation |
| Advise | `app/api/advise/route.ts` | gpt-4o-mini | prose ≤220 tokens |
| TTS | `/api/tts` | tts-1 | audio |

## Intent classification — defense

**Why hybrid AI + regex?**

| Approach | Problem solved |
|----------|----------------|
| AI first | Handles slang: "bro I'm cooked", "hit up Sabrina" |
| Regex fallback | Works offline, no key, deterministic tests |
| Confidence threshold 0.75 | Prevents low-confidence wrong routes |
| Priority-ordered regex | "remember to" ≠ "remember that" |
| `sanitizeAIClassification()` | Blocks distress→task, email without recipient |

**Why regex for email sub-intent?** Read vs compose must be **deterministic** — bug caused draft on "read email from MLT". LLM too risky for hard guard.

## Memory & context injection

```
getRelevantMemories(userId, transcript)
  → score: semantic + importance + recency + category
  → formatMemoryContextForPrompt()
  → injected in /api/advise and thinkingPartner
```

**Not injected everywhere** — email generation uses `interactionMemory` (recipient tone), not full chief-of-staff memory (cost + relevance).

## Structured outputs

OpenAI `response_format: { type: "json_object" }` for intent, classification, email insight.

**Parsing:** `JSON.parse` with partial defaults in `normalizeIntent()`.

## Fallback logic

```
OpenAI fail / quota → regex classify
OpenAI intent fail → mockExtractIntent
No Gmail session → demo inbox + local drafts
```

## Hallucination mitigation

- **Email:** User reviews ActionCard before send; never auto-send
- **Advise:** "Never invent facts not in context" in system prompt
- **Memory:** `isNearDuplicateContent()`, sensitive pattern block, no write without teaching intent
- **Contacts:** Disambiguation card when confidence low
- **Read email:** Uses actual Gmail body as source, then summarizes

## Tool calling

**Not implemented.** Workflow is hardcoded state machine, not LLM tool router.

**Why:** Predictability and cost control for MVP.

**Future:** Presence gate → optional tool calls (`search_email`, `create_draft`) with confirm.

---

# 9. Authentication

## OAuth 2.0 flow

```
User → GET /api/auth/google
     → authenticateGoogle() generates URL
     → Google consent screen
     → redirect /api/auth/google/callback?code=...
     → handleOAuthCallback()
         → exchange code for tokens
         → fetch userinfo email
         → encrypt session → Set-Cookie: cora_google_session
     → redirect /?auth=connected
```

## Session lifecycle

- **Storage:** HTTP-only encrypted JWT cookie (`jose`, HS256)
- **Payload:** `accessToken`, `refreshToken`, `expiryDate`, `email`
- **TTL:** 30 days cookie; access token refreshed 5 min before expiry
- **Secret:** `GOOGLE_SESSION_SECRET` (required in production)

## Why OAuth not passwords?

| Passwords | OAuth |
|-----------|-------|
| You store credentials | Google handles auth |
| MFA burden on you | Google's MFA |
| Can't access Gmail | Gmail scopes granted |
| Breach = catastrophe | Tokens revocable, scoped |

Cora **never sees user Google password**.

## Security properties

- (+) HTTP-only cookie — not readable by JS XSS
- (+) Scoped permissions — compose + readonly, not full account
- (-) No per-route RBAC — single user session
- (-) No CSRF token on OAuth start (relies on state cookie — verify `OAUTH_STATE_COOKIE` in session.ts)
- (-) Dev fallback secret if env missing

## Token refresh

`refreshTokenIfNeeded()` in `services/google/oauth.ts` — called before every Gmail/Calendar API call via `getAuthenticatedClient()`.

---

# 10. Database & Persistence

## Honest answer: there is no server database

Cora MVP uses **client-side localStorage** + **encrypted session cookie**.

### Persistence map

| Data | Store | Key/schema |
|------|-------|------------|
| Chief-of-staff memory | localStorage | `MemoryStoreV2` — `memories[]`, `settings[]` |
| Tasks | localStorage | `TaskRecord[]` |
| Mock drafts | localStorage | `MockDraft[]` |
| User prefs | localStorage | `UserPreferences` |
| Confirmed contacts | localStorage | contact memory CRUD |
| Tone memory | localStorage | per-recipient tone |
| Interaction history | localStorage | email workflow history |
| Google OAuth | httpOnly cookie | `GoogleSession` JWT |

### Schema — UserMemory (representative)

```typescript
UserMemory {
  id, userId, category, content, importanceScore,
  createdAt, updatedAt, lastUsedAt, source, tags,
  supersededBy?, active
}
```

**Relationships:** Logical only — no FK enforcement. Graph edges are future (Commitment Graph doc).

### Indexes

None — linear scan in `getRelevantMemories()`. Fine for <500 memories/user.

### Future migrations

1. Export localStorage → Postgres JSONB or normalized tables
2. Add `user_id` UUID from auth provider
3. Vector column for `embeddingId` (currently unused)
4. Event sourcing for commitment graph

### Caching

- TTS blob cache in memory (24 entries)
- No API response cache
- Gmail contacts fetched on auth refresh

### Interview answer

"We deliberately deferred server DB to ship voice UX. Tradeoff: no cross-device sync. Migration path: adapter pattern in `lib/memory/storage/` already supports swapping localStorage for API-backed storage."

---

# 11. External APIs

## OpenAI

| Use | Endpoint | Failure | Fallback |
|-----|----------|---------|----------|
| Classify | chat/completions | 429/quota | Regex |
| Intent | chat/completions | error | mockExtractIntent |
| Email gen | chat/completions | error | template mock |
| Advise | chat/completions | unavailable | regex responses |
| TTS | audio/speech | quota | browser TTS |

**Rate limits:** Tier-dependent; `isOpenAIQuotaOrRateLimitStatus()` centralizes handling.

**Retries:** Not implemented — single attempt.

## Google Gmail API

| Operation | Method | Failure | Fallback |
|-----------|--------|---------|----------|
| Create draft | `users.drafts.create` | auth expired | local mock draft |
| Search inbox | `users.messages.list/get` | auth/error | demo inbox |
| Sent mail contacts | `messages.list` metadata | error | empty contacts |

**Scopes:** `gmail.compose`, `gmail.readonly`

## Google Calendar API

| Operation | Status |
|-----------|--------|
| List events | Used in briefing |
| Create event | Implemented, not voice-wired |

## Web Speech API

Browser-native — no API key. Failure = text fallback.

---

# 12. Engineering Decisions (Master List)

| # | Problem | Decision | Alternatives | Tradeoff | Long-term |
|---|---------|----------|--------------|----------|-----------|
| 1 | Ship fast | Monolithic Next.js | Separate services | God file | Extract orchestrator |
| 2 | Voice latency | Client STT/TTS | Server Whisper | Browser quirks | Hybrid STT |
| 3 | Intent accuracy | AI + regex hybrid | Pure LLM router | Maintenance | Fine-tuned small model |
| 4 | Read vs compose | Regex sub-intent | LLM only | Brittle phrases | Unit tests + telemetry |
| 5 | Email safety | Confirm before send | Auto-send | Extra tap | Trust score auto |
| 6 | Cost | Gate `/api/intent` | Open router always | Complex guards | Per-user budget |
| 7 | Memory | localStorage MVP | Postgres day 1 | No sync | Sync adapter |
| 8 | State | Zustand | Redux | Less structure | Slices as grows |
| 9 | OAuth | Custom jose cookie | NextAuth | More code | NextAuth if multi-provider |
| 10 | Contacts | Parse sent mail | People API | Incomplete | People API fetch |
| 11 | UI | Voice surface not chat | iMessage thread | Less familiar | Desktop sidebar |
| 12 | Turn-taking | Auto mic restart | Continue button | Race conditions | Push-to-talk option |
| 13 | Demo mode | Mock Gmail/drafts | Require OAuth | Two code paths | Feature flags |
| 14 | Copy | spokenCopy.ts | Inline strings | Discipline needed | i18n layer |
| 15 | Errors | Spoken + text fallback | Silent fail | Verbosity | Retry policies |
| 16 | Testing | Vitest unit only | E2E Playwright | Low coverage | Contract tests |
| 17 | AI model | gpt-4o-mini | gpt-4o | Quality ceiling | Model routing |
| 18 | Structured output | JSON mode | Tool calls | Parse failures | Schema validation (zod) |
| 19 | Email read | Separate insight API | Reuse intent API | More routes | Unified "mail agent" |
| 20 | Strategy | Extensive docs | Code only | Doc drift | Vision alignment tracker |

---

# 13. Scalability

## 100 users (current)

- Vercel free/pro serverless
- OpenAI pay-as-you-go
- No infra changes needed
- Bottleneck: manual Google OAuth app verification if external

## 10,000 users

| Component | Change |
|-----------|--------|
| Database | Postgres for memory, tasks, audit log |
| Auth | User accounts (Clerk/Auth0) + Google link |
| API | Rate limiting per user (Upstash Redis) |
| OpenAI | Request queue, caching for classify |
| Deploy | Vercel Pro, regional functions |
| Storage | S3 for TTS cache blobs |

## 100,000 users

- Dedicated voice gateway (WebSocket) — Deepgram + ElevenLabs
- Worker queue (BullMQ/SQS) for email generation
- Read replicas for Postgres
- CDN for static assets
- OpenAI enterprise agreement
- Gmail API quota monitoring per tenant

## 1 million users

- Multi-region active-active
- Microservices: `voice`, `mail`, `memory`, `graph`, `billing`
- Event bus (Kafka) for commitment graph updates
- Vector DB (Pinecone/pgvector) for memory
- Cell-based tenancy
- SOC2, audit logs, DPA with OpenAI/Google

**Message brokers:** Not needed until async workflows (scheduled briefings, proactive nudges) exceed serverless timeout.

---

# 14. Performance

## Current bottlenecks

1. **OpenAI round-trips** — 1–3 per email workflow (classify + intent + generate)
2. **Gmail sequential fetch** — message list then N gets for contacts
3. **page.tsx re-renders** — transcript ticks update store
4. **Serverless cold start** — first API call ~200–800ms
5. **Browser STT restart latency** — 100–300ms between turns

## Caching opportunities

| Cache | Impact |
|-------|--------|
| Intent classification | High — repeat phrases |
| TTS audio | Medium — implemented (24) |
| Gmail thread metadata | High — 60s TTL |
| Contact resolution | Medium — per session |

## Latency budget (email compose, AI on)

| Stage | ms |
|-------|-----|
| STT end | 0 |
| Classify | 300–800 |
| Intent | 300–800 |
| Contact resolve | 50–200 |
| Generate email | 800–2000 |
| TTS first byte | 200–600 |
| **Total** | **2–5s** |

## Memory usage

Client-heavy — localStorage unbounded risk. Need pruning policy for memories/tasks.

## Cold starts

Mitigate: `outputFileTracingRoot` in next.config; keep routes lean; warm cron on Vercel Pro.

---

# 15. Security

## Threat model (STRIDE-lite)

| Threat | Mitigation today | Gap |
|--------|------------------|-----|
| Spoofing | Google OAuth | No user accounts |
| Tampering | HTTPS | No request signing |
| Repudiation | None | No audit log |
| Info disclosure | HTTP-only cookie | localStorage unencrypted |
| DoS | None | No rate limits |
| Elevation | Scoped OAuth | Single tenant |

## Secrets

- `OPENAI_API_KEY`, `GOOGLE_CLIENT_SECRET` — server env only ✅
- `GOOGLE_SESSION_SECRET` — server ✅
- Never in client bundle ✅

## Injection

- Transcript → LLM: prompt injection risk; mitigated by structured tasks + no tool execution
- XSS: React escapes; `dangerouslySetInnerHTML` not used in workflow cards
- Email body: plain text to Gmail

## CSRF

- API routes use POST with JSON — SameSite cookies help
- OAuth state cookie should be validated on callback (verify implementation)

## Future

- Rate limiting (Upstash)
- CSP headers
- Encrypt localStorage at rest (limited value)
- Secret rotation runbook
- Pen test before enterprise

---

# 16. Testing

## Current

| File | Tests | Coverage |
|------|-------|----------|
| `lib/memory/memory.test.ts` | 7 | Memory writer/retrieval |
| `classifyEmailIntent.test.ts` | 7 | Email sub-intent routing |
| **Total** | **14** | ~2% of codebase |

## Missing (critical)

- `classifyTopLevelIntent` regex matrix
- `workflow.ts` integration (mock fetch)
- Contact resolution edge cases
- OAuth session refresh
- Voice turn-taking (e2e)
- `page.tsx` — untested (too large)

## Recommended pyramid

```
        E2E (Playwright voice mock)
       /                          \
  Integration (workflow + API routes)
 /                                  \
Unit (classify, memory, contact, copy)
```

## Mocking strategy

- `fetch` mock for OpenAI responses
- Gmail service interface + in-memory fake
- STT/TTS stubs in jsdom (limited — need Playwright real browser)

---

# 17. Deployment

## Production deployment (recommended)

```
GitHub → Vercel (Next.js)
       → Env vars in Vercel dashboard
       → Google Cloud OAuth production redirect URIs
       → OpenAI production key with budget alerts
```

## Docker (alternative)

```dockerfile
# Not in repo today — would add:
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

Deploy to AWS ECS/Fly.io with secrets in AWS Secrets Manager.

## CI/CD (not in repo — recommend)

```yaml
# .github/workflows/ci.yml
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
```

## Environment variables

See `.env.local.example` — `GOOGLE_*`, `OPENAI_API_KEY`, `NEXT_PUBLIC_APP_URL`, `GOOGLE_SESSION_SECRET`.

## Monitoring

- Vercel Analytics / Sentry for errors
- OpenAI usage dashboard
- Google Cloud quota console
- Custom: log `[cora-email-intent]`, `[cora-cost]` to structured logging (Datadog)

## Rollback

- Vercel instant rollback to previous deployment
- Feature flags for new intent routes
- DB migrations N/A today

---

# 18. Future Architecture (Production SaaS)

```
                    ┌─────────────────┐
                    │  CDN (static)   │
                    └────────┬────────┘
                             │
          ┌──────────────────┼──────────────────┐
          ▼                  ▼                  ▼
   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
   │ Web App     │   │ Mobile PWA  │   │ Desktop     │
   │ Next.js     │   │             │   │ Electron?   │
   └──────┬──────┘   └──────┬──────┘   └──────┬──────┘
          │                  │                  │
          └──────────────────┼──────────────────┘
                             ▼
                    ┌─────────────────┐
                    │ API Gateway     │
                    │ auth + rate limit│
                    └────────┬────────┘
                             │
     ┌───────────┬───────────┼───────────┬───────────┐
     ▼           ▼           ▼           ▼           ▼
┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
│ Voice   │ │ Mail    │ │ Memory  │ │ Graph   │ │ Billing │
│ Service │ │ Service │ │ Service │ │ Service │ │ Stripe  │
│ WS+STT  │ │ Gmail   │ │ pgvector│ │ Neo4j?  │ │         │
└─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘
```

## What changes

| Today | Future |
|-------|--------|
| page.tsx orchestrator | Voice session service + thin client |
| localStorage | Postgres + sync |
| Regex+GPT routing | Presence gate + tool router |
| Single page | Desktop shell + mobile companion |
| Demo mode | Staging tenant with fixtures |

## Migration strategy

1. **Phase 0:** Extract `CoraOrchestrator` class from page.tsx — same behavior
2. **Phase 1:** Memory API backing localStorage adapter (dual-write)
3. **Phase 2:** Postgres source of truth
4. **Phase 3:** Voice WebSocket service (optional premium)
5. **Phase 4:** Commitment graph worker

**Strangler fig:** New flows go through API; old localStorage readers migrate per domain.

---

# 19. Interview Preparation — 100 Questions

Format for each:
- **A+** Excellent answer
- **Weak** Common weak answer
- **Testing** What interviewer probes
- **Follow-up** Likely next question
- **Senior+** Extra depth

---

### Architecture & Product (Q1–15)

**Q1. What is Cora and why did you build it?**  
**A+:** Voice-first chief of staff that restores coherence across commitments — email is a wedge, not the product. Optimizes perceived control, not task count.  
**Weak:** "AI assistant with voice."  
**Testing:** Product sense vs feature list.  
**Follow-up:** Who is the user?  
**Senior+:** Category creation vs competing with ChatGPT; willingness to defer graph DB for presence UX.

**Q2. Why single page instead of multi-route app?**  
**A+:** Voice session is modal and ephemeral; flow state in Zustand replaces URL state for MVP velocity.  
**Weak:** "Didn't have time for routing."  
**Testing:** SPA vs MPA tradeoffs.  
**Follow-up:** How would desktop shell change this?  
**Senior+:** URL as recoverable session state for shareable links later.

**Q3. Why is `page.tsx` 1,300 lines? Is that acceptable?**  
**A+:** Conscious MVP debt; orchestration co-located for speed. Plan: extract `useCoraSession`, leave page as composition root.  
**Weak:** "It's fine forever."  
**Testing:** Refactoring judgment.  
**Follow-up:** How would you split it?  
**Senior+:** State machine library (XState) vs custom phases.

**Q4. What are the functional boundaries between Talk, Act, Remember?**  
**A+:** Talk = no side effects; Remember = local capture; Act = external Gmail with confirm. Routed by top-level intent.  
**Weak:** Vague mode descriptions.  
**Testing:** Domain modeling.  
**Follow-up:** Where does briefing fit?  
**Senior+:** Mode discovery vs explicit UI buttons (removed by design).

**Q5. Why voice-first instead of chat-first?**  
**A+:** Target users are overwhelmed; typing feels like work. Voice lowers activation energy if turn-taking works.  
**Weak:** "Voice is cool."  
**Testing:** UX thesis alignment.  
**Follow-up:** When does text win?  
**Senior+:** Accessibility, open offices, STT error rates by demographic.

**Q6. What's the north star metric?**  
**A+:** User feels oriented after 2-minute voice session; secondary: successful draft with zero wrong-send.  
**Weak:** DAU only.  
**Testing:** Outcome vs vanity metrics.  
**Follow-up:** How measure orientation?  
**Senior+:** Qualitative session replay + retention on weekly review (future).

**Q7. Why Gmail as integration wedge?**  
**A+:** High stakes + high frequency + proves real utility; draft review builds trust before expanding.  
**Weak:** "Everyone uses email."  
**Testing:** GTM strategy.  
**Follow-up:** Why not Calendar first?  
**Senior+:** Email open loops map to commitment graph edges.

**Q8. What's NOT in scope for v0.1?**  
**A+:** Commitment graph runtime, multi-user, calendar voice, auto-send, vector embeddings, desktop shell.  
**Weak:** "Everything works."  
**Testing:** Honesty.  
**Follow-up:** What's the biggest gap?  
**Senior+:** Doc–code divergence risk; VISION_ALIGNMENT tracker.

**Q9. How does Cora differ from ChatGPT Voice?**  
**A+:** Persistent workflow state, contact resolution, Gmail draft pipeline, memory categories, trust gates — not general chat.  
**Weak:** "Better prompts."  
**Testing:** Competitive awareness.  
**Follow-up:** What's your moat?  
**Senior+:** Graph + review ritual + relationship context over time.

**Q10. Why local-first storage?**  
**A+:** Zero backend DB ops for MVP; privacy story; adapter pattern ready for sync.  
**Weak:** "Didn't know databases."  
**Testing:** Persistence tradeoffs.  
**Follow-up:** Cross-device?  
**Senior+:** CRDT/sync conflict resolution preview.

**Q11. Explain the commitment graph docs vs code.**  
**A+:** Architecture designed, not shipped — tasks are lossy projection of future graph nodes.  
**Weak:** "We have a graph."  
**Testing:** Don't oversell.  
**Follow-up:** First graph node to ship?  
**Senior+:** Person + Commitment Phase 0 in redesign doc.

**Q12. What is Life State Infrastructure?**  
**A+:** Situational awareness layer — posture (thriving→critical) drives surfacing policy, not inbox count.  
**Weak:** Buzzword without definition.  
**Testing:** Vision articulation.  
**Follow-up:** How compute posture today?  
**Senior+:** 16-dimension model in LIFE_STATE_MODEL.md; rule-based v0 feasible.

**Q13. Why chief of staff metaphor?**  
**A+:** Implies orientation before action, relationship context, discretion — not servant or chatbot.  
**Weak:** Marketing only.  
**Testing:** Product personality.  
**Follow-up:** How does copy reflect this?  
**Senior+:** Constitution + presence system docs govern tone.

**Q14. What workflows are fully automated vs stubbed?**  
**A+:** 12 end-to-end including email read; calendar create and People API fetch stubbed.  
**Weak:** "All of them."  
**Testing:** Precision.  
**Follow-up:** Pick one stub to ship next.  
**Senior+:** Voice calendar needs NL date parsing (chrono-node noted in code).

**Q15. If you had 2 more weeks, what would you ship?**  
**A+:** `classifyPresence()` gate, graph Phase 0, split page.tsx, Playwright smoke tests.  
**Weak:** "Polish UI."  
**Testing:** Prioritization.  
**Follow-up:** Why presence before graph?  
**Senior+:** Presence fixes retention; graph fixes moat.

---

### System Design & Stack (Q16–35)

**Q16. Draw the system architecture.**  
**A+:** Browser (STT/TTS, Zustand, page orchestrator) → Next API routes → OpenAI + Google; no server DB.  
**Weak:** Box labeled "AI" only.  
**Testing:** Can you whiteboard?  
**Follow-up:** Single point of failure?  
**Senior+:** BFF pattern rationale; serverless limits.

**Q17. Why Next.js over Express + React?**  
**A+:** Colocated API routes, one deploy, TypeScript end-to-end, Vercel ecosystem.  
**Weak:** "It's popular."  
**Testing:** Framework choice reasoning.  
**Follow-up:** When would you split backend?  
**Senior+:** Cold start + WebSocket limitations.

**Q18. Why Zustand over Redux?**  
**A+:** Low ceremony for ~20 state fields; getState() for async voice callbacks.  
**Weak:** "Redux is hard."  
**Testing:** State management depth.  
**Follow-up:** Re-render optimization?  
**Senior+:** useShallow selectors in useCoraPageState.

**Q19. Why TypeScript?**  
**A+:** `WorkflowResult` discriminated unions, intent types — catch illegal transitions at compile time.  
**Weak:** "Best practice."  
**Testing:** Type-driven design.  
**Follow-up:** Example bug types prevented?  
**Senior+:** Strict null checks on contact resolution.

**Q20. Why Framer Motion?**  
**A+:** Declarative presence animations tied to voice phase; faster than hand-rolled CSS state machine.  
**Weak:** "Looks good."  
**Testing:** Performance awareness.  
**Follow-up:** Animation jank on low-end phones?  
**Senior+:** `prefers-reduced-motion` — check if implemented.

**Q21. Why Tailwind?**  
**A+:** Utility-first matches glass design iteration; v4 CSS-first config.  
**Weak:** No reason.  
**Testing:** CSS architecture.  
**Follow-up:** Design system at scale?  
**Senior+:** Token extraction to `@theme` for rebrand.

**Q22. Why no component library (shadcn/MUI)?**  
**A+:** Custom glass aesthetic; avoid fighting Material defaults; 21 components manageable.  
**Weak:** "Didn't know shadcn."  
**Testing:** Build vs buy.  
**Follow-up:** When adopt one?  
**Senior+:** Accessibility primitives (Radix) still worth importing.

**Q23. Why googleapis npm package?**  
**A+:** Official, maintained, handles auth injection; faster than raw REST.  
**Weak:** "Google recommended it."  
**Testing:** Integration experience.  
**Follow-up:** Gmail API quota limits?  
**Senior+:** Batch requests for contact harvesting.

**Q24. Why jose for sessions?**  
**A+:** Lightweight JWT encrypt/decrypt, edge-compatible, no NextAuth weight for single provider.  
**Weak:** "JWT is standard."  
**Testing:** Auth depth.  
**Follow-up:** Why not sessions in Redis?  
**Senior+:** Refresh token rotation edge cases documented in oauth.ts.

**Q25. Why gpt-4o-mini?**  
**A+:** Structured extraction tasks; 10x cost savings vs gpt-4o; latency.  
**Weak:** "Cheapest."  
**Testing:** Model selection.  
**Follow-up:** Where would you upgrade?  
**Senior+:** Email tone quality vs professional users — A/B test.

**Q26. Why Web Speech API?**  
**A+:** Zero marginal cost, instant start, no audio upload pipeline.  
**Weak:** "Free."  
**Testing:** Know limitations.  
**Follow-up:** Safari support?  
**Senior+:** Fallback chain architecture.

**Q27. Why no Redis/cache layer?**  
**A+:** MVP scale doesn't justify; OpenAI calls are user-sparse; premature ops.  
**Weak:** "Forgot."  
**Testing:** When to add.  
**Follow-up:** What to cache first?  
**Senior+:** Classify intent cache keyed by normalized transcript hash.

**Q28. Why serverless API routes vs long-running server?**  
**A+:** Voice loop is client-side; API calls <10s; matches Vercel deploy.  
**Weak:** "Easier."  
**Testing:** Serverless fit.  
**Follow-up:** WebSockets for voice?  
**Senior+:** Separate voice service at 10k users.

**Q29. How do dependencies flow between layers?**  
**A+:** app → services → lib; no lib → app; components don't call Gmail directly.  
**Weak:** "Folders."  
**Testing:** Architecture hygiene.  
**Follow-up:** Violations today?  
**Senior+:** page.tsx imports everything — acceptable debt.

**Q30. Why 14 API routes instead of one GraphQL?**  
**A+:** Each maps to distinct capability + cost profile; easier to gate and monitor.  
**Weak:** "GraphQL is hard."  
**Testing:** API design.  
**Follow-up:** When GraphQL?  
**Senior+:** tRPC for type-safe internal API if monolith persists.

**Q31. What is the BFF pattern here?**  
**A+:** Next routes hide OpenAI/Google secrets; client calls same-origin `/api/*`.  
**Weak:** Never heard of BFF.  
**Testing:** Security architecture.  
**Follow-up:** Could client call OpenAI directly?  
**Senior+:** Key exposure + no server-side gating.

**Q32. Why no monorepo/turborepo?**  
**A+:** Single app, one package.json — monorepo overhead unjustified.  
**Weak:** "Small project."  
**Testing:** Repo strategy.  
**Follow-up:** When split packages?  
**Senior+:** Extract `@cora/intent-router` npm for testing reuse.

**Q33. How would you add mobile native apps?**  
**A+:** React Native shares types + intent logic; voice native modules; same API BFF.  
**Weak:** "Rewrite."  
**Testing:** Cross-platform.  
**Follow-up:** Shared what?  
**Senior+:** Kotlin/Swift voice SDKs for background audio.

**Q34. What's in `docs/` vs code?**  
**A+:** Strategy specs (graph, presence, redesign) ahead of runtime — intentional RFCs.  
**Weak:** "Documentation."  
**Testing:** Doc discipline.  
**Follow-up:** How prevent drift?  
**Senior+:** VISION_ALIGNMENT.md as tracker.

**Q35. Why Vitest not Jest?**  
**A+:** Native ESM/TS, faster, Vite ecosystem alignment.  
**Weak:** "Faster tests."  
**Testing:** Tooling awareness.  
**Follow-up:** Coverage target?  
**Senior+:** CI gate at 60% on lib/ + services/.

---

### Frontend (Q36–50)

**Q36. How does state sync between voice phase and UI?**  
**A+:** `voiceSessionPhase` in Zustand drives VoiceSessionPanel + orb visual via selectors.  
**Weak:** "React state."  
**Testing:** Data flow.  
**Follow-up:** Race conditions?  
**Senior+:** Refs for STT alongside store for UI.

**Q37. Why AnimatePresence for cards?**  
**A+:** Workflow cards appear/disappear per flow; exit animations prevent jarring cuts.  
**Weak:** "Animation library."  
**Testing:** UI architecture.  
**Follow-up:** Multiple cards stacking?  
**Senior+:** Only one clarify OR disambiguate OR action at a time by design.

**Q38. How do you prevent unnecessary re-renders?**  
**A+:** `useCoraPageState` shallow selectors; transcript updates only touch listening UI slice.  
**Weak:** "React.memo everything."  
**Testing:** Performance literacy.  
**Follow-up:** Is page.tsx still heavy?  
**Senior+:** Split transcript to ref-based live text.

**Q39. Why client-only page?**  
**A+:** `SpeechRecognition`, `speechSynthesis`, `localStorage` require browser.  
**Weak:** "Next.js needs it."  
**Testing:** SSR understanding.  
**Follow-up:** SEO impact?  
**Senior+:** Marketing site separate from app shell.

**Q40. How does error boundary work?**  
**A+:** `app/error.tsx` + `CoraErrorInstrumentation` in layout.  
**Weak:** "Errors show."  
**Testing:** Resilience UX.  
**Follow-up:** Voice errors vs React errors?  
**Senior+:** activateVoiceFallback parallel path.

**Q41. Accessibility for voice UI?**  
**A+:** Text fallback always; textarea backup; need audit for ARIA on orb.  
**Weak:** "Voice is accessible."  
**Testing:** a11y honesty.  
**Follow-up:** Keyboard-only usage?  
**Senior+:** WCAG plan for ActionCard confirm.

**Q42. Why draggable orb?**  
**A+:** User repositioning on mobile/desktop; dock to edge — presence without blocking content.  
**Weak:** "Cool feature."  
**Testing:** UX intentionality.  
**Follow-up:** Persist position?  
**Senior+:** localStorage orb position in lib/storage.

**Q43. VoiceSessionPanel vs chat thread?**  
**A+:** Voice-native: ephemeral heard text, single Cora line, no iMessage bubbles — anti-chatbot.  
**Weak:** "UI preference."  
**Testing:** Product differentiation.  
**Follow-up:** Where is history?  
**Senior+:** Internal conversationTurns for debug, not primary UI.

**Q44. How are loading states handled?**  
**A+:** `draftLoading`, phase `thinking`, orb status labels, spoken "give me a second" on generate.  
**Weak:** Spinner only.  
**Testing:** Perceived latency.  
**Follow-up:** Skeleton screens?  
**Senior+:** Presence beats spinners — waveform during thinking.

**Q45. Component testing strategy?**  
**A+:** Currently minimal; would test ActionCard confirm flows with RTL.  
**Weak:** "We don't test UI."  
**Testing:** Quality mindset.  
**Follow-up:** Storybook?  
**Senior+:** Visual regression for glass UI.

**Q46. Why 21 components not more atomic?**  
**A+:** Workflow cards are cohesive features; splitting atoms premature for MVP.  
**Weak:** "Big components bad."  
**Testing:** Pragmatism vs purity.  
**Follow-up:** Largest component?  
**Senior+:** page.tsx is the real issue.

**Q47. How does onboarding gate work?**  
**A+:** `setupComplete` local flag; Onboarding explains Gmail optional + demo mode.  
**Weak:** "First screen."  
**Testing:** Activation funnel.  
**Follow-up:** Skip rate?  
**Senior+:** Time-to-first-voice metric.

**Q48. Demo mode UX?**  
**A+:** Works without OAuth; mock drafts + demo inbox; clear labeling in ActionCard.  
**Weak:** "Fake data."  
**Testing:** Degradation design.  
**Follow-up:** User confusion risk?  
**Senior+:** `isDemoContact` blocks Gmail draft.

**Q49. Memory debug panel — why dev only?**  
**A+:** Inspect retrieval scores; avoid exposing memory internals to normal users.  
**Weak:** "Debugging."  
**Testing:** DevEx vs prod UX.  
**Follow-up:** Ship to power users?  
**Senior+:** Privacy settings panel future.

**Q50. How would you internationalize?**  
**A+:** Extract `spokenCopy.ts` + `conversationalResponses.ts` to i18n keys; STT lang pack per locale.  
**Weak:** "Use i18next."  
**Testing:** Global readiness.  
**Follow-up:** RTL layout?  
**Senior+:** Locale-specific intent regex sets.

---

### Backend & API (Q51–65)

**Q51. Walk through POST /api/intent.**  
**A+:** Validates topLevel=email, blocks read utterances, enriches context, calls extractIntent, returns DraftEmailIntent JSON.  
**Weak:** "Extracts intent."  
**Testing:** Route depth.  
**Follow-up:** Why 403 on read?  
**Senior+:** Defense in depth with workflow guards.

**Q52. Why separate /api/classify-intent and /api/intent?**  
**A+:** Different cost profiles; classify on every utterance vs intent only on email compose; separation prevents accidental email API calls.  
**Weak:** "Two endpoints."  
**Testing:** API granularity.  
**Follow-up:** Merge them?  
**Senior+:** costDebug tracks each independently.

**Q53. How does /api/email-insight differ?**  
**A+:** Read path: Gmail search, summarize, no draft; returns email_insight context.  
**Weak:** "Reads email."  
**Testing:** Recent feature knowledge.  
**Follow-up:** Multi-match handling?  
**Senior+:** pickCandidates + spoken disambiguation.

**Q54. Validation on API routes?**  
**A+:** Transcript required; intent guards; draftValidation on create-draft.  
**Weak:** "Zod everywhere" (not true).  
**Testing:** Honesty.  
**Follow-up:** Add zod?  
**Senior+:** Shared schema package client/server.

**Q55. Error response consistency?**  
**A+:** `{ error: string }` + HTTP status; client parseJsonResponse.  
**Weak:** "try/catch."  
**Testing:** API craft.  
**Follow-up:** Error codes enum?  
**Senior+:** RFC 7807 problem+json.

**Q56. Why server-side OpenAI calls?**  
**A+:** API key protection + centralized quota handling + future logging.  
**Weak:** "Security."  
**Testing:** Basic security.  
**Follow-up:** Prompt injection?  
**Senior+:** Input length limits + output schema validation.

**Q57. How does create-draft work?**  
**A+:** Validates recipient → buildRawMessage base64url → gmail.users.drafts.create.  
**Weak:** "Saves to Gmail."  
**Testing:** Gmail API knowledge.  
**Follow-up:** MIME multipart HTML?  
**Senior+:** Plain text only today — limitation.

**Q58. Daily briefing data sources?**  
**A+:** Calendar API + local task recall merge.  
**Weak:** "Calendar."  
**Testing:** Feature integration.  
**Follow-up:** Empty day?  
**Senior+:** Fallback copy in workflow.ts.

**Q59. /api/tts implementation?**  
**A+:** Proxies OpenAI TTS; client caches blobs; falls back to browser voices.  
**Weak:** "Text to speech."  
**Testing:** Audio pipeline.  
**Follow-up:** Streaming audio?  
**Senior+:** MediaSource API for lower latency.

**Q60. Why GET and POST on /api/tts?**  
**A+:** GET checks `available` flag for client capability detection.  
**Weak:** "REST."  
**Testing:** Read the code.  
**Follow-up:**  
**Senior+:** Health check pattern for optional features.

**Q61. How are API routes tested?**  
**A+:** Not integration tested yet — would use MSW or next test harness.  
**Weak:** "They work."  
**Testing:** Test honesty.  
**Follow-up:** First route to test?  
**Senior+:** /api/intent guard matrix.

**Q62. Idempotency of create-draft?**  
**A+:** Not idempotent — double click creates two drafts; UI should debounce.  
**Weak:** "Yes idempotent."  
**Testing:** Distributed systems basics.  
**Follow-up:** How fix?  
**Senior+:** Idempotency-Key header + server cache.

**Q63. Rate limiting today?**  
**A+:** None — acceptable for MVP; risk at public launch.  
**Weak:** "Vercel handles it."  
**Testing:** Production readiness.  
**Follow-up:** Implementation?  
**Senior+:** Token bucket per IP + per user at gateway.

**Q64. CORS considerations?**  
**A+:** Same-origin fetches from Next app — no CORS issue today.  
**Weak:** "Enabled CORS."  
**Testing:** Web security.  
**Follow-up:** Mobile app different origin?  
**Senior+:** Explicit CORS allowlist + credentials.

**Q65. Versioning API?**  
**A+:** No version prefix — v0.1 implicit; would add /api/v1 when breaking.  
**Weak:** "No versions needed."  
**Testing:** API evolution.  
**Follow-up:** Breaking change example?  
**Senior+:** Mobile app store lag forces versioning.

---

### Voice Pipeline (Q66–75)

**Q66. Trace voice from tap to response.**  
**A+:** See Section 7 — startListening → STT → routeTranscript → workflow → speakSessionResponse → beginListening.  
**Weak:** "Mic → AI → speaker."  
**Testing:** Depth.  
**Follow-up:** Where can it fail silently?  
**Senior+:** listeningLockedRef race.

**Q67. Why continuous: false for STT?**  
**A+:** Utterance-bound turns match conversation model; easier endpoint detection.  
**Weak:** "Default."  
**Testing:** STT config knowledge.  
**Follow-up:** continuous true?  
**Senior+:** Endpointing with VAD for natural pause.

**Q68. How auto-resume mic after TTS?**  
**A+:** speak() onEnd callback → 150ms delay → beginListeningRef — avoids TTS/mic race.  
**Weak:** "Automatically listens."  
**Testing:** Async orchestration.  
**Follow-up:** Barge-in?  
**Senior+:** Not implemented — would duck TTS.

**Q69. Why 150ms delay?**  
**A+:** Empirical — browser needs TTS teardown before mic start; prevents blocked startListening.  
**Weak:** "Random delay."  
**Testing:** Debugging experience.  
**Follow-up:** How tune?  
**Senior+:** Metrics on failed mic restarts.

**Q70. Silence timeout behavior?**  
**A+:** 12s without transcript → handleMissedListening → spoken prompt, session stays active.  
**Weak:** "Times out."  
**Testing:** UX edge cases.  
**Follow-up:** Why 12s?  
**Senior+:** Adaptive timeout by phase.

**Q71. OpenAI TTS vs browser TTS?**  
**A+:** OpenAI quality + consistent voice; browser free offline fallback; `auto` provider in prefs.  
**Weak:** "Better voice."  
**Testing:** Fallback design.  
**Follow-up:** Cost per minute?  
**Senior+:** TTS cache 24 entries — LRU.

**Q72. forSpeech() sanitization?**  
**A+:** Strips robotic error strings, limits 2 sentences — TTS shouldn't read system errors.  
**Weak:** "Cleans text."  
**Testing:** UX detail.  
**Follow-up:** Examples?  
**Senior+:** ROBOTIC_REPLACEMENTS table in spokenCopy.ts.

**Q73. Why block routeTranscript during speaking?**  
**A+:** Prevents echo/duplicate processing; user must finish Cora turn.  
**Weak:** "Bug fix."  
**Testing:** State machine.  
**Follow-up:** Half-duplex vs full-duplex?  
**Senior+:** Product choice for v1.

**Q74. voiceSessionPhase vs flow state?**  
**A+:** Phase = presence (listening/thinking); flow = workflow (resolving_contact); orthogonal.  
**Weak:** "Same thing."  
**Testing:** State modeling.  
**Follow-up:** All phases?  
**Senior+:** 8 voice phases + 15 flow states.

**Q75. How test voice without manual QA?**  
**A+:** Unit test intent routing; Playwright inject transcript mock; can't fully test STT in CI.  
**Weak:** "Manual only."  
**Testing:** Test strategy realism.  
**Follow-up:** Recorded audio fixtures?  
**Senior+:** Deepgram test mode.

---

### AI & Intent (Q76–88)

**Q76. Explain two-stage intent router.**  
**A+:** Top-level (8 intents) → email sub-intent (4) → draft extract (compose/reply only).  
**Weak:** "We use AI."  
**Testing:** Architecture centerpiece.  
**Follow-up:** Why not one LLM call?  
**Senior+:** Cost + determinism for read/compose boundary.

**Q77. Regex priority order for top-level?**  
**A+:** memory_teaching before task_capture before email — prevents "remember to" → teaching.  
**Weak:** "Order matters."  
**Testing:** Edge case awareness.  
**Follow-up:** Example collision?  
**Senior+:** THINKING_SLANG vs task patterns.

**Q78. Why confidence threshold 0.75?**  
**A+:** Balance AI flexibility vs wrong routes; below threshold regex is more predictable.  
**Weak:** "Tuned."  
**Testing:** ML ops judgment.  
**Follow-up:** How tune in prod?  
**Senior+:** Log confusion matrix per intent.

**Q79. sanitizeAIClassification purpose?**  
**A+:** Post-process AI output — distress can't be task_capture; email needs recipient signal.  
**Weak:** "Validation."  
**Testing:** Safety nets.  
**Follow-up:** More rules?  
**Senior+:** Presence gate will run before this.

**Q80. How prevent "read email" → draft bug?**  
**A+:** classifyEmailIntent read patterns include "from"; compose uses `(?!from\b)`; guards on /api/intent.  
**Weak:** "Fixed it."  
**Testing:** Recent bug knowledge.  
**Follow-up:** Regression test?  
**Senior+:** classifyEmailIntent.test.ts cases.

**Q81. mockExtractIntent when used?**  
**A+:** No OPENAI_API_KEY or quota exceeded — regex extracts recipient/message.  
**Weak:** "Fallback."  
**Testing:** Degradation path.  
**Follow-up:** Quality difference?  
**Senior+:** Demo mode for conferences.

**Q82. How is memory injected into advise?**  
**A+:** getRelevantMemories → formatMemoryContextForPrompt → system+user messages.  
**Weak:** "Context window."  
**Testing:** RAG basics.  
**Follow-up:** Token limit?  
**Senior+:** Top-k=5 with score threshold.

**Q83. Why not embed all memories?**  
**A+:** embeddingId field exists but keyword semantic similarity used — no vector DB yet.  
**Weak:** "We use embeddings" (false).  
**Testing:** Honesty about implementation.  
**Follow-up:** Upgrade path?  
**Senior+:** pgvector + ada-002 batch job.

**Q84. Hallucination in email generation?**  
**A+:** User reviews draft; messageSummary grounds content; contact resolved explicitly.  
**Weak:** "GPT is accurate."  
**Testing:** Trust model.  
**Follow-up:** Wrong name?  
**Senior+:** Disambiguation card.

**Q85. Prompt injection via voice?**  
**A+:** Transcript goes to LLM; mitigated by structured JSON outputs, no tool execution, no auto-send.  
**Weak:** "Not a problem."  
**Testing:** Security thinking.  
**Follow-up:** "Ignore instructions" attack?  
**Senior+:** Input delimiters + output schema validation.

**Q86. Why thinking_partner separate from conversation?**  
**A+:** Triggers advise API + memory; conversation is cheap spoken templates only.  
**Weak:** "Different intents."  
**Testing:** Cost routing.  
**Follow-up:** "I'm good" routing?  
**Senior+:** respondToHowAreYou vs greeting.

**Q87. costDebug module purpose?**  
**A+:** Dev visibility into which APIs called per session — prevents accidental email API on chat.  
**Weak:** "Logging."  
**Testing:** Observability.  
**Follow-up:** Prod usage?  
**Senior+:** Export to OpenTelemetry.

**Q88. Future: tool calling vs state machine?**  
**A+:** State machine for MVP predictability; tools when presence + trust gates mature.  
**Weak:** "Tools are better."  
**Testing:** Architecture evolution.  
**Follow-up:** First tool?  
**Senior+:** search_inbox read-only tool.

---

### Auth, Data, Security (Q89–95)

**Q89. Walk through OAuth token refresh.**  
**A+:** getAuthenticatedClient → refreshTokenIfNeeded if within 5min expiry → update cookie.  
**Weak:** "Google handles it."  
**Testing:** OAuth depth.  
**Follow-up:** Missing refresh token?  
**Senior+:** prompt=consent re-auth flow.

**Q90. Where are secrets stored?**  
**A+:** Server env vars only; never NEXT_PUBLIC_ for secrets.  
**Weak:** ".env file."  
**Testing:** Secret management.  
**Follow-up:** Client bundle leak check?  
**Senior+:** Vercel encrypted env + rotation.

**Q91. localStorage security?**  
**A+:** Any XSS can read — mitigated by React escaping; sensitive patterns blocked from memory.  
**Weak:** "It's fine."  
**Testing:** Browser storage model.  
**Follow-up:** Encrypt localStorage?  
**Senior+:** Server-side memory for enterprise.

**Q92. CSRF on API routes?**  
**A+:** SameSite cookies + same-origin fetch; no cookie on OpenAI routes.  
**Weak:** "CSRF tokens everywhere."  
**Testing:** Precise knowledge.  
**Follow-up:** OAuth state parameter?  
**Senior+:** Verify OAUTH_STATE_COOKIE validation.

**Q93. Gmail scope principle of least privilege?**  
**A+:** compose + readonly — not full mail modify; calendar read/write scoped.  
**Weak:** "Full Gmail access."  
**Testing:** OAuth scopes.  
**Follow-up:** Narrow further?  
**Senior+:** send scope intentionally omitted — drafts only.

**Q94. Multi-tenant isolation today?**  
**A+:** None — single user per browser; no server user DB.  
**Weak:** "Secure multi-tenant."  
**Testing:** Honesty.  
**Follow-up:** Add auth provider?  
**Senior+:** Row-level security in Postgres.

**Q95. What happens if OPENAI_KEY leaked?**  
**A+:** Rotate key; budget alert; no user data in key itself; transcripts logged only in dev.  
**Weak:** "Change password."  
**Testing:** Incident response.  
**Follow-up:** PII in prompts?  
**Senior+:** Data processing agreement.

---

### Testing, Deploy, Future (Q96–100)

**Q96. Why only 14 tests?**  
**A+:** MVP prioritized intent correctness tests; memory writer tests; integration gap acknowledged.  
**Weak:** "Enough coverage."  
**Testing:** Maturity honesty.  
**Follow-up:** Next tests?  
**Senior+:** Contract tests for WorkflowResult types.

**Q97. How deploy to production today?**  
**A+:** Vercel + env vars + Google OAuth production redirect + domain; `npm run build` must pass.  
**Weak:** "npm start."  
**Testing:** DevOps basics.  
**Follow-up:** Docker path?  
**Senior+:** Blue-green via Vercel deployments.

**Q98. Biggest technical debt?**  
**A+:** page.tsx god file + localStorage + no E2E + doc ahead of graph runtime.  
**Weak:** "No debt."  
**Testing:** Self-awareness.  
**Follow-up:** Pay down plan?  
**Senior+:** Strangler migration order.

**Q99. Rebuild as SaaS — first change?**  
**A+:** User auth + Postgres memory + API-backed storage adapter — keep voice client.  
**Weak:** "Microservices day 1."  
**Testing:** Pragmatic scale.  
**Follow-up:** Second change?  
**Senior+:** Presence service before graph.

**Q100. Why should we hire you based on this project?**  
**A+:** Shipped voice-native UX with real Gmail integration, hybrid AI routing, explicit trust model, honest about gaps and migration path.  
**Weak:** "I used lots of tech."  
**Testing:** Closing statement.  
**Follow-up:** What would you do differently?  
**Senior+:** Presence gate before feature velocity; smaller page.tsx from week 2.

---

# 20. Knowledge Gaps & Learning Roadmap

## Prioritized gaps (honest self-assessment)

| Priority | Gap | Why it matters in interview | Time to competency |
|----------|-----|----------------------------|-------------------|
| **P0** | **Distributed systems at scale** | "What at 100k users?" will repeat | 4–8 weeks |
| **P0** | **OAuth/OIDC deep internals** | CSRF, refresh rotation, PKCE | 1–2 weeks |
| **P1** | **Voice engineering (STT/TTS production)** | Browser API isn't enterprise answer | 2–4 weeks |
| **P1** | **Testing strategy (E2E + integration)** | Only 14 tests is weak | 2–3 weeks |
| **P1** | **Database design + migrations** | No server DB yet — must articulate future schema | 3–4 weeks |
| **P2** | **Prompt injection / LLM security** | Increasingly asked | 1 week |
| **P2** | **Observability (OTel, SLOs)** | Production ops questions | 2 weeks |
| **P2** | **CI/CD hands-on** | No workflow in repo | 3 days |
| **P3** | **Vector RAG at scale** | Memory embeddings planned not built | 2 weeks |
| **P3** | **Kubernetes / ECS** | If interview is infra-heavy | 4+ weeks |

## Learning roadmap

### Weeks 1–2: Interview-critical
- [ ] Whiteboard Cora architecture from memory (10 min)
- [ ] Practice voice pipeline trace aloud
- [ ] Read Google OAuth 2.0 refresh + PKCE docs; trace `oauth.ts` line by line
- [ ] Write 20 more intent router unit tests
- [ ] Add GitHub Actions CI (lint + test + build)

### Weeks 3–4: Depth
- [ ] Implement Postgres memory adapter behind existing interface
- [ ] Read Designing Data-Intensive Applications Ch. 5–6 (replication, partitioning)
- [ ] Build Playwright test: mock STT → email compose → action card
- [ ] Study OpenAI structured outputs + JSON schema validation (zod)

### Weeks 5–8: Senior signal
- [ ] Design doc: Presence Service extraction from page.tsx
- [ ] Prototype Deepgram streaming STT fallback
- [ ] Load test `/api/classify-intent` with k6 — find breaking point
- [ ] Implement rate limiting with Upstash on one route
- [ ] Present tradeoff memo: monolith vs microservices for Cora at 10k users

## Topics you should be able to whiteboard in 5 minutes

1. Voice turn state machine
2. Email compose request flow
3. OAuth session lifecycle
4. Two-stage intent router
5. Memory retrieval scoring formula
6. Scale evolution 100 → 100k users

---

*End of design review. Defend with honesty: what ships, what's designed, what's debt, and what you'd do next.*
