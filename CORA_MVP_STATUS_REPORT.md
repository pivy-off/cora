# Cora MVP — Engineering Status Report

**Generated:** July 12, 2026  
**Version:** 0.1.0  
**Branch:** `main` (last commit: `61f52fb` — redesign doc only)  
**Build health:** `npm run lint` ✔ · `npm run build` ✔ (18 routes) · `npm test` ✔ (14/14)

---

## 1. Current Project State

### What is already implemented

Cora is a **single-page, voice-first Next.js app** with a draggable orb, glass UI, and a hybrid intent-routing pipeline. The core product loop works:

**Tap orb → speak → classify intent → respond (voice + ephemeral UI cards) → confirm before Gmail draft**

Major implemented areas:

| Area | Status |
|------|--------|
| Voice session (STT/TTS, auto turn-taking) | Implemented |
| Top-level intent routing (regex + optional OpenAI) | Implemented |
| Email sub-intent routing (read / summarize / reply / compose) | Implemented (uncommitted) |
| Email draft workflow with contact resolution | Implemented |
| Gmail OAuth + encrypted session cookies | Implemented |
| Gmail draft creation (never auto-send) | Implemented |
| Email read/summarize via `/api/email-insight` | Implemented (uncommitted) |
| Daily briefing (calendar + mock fallback) | Implemented |
| Task capture + local task memory | Implemented |
| Long-term memory system (`lib/memory/`, 8 categories) | Implemented |
| Thinking partner + `/api/advise` with memory context | Implemented |
| Demo mode (no Google credentials) | Implemented |
| Cost safeguards (blocks duplicate `/api/intent` calls) | Implemented |

### What works end-to-end

These paths are verified by build + unit tests and are wired through `app/page.tsx` → `runCoraWorkflow()`:

1. **Demo email draft** — Onboarding → Try Demo → orb → "Email Sabrina…" → clarify if needed → ActionCard → Save Demo Draft → local history
2. **Gmail draft** (with env + OAuth) — Connect Gmail → voice compose → contact resolve → ActionCard → Create Gmail Draft
3. **Voice conversation** — Greeting, small talk, thinking-partner distress copy, auto-resume mic after TTS
4. **Task capture** — "Remind me to…" → spoken confirmation → `lib/taskMemory` (localStorage)
5. **Memory teaching** — "Remember that I prefer…" → `lib/memory/writer`
6. **Daily briefing** — "What do I have today?" → DailyBriefingCard (real calendar if connected, else mock)
7. **Email read/summarize** — "Read the email from MLT" → spoken summary via `/api/email-insight` (demo inbox fallback without Gmail)

### What is partially implemented

| Feature | Gap |
|---------|-----|
| **Calendar (voice)** | `handleCalendarIntent()` returns a stub; no scheduling agent |
| **Calendar (data)** | `getUpcomingEvents()` works; used in briefing, not in voice calendar intent |
| **Email reply** | Classified as `email_reply` and routes to draft flow, but no thread-context reply from `activeEmailContext` |
| **Google Contacts** | Scopes requested; contacts come from Gmail recent senders, not People API |
| **Conversation history** | `conversationTurns[]` stored (max 12) but **not rendered** — voice-native UI shows ephemeral `sessionCoraLine` / `sessionContextLine` only |
| **Memory** | Retrieval + teaching work; no vector DB, no server sync |
| **TTS quality** | Browser SpeechSynthesis default; OpenAI TTS (`nova`) when key set |
| **Settings** | Voice mute, sounds, drafts drawer only — no dedicated settings page |
| **Theme** | Single light glass theme — no dark mode or user theme picker |
| **Multi-agent** | `toolRouter.ts` is a stub, not wired into runtime |

### What is broken / risky

Nothing fails compile or build. Runtime risks:

| Issue | Severity | Notes |
|-------|----------|-------|
| **Large uncommitted diff** | High (shipping) | ~19 modified files + new email-insight module not on `main`/remote |
| **Web Speech API variance** | Medium | Chrome best; Safari/mobile mic/STT flaky; no native fallback beyond text input |
| **`.next` cache corruption** | Low | Documented in README; `npm run dev:clean` fixes |
| **`sessionGreeted` reset order** | Fixed | Was clearing greeting immediately; fixed in working tree |
| **Email read → draft misroute** | Fixed | "email from X" now routes to READ, not compose (uncommitted) |
| **`AmbientControls.tsx`** | Dead code | Component exists, never imported |
| **`services/speech/index.ts`** | Dead code | Pluggable STT/TTS stub, unused |
| **`toolRouter.ts`** | Dead code | Not called from workflow |

---

## 2. Project Structure

### Folder layout

```
Cora/
├── app/
│   ├── layout.tsx          # Root layout, metadata, global CSS
│   ├── page.tsx            # Entire product UI + orchestration (~1,304 lines)
│   ├── error.tsx           # Error boundary
│   └── api/                # 14 server routes (see routing below)
├── components/             # 21 React components (orb, cards, onboarding, glass UI)
├── hooks/                  # Speech + page state selectors
├── lib/                    # Client utilities, memory, contacts, storage, copy
├── services/
│   ├── ai/                 # Intent extraction, email generation, email insight
│   ├── gmail/              # OAuth drafts, inbox search, demo inbox
│   ├── google/             # OAuth client + encrypted session (jose)
│   ├── calendar/           # Google Calendar read/create (foundation)
│   └── orchestration/      # Workflow runner, intent classifiers, handlers
├── store/
│   └── coraStore.ts        # Zustand global state (~295 lines)
├── styles/
│   └── globals.css         # Tailwind v4 + glass design tokens
├── docs/                   # Vision, constitution, intent test tables
└── scripts/                # verify-env.sh, reconstruct-history.sh
```

**Scale:** ~128 TS/TSX source files · `app/page.tsx` is the god file · no server database

### Major components

| Component | Role |
|-----------|------|
| `CoraOrb` | Draggable/dockable/hideable voice trigger; visual states (idle/listen/think/speak) |
| `VoiceSessionPanel` | Voice-native surface: heard line, Cora line, context line, waveform |
| `Onboarding` | First-run overlay ("Meet Cora") with demo vs Gmail connect |
| `ActionCard` | Email draft review + edit + confirm (Gmail or demo) |
| `ClarifyCard` | Missing recipient/message/email clarify steps |
| `ContactDisambiguationCard` | Pick among multiple contacts |
| `DailyBriefingCard` | Today's events, priorities, deadlines |
| `DraftHistory` | Local saved drafts drawer |
| `ProductControls` | Voice mute, sounds, Type, Saved drafts, dev Mem debug |
| `AuthStatus` | Gmail connection badge + connect/disconnect |
| `GlassBackground` | Ambient gradient backdrop |
| `CoraModeHints` / `DemoSuggestions` | Idle utterance chips |
| `MemoryDebugPanel` | Dev-only memory seed/debug (not in production UX) |

### Routing architecture

**App Router — effectively one page:**

| Route | Type | Purpose |
|-------|------|---------|
| `/` | Static | Entire product (onboarding overlay + orb + cards) |
| `/api/advise` | Dynamic | LLM thinking partner with memory context |
| `/api/auth/google` | Dynamic | Start OAuth |
| `/api/auth/google/callback` | Dynamic | OAuth callback → encrypted cookie |
| `/api/auth/logout` | Dynamic | Clear session |
| `/api/auth/status` | Dynamic | Connection state |
| `/api/calendar/events` | Dynamic | Upcoming events JSON |
| `/api/classify-intent` | Dynamic | Top-level AI intent (client-called) |
| `/api/contacts` | Dynamic | Gmail recent contacts or mock |
| `/api/create-draft` | Dynamic | Gmail draft creation |
| `/api/daily-briefing` | Dynamic | Briefing payload |
| `/api/email-insight` | Dynamic | Email read/summarize (new, uncommitted) |
| `/api/generate-email` | Dynamic | Email body generation |
| `/api/intent` | Dynamic | Draft intent extraction (guarded — email compose/reply only) |
| `/api/tts` | Dynamic | OpenAI TTS audio |

**Client orchestration flow:**

```
User taps orb / speaks
  → useCoraVoice STT
  → processTranscript (page.tsx)
  → classifyTopLevelIntent
  → switch on top-level intent:
      email → classifyEmailIntent
        read/summarize → /api/email-insight → speak
        compose/reply   → runAdaptiveEmailWorkflow → /api/intent + /api/generate-email → ActionCard
      thinking_partner → /api/advise + memory → speak
      daily_briefing   → /api/daily-briefing → DailyBriefingCard
      task/memory/conversation → intentHandlers (local) → speak
```

---

## 3. Current Features Matrix

| Feature | Status | Notes |
|---------|--------|-------|
| **Landing page** | ⚠️ Partial | No separate marketing URL; onboarding overlay + idle "What's on your mind?" on `/` |
| **Orb** | ✅ Working | Drag, dock, hide, visual states, tap-to-speak |
| **Voice input** | ✅ Working | Web Speech API; 14s listen timeout; text fallback in clarify/fallback flows |
| **Speech output** | ✅ Working | Browser TTS default; OpenAI nova when OPENAI_API_KEY set |
| **Intent parsing** | ✅ Working | Hybrid regex + optional AI; cost guards block wrong API calls |
| **Email drafting** | ✅ Working | Compose, follow-up, clarify, disambiguate, tone inference |
| **Gmail integration** | ✅ Working | OAuth, drafts, inbox search (read); requires env vars |
| **Calendar** | ⚠️ Partial | Events API + briefing integration; voice "calendar" intent is a stub |
| **Memory** | ⚠️ Partial | 8-category local memory + task memory + interaction history; no sync/vectors |
| **Authentication** | ✅ Working | Google OAuth via encrypted httpOnly cookie (jose); demo works without |
| **Conversation history** | ⚠️ Partial | Stored in Zustand (conversationTurns, max 12) but NOT shown in UI by design |
| **Confirmation cards** | ✅ Working | ActionCard, ClarifyCard, ContactDisambiguationCard, DailyBriefingCard |
| **Settings** | ⚠️ Partial | Voice/sounds toggles + draft history; no settings page or account prefs |
| **Theme** | ⚠️ Partial | Polished single light glass theme; no dark mode or theme switcher |
| **Mobile responsiveness** | ⚠️ Partial | 100dvh, safe-area insets, responsive card widths; Web Speech weak on iOS |

---

## 4. Technical Stack

| Layer | Choice |
|-------|--------|
| **Framework** | Next.js 15.5 (App Router), React 19, TypeScript 5.8 |
| **Styling** | Tailwind CSS v4, custom CSS variables in globals.css |
| **Animation** | Framer Motion 12 |
| **State** | Zustand 5 (store/coraStore.ts) + localStorage prefs |
| **APIs** | OpenAI (intent, email, advise, TTS), Google Gmail + Calendar (googleapis), Web Speech API |
| **Auth** | Custom Google OAuth; session encrypted with GOOGLE_SESSION_SECRET via jose |
| **Database** | None — localStorage (client) + httpOnly cookie (server session) |
| **Testing** | Vitest 3 — 14 unit tests (lib/memory, classifyEmailIntent) |
| **Lint** | ESLint 9 + eslint-config-next |
| **Deployment** | Next.js standard output; no vercel.json; no GitHub Actions CI |

### Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| NEXT_PUBLIC_APP_URL | Yes (OAuth) | App base URL for redirects/metadata |
| GOOGLE_SESSION_SECRET | Yes (OAuth) | Encrypt session cookie |
| GOOGLE_CLIENT_ID | Yes (Gmail) | OAuth client |
| GOOGLE_CLIENT_SECRET | Yes (Gmail) | OAuth secret |
| GOOGLE_REDIRECT_URI | Yes (Gmail) | Must match Google Console exactly |
| OPENAI_API_KEY | Optional | Smarter intent/email/advise/TTS; regex/mock fallbacks without |

Verify locally: `npm run verify:env` (reads `.env.local`).

---

## 5. Known Issues

### Compile / build / test

| Check | Result |
|-------|--------|
| TypeScript / build | ✔ Clean |
| ESLint | ✔ Clean |
| Vitest | ✔ 14/14 passing |
| Broken imports | None detected |

### Runtime / product gaps

- Calendar voice intent returns "Calendar's not wired up yet"
- Email reply does not thread from activeEmailContext automatically
- Google People API scoped but not implemented (lib/contacts.ts TODO)
- Safari / mobile voice unreliable without text fallback
- No E2E or integration tests for OAuth, Gmail, or voice flows
- No CI pipeline — regressions caught only manually

### TODOs in code (6)

| File | TODO |
|------|------|
| services/calendar/index.ts | Scheduling agent, timezone, chrono-node, freebusy |
| services/orchestration/toolRouter.ts | Execute tool calls with confirmation gate |
| services/speech/index.ts | Pluggable STT/TTS backends |
| lib/interactionMemory.ts | Vector DB embeddings |
| lib/contacts.ts | Google Contacts API |

### Dead / unused code

- components/AmbientControls.tsx — not imported
- services/speech/index.ts — not imported
- services/orchestration/toolRouter.ts — not called from workflow
- runFullEmailWorkflow — exported alias, thin wrapper

### Git / shipping state

**Uncommitted working tree** (not on remote):

- Modified: page.tsx, VoiceSessionPanel, coraStore, workflow, intent classifiers, Gmail, styles, etc.
- New: app/api/email-insight/, classifyEmailIntent.ts, emailReadFlow.ts, emailInsight.ts, tests

This is the most important non-code blocker for shipping today.

---

## 6. Deployment Readiness (Vercel)

### Can it deploy right now?

**Yes, technically** — `npm run build` succeeds and Next.js 15 is Vercel-native.

### Blockers before a real public MVP

| # | Blocker | Action |
|---|---------|--------|
| 1 | Uncommitted changes | Commit + push email read + voice-native work |
| 2 | Vercel env vars | Set all 5 Google vars + OPENAI_API_KEY + production NEXT_PUBLIC_APP_URL |
| 3 | OAuth redirect URI | Add https://your-domain/api/auth/google/callback in Google Console |
| 4 | Google OAuth consent | App in "Testing" limits to test users; publish or add testers |
| 5 | HTTPS + mic | Vercel provides HTTPS (required for mic); test on target browsers |
| 6 | No smoke tests in CI | Manual QA checklist before sharing link |
| 7 | Demo vs prod story | Without Google env, demo mode works; with env, Gmail required for real drafts |
| 8 | Cookie/session on Vercel | GOOGLE_SESSION_SECRET must be stable across deploys |

### Not blockers but worth knowing

- No vercel.json needed for basic deploy
- No edge runtime requirements
- No database migrations
- OpenAI optional — app degrades gracefully to regex/mock

---

## 7. Recommendation — Highest-Impact MVP in 3 Hours

Given ~3 hours, optimize for **one polished demo path a stranger can try in 60 seconds**, not new features.

### Hour 1 — Ship what you have (45 min commit/deploy, 15 min env)

1. Commit and push the uncommitted voice-native + email-read work (it builds and tests clean).
2. Deploy to Vercel with production env vars and updated Google redirect URI.
3. Run verify:env equivalent on Vercel dashboard.

### Hour 2 — Polish the golden path (pick ONE narrative)

**Recommended demo script (works without Gmail):**

1. Onboarding → Try Demo Mode
2. Tap orb → "I'm overwhelmed — help me think through tonight." (thinking partner)
3. "Remind me to submit the form tomorrow." (task capture)
4. "Email Sabrina and tell her I completed the onboarding form." (draft → ActionCard → Save Demo Draft)
5. "Read the email from Egencia" or "Check my email about my flight" (email insight demo inbox)

**If Gmail is configured**, swap step 4–5 for real draft + real inbox read.

**Do not spend time on:** calendar scheduling, dark theme, settings page, refactoring page.tsx, vector memory.

### Hour 3 — QA + presentation (30 min test, 30 min assets)

| Priority | Task |
|----------|------|
| P0 | Voice loop: orb → speak → TTS → mic reopens (Chrome desktop) |
| P0 | Demo email draft end-to-end |
| P0 | Email read does NOT open draft card |
| P1 | Onboarding copy + idle hints feel intentional |
| P1 | Record 30–60s screen capture for README/LinkedIn |
| P2 | Mobile spot-check (expect voice limitations; ensure Type fallback works) |

### What "polished MVP" means today

**In scope:**
- Demo mode golden path
- Voice-native session UX
- Email read vs draft separation
- Gmail draft confirm flow
- Deployed Vercel URL

**Out of scope:**
- Calendar scheduling agent
- Full conversation thread UI
- Google Contacts API
- Dark theme / settings page
- Multi-agent orchestration

### Success criteria for end of day

- Public URL loads onboarding in under 3s
- Demo user completes voice → draft → confirm without instructions
- "Read email from X" speaks a summary, never shows ActionCard
- main on remote matches local build
- README has working link + one demo GIF or Loom

---

## Summary

Cora is **closer to shippable than it looks**: build is green, core voice + email + memory loops work, and the recent email-read fix removes a major product bug. The main gap is **operational** — a large uncommitted diff, no CI, and Vercel/OAuth production config — not architectural collapse.

For a 3-hour polish sprint: **commit → deploy → nail one demo script → manual QA on Chrome**. That yields a credible MVP link you can share today; calendar, settings, and conversation history UI can wait for the next sprint.
