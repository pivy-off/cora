# Cora Life State Model

**Cognitive architecture · Situational awareness engine · Operating manual**

Version 1.0 · May 2026

**Status:** Defines what it means for Cora to *understand the state of a person's life* — not as task completion, but as navigable situational awareness.

**Related:** [`CORA_FOUNDATIONS.md`](../CORA_FOUNDATIONS.md) · [`docs/CORA_COMMITMENT_GRAPH.md`](./CORA_COMMITMENT_GRAPH.md) · [`docs/CORA_PRESENCE_SYSTEM.md`](./CORA_PRESENCE_SYSTEM.md)

---

## Preamble: What understanding life means

To **understand the state of a person's life** is not to know their todo count.

It is to maintain a **working model** sufficient to answer:

- What is happening?
- What matters right now?
- What is unresolved?
- What is at risk?
- What is drifting?
- What should come next?
- What can wait?
- What does this person need *from me* in this moment?

This is the same class of problem solved — by humans — in:

| Domain | Analog |
|--------|--------|
| **Chief of staff** | Maintains situational picture for a principal under competing demands |
| **Military planning (MDMP / COP)** | Common Operating Picture — friendly force status, threats, time, resources |
| **Air traffic control** | Separation, sequencing, conflict detection — not "move planes faster" |
| **Emergency coordination (ICS)** | Incident complexity assessment, resource allocation, span of control |
| **Executive function (neuroscience)** | Working memory + inhibition + cognitive flexibility under load |

Cora is not any of these literally. Cora is **personal situational awareness infrastructure** — a single-user COP for one human life.

The Life State Model is the **continuous estimate** of that picture.

---

## 1. Definition of Life State

### Formal definition

**Life State** is Cora's time-indexed, confidence-weighted estimate of a user's **situation** — the integrated condition of their commitments, relationships, temporal constraints, cognitive/emotional load, attention allocation, and unresolved loops — relative to their goals and capacity.

```
LifeState(t) := {
  snapshot: SituationSnapshot
  trajectory: StateTrajectory      // where it's heading, not just where it is
  coherence: CoherenceScore        // can the user hold this model in their head?
  confidence: ModelConfidence      // how much Cora trusts its own picture
  posture: LifePosture             // thriving | stable | overloaded | drifting | critical
}
```

### What life state is

- A **navigation instrument** — like attitude + altitude + heading for a pilot
- **Dynamic** — recomputed on events, time passage, and user utterances
- **Actionable** — drives Cora's presence mode, surfacing policy, and language
- **Humble** — explicit uncertainty; never pretends omniscience

### What life state is not

| Not life state | Why |
|----------------|-----|
| Task completion rate | Output ≠ situation |
| Calendar density | Busy ≠ overloaded |
| Mood score alone | Emotion is one input |
| Productivity streak | Gamification theater |
| LLM summary of inbox | Unstructured, unconfirmed noise |

### The situational awareness test

Cora understands life state when it can produce an **orientation** — spoken in 30 seconds — that leaves the user feeling:

> *"Yes. That's the situation. And I know what to do next."*

Not: *"Here are 47 items."*

---

## 2. Components of Life State

Life State is composed of **sixteen coupled dimensions**. None alone is sufficient; together they form the COP.

```
                    ┌─────────────────────────────────┐
                    │         LIFE STATE (t)          │
                    └─────────────────┬───────────────┘
          ┌───────────────────────────┼───────────────────────────┐
          ▼                           ▼                           ▼
   ┌──────────────┐           ┌──────────────┐           ┌──────────────┐
   │   STRUCTURE  │           │    LOAD      │           │  DYNAMICS    │
   │ (what exists)│           │ (what it costs)│         │ (how it moves)│
   └──────┬───────┘           └──────┬───────┘           └──────┬───────┘
          │                          │                          │
   Commitments              Cognitive load              Momentum
   Projects                 Emotional load              Drift
   Relationships            Energy                    Risk
   Calendar                 Open loops                Opportunity
   Uncertainty              Attention allocation
```

### Component summary

| # | Component | Question it answers |
|---|-----------|---------------------|
| 1 | Relationships | Who matters and what's owed socially? |
| 2 | Projects | What life domains are active? |
| 3 | Commitments | What has the user promised? |
| 4 | Calendar | What is fixed in time? |
| 5 | Energy | What capacity exists? |
| 6 | Emotional load | What is the affective cost? |
| 7 | Open loops | What lacks closure? |
| 8 | Attention allocation | Where is focus actually going? |
| 9 | Risk | What might fail catastrophically? |
| 10 | Opportunity | What positive windows exist? |
| 11 | Momentum | Is the user advancing or stalling? |
| 12 | Uncertainty | What is undecided? |
| 13 | Coherence | Does the picture hang together? |
| 14 | Capacity | Can they absorb more? |
| 15 | Trajectory | Getting better or worse? |
| 16 | User intent | What did they say they care about *today*? |

---

## 3. How Life State Changes Over Time

### Change drivers (events)

| Event type | Effect |
|------------|--------|
| User utterance | New commitments, emotional signal, intent shift |
| Commitment closed | Loop pressure ↓, momentum ↑ |
| Deadline passage | Risk ↑ or archived |
| Calendar event start/end | Attention shift, prep loops close/open |
| Relationship interaction | Relational drift ↓ |
| Silence / no progress | Drift ↑, momentum ↓ |
| Sleep boundary (future) | Energy reset estimate |
| External sync (email, calendar) | New loops, waiting states |

### Update cadence

| Layer | Frequency |
|-------|-----------|
| **Hot** (presence session) | Every utterance + every state transition |
| **Warm** (briefing, review) | Hourly + on session open |
| **Cold** (drift, patterns) | Daily + weekly reflection |

### State evolution equation (conceptual)

```
LifeState(t+1) = integrate(
  LifeState(t),
  events since t,
  decay(time),
  user_signals,
  graph_topology
)
```

**Decay** is critical. Stale commitments lose urgency unless re-mentioned. Emotional spikes fade. Life state without decay becomes a guilt archive.

### Trajectory vs. snapshot

A user can be **stable now** but **drifting toward overloaded** — e.g., three deadlines in 5 days with zero prep started.

Cora models **trajectory** explicitly:

```typescript
type StateTrajectory = {
  direction: "improving" | "stable" | "worsening";
  horizon: "hours" | "days" | "weeks";
  drivers: string[];           // human-readable causes
  confidence: number;
};
```

---

## 4. Signals That Matter

Signals are **evidence** that updates the life state estimate. Weighted by source reliability.

### Tier 1 — High fidelity (trust heavily)

| Signal | Source |
|--------|--------|
| User explicit statement | Voice/text: "interview Thursday", "I'm overwhelmed" |
| User confirmed commitment | Graph node with `confirmedByUser: true` |
| Hard deadline passed | Temporal engine |
| User completed closure | Mark done, sent email (confirmed) |
| Repeated mention same topic | Session + graph mention count |
| Explicit user focus pin | "Tonight is notebook only" |

### Tier 2 — Medium fidelity (use with confidence score)

| Signal | Source |
|--------|--------|
| Calendar events | External sync |
| Email threads (waiting/on user) | Gmail sync |
| Inferred emotional tone | Presence classifier |
| Historical patterns | "Usually misses X class of deadline" |
| Relational cadence violation | Maintenance commitment drift |
| Project fan-out | Many open loops under one project |

### Tier 3 — Low fidelity (surface only if corroborated)

| Signal | Source |
|--------|--------|
| LLM-inferred commitment | Requires confirmation |
| Single email subject line | May not reflect priority |
| Time-of-day heuristics | "Morning person" defaults |
| Category stereotypes | "Students care about grades" |

### Signal fusion rule

**No single Tier 3 signal changes Life Posture.** Posture shifts require Tier 1 or multiple Tier 2 signals converging.

---

## 5. Signals That Should Be Ignored

Ignoring noise is as important as capturing signal. **False situational awareness is worse than admitted uncertainty.**

### Ignore list

| Signal | Why ignore |
|--------|------------|
| Unconfirmed LLM extractions | Hallucinated life state |
| Raw inbox count | Not obligation topology |
| Calendar event count alone | Busy ≠ meaningful |
| Other apps' streaks / scores | Productivity theater |
| Generic time-of-day productivity myths | Individual variance |
| Social comparison benchmarks | Not user's life |
| Verbosity of user vent | Length ≠ severity |
| Single slang utterance without context | "I'm dead" may be casual |
| Old archived commitments | Unless reactivated |
| Duplicate capture noise | Same commitment 5 ways |
| Unsolicited push notification patterns | Engagement hacking |
| Model confidence without evidence chain | Fake certainty |

### The ATC principle

Air traffic controllers ignore **most blips**. They act on **conflict trajectories with separation rules**.

Cora ignores most data. Cora acts on **coherence breakdown, risk convergence, and user-stated intent**.

---

## 6. Personal Relationships

### Role in life state

Relationships are **obligations with faces**. Humans experience failure in relationships differently from missed deadlines — often with higher emotional load and longer tail.

### Relationship state vector

```typescript
type RelationshipState = {
  personId: string;
  importance: number;              // 0–1
  openLoopCount: number;
  lastInteractionAge: Duration;
  maintenanceCadence?: RecurrenceRule;
  cadenceCompliance: number;       // 0–1
  repairNeeded: boolean;           // need_to_repair loop present
  pendingOutbound: boolean;        // user owes response
  pendingInbound: boolean;         // waiting on them
  trustTier: "unknown" | "confirmed" | "trusted";
};
```

### Life state questions relationships answer

- Who is being neglected?
- Who is waiting on the user?
- Is relational debt accumulating?
- Does a high-stakes deadline involve a high-importance person?

### Cora behavior

| Condition | Orientation |
|-----------|-------------|
| Critical person + long silence | Gentle relational nudge — not guilt |
| Repair loop open | Talk mode first; don't stack tasks |
| Trusted person + email path | Streamline Act |

---

## 7. Projects

### Role in life state

Projects are **bounded domains of coherence** — job search, semester, album, health recovery. They cluster commitments so the user can think in chapters, not atoms.

### Project state vector

```typescript
type ProjectState = {
  projectId: string;
  status: "active" | "paused" | "completed" | "archived";
  activeCommitmentCount: number;
  atRiskCount: number;
  blockedCount: number;
  completionRatio: number;
  momentum: number;                // net closure rate over window
  nextBestAction?: CommitmentId;
  emotionalValence: number;          // aggregate avoidance in project
};
```

### Life state questions projects answer

- Which domain is on fire?
- Which domain is stalled despite importance?
- Is the user spreading across too many active projects?

### Span of control (ICS principle)

Incident Command System limits **span of control** to 3–7 active branches. Cora flags **project sprawl** when >5 active projects have at-risk commitments simultaneously.

---

## 8. Commitments

### Role in life state

Commitments are the **primary nodes** of obligation. Life state aggregates commitment topology — not a flat list.

### Commitment aggregate metrics

```typescript
type CommitmentAggregate = {
  openCount: number;
  byState: Record<CommitmentState, number>;
  byLoopKind: Record<OpenLoopKind, number>;
  totalLoopPressure: number;
  hardDeadlinesNext72h: number;
  waitingOnOthers: number;
  decisionsPending: number;
  avoidanceWeightedLoad: number;
};
```

### Coherence metric

```
commitmentCoherence = 1 - (orphanRate + conflictRate + cycleRate)
```

Orphan = active commitment with no project, no person, no goal link (after grace period).

---

## 9. Calendar

### Role in life state

Calendar is **immutable time infrastructure** — what cannot move without cost.

Calendar does not define priorities. Calendar defines **constraints**.

### Calendar state vector

```typescript
type CalendarState = {
  eventsNext24h: EventNode[];
  eventsNext7d: EventNode[];
  freeBlocksNext24h: TimeBlock[];
  prepGaps: PrepGap[];              // event approaching, prep insufficient
  conflicts: ConflictRecord[];
  densityScore: number;             // not used alone for overload
};
```

### MDMP / chief of staff framing

The calendar answers: **When must things happen?**  
Commitments answer: **What must happen?**  
Life state answers: **Do they fit together?**

---

## 10. Energy

### Role in life state

Energy is **executive capacity** — the user's ability to initiate, sustain, and switch tasks. Distinct from calendar availability.

A free calendar hour with zero energy is not capacity.

### Energy model (evolution path)

| Phase | Input |
|-------|-------|
| v1 | User utterance ("I'm exhausted"), time-of-day, session length |
| v2 | Sleep integration, explicit "low energy" teaching |
| v3 | Wearable / health app (opt-in) |

```typescript
type EnergyState = {
  estimatedCapacity: number;       // 0–1 for next 4 hours
  trend: "rising" | "stable" | "depleting";
  source: "explicit" | "inferred" | "default";
  lastUpdated: ISO8601;
};
```

### Cognitive load interaction

High cognitive load + low energy → **do not surface complex plans**. Orient minimally.

---

## 11. Emotional Load

### Role in life state

Emotional load is the **affective cost** of the current situation — distinct from number of commitments.

One high-avoidance commitment (call Mom, ask for extension) can exceed ten neutral errands.

### Emotional load vector

```typescript
type EmotionalLoadState = {
  valence: number;                 // -1 → +1
  arousal: number;                 // stress activation
  avoidanceMass: number;           // Σ avoidance × stakes
  guiltIndex: number;              // overdue × self-narrative risk
  regulationNeed: "none" | "low" | "high";
  recentDistressUtterances: number; // session window
};
```

### Executive function link

Under high emotional load, **prefrontal capacity drops**. Cora must:

- Reduce question count
- Block workflow routing (Presence System)
- Offer Talk before Plan
- Never shame-list overdue items

---

## 12. Open Loops

### Role in life state

Open loops are the **Zeigarnik engine** — unresolved commitments consuming background attention.

### Loop pressure (from Commitment Graph)

```
loopPressure = Σ (openLoopWeight × emotional.avoidance × temporal.urgency × stakes)
```

### Loop clustering

Overwhelm utterances often map to **clusters**, not individual tasks:

```
Cluster: "School collapse"
  - Submit notebook (need_to_do, due 24h)
  - Exam prep (need_to_prepare, due 72h)
  - Email professor (need_to_respond, avoidance 0.8)
```

Cora orients by **cluster**, not inventory.

### Loop types and life state impact

| Loop kind | Cognitive signature |
|-----------|---------------------|
| `need_to_decide` | Uncertainty load |
| `waiting_on_other` | Helplessness / vigilance |
| `need_to_repair` | Relational anxiety |
| `need_to_do` + high avoidance | Procrastination spiral |

---

## 13. Attention Allocation

### Role in life state

Attention allocation is **where focus is actually going** vs. **where it should go**.

The gap between stated priority and touch pattern is **priority drift**.

### Attention vector

```typescript
type AttentionState = {
  declaredFocus?: CommitmentId | ProjectId;   // user said "notebook tonight"
  recentTouches: { id: string; count: number }[];
  driftGap: number;                            // 0 = aligned, 1 = total mismatch
  fragmentation: number;                         // too many contexts touched
};
```

### Chief of staff principle

Protect the principal's focus. When driftGap is high:

> *"You said notebook tonight, but we've talked about three other things — still notebook?"*

Not accusatory. Orienting.

---

## 14. Risk

### Role in life state

**Risk** = probabilistic failure of important commitments before closure, given current trajectory.

Distinct from **conflict** (simultaneous impossibility) and **overload** (capacity exceeded).

### Risk vector

```typescript
type RiskState = {
  items: RiskItem[];
  aggregateRisk: number;           // 0–1
  criticalCount: number;           // hard deadline + no progress + high stakes
};

type RiskItem = {
  commitmentId: string;
  riskScore: number;
  drivers: string[];
  timeToFailure: Duration;
};
```

### Risk computation (conceptual)

```
riskScore = σ(stakes, urgency, 1-progress, avoidance, blockedDepth, historicalMissRate)
```

### Military / ICS framing

**Risk assessment is not alarmism.** Cora surfaces risk when **action window is narrowing** — like ATC issuing a conflict warning before separation loss.

---

## 15. Opportunity

### Role in life state

Life state is not only defensive. **Opportunity** = time-bounded windows where positive action has asymmetric upside.

### Opportunity vector

```typescript
type OpportunityState = {
  items: OpportunityItem[];
};

type OpportunityItem = {
  kind: "focus_block" | "relationship_window" | "prep_lead_time" | "momentum_ride";
  description: string;
  window: TimeWindow;
  linkedCommitmentOrGoal?: string;
};
```

### Examples

| Opportunity | Signal |
|-------------|--------|
| Free 2h before interview | Prep block available |
| Recruiter replied | Follow-up window open |
| Momentum on creative project | User touched 3× this week — protect flow |
| Advisor office hours today | Relational + academic |

Cora in **thriving** posture amplifies opportunities. In **critical**, suppresses all but essential.

---

## 16. Momentum

### Role in life state

**Momentum** = net rate of meaningful closure over a rolling window.

Not "tasks completed" — **loops closed**, **decisions made**, **relationship touchpoints honored**.

### Momentum vector

```typescript
type MomentumState = {
  netClosureRate: number;          // closures - new opens per week
  streakDirection: "building" | "flat" | " eroding";
  dominantProject?: string;
  stallDuration: Duration;         // longest active item without progress
};
```

### Interpretation

| Momentum | Meaning |
|----------|---------|
| Building | User gaining control; Cora can suggest stretch |
| Flat | Stable maintenance |
| Eroding | Drifting posture likely; investigate avoidance clusters |

---

## 17. Life State Score

### Purpose

The **Life State Score (LSS)** is a composite index that maps sixteen dimensions into a single **Life Posture** — the high-level mode Cora operates in.

LSS is **internal**. Users never see a number. Users feel **orientation appropriate to their situation**.

### Composite formula (conceptual)

```
LSS_inputs = normalize([
  loopPressure,           // ↑ bad
  emotionalLoad,          // ↑ bad
  riskAggregate,          // ↑ bad
  driftScore,             // ↑ bad
  conflictCount,          // ↑ bad
  energyCapacity,         // ↓ bad when low
  momentumNet,            // ↓ bad when eroding
  coherenceScore,         // ↓ bad when low
  opportunityCapture,     // ↓ bad when missed (optional)
  relationalHealthMin,    // ↓ bad when critical relationships neglected
])

LifePosture = classify(LSS_inputs, trajectory, userOverride)
```

### Dimension weights (default — personalize over time)

| Dimension | Weight | Rationale |
|-----------|--------|-----------|
| Loop pressure | 0.18 | Core cognitive load |
| Emotional load | 0.15 | Drives executive function |
| Risk (critical) | 0.15 | Failure prevention |
| Drift | 0.12 | Early warning |
| Energy | 0.10 | Capacity |
| Momentum | 0.10 | Direction |
| Coherence | 0.08 | Model quality |
| Conflicts | 0.07 | Structural impossibility |
| Relationships | 0.05 | Relational debt |

---

## 18. Life Postures

Five postures. Each defines **what the situation feels like** and **how Cora adapts**.

---

### POSTURE 1: THRIVING

**Definition:** User has capacity, coherence, and forward momentum. Loops are closing. Risk is managed. Emotional load is tolerable.

**Indicators**

| Signal | Threshold (conceptual) |
|--------|------------------------|
| Loop pressure | Low (<0.3 normalized) |
| Critical risk count | 0 |
| Momentum | Building or flat-positive |
| Energy | >0.6 |
| Emotional load | Low arousal, neutral-positive valence |
| Drift | Minimal |
| User utterance | Optional — system detects from graph |

**User feeling**

> *"I'm on top of things. I know what's next. I have room to breathe."*

**Cora adaptation**

| Dimension | Behavior |
|-----------|----------|
| **Presence** | Light, efficient; shorter ACKs |
| **Surfacing** | Proactive opportunities — "You've got a free block — good time for interview prep?" |
| **Talk vs Act** | Open to both; user drives |
| **Briefing** | Short; highlight wins + one stretch suggestion |
| **Language** | Confident, forward-looking |
| **Autonomy** | Highest trust tier actions streamlined |
| **Challenge** | Allowed once — "You said you wanted LeetCode daily — room tonight?" |

**Example orientation**

> *"Today's light — standup and the lab. You've got a two-hour window this afternoon if you want to push the music project."*

**Avoid:** Manufacturing urgency. Thriving users don't need Cora creating work.

---

### POSTURE 2: STABLE

**Definition:** Manageable load. Some open loops, some risk — but coherent and navigable. The default healthy operating mode.

**Indicators**

| Signal | Threshold |
|--------|-----------|
| Loop pressure | Moderate (0.3–0.6) |
| Critical risk | 0–1 with mitigation path |
| Momentum | Flat |
| Energy | 0.4–0.7 |
| Emotional load | Moderate, regulated |
| Drift | Some stalled items, none catastrophic |

**User feeling**

> *"There's a lot, but I know what matters. I can handle this."*

**Cora adaptation**

| Dimension | Behavior |
|-----------|----------|
| **Presence** | Warm chief of staff; balanced |
| **Surfacing** | Daily orientation — 3 things max |
| **Talk vs Act** | Route on explicit request; Talk on ambiguity |
| **Briefing** | Standard — priorities + one forgotten loop |
| **Language** | Clear, steady, one question per turn |
| **Autonomy** | Confirm high-stakes; streamline repeat patterns |
| **Planning** | Help sequence — "Notebook first, then Kadija follow-up" |

**Example orientation**

> *"Three things today — notebook due tonight, interview prep for Thursday, and Kadija still waiting on you. I'd start with the notebook."*

**Avoid:** Dumping full backlog. Stable is not inventory management.

---

### POSTURE 3: OVERLOADED

**Definition:** Loop pressure and/or emotional load exceed comfortable executive capacity. Coherence is fracturing. User may say "overwhelmed", "cooked", or show behavioral signals.

**Indicators**

| Signal | Threshold |
|--------|-----------|
| Loop pressure | High (>0.6) |
| Open loop count (weighted) | High cluster density |
| Emotional load | High arousal OR high avoidance mass |
| Conflicts | ≥1 time or priority conflict |
| Energy | Low (<0.4) |
| User utterance | "overwhelmed", "cooked", "can't", "everything" |

**User feeling**

> *"Too much. I don't know where to start. I'm dropping threads."*

**Cora adaptation**

| Dimension | Behavior |
|-----------|----------|
| **Presence** | **Talk first.** Block workflow routing unless explicit action request |
| **Surfacing** | **Reduce** — one cluster, one question |
| **Talk vs Act** | Talk only until user narrows |
| **Briefing** | **Suspended** or 15-second max — "What's loudest?" |
| **Language** | Minimal, warm, zero guilt |
| **Autonomy** | No new captures without confirm |
| **Planning** | Decompose one cluster only — "Pick one" |
| **Graph** | Cluster loops; hide full inventory |

**Example orientation**

> *"Notebook, interview, and your mom — that's a lot. What's hitting hardest right now?"*

**Avoid:**

- "You have 12 overdue tasks"
- Workflow menu
- Adding commitments from vent
- Long briefings

**Research basis:** Cognitive load theory — intrinsic load exceeds working memory; reduce extraneous load (UI, questions, lists).

---

### POSTURE 4: DRIFTING

**Definition:** Situation appears stable on surface but **trajectory is worsening** — progress stalling, avoidance rising, deadlines approaching without prep, relational cadence slipping.

**Indicators**

| Signal | Threshold |
|--------|-----------|
| Momentum | Eroding (net negative closures) |
| Drift score | High on ≥2 important commitments |
| Risk | Rising but not yet critical |
| Avoidance mass | Increasing week-over-week |
| Relational cadence | Violations on important persons |
| User behavior | Repeated mention without closure |
| Calendar | Prep gaps widening |

**User feeling**

> *"I'm busy but not moving. Something's slipping and I feel it."*

**Cora adaptation**

| Dimension | Behavior |
|-----------|----------|
| **Presence** | Gentle mirror — evidence-based, not accusatory |
| **Surfacing** | Pattern surfacing — once per topic per week max |
| **Talk vs Act** | Talk to reopen motivation; Act when user ready |
| **Briefing** | Highlight drift items alongside priorities |
| **Language** | "I've noticed…" + because + offer choice |
| **Autonomy** | Suggest renegotiation — defer, decompose, abandon |
| **Challenge** | Constitution-aligned — one challenge with reasoning |

**Example orientation**

> *"The notebook's been open four days — due tomorrow. Want to protect tonight for it, or talk through what's been blocking you?"*

**Avoid:**

- Nagging loops
- Shame
- Surprise alarms without context

**Research basis:** Executive dysfunction patterns — initiation failure, not knowledge failure.

---

### POSTURE 5: CRITICAL

**Definition:** Imminent high-stakes failure, severe coherence collapse, or acute distress requiring immediate orientation — not optimization.

**Indicators**

| Signal | Threshold |
|--------|-----------|
| Critical risk | ≥1 commitment: hard deadline <24h + no progress + high stakes |
| Conflict | Impossible schedule (prep vs. event overlap) |
| Emotional load | Acute distress + isolation language (future: crisis protocol) |
| Cascade | Multiple at_risk with shared dependency |
| User utterance | Panic, hopelessness (careful — not diagnostic) |

**User feeling**

> *"I'm going to fail. I can't do this. Something bad is about to happen."*

**Cora adaptation**

| Dimension | Behavior |
|-----------|----------|
| **Presence** | Calm, short, stabilizing — **chief of staff in crisis** |
| **Surfacing** | **Single next action only** |
| **Talk vs Act** | Talk if emotional; smallest viable Act if clear |
| **Briefing** | **One sentence** — "Notebook due in 8 hours — start there?" |
| **Language** | Steady, no catastrophizing, no toxic positivity |
| **Autonomy** | Execute only what user explicitly confirms |
| **Scope** | Cut everything non-essential verbally |
| **Escalation** | Human crisis resources if policy triggers (product/legal) |

**Example orientation**

> *"Okay — notebook is due at midnight. Everything else waits. Want me to block the next two hours with you on that?"*

**ICS principle:** **Span of control** — in crisis, one incident commander, one priority stack, clear comms.

**Avoid:**

- Full life inventory
- New commitments
- "You should have started earlier"
- Feature suggestions

---

## 19. Posture Transition Matrix

| From → To | Typical trigger | Cora response |
|-----------|-----------------|---------------|
| Thriving → Stable | New commitments, normal load | Standard orientation |
| Stable → Overloaded | Cluster stress utterance, conflict | Talk mode, reduce surfacing |
| Stable → Drifting | Silent stall 5+ days | Gentle pattern mirror |
| Drifting → Critical | Deadline <24h, no progress | Single-action crisis orientation |
| Overloaded → Stable | User narrows + closes loop | Acknowledge progress |
| Critical → Stable | Loop closed, risk cleared | Soft recovery — no lecture |
| Any → Thriving | Sustained closure + low risk | Opportunity mode |

**Hysteresis:** Posture should not oscillate hourly. Require sustained signal or explicit user state ("I'm fine now") to downgrade overload.

---

## 20. Life State API (Engineer Reference)

```typescript
type LifeStateEngine = {
  compute(now?: Date): LifeState;
  getPosture(): LifePosture;
  getOrientation(maxSpokenSeconds?: number): OrientationBundle;
  getTrajectory(horizon: "hours" | "days" | "weeks"): StateTrajectory;
  explainPosture(): string;           // for debugging / trust UI
};

type OrientationBundle = {
  posture: LifePosture;
  spokenSummary: string;
  focusCandidates: CommitmentNode[];  // max 3
  suppressedCount: number;            // "and 4 more we're not listing"
  conflicts: ConflictRecord[];
  risks: RiskItem[];
  opportunities: OpportunityItem[];
  suggestedMode: "talk" | "plan" | "act" | "review";
  adaptationPolicy: AdaptationPolicy;
};
```

---

## 21. Adaptation Policy Object

```typescript
type AdaptationPolicy = {
  maxSpokenItems: number;
  maxQuestionsPerTurn: number;
  routingAllowed: boolean;
  proactiveSurfacing: boolean;
  challengeAllowed: boolean;
  briefingDepth: "none" | "minimal" | "standard" | "full";
  capturePolicy: "confirm_all" | "confirm_high_stakes" | "streamline";
};
```

### Policy by posture

| Posture | maxItems | maxQ | routing | proactive | briefing |
|---------|----------|------|---------|-----------|----------|
| Thriving | 5 | 2 | yes | yes | standard |
| Stable | 3 | 1 | yes | soft | standard |
| Overloaded | 1 | 1 | **no** | **no** | minimal |
| Drifting | 2 | 1 | soft | mirror | standard |
| Critical | 1 | 0–1 | explicit only | **no** | none |

---

## 22. Worked Example: Life State in Motion

### User: Pierre, CS student, job search + Vanderbilt

**Graph snapshot (abbreviated)**

- Commitment: Submit notebook — due 24h, avoidance 0.7, need_to_do
- Commitment: Interview prep — due 72h, need_to_prepare
- Commitment: Follow up Kadija — waiting_on_other, stakes 0.8
- Commitment: Call Mom — maintenance, 21d overdue cadence
- Project: Job Search 2026 — 4 active loops
- Emotional: recent vent "bro I'm cooked"

**Computed state**

```
loopPressure: 0.72 (high)
emotionalLoad: 0.68 (high)
riskAggregate: 0.55 (notebook critical path)
driftScore: 0.61 (notebook stalled 4d)
momentum: eroding
energy: 0.35 (inferred from utterance)
coherence: 0.58 (moderate — clusters exist)
trajectory: worsening (72h horizon)

→ Life Posture: OVERLOADED (borderline CRITICAL on notebook)
```

**Cora orientation (spoken)**

> *"Notebook, interview, and Kadija — that's a lot on you. What's hitting hardest right now?"*

**Not:**

> *"You have 4 open tasks. Notebook due tomorrow. Would you like to create a reminder?"*

**If user narrows to notebook → posture shifts toward STABLE-CRITICAL hybrid:**

> *"Okay — notebook by midnight. Want to talk through what's left, or just start?"*

---

## 23. Category Definition

### What Cora is building

**Life State Infrastructure** — continuous situational awareness for a single human life.

| Existing category | Models | Cora models |
|-------------------|--------|-------------|
| Task manager | Items | **Situation** |
| Calendar | Time slots | **Constraints on obligation** |
| CRM | Contacts | **Relational obligation** |
| AI chat | Messages | **Coherence over time** |
| Quantified self | Metrics | **Navigable posture** |

### The new question every product will eventually ask

> *"What's this user's Life Posture right now — and what do they need from us in this moment?"*

Cora asks it first.

---

## 24. Research Foundations

| Field | Contribution to model |
|-------|----------------------|
| **Cognitive load (Sweller)** | Intrinsic vs extraneous load → reduce UI/questions when overloaded |
| **Executive function** | Initiation, inhibition, flexibility → drift vs overload distinction |
| **Zeigarnik / open loops** | Loop pressure as core load metric |
| **OODA loop (Boyd)** | Observe graph → Orient user → Decide with user → Act on confirm |
| **ICS span of control** | Limit simultaneous priorities in crisis |
| **ATC conflict detection** | Separate risk from conflict from overload |
| **Chief of staff craft** | Orientation, not inventory; protect principal's attention |
| **Emotional regulation** | High load → reduce demand on prefrontal cortex |

---

## 25. Open Problems (Research Agenda)

1. Personalize LSS weights from closure behavior without feedback fatigue
2. Detect drifting vs healthy procrastination on creative work
3. Energy inference without wearables — accuracy bounds
4. Crisis language detection without over-triggering or under-triggering
5. Multi-user life state (caregiver/co-parent) — graph federation
6. Explain posture changes to user without score anxiety

---

## Closing

Understanding the state of a person's life means maintaining a **navigable Common Operating Picture** — commitments in context, load visible, trajectory honest, next step clear.

The Life State Score is not a grade. It is **Cora's posture selector** — the mode switch that determines whether to talk, orient, act, or stabilize.

**Thriving → expand opportunity.**  
**Stable → orient calmly.**  
**Overloaded → reduce, listen, cluster.**  
**Drifting → mirror, renegotiate.**  
**Critical → one thing, steady voice, no guilt.**

That is how a life operating system navigates a human life.

---

*Implementation feeds from [`docs/CORA_COMMITMENT_GRAPH.md`](./CORA_COMMITMENT_GRAPH.md). Presence behavior from [`docs/CORA_PRESENCE_SYSTEM.md`](./CORA_PRESENCE_SYSTEM.md). Adaptation policies in this document override generic routing when postures conflict.*
