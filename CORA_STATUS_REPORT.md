# CORA — STATUS REPORT (Latest)

**Generated:** March 2026  
**Version:** 0.1.0 MVP  
**Branch:** `main` (19 commits ahead of origin, largely uncommitted)  
**Quality:** `npm test` ✔ (7/7) · `npm run lint` ✔ · `npm run build` ✔

---

## WHERE WE STAND (one paragraph)

Cora is a voice-first chief of staff MVP with a living orb, continuous conversation sessions (no Continue button), hybrid intent routing, adaptive email workflows, and a new **context-aware memory system** that retrieves relevant user facts for decision help. Strategy is documented (Foundations, Presence, Life State, Commitment Graph). The app runs locally and builds clean. Most recent work (Presence Rescue + memory architecture) is **implemented but not committed/pushed**.

---

## NEW SINCE LAST REPORT

### 1. Chief-of-staff memory system (latest — just shipped in code)

**Goal:** Cora retrieves the most relevant memories for each request — not a random fact dump.

| Component | Location | What it does |
|-----------|----------|--------------|
| Memory schema | `lib/memory/types.ts` | 8 categories: identity, goals, active_projects, constraints, preferences, relationships, recent_events, decision_patterns |
| Storage abstraction | `lib/memory/storage/` | Swappable adapter: localStorage (app) + in-memory (tests); ready for SQLite/Postgres/Supabase |
| Retrieval | `lib/memory/retrieval.ts` | `getRelevantMemories(userId, message)` — top 3–7 ranked memories |
| Ranking | `DEFAULT_MEMORY_RANKING_WEIGHTS` | semantic×0.45 + importance×0.25 + recency×0.15 + category×0.15 |
| Context injection | `lib/memory/context.ts` | Formats "Relevant user context:" block for LLM |
| Safe writer | `lib/memory/writer.ts` | Saves long-term facts only; dedup; supersede (e.g. "looking for rental" → "booked Versa") |
| Privacy | `lib/memory/privacy.ts` | list / delete / clear / disable memory |
| Debug | `lib/memory/debug.ts` + `MemoryDebugPanel` | Dev panel + `[cora-memory]` console logs with scores |
| Demo seed | `lib/memory/seed.ts` | Travel/car decision scenario (budget, Berea, injury, etc.) |
| Tests | `lib/memory/memory.test.ts` | 7 vitest tests — retrieval, ignore unrelated, dedup, disable, trivial skip |

**Integration:**
- `services/orchestration/thinkingPartner.ts` — memory-aware thinking partner
- `app/api/advise/route.ts` — LLM advice with memory context injected (needs `OPENAI_API_KEY`)
- Memory teaching (`Remember that…`) writes to new store via `intentHandlers.ts`

**Rename:** `lib/memory.ts` → `lib/interactionMemory.ts` (email/workflow history — avoids path conflict with `lib/memory/`)

**Dev UI:** Bottom-left **Mem** button (development only) → Seed / Copy / Disable / Clear panel

---

### 2. Presence Rescue (voice UX — prior sprint, in working tree)

- Removed **Continue** from normal conversation
- **Conversation thread** persists (`conversationTurns[]`)
- Mic **auto-reopens** after Cora speaks
- **Varied responses** — `lib/conversationalResponses.ts` (no repeated "I'm here…")
- **VoiceSessionPanel** — waveform, live transcript, always-on text input
- Distress utterances ("bro I'm cooked") → Talk, not workflow menu
- `components/VoiceSessionPanel.tsx`, store/session updates in `app/page.tsx`

---

### 3. Strategy & architecture docs (written, mostly uncommitted)

| Document | Path |
|----------|------|
| Product Foundations | `CORA_FOUNDATIONS.md` |
| Presence System | `docs/CORA_PRESENCE_SYSTEM.md` |
| Life State Model | `docs/CORA_LIFE_STATE_MODEL.md` |
| Commitment Graph | `docs/CORA_COMMITMENT_GRAPH.md` |
| Project report (earlier snapshot) | `CORA_PROJECT_REPORT.md` |

---

### 4. Earlier shipped (on branch, some committed)

- Hybrid **top-level intent router** (AI + regex, cost-safe)
- **Thinking partner**, task capture, memory teaching handlers
- **Adaptive email workflow** with trust tiers
- Tone / relationship / task memory foundations
- Living **glass orb**, five product modes (Talk/Remember/Plan/Act/Review)
- Gmail OAuth, draft creation (never auto-send)

---

## WHAT WORKS TODAY

| Area | Status |
|------|--------|
| Voice session (orb tap → talk → auto-listen) | ✔ |
| Conversation thread + text input | ✔ |
| Intent routing (8 intents, email gated) | ✔ |
| Email draft workflow + demo mode | ✔ |
| Memory retrieval + ranking | ✔ |
| Memory-aware advice (`/api/advise`) | ✔ with OpenAI key |
| Memory debug panel (dev) | ✔ |
| Unit tests (memory) | ✔ 7/7 |
| Lint + production build | ✔ |

---

## NOT YET IMPLEMENTED (designed, not in code)

| Spec | Doc |
|------|-----|
| Commitment Graph as source of truth | `CORA_COMMITMENT_GRAPH.md` |
| Life State Score / 5 postures | `CORA_LIFE_STATE_MODEL.md` |
| Presence `understanding` state + router gate | `CORA_PRESENCE_SYSTEM.md` |
| Vector embeddings for memory | `embeddingId` field stubbed only |
| Postgres/Supabase memory backend | Adapter ready, not wired |

---

## GIT STATUS

```
Branch: main (ahead of origin by 19 commits)
Uncommitted: memory system, thinkingPartner, advise API, Presence Rescue, strategy docs
Not pushed to remote
```

**Suggested next commit:** Memory system + Presence Rescue + strategy docs (when ready)

---

## HOW TO TEST MEMORY LOCALLY

1. `npm run dev` → http://localhost:3000
2. Click **Mem** (bottom-left, dev only)
3. Click **Seed** — loads travel/car demo memories
4. Ask: **"Should I rent this car for my Nashville to Berea trip?"**
5. With `OPENAI_API_KEY` in `.env.local` → personalized advice using budget, injury, travel context
6. Console: watch `[cora-memory] retrieval` for scores
7. `npm test` — run memory unit tests

**Teach a memory:**
```
Remember that I'm budget-conscious and prefer cheap options.
```

---

## API ROUTES (17 total)

New: **`POST /api/advise`** — thinking partner with memory context

Existing: classify-intent, intent (email only), generate-email, create-draft, contacts, daily-briefing, calendar/events, tts, auth/*

---

## COMMANDS

```bash
npm run dev          # Start app
npm test             # Vitest (memory tests)
npm run lint         # ESLint
npm run build        # Production build
npm run dev:clean    # Clear .next if cache issues
```

---

## RECOMMENDED NEXT STEPS

1. **Commit & push** current work (memory + presence + docs)
2. **Manual test** 2-min voice session + car rental question with Seed data
3. **Implement** `classifyPresence()` gate before intent router (Presence spec)
4. **Begin** Commitment Graph Phase 0 (dual-write tasks → commitments)
5. **Optional:** Open `CORA_STATUS_REPORT.html` in browser → **Copy full report** button

---

## ELEVATOR PITCH (updated)

Cora is a voice-first chief of staff that maintains situational awareness across your life — commitments, relationships, and context — through a living orb you talk to naturally. It listens first, remembers what matters, retrieves the right context for decisions ("Should I rent this car?" uses your budget, trip, and constraints — not random facts), drafts email when you ask, and keeps conversation flowing without mechanical buttons. Long-term: Life State Infrastructure with a personal Life Graph.

---

**End of report.**
