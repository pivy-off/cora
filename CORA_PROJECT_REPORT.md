# CORA PROJECT — FULL STATUS REPORT

**Generated:** May 24, 2026  
**Workspace:** `/Users/pivy/Desktop/Cora`  
**Version:** 0.1.0 (MVP)  
**Build:** lint ✔ · build ✔ (Next.js 15.5.18)

> Open this file → **Select All (Cmd+A)** → **Copy (Cmd+C)**

---

## 1. WHAT CORA IS

**Product:** Voice-first chief of staff — a life operating system, not a chatbot, email tool, or task manager.

**Category (being defined):** Life State Infrastructure / Commitment OS / Personal Situational Awareness Engine.

**Five modes (product framing):**
- **Talk** — think it through
- **Remember** — tasks & reminders
- **Plan** — your day
- **Act** — email & follow-ups
- **Review** — catch up

**Core thesis:** Humans experience life as commitments, relationships, open loops, and uncertainty — not tasks. Cora restores coherence and situational awareness. Presence before intelligence. Trust before autonomy.

---

## 2. STRATEGY & ARCHITECTURE DOCUMENTS (written)

| Document | Path | Purpose |
|----------|------|---------|
| Product Foundations | `CORA_FOUNDATIONS.md` | Category thesis, principles, north star metrics, competitive positioning |
| Constitution | `docs/CORA_CONSTITUTION.md` | Philosophy, personality, challenge rule, proactivity, reflection |
| Vision | `docs/CORA_VISION.md` | Assistant behavior, trust model, 4-layer memory |
| Design Principles | `docs/CORA_DESIGN_PRINCIPLES.md` | Orb, voice, calm tech, UX manifesto |
| Thesis v1 | `docs/vision/CORA_THESIS_V1.md` | Life OS one-pager |
| Commitment Graph | `docs/CORA_COMMITMENT_GRAPH.md` | Graph data model (commitments > tasks), Life Graph moat |
| Presence System | `docs/CORA_PRESENCE_SYSTEM.md` | Voice blueprint: 6 states, ACK framework, "Bro I'm cooked" walkthrough |
| Life State Model | `docs/CORA_LIFE_STATE_MODEL.md` | Situational awareness engine, 5 postures (thriving → critical) |
| Vision Alignment | `docs/VISION_ALIGNMENT.md` | Shipped vs roadmap tracker |
| Dev OS | `docs/CORA_DEVELOPMENT_OPERATING_SYSTEM.md` | Engineering process |
| Agent guide | `AGENTS.md` | Quick pointer for AI/dev contributors |

**Test / validation docs:**
- `docs/INTENT_ROUTER_TESTS.md`
- `docs/ADAPTIVE_EMAIL_TESTS.md`
- `docs/CONTACT_RESOLUTION_TESTS.md`
- `docs/SPRINT_3_5_VALIDATION.md`

---

## 3. TECH STACK

- **Next.js 15** (App Router) · **React 19** · **TypeScript 5.8**
- **Tailwind CSS v4** · **Framer Motion** · **Zustand**
- **Web Speech API** — STT + browser TTS
- **OpenAI** (optional) — classify-intent, email generation, TTS (nova)
- **Google APIs** — Gmail OAuth, drafts, contacts; Calendar foundation
- **jose** — encrypted session cookies
- **Local-first storage** — localStorage for memory, tasks, preferences

---

## 4. REPO STRUCTURE

```
app/
  page.tsx                    # Main voice workflow shell (~1200 lines)
  layout.tsx, error.tsx
  api/
    auth/google, callback, logout, status
    classify-intent           # Top-level intent (AI + fallback)
    intent                      # Email intent only (gated)
    generate-email, create-draft
    contacts, daily-briefing, calendar/events, tts

components/
  CoraOrb.tsx                 # Draggable/dockable/hideable presence
  VoiceSessionPanel.tsx       # Thread, waveform, live transcript, text input
  Waveform.tsx, GlassBackground.tsx
  ActionCard, ClarifyCard, ContactDisambiguationCard
  DailyBriefingCard, DraftHistory, Onboarding
  CoraModeHints, DemoSuggestions, ProductControls
  TextFallback, AuthStatus, OrbStatus, StatusPill, DockHandle

hooks/
  useCoraVoice.ts             # STT + TTS orchestration
  useSpeechRecognition.ts     # Web Speech STT
  useSpeechSynthesis.ts       # Browser + OpenAI TTS, dedup
  useCoraPageState.ts         # Zustand selectors

store/
  coraStore.ts                # Flow, voice session, conversation thread

services/
  orchestration/
    classifyTopLevelIntent.ts # Hybrid AI + regex router
    classifyTopLevelIntentAI.ts
    workflow.ts               # runCoraWorkflow, email path gating
    intentHandlers.ts         # Conversation, thinking partner, tasks, etc.
    adaptiveEmailFlow.ts      # Trust-tier email workflow
    toolRouter.ts             # Multi-agent stub
  ai/ intent.ts, email.ts
  gmail/, google/oauth, google/session
  calendar/, speech/

lib/
  conversationalResponses.ts  # Varied human copy pools
  coraModes.ts                  # Talk/Remember/Plan/Act/Review
  taskMemory.ts, taskCapture.ts, taskRecall.ts
  memory.ts, memoryTeaching.ts
  relationshipMemory.ts, contactMemory/, contactResolution.ts
  toneMemory/, toneInference.ts
  assistantCopy.ts, spokenCopy.ts, coraVoiceProfile.ts
  costDebug.ts, openaiQuota.ts, trust.ts
  types.ts, storage.ts, context.ts, ...

styles/globals.css            # Glass orb, warm gradients, session bubbles
```

---

## 5. FEATURES SHIPPED (working in app)

### Voice & presence (Presence Rescue sprint)
- **Orb tap** activates voice session
- **Conversation thread** — user + Cora turns visible (`conversationTurns[]`)
- **No Continue button** in normal conversation — mic reopens after TTS
- **States:** idle, greeting, listening, thinking, speaking, ready, fallback
- **Live transcript** while user speaks
- **Waveform** animation (listen/speak)
- **Always-on text input** in session panel
- **Varied conversational responses** — no repeated "I'm here..."
- **Distress handling** — "bro I'm cooked", "I'm good", overwhelmed → Talk, not workflow menu
- **Session persists** — no homepage reset between turns
- **Hide orb** ends session
- **Silence timeout** → ready (not aggressive fallback) when session active

### Intent routing (hybrid)
**Priority order:** memory_teaching → thinking_partner → task_capture → daily_briefing → calendar → conversation → email → unknown

- **AI first** via `/api/classify-intent`, **regex fallback** on failure/429
- **Email only** hits `/api/intent` (client + server 403 for non-email)
- **One classify call per message** (cost safeguards)
- Handlers: conversation, thinking partner, task capture, memory teaching, calendar stub, unknown

### Email workflow (Act mode)
- Voice → contact resolution → tone inference → draft generation → ActionCard review
- **Never auto-send** — user confirms draft
- **Adaptive trust tiers** — ask email → confirm → skip on 3+ uses
- Clarify flows (yes/no, email, message)
- Contact disambiguation
- Gmail OAuth → real drafts OR local mock drafts
- Demo mode without Google credentials

### Memory (local-first)
- **Interaction memory** — past emails, tone by recipient
- **Contact memory** — aliases, confidence, confirmed contacts
- **Task memory** — capture, due dates, reminders, categories
- **Relationship memory** — types (advisor, friend, recruiter…), importance
- **Tone memory** — per-recipient learning
- **Memory teaching** — "remember that I prefer…"

### UI / product
- Onboarding v3, demo mode
- Five mode hints on idle homepage
- Glass aesthetic, living orb (breathe, state halos)
- Draft history panel
- Daily briefing card (API + UI shell)
- Product controls (voice toggle, sounds, drafts) hidden during active session
- Auth status badge, Gmail connect/disconnect

### Cost & reliability
- `[cora-cost]` dev logging (`lib/costDebug.ts`)
- TTS dedup (`useSpeechSynthesis.ts`)
- 429 fallbacks: classify→regex, intent→mock, TTS→browser
- Fetch/json hardening, error instrumentation
- `npm run verify:env`, `npm run dev:clean`

---

## 6. API ROUTES

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/auth/google` | GET | Start OAuth |
| `/api/auth/google/callback` | GET | OAuth callback |
| `/api/auth/logout` | POST | Sign out |
| `/api/auth/status` | GET | Connection status |
| `/api/classify-intent` | POST | Top-level intent (OpenAI) |
| `/api/intent` | POST | Email intent only (gated) |
| `/api/generate-email` | POST | Draft body generation |
| `/api/create-draft` | POST | Gmail or local draft |
| `/api/contacts` | GET | Gmail + memory contacts |
| `/api/daily-briefing` | POST | Briefing assembly |
| `/api/calendar/events` | GET | Calendar foundation |
| `/api/tts` | POST | OpenAI TTS |

---

## 7. VOICE PIPELINE (runtime)

```
Orb tap → startListening()
  → greeting once (respondToCasualGreeting) → Listening
  → STT transcript → routeTranscript()
  → append user turn → classifyTopLevelIntent() [once]
  → runCoraWorkflow()
      email → runEmailWorkflow() → /api/intent
      else → intentHandlers → type: "speak"
  → speakSessionResponse() → TTS → auto beginListening() if session active
```

**Key files:** `app/page.tsx`, `hooks/useCoraVoice.ts`, `store/coraStore.ts`, `components/VoiceSessionPanel.tsx`

---

## 8. WHAT IS DESIGNED BUT NOT FULLY IMPLEMENTED

| Spec | Doc | Code status |
|------|-----|-------------|
| Commitment Graph (source of truth) | `CORA_COMMITMENT_GRAPH.md` | Tasks still flat `TaskRecord`; graph not built |
| Life State Score / 5 postures | `CORA_LIFE_STATE_MODEL.md` | Not computed in runtime |
| Understanding state (presence) | `CORA_PRESENCE_SYSTEM.md` | Collapsed into thinking; no `classifyPresence()` |
| Presence gate before intent router | `CORA_PRESENCE_SYSTEM.md` | Router still runs on all messages |
| Acting state (distinct UI phase) | `CORA_PRESENCE_SYSTEM.md` | Workflow cards, not dedicated phase |
| Relationship labels in UI | `VISION_ALIGNMENT.md` | Schema partial, no UI |
| Follow-up intelligence | Vision | Partial (follow_up intent exists) |
| Calendar scheduling agent | README roadmap | Events API only |
| Vector memory / embeddings | Stubs in memory.ts | Not active |
| Multi-agent orchestration | toolRouter.ts | Stub |
| Wake word / mobile | Roadmap | Not started |
| `lib/presence/`, `lib/lifeState/`, `lib/graph/` | Specs | Not created |

---

## 9. GIT STATUS (as of report date)

**Branch:** `main` (ahead of origin by 18 commits — not pushed)

**Recent commits:**
```
c25a938 docs: add Cora thesis v1
360a8bf fix: prevent duplicate OpenAI calls and add cost safeguards
566e78e feat: add AI-powered top-level intent router
cdf34ea feat: add top-level intent router and thinking partner mode
a149d4e feat: add adaptive email workflow and clarification flow
cf675ce feat: improve speech synthesis and voice quality
d09e491 feat: add tone, relationship, and task memory foundations
e3ce72d feat: add safe contact resolution and recipient validation
00600fa fix: harden API fetch handling and JSON parsing
d60b9b8 chore: add env verification script and dev clean command
c0ad8ee docs: add Cora constitution, vision, and product principles
```

**Uncommitted:** Presence Rescue, product reframe, strategy docs (~27 modified + new files). Run `git status` for current list.

---

## 10. BUILD & QUALITY

```
npm run lint  → ✔ No ESLint warnings or errors
npm run build → ✔ Compiled successfully
Homepage bundle: ~76 kB (178 kB First Load JS)
16 routes (1 page + 15 API)
```

**Run locally:**
```bash
npm install
npm run dev          # http://localhost:3000
npm run dev:clean    # kill port 3000, clear .next, restart
npm run verify:env   # check .env.local
```

**Env (see `.env.local.example`):**
- Required for Gmail: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_SESSION_SECRET`, `NEXT_PUBLIC_APP_URL`
- Optional: `OPENAI_API_KEY` (smarter routing + email + TTS)

---

## 11. PRODUCT PRINCIPLES (summary)

1. Life is commitments, not tasks
2. Presence before intelligence
3. Trust before autonomy — confirm before external action
4. Conversation before configuration
5. Memory before menus — fewer questions over time
6. Human first, organize second — listen before task capture
7. Orb is presence, not a button
8. Email is Act, not the product center
9. No productivity theater, no guilt lists
10. Route late, acknowledge first

---

## 12. NORTH STAR METRICS (from foundations)

**Primary:** Resolved important matters per unit of user effort

**Anti-metrics (do not optimize):** messages/session, tasks created, notification-driven DAU, auto-actions taken, time-in-app

---

## 13. COMPETITIVE POSITION

**Not competing with:** Todoist, Superhuman, ChatGPT app, Siri

**Creating:** Personal Life Graph / Commitment management / Situational awareness for one human life

**Moat thesis:** Compounding confirmed life context + trust through restraint + voice-native continuous sessions

---

## 14. RECOMMENDED NEXT STEPS (engineering)

1. Commit Presence Rescue + strategy docs (large uncommitted diff)
2. Implement `lib/presence/classifyPresence.ts` — gate router on vent/distress
3. Add `understanding` phase to `VoiceSessionPhase`
4. Stub `lib/lifeState/computeLifePosture.ts` from task + session signals
5. Begin Commitment Graph Phase 0 — dual-write tasks → commitments
6. Push commits to remote when ready
7. Manual test: 2-minute voice conversation without Continue; "bro I'm cooked"; email path still confirms

---

## 15. DOCUMENT READING ORDER (for new contributors)

1. `CORA_FOUNDATIONS.md` — why we exist
2. `docs/CORA_PRESENCE_SYSTEM.md` — how voice should feel
3. `docs/CORA_LIFE_STATE_MODEL.md` — situational awareness model
4. `docs/CORA_COMMITMENT_GRAPH.md` — data model future
5. `docs/CORA_CONSTITUTION.md` — personality & behavior
6. `docs/VISION_ALIGNMENT.md` — what's actually shipped
7. `README.md` + `README_GMAIL_SETUP.md` — run & configure

---

## 16. ONE-PARAGRAPH ELEVATOR PITCH

Cora is a voice-first chief of staff that helps ambitious people stay coherent when life gets too complex to hold in their head. Instead of another task app or chatbot, Cora maintains situational awareness across commitments, relationships, and time — through a living orb you talk to naturally. It listens first, routes late, remembers who matters, drafts email when you ask (never auto-sends), and keeps conversation flowing without mechanical buttons. The long-term vision is Life State Infrastructure: a personal Life Graph that compounds trust and context over months, making Cora feel less like software and more like someone who knows your situation.

---

**End of report.**
