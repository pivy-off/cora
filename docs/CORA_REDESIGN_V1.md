# CORA REDESIGN V1
## From Chatbot to Life Operating System

**Audience:** Founders, design, engineering, investors  
**Stance:** Brutally honest. Category-defining ambition. Zero protection of current implementation.

---

## Executive diagnosis

Cora **technically works** and **strategically knows what it is**. The gap is not intelligence — it is **category expression**.

Today users experience:

```
Speak → transcribe → classify → respond → (maybe act)
```

That is a **workflow engine with an orb**. Every competitor can replicate it in 90 days once they read your docs.

What users need:

```
Arrive → feel held → orient → decide together → act with trust → coherence restored
```

The redesign is not a UI polish pass. It is a **product re-architecture** around three primitives:

1. **Presence** — Cora is *here*, not *processing*
2. **Commitment Graph** — life modeled as obligations, not tasks
3. **Life State** — situational awareness, not inbox zero

Until those three are **felt in the first 60 seconds**, Cora loses to "ChatGPT with voice."

---

# 1. COMPLETE PRODUCT VISION

## Category definition

**Cora is Life State Infrastructure** — a voice-first operating system that maintains a live model of a person's commitments, relationships, uncertainty, and load, so humans feel **in control** when life exceeds working memory.

Not competing on:
- Best chatbot
- Best email AI
- Best task app

Competing on:
- **Coherence restoration**
- **Uncertainty reduction**
- **Perceived control**
- **Situational awareness**

## North star

> A user can talk to Cora for 2 minutes and feel *oriented*, not *processed*.

## Two products, one brain

| Surface | Role | Job to be done |
|---------|------|----------------|
| **Desktop** | Control center | See life state, review commitments, configure trust, deep planning |
| **Mobile** | Companion | Capture, orient, act in the moment — orb + voice |

Same Commitment Graph. Same Life State. Same Presence Engine. Different **information density**.

## The five modes (reframed)

| Mode | User need | Cora behavior | Anti-pattern |
|------|-----------|---------------|--------------|
| **Talk** | "I'm carrying too much" | Acknowledge → orient → one question | Route to task/email menu |
| **Remember** | "Don't let me forget" | Commitment capture with confirmation | Checkbox task |
| **Plan** | "What matters today?" | Life State → 3 things, not 47 | Calendar dump |
| **Act** | "Handle this for me" | Trust-gated execution | Auto-send |
| **Review** | "What's drifting?" | Coherence restoration | Productivity score |

## What success looks like (12 months)

- User opens mobile → taps orb → vents → feels heard → one commitment captured → day feels lighter
- User opens desktop → sees **Today** as orientation, not inbox
- Weekly review → user says "I know what's hanging and what's okay to drop"
- Trust score rises → Cora suggests more, acts less blindly

---

# 2. DESKTOP WIREFRAME

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  CORA                                                    [● Connected] [⚙]  │
├──────────────┬──────────────────────────────────────────────────────────────┤
│              │                                                              │
│  TODAY       │                    ╭─────────────────╮                       │
│  ─────────   │                 ╭──│                 │──╮                    │
│  ● Orient    │              ╭──│  │    ◉ ORB       │  │──╮                 │
│              │              │  │  │  (breathing)   │  │  │                 │
│  PEOPLE      │              │  │  │                │  │  │                 │
│  ─────────   │              │  ╰──│   ~~~~wave~~~~  │──╯  │                 │
│  Rachel ●    │                 ╰──│                 │──╯                    │
│  Mom ○       │                    ╰─────────────────╯                       │
│              │                                                              │
│  COMMITMENTS │              "What's going on?"  (idle whisper)              │
│  ─────────   │                                                              │
│  3 active    │         ┌─────────────────────────────────┐                 │
│  2 drifting  │         │  STRETCHED · 2 loops closing soon │  (life chip)  │
│              │         └─────────────────────────────────┘                 │
│  MEMORY      │                                                              │
│  REVIEWS     │         [ Type if voice misses you ···················· ]   │
│  SETTINGS    │                    (de-emphasized, always available)         │
│              │                                                              │
│  240px       │                    PRESENCE STAGE (70% viewport)            │
└──────────────┴──────────────────────────────────────────────────────────────┘

LISTENING MODE (full stage takeover):
┌─────────────────────────────────────────────────────────────────────────────┐
│  Sidebar dims · orb scales 1.4× · waveform expands · gradient pulses        │
│  No chat log · ephemeral "heard: …" fades · Cora line only when speaking    │
└─────────────────────────────────────────────────────────────────────────────┘

TODAY PANEL (sidebar expanded):
┌──────────────────┐
│ TODAY            │
│ Posture: Stretched│
│ ──────────────── │
│ ▶ Reply Rachel   │  ← commitment, not task
│ ▶ Internship call│
│ ○ Visit family   │  (drifting · no deadline)
│                  │
│ "Two matter.     │
│  One can wait."  │
└──────────────────┘
```

**Desktop rules:**
- Sidebar = **structure** (graph projections)
- Center = **presence** (never a message thread)
- No scrolling chat history as primary surface
- Cards appear only for **Act** mode (draft review, confirm send)

---

# 3. MOBILE WIREFRAME

```
┌─────────────────────────┐
│                         │
│                         │
│         ╭─────╮         │
│      ╭──│ ◉  │──╮      │
│      │  │     │  │      │
│      ╰──│~~~~~│──╯      │
│         ╰─────╯         │
│                         │
│    What's going on?     │  ← idle, 14px muted
│                         │
│                         │
│                         │
│                         │
│  ─────────────────────  │
│  Type if voice misses…  │  ← 44px tap target, subtle
└─────────────────────────┘

ACTIVE LISTENING:
┌─────────────────────────┐
│                         │
│    ~~~~~~~~~~~~~~~      │  ← full-width waveform
│                         │
│  heard: "bro I'm cooked"│  ← ephemeral, 60% opacity
│                         │
│                         │
└─────────────────────────┘

SPEAKING:
┌─────────────────────────┐
│                         │
│         ◉               │
│                         │
│  "Yeah. What feels      │
│   most on fire?"        │  ← large type, no bubble
│                         │
│  you said: "bro I'm…"   │  ← 11px context line
└─────────────────────────┘

NO: dashboards, kanban, settings maze, notification spam
YES: orb, voice, one orientation line, backup text
```

**Marketing line:** *Cora lives in your pocket — your chief of staff, not another app to maintain.*

---

# 4. STATE MACHINE

```mermaid
stateDiagram-v2
    [*] --> Idle

    Idle --> Listening: user activates / session resume
    Listening --> Understanding: utterance captured
    Understanding --> Thinking: ACK complete + intent path chosen
    Understanding --> Listening: barge-in / cancel
    Thinking --> Speaking: response ready
    Thinking --> Acting: action path (email, draft, calendar)
    Speaking --> Waiting: TTS complete
    Acting --> Waiting: action step complete
    Acting --> Reviewing: needs confirmation
    Reviewing --> Acting: user confirms
    Reviewing --> Waiting: user rejects
    Waiting --> Listening: grace period (auto, 2-4s)
    Waiting --> Idle: session timeout / user dismisses
    Speaking --> Listening: interrupt (future)
    Listening --> Idle: explicit end
    any --> Idle: fatal error + recovery offered
```

### State reference

| State | Purpose | Visual | Voice | Transition out | Failure recovery |
|-------|---------|--------|-------|----------------|------------------|
| **Idle** | Available, not demanding | Slow orb breath, muted prompt | Silent | Activate | N/A |
| **Listening** | Capture utterance | Expanded waveform, warm gradient | Mic open | STT final | "I missed that" → retry |
| **Understanding** | ACK + presence classify | Soft pulse, "got it…" | Optional micro-ACK ("Yeah.") | 200–400ms | Skip to Talk if distressed |
| **Thinking** | Generate orientation/action | Thinking glow, no text flood | Optional "give me a sec" if >1.5s | Response ready | Fallback speak + text |
| **Speaking** | Deliver response | Speak aura, waveform | TTS | Complete | Cancel → Waiting |
| **Acting** | Execute (draft, resolve contact) | Orb → working pulse | Brief progress cues | Done / needs review | Error → speak + fallback UI |
| **Waiting** | Grace before next turn | Ready hint rotates | "Go ahead." / silence | Auto → Listening | Timeout → soft prompt |
| **Reviewing** | Trust gate | Action card (minimal) | "Want me to send this?" | Confirm/reject | Always explicit |
| **Completed** | Closure moment | Soft done glow | "Done." / "It's in Gmail." | → Waiting or Idle | N/A |

**User interruption:**
- During **Speaking**: duck TTS, → Listening (v2)
- During **Acting**: cancel only pre-commit steps
- During **Reviewing**: never auto-proceed

**Current implementation gap:** You have `idle/greeting/listening/understanding/thinking/speaking/ready/fallback`. Missing: **Acting, Reviewing, Completed** as first-class states. `ready` should merge into **Waiting**. Email flow jumps UI modes instead of staying in presence stage.

---

# 5. COMMITMENT GRAPH ARCHITECTURE

*(Synthesized from `docs/CORA_COMMITMENT_GRAPH.md` — this is the moat.)*

```
                    ┌─────────────┐
                    │   PERSON    │
                    │   (user)    │
                    └──────┬──────┘
           ┌───────────────┼───────────────┐
           ▼               ▼               ▼
    ┌────────────┐  ┌────────────┐  ┌────────────┐
    │   PEOPLE   │  │  PROJECTS  │  │   GOALS    │
    │  Rachel    │  │ Internship │  │  Graduate  │
    └─────┬──────┘  └─────┬──────┘  └─────┬──────┘
          │               │               │
          └───────────────┼───────────────┘
                          ▼
                 ┌─────────────────┐
                 │   COMMITMENT    │◄───────┐
                 │ reply to Rachel │        │
                 │ state: active   │        │ depends_on
                 │ loop: social    │        │
                 │ confidence: 0.9 │────────┘
                 └────────┬────────┘
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
    ┌────────────┐  ┌────────────┐  ┌────────────┐
    │  DEADLINE  │  │   EVENT    │  │  DECISION  │
    │  Friday    │  │  Interview │  │ offer vs ? │
    └────────────┘  └────────────┘  └────────────┘
```

### Node properties (every node)

| Field | Purpose |
|-------|---------|
| `status` | active · waiting · stalled · drifting · closed · dropped |
| `confidence` | 0–1 extraction certainty |
| `priority` | multi-vector (time, relationship, emotional weight) |
| `importance` | strategic vs tactical |
| `emotionalWeight` | avoidance, dread, excitement |
| `timeSensitivity` | hard / soft / none |
| `edges` | `depends_on`, `blocks`, `relates_to`, `owned_by` |

### Ingestion rules

| Source | Rule |
|--------|------|
| Voice utterance | Infer → confirm for external actions |
| Email sent/draft | High confidence link to Person |
| Calendar | Event nodes, prep commitments |
| Weekly review | Explicit drop/close/promote |
| LLM alone | **Never** write without confirmation |

### Projections (not source of truth)

- **Today view** = top 3 commitments by Life State policy
- **Task export** = lossy slice for Apple Reminders etc.
- **People view** = relationship + open loops per person

**Current gap:** Graph is **designed, not built**. Memory system stores facts; tasks are flat. This is the #1 architectural debt.

---

# 6. LIFE STATE ARCHITECTURE

```
LifeStateScore (0–100) ──► LifePosture ──► UI + Voice + Surfacing Policy

Inputs:
  commitments (open count, overdue, drifting)
  calendar (density, conflicts, prep gaps)
  relationships (neglected contacts)
  utterances (distress, urgency, avoidance)
  behavior (session frequency, review cadence)
  memory (stated constraints, goals)

Postures:
  Thriving  (80–100)  → minimal intervention, celebrate closure
  Stable    (60–79)   → normal surfacing
  Stretched (40–59)   → reduce noise, prioritize 3
  Overloaded(20–39)   → Talk first, no action menus
  Critical  (0–19)    → orient only, one question, no planning
```

| Posture | UI change | Voice change | Intervention |
|---------|-----------|--------------|--------------|
| Thriving | Calm, sparse Today | Warm, brief | Suggest review weekly |
| Stable | Standard Today | Normal turn-taking | None |
| Stretched | "2 matter today" chip | Shorter responses | Suppress low-priority |
| Overloaded | Hide sidebar counts | ACK-heavy, no menus | Offer review, not tasks |
| Critical | Full-screen presence | Single question max | Refuse multi-action routing |

**Review triggers:** posture drops 2 levels in 7 days; 5+ drifting commitments; user says "overwhelmed" 3× in session.

**Current gap:** Life State Model doc exists; **zero runtime**. Posture is not computed. This is why overload feels like a chatbot — the system can't *adapt*.

---

# 7. PRESENCE ENGINE DESIGN

**Gate order (non-negotiable):**

```
Utterance
  → 1. Presence Classify (emotional/social state)
  → 2. ACK (grounding)
  → 3. Meaning (what are they doing: vent / orient / decide / act)
  → 4. Route (only if act-ready AND trust sufficient)
```

### User state taxonomy

| State | Cora response | Speed | Talk length | Questions | Plan | Act |
|-------|---------------|-------|-------------|-----------|------|-----|
| Calm | Mirror + open | Normal | Short | 0–1 | If asked | If asked |
| Focused | Brief, precise | Fast | Minimal | 0 | No | Yes |
| Overwhelmed | ACK only first | Slow | Very short | **1 max** | No | **No** |
| Frustrated | Validate, no fix | Slow | Short | 0 then 1 | No | No |
| Avoidant | Gentle, no guilt | Slow | Short | Reflective | No | No |
| Reflective | Co-construct | Normal | Medium | 1–2 | Together | No |
| Urgent | Orient fast | Fast | Short | 1 | Minimal | Confirm |
| Excited | Match energy | Normal | Short | 1 | Optional | If clear |
| Confused | Clarify meaning | Normal | Medium | 1–2 | Yes | No |
| Burned out | Rest-first | Very slow | Minimal | 0–1 | **No** | **No** |

### Example: "Bro I'm cooked"

```
Presence: Overwhelmed + casual register
ACK: "Yeah."
Meaning: vent (not action request)
Route: BLOCKED
Response pool: distress lines, ONE question
FORBIDDEN: task menu, email offer, "how can I help"
```

**Current gap:** `classifyTopLevelIntent` runs **before** presence. Milestone 1 fixed UI; **Presence Engine is not implemented**. This is the #1 product logic debt.

---

# 8. TRUST SYSTEM

Trust is **earned confidence**, not autonomy.

### Trust dimensions

| Dimension | What it measures |
|-----------|------------------|
| **Accuracy** | Did Cora understand correctly? |
| **Restraint** | Did Cora avoid overreach? |
| **Transparency** | Did user know what would happen? |
| **Recovery** | When wrong, did Cora recover well? |
| **Memory honesty** | Did Cora admit uncertainty? |

### Action policy matrix

| Action | Default (new user) | After trust | Never auto |
|--------|-------------------|-------------|------------|
| Listen / Talk | Always | Always | — |
| Capture commitment | Confirm | Soft confirm | — |
| Reminder | Confirm | Auto if pattern | — |
| Draft email | Confirm | Confirm | Send |
| Send email | **Always confirm** | Confirm | Auto-send |
| Calendar create | Confirm | Confirm | Auto |
| Delete/drop commitment | Confirm | Confirm | Auto |
| Memory write (external facts) | Confirm | Soft confirm | — |

### Escalation rules

- Confidence < 0.7 on recipient → disambiguate
- Emotional distress detected → **no action routing**
- User said "don't" in last 3 turns → suppress proactivity
- First email to new person → always review

### Trust score (internal)

```
trustScore ∈ [0, 1]
  += successful confirmed actions
  -= wrong recipient, wrong tone, surprise action
  decay: 30 days inactive → regress toward confirm-all
```

**Optimize for confidence, not autonomy.** Siri lost trust by being confidently wrong. Cora wins by being **honestly uncertain**.

---

# 9. MEMORY SYSTEM

*(Current: `lib/memory/` — 8 categories, ranking, safe writer. Good foundation.)*

### Four layers

| Layer | Horizon | Examples | Storage |
|-------|---------|----------|---------|
| **Session** | This conversation | Last turns, current vent | Ephemeral |
| **Working** | Days–weeks | Active commitments, today's plan | Graph + cache |
| **Long-term** | Months–years | Identity, goals, constraints | Memory module |
| **Procedural** | Forever | User preferences, trust, tone | Profile |

### Memory principles

1. **Write with consent** — teaching mode + confirmation
2. **Retrieve with relevance** — weighted ranking (you have this)
3. **Forget gracefully** — privacy controls, supersede not delete spam
4. **Never hallucinate memory** — "I don't remember — remind me?"

### Integration points

- Presence Engine reads emotional patterns from memory
- Commitment Graph links memories to People/Projects
- Weekly Review surfaces **stale** memories for confirm/drop

**Gap:** Memory is not yet connected to Commitment Graph or Life State runtime.

---

# 10. WEEKLY REVIEW SYSTEM

**Not productivity review. Life review.**

### Structure (20–30 min, voice-first)

```
1. ARRIVE (2 min)
   "Let's look at the week — not to do more, but to see clearly."

2. CLOSED (5 min)
   "What got resolved?" → celebrate, close graph nodes

3. HANGING (5 min)
   "What's still open that matters?" → surface drifting

4. RELATIONSHIPS (5 min)
   "Who haven't you connected with?" → People view

5. DRIFT (5 min)
   "What's becoming important that you haven't named?"

6. DROP (3 min)
   "What should you intentionally let go?" → permission to release

7. ORIENT (5 min)
   "Given all that — what matters next week?" → 3 commitments max
```

### UI (desktop)

- Review mode dims sidebar except **Reviews**
- Graph visualization: closed (green fade), drifting (amber pulse)
- No completion percentage — **coherence score delta**

### Triggers

- User initiates
- Cora suggests if posture ≤ Stretched for 5 days
- Never nag more than 1×/week

---

# 11. COGNITIVE SCIENCE INTEGRATION

| Theory | Product behavior | UI | Voice |
|--------|------------------|-----|-------|
| **Zeigarnik (open loops)** | Graph tracks unclosed commitments; review closes loops | Drifting indicator | "That one's still open — want to park it?" |
| **Cognitive Load Theory** | Limit Today to 3; suppress sidebar noise when overloaded | Hide counts in Critical | Shorter utterances |
| **Decision Fatigue** | Don't ask 5 clarifications; batch confirm | One card, one decision | "Just yes or no" |
| **Executive Dysfunction** | Capture without taxonomy; Cora structures | No empty forms | "I'll hold it — you don't need to organize" |
| **Perceived Control** | Life State posture visible; user can drop items | Posture chip | "You're stretched, not failing" |
| **Self-Efficacy** | Celebrate closure, not streaks | Done glow, not badges | "You handled that" |
| **Uncertainty Reduction** | Orient before act; preview drafts | "Here's what I understood" | Repeat-back confirm |
| **Open Loop Theory** | Commitment Graph IS this theory | Loop badges on nodes | Name the loop explicitly |

---

# 12. COMPETITIVE ANALYSIS

| Product | Does well | Does poorly | Cora differentiation |
|---------|-----------|-------------|----------------------|
| **ChatGPT Voice** | Fluency, general intelligence | No life model, session amnesia, chat UX | Commitment Graph + presence |
| **Gemini Live** | Multimodal, fast | Generic assistant, no trust model | Restraint + confirm culture |
| **Siri** | OS integration, low friction | Shallow context, command brain | Depth + continuity |
| **Alexa+** | Home, routines | Not personal life OS | Single-user situational awareness |
| **Pi** | Warmth, emotional tone | No action layer, no graph | Talk + trusted act |
| **Character AI** | Relationship illusion | Fiction, not life utility | Real commitments, real email |
| **Replika** | Companion stickiness | Not productivity of life | Chief of staff, not friend sim |
| **Limitless** | Capture everything | Recall ≠ coherence | Orient, don't archive |
| **Rewind** | Search your past | Backward-looking | Forward-looking life state |
| **Granola** | Meeting notes | Narrow wedge | Full life, not just meetings |
| **Motion** | Auto-scheduling | Task ontology, anxiety-inducing | Commitments, calm |
| **Notion AI** | Flexible docs | User maintains system | Cora maintains model |

**Cora's wedge:** The only voice-first system trying to hold **your life's unresolved commitments** with **presence-first** interaction and **trust-gated** action.

**Honest threat:** OpenAI adds "memory + projects" to Voice Mode. Your moat is **graph + posture + review**, not the orb.

---

# 13. 12-MONTH ROADMAP

| Phase | Quarter | Theme | Ship |
|-------|---------|-------|------|
| **0** | Q2 W1–4 | Presence rescue | Presence gate before router; mobile wireframe in code; delete chat signals |
| **1** | Q2 W5–8 | Commitment Graph v0 | Nodes: People, Commitments; voice capture + confirm |
| **2** | Q2 W9–12 | Life State v0 | Posture score; Today = 3 commitments |
| **3** | Q3 | Desktop control center | Sidebar, Today/People/Commitments views |
| **4** | Q3 | Trust v1 | Confirm matrix; trust score; review gates |
| **5** | Q3 | Mobile companion | PWA/native shell; orb-only home |
| **6** | Q4 | Weekly Review v1 | Voice-led review; drop/close flows |
| **7** | Q4 | Act expansion | Calendar prep; follow-up detection from email |
| **8** | Q1 Y2 | Graph intelligence | Drift detection; relationship nudges |
| **9** | Q1 Y2 | Multi-device sync | Encrypted graph sync |

---

# 14. LAUNCH STRATEGY

### Phase 1: Private beta (50 users)
- **Profile:** Overloaded students / young professionals with Gmail
- **Hook:** "Tell Cora what's weighing on you" — not "AI email assistant"
- **Success metric:** 2-min voice session without chatbot feeling; 1 commitment captured/session

### Phase 2: Public beta
- Mobile-first landing: orb demo video
- Desktop for "see your life" differentiation
- **No** productivity Twitter — **coherence** narrative

### Positioning

> Cora is the chief of staff for your life — not another app to manage.

Avoid: "AI assistant," "productivity," "GPT wrapper."

---

# 15. WHAT TO BUILD NEXT

**Priority order (next 6 weeks):**

1. **`classifyPresence()` gate** — before `classifyTopLevelIntent`; block action routing on distress
2. **Commitment Graph Phase 0** — Person + Commitment nodes; voice → confirm → store
3. **Life State score v0** — rule-based posture from open commitments + utterance signals
4. **Desktop shell** — sidebar + presence stage (keep mobile page as companion)
5. **State machine completion** — Acting, Reviewing, Waiting; merge `ready` → Waiting
6. **Today projection** — top 3 from graph, not task list

---

# 16. WHAT TO DELETE FROM CURRENT PRODUCT

| Delete / demote | Why |
|-----------------|-----|
| **Conversation thread as UI** | Chatbot signal (Milestone 1 started this — finish it everywhere) |
| **CoraModeHints / workflow menu on distress** | Ticket management |
| **DemoSuggestions as primary UX** | Demo ≠ product |
| **"Five modes" buttons upfront** | User discovers modes through need |
| **DraftHistory prominence** | Act artifact, not home screen |
| **ProductControls on main canvas** | Settings belong in Settings |
| **Immediate intent router on every utterance** | Presence-first inversion |
| **Flat task capture without graph** | Wrong ontology |
| **Orb as decoration** | Orb must reflect Life State + presence state |
| **Generic "What's up?" pools** | Scripted chatbot smell |

**Keep:** Gmail OAuth, draft pipeline, contact resolution, memory module, cost safeguards, `/api/advise` (behind presence gate).

---

# 17. BIGGEST RISKS

| Risk | Severity | Mitigation |
|------|----------|------------|
| **Never ship graph — stay a voice email toy** | Fatal | Graph Phase 0 in 4 weeks |
| **OpenAI ships "life memory"** | High | Depth: commitments, review, posture |
| **Presence stays cosmetic** | High | classifyPresence before router — enforced in code |
| **Desktop/mobile split doubles scope** | Medium | Shared graph API; mobile first |
| **Trust incident (wrong email)** | Fatal | Never auto-send; confirm forever for v1 |
| **Web Speech API flakiness** | Medium | Text fallback de-emphasized but always there |
| **Team builds features, not coherence** | High | Posture + review as north star metrics |
| **Strategy docs ≠ product** | **Critical today** | Docs are excellent; runtime is chatbot+workflow |

---

# 18. BIGGEST OPPORTUNITIES

1. **Category creation** — "Life State Infrastructure" has no owner yet
2. **Emotional entry point** — "I'm cooked" is a better onboarding than "draft email"
3. **Gmail wedge** — real action with real trust beats pure chat
4. **Review ritual** — weekly coherence has retention mechanics tasks don't
5. **Graph moat** — accumulates relationship + commitment context over years
6. **Voice-native** — competitors still chat-first; 60-second orientation is differentiable
7. **Calm tech brand** — anti-anxiety positioning in overloaded market

---

## Brutal founder summary

You have **founder-grade strategy documents** and **MVP-grade product expression**. The codebase still **routes before it listens**. The UI still **whispers chatbot** in places (cards, hints, draft flows). The Commitment Graph and Life State Model are **architecture fiction until shipped**.

The redesign is not "make the orb prettier."

It is:

1. **Presence Engine in code** — first gate, always  
2. **Commitment Graph in storage** — second gate, always  
3. **Life State on screen** — user sees posture, not messages  
4. **Desktop + mobile surfaces** — same brain, different density  
5. **Delete every chatbot signal** — ruthlessly  

Do those five and Cora stops being "ChatGPT with voice."

Miss any one and you remain a very thoughtful wrapper.

---

**Related documents:** [`CORA_FOUNDATIONS.md`](../CORA_FOUNDATIONS.md) · [`CORA_PRESENCE_SYSTEM.md`](./CORA_PRESENCE_SYSTEM.md) · [`CORA_COMMITMENT_GRAPH.md`](./CORA_COMMITMENT_GRAPH.md) · [`CORA_LIFE_STATE_MODEL.md`](./CORA_LIFE_STATE_MODEL.md)
