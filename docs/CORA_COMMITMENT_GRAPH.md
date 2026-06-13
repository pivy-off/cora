# Cora Commitment Graph Architecture

**Internal systems architecture · Principal engineering · Confidential**

Version 1.0 · May 2026

---

## Executive summary

Cora's core data model is not a task list. It is a **Commitment Graph** — a typed, temporal, multi-relational graph that models how humans actually experience obligation: as promises, loops, relationships, and context held under uncertainty.

Tasks are *projections* of commitments for UI and export. The graph is the source of truth.

This document defines the ontology, schema, algorithms, and 5–10 year evolution path for engineers, product designers, and researchers building Cora's life operating system.

**Related:** [`CORA_FOUNDATIONS.md`](../CORA_FOUNDATIONS.md) · [`docs/CORA_CONSTITUTION.md`](./CORA_CONSTITUTION.md)

---

## 1. Definition of a Commitment

A **commitment** is a durable record of obligation — explicit or inferred — that a user has made (or accepted) toward an outcome, a person, a role, or themselves, within a context that matters.

### Formal definition

```
Commitment := {
  id: CommitmentId
  label: HumanReadableSummary      // "Submit Vanderbilt notebook"
  kind: CommitmentKind             // see taxonomy
  state: CommitmentState           // lifecycle position
  loop: OpenLoopKind | null        // unresolved closure type
  temporal: TemporalProfile        // deadlines, windows, recurrence
  priority: PriorityVector         // multi-dimensional, not a single enum
  emotional: EmotionalProfile      // weight, valence, avoidance signals
  confidence: ConfidenceScore      // extraction / inference certainty
  provenance: ProvenanceRecord     // how this entered the graph
  closure: ClosureCriteria         // what "done" means
  metadata: CommitmentMetadata     // extensible attributes
  createdAt, updatedAt, closedAt?
}
```

### Commitment kinds (taxonomy)

| Kind | Description | Examples |
|------|-------------|----------|
| `action` | Discrete executable outcome | Submit notebook, send email |
| `maintenance` | Ongoing upkeep without fixed end | Call Mom weekly, exercise |
| `relationship` | Relational obligation | Stay in touch with advisor |
| `preparation` | Readiness for future event | Prepare for interview |
| `decision` | Choice not yet made | Accept offer vs. stay |
| `creative` | Open-ended generative work | Finish music project |
| `waiting` | Blocked on external party | Hear back from recruiter |
| `habit` | Recurring behavioral intent | Morning review |
| `aspiration` | Long-horizon identity-aligned goal | Get into grad program |

A single utterance may spawn multiple commitments or refine an existing node. **"Follow up with Kadija about the referral and don't forget the notebook"** → one `action` + one `waiting`-adjacent follow-up, linked to two people and possibly one project.

### What makes something a commitment (vs. noise)

| Signal | Weight |
|--------|--------|
| User explicitly stated intent | High |
| Accepted Cora suggestion ("yeah, remind me") | High |
| Inferred from email/calendar with confirmation | Medium |
| Pattern-derived habit suggestion | Low until confirmed |
| LLM hallucination | **Never stored without confirmation** |

**Rule:** High-stakes commitments (external communication, financial, relational) require **user confirmation** before entering `active` state.

---

## 2. Why Commitments Are Better Than Tasks

### Ontological mismatch

| Task model | Human reality |
|------------|---------------|
| Atomic checkbox | Often fuzzy, evolving, emotionally loaded |
| Title + due date | Rich context: who, why, what if I fail |
| Binary done/not done | Many states: waiting, stalled, partially done, abandoned |
| User maintains taxonomy | User lives; system infers structure |
| Isolated row in a table | Node in a web of people, projects, dependencies |

### Cognitive science alignment

- **Zeigarnik effect:** Unclosed commitments occupy working memory. The graph tracks *open loops*, not just incomplete tasks.
- **Implementation intentions:** "When X, I will Y" maps to commitment + trigger edges, not a due date alone.
- **Social commitment:** Obligations to people carry relational weight absent from task priority fields.
- **Affective forecasting:** Avoidance and dread change behavior; emotional profile informs *when* and *how* Cora surfaces items.

### Product alignment

| Task-centric product | Commitment-centric Cora |
|---------------------|-------------------------|
| "Add task" | "What's weighing on you?" |
| Sort by due date | Orient by coherence and stakes |
| 47 overdue items | "Three things matter today; two can wait" |
| Productivity guilt | Restored control |

### Engineering alignment

Tasks become a **lossy export view**:

```typescript
// TaskRecord is a projection, not the source of truth
function projectTaskView(c: CommitmentNode): TaskRecord {
  return {
    id: c.id,
    title: c.label,
    dueAt: c.temporal.hardDeadline,
    status: mapStateToTaskStatus(c.state),
    priority: collapsePriorityVector(c.priority),
    category: inferCategoryFromEdges(c),
  };
}
```

Today's `TaskRecord` in `lib/types.ts` remains valid as a **compatibility layer** during migration.

---

## 3. Core Graph Structure

The Commitment Graph is a **property graph** with typed nodes, typed directed edges, temporal validity on edges, and confidence scores on inferred structure.

```
┌─────────────────────────────────────────────────────────────────┐
│                     USER (Graph Root)                           │
│              single-tenant personal life graph                  │
└───────────────────────────┬─────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
   Commitment           Person            Project
        │                   │                   │
        ├──── INVOLVES ────►│                   │
        ├──── PART_OF ─────────────────────────►│
        ├──── BLOCKED_BY ──► Commitment         │
        ├──── SCHEDULED_ON ► Event              │
        ├──── EVIDENCED_BY ► Episode            │
        └──── SUPPORTS ────► Goal               │
```

### Design invariants

1. **Single-user graph** — one graph per user; no cross-user edges (privacy by architecture).
2. **Commitment-centric** — most traversals start from or return to commitments.
3. **Temporal first-class** — time is on nodes *and* edges (validFrom, validUntil, scheduledAt).
4. **Confidence everywhere** — inferred structure carries scores; low confidence → ask user.
5. **Append-only history** — state changes emit events; nodes are mutated, never silently overwritten.
6. **Local-first, sync-later** — graph operates offline; conflict resolution is user-mediated for high-stakes.

### Storage layers (5–10 year)

| Layer | Technology (evolution) | Role |
|-------|------------------------|------|
| **Hot graph** | In-memory + IndexedDB / SQLite | Real-time voice session queries |
| **Warm store** | Postgres + pgvector or DuckDB | Analytics, briefing, drift detection |
| **Cold archive** | Object storage + parquet | Longitudinal research, model training (opt-in) |
| **Event log** | Append-only commit log | Audit, replay, trust |

---

## 4. Nodes

### 4.1 CommitmentNode (primary)

```typescript
type CommitmentNode = {
  id: string;                          // cm_<ulid>
  label: string;
  description?: string;
  kind: CommitmentKind;
  state: CommitmentState;
  loop: OpenLoopKind | null;

  temporal: {
    createdAt: ISO8601;
    activatedAt?: ISO8601;
    softTarget?: ISO8601;              // "this week"
    hardDeadline?: ISO8601;            // immovable
    window?: { start: ISO8601; end: ISO8601 };
    recurrence?: RecurrenceRule;
    snoozedUntil?: ISO8601;
  };

  priority: PriorityVector;
  emotional: EmotionalProfile;
  confidence: number;                    // 0–1
  provenance: ProvenanceRecord;
  closure: ClosureCriteria;

  // Computed caches (invalidated on edge change)
  _cache?: {
    urgencyScore: number;
    driftScore: number;
    conflictIds: string[];
    lastComputedAt: ISO8601;
  };
};
```

### 4.2 PersonNode

Evolution of today's `RelationshipRecord` + `Contact`.

```typescript
type PersonNode = {
  id: string;                          // pn_<ulid>
  displayName: string;
  aliases: string[];
  emails: string[];
  phones?: string[];
  relationshipType: RelationshipType;
  organization?: string;
  role?: string;
  importance: "low" | "medium" | "high" | "critical";
  trustTier: "unknown" | "confirmed" | "trusted";
  lastInteractionAt?: ISO8601;
  interactionCount: number;
  notes?: string;
  toneProfileId?: string;              // link to preference memory
};
```

### 4.3 ProjectNode

A bounded context — school semester, job search, album, wedding planning.

```typescript
type ProjectNode = {
  id: string;                          // pj_<ulid>
  name: string;
  description?: string;
  status: "active" | "paused" | "completed" | "archived";
  domain: "school" | "career" | "creative" | "health" | "relationship" | "other";
  targetOutcome?: string;
  startedAt?: ISO8601;
  targetEndAt?: ISO8601;
};
```

### 4.4 EventNode (calendar integration)

```typescript
type EventNode = {
  id: string;                          // ev_<ulid>
  title: string;
  startAt: ISO8601;
  endAt: ISO8601;
  allDay: boolean;
  location?: string;
  externalRef?: { provider: "google" | "apple"; externalId: string };
  attendance: "required" | "optional" | "blocked";
};
```

### 4.5 EpisodeNode (memory integration)

A moment in time — conversation, voice session, email sent, user vent.

```typescript
type EpisodeNode = {
  id: string;                          // ep_<ulid>
  occurredAt: ISO8601;
  source: "voice" | "text" | "email" | "calendar" | "import";
  summary: string;
  rawTranscriptRef?: string;           // encrypted blob pointer
  sentiment?: "neutral" | "stressed" | "positive" | "avoidant";
  embedding?: number[];                // semantic retrieval
};
```

### 4.6 GoalNode

Long-horizon orientation — not a commitment, but shapes priority.

```typescript
type GoalNode = {
  id: string;
  label: string;                       // "Get Google STEP internship"
  horizon: "week" | "month" | "quarter" | "year" | "life";
  active: boolean;
  alignedDomains: string[];
};
```

### 4.7 RoleNode

Identity context the user inhabits.

```typescript
type RoleNode = {
  id: string;
  label: string;                       // "Vanderbilt student", "Caregiver"
  active: boolean;
  validFrom?: ISO8601;
  validUntil?: ISO8601;
};
```

### 4.8 ArtifactNode

Execution objects — email drafts, documents, links.

```typescript
type ArtifactNode = {
  id: string;
  kind: "email_draft" | "document" | "link" | "note";
  ref: string;                         // draft id, url, etc.
  status: "draft" | "pending_confirm" | "sent" | "archived";
};
```

### Node summary table

| Node | Purpose | Maps from today |
|------|---------|-----------------|
| Commitment | Obligation unit | `TaskRecord` (upgrade) |
| Person | Relationship context | `RelationshipRecord`, `Contact` |
| Project | Life domain container | New |
| Event | Time anchor | Calendar API |
| Episode | Memory / provenance | `MemoryInteraction` |
| Goal | Priority orientation | New |
| Role | Identity context | Inferred / taught |
| Artifact | Execution artifact | `MockDraft`, action cards |

---

## 5. Relationships (Edges)

All edges are directed, typed, and may carry metadata.

```typescript
type GraphEdge = {
  id: string;
  fromId: string;
  toId: string;
  type: EdgeType;
  confidence: number;
  validFrom?: ISO8601;
  validUntil?: ISO8601;
  metadata?: Record<string, unknown>;
  confirmedByUser: boolean;
};
```

### Edge taxonomy

| Edge | From → To | Semantics |
|------|-----------|-----------|
| `INVOLVES` | Commitment → Person | Who is affected, owed, or implicated |
| `REQUESTED_BY` | Commitment → Person | External request created obligation |
| `PART_OF` | Commitment → Project | Context grouping |
| `SUPPORTS` | Commitment → Goal | Strategic alignment |
| `BLOCKS` | Commitment → Commitment | A must complete before B |
| `BLOCKED_BY` | Commitment → Commitment | Inverse of BLOCKS |
| `DEPENDS_ON` | Commitment → Commitment | Soft dependency (not strict ordering) |
| `RELATED_TO` | Any → Any | Weak association for retrieval |
| `SCHEDULED_ON` | Commitment → Event | Time binding |
| `PREPARES_FOR` | Commitment → Event | Prep ahead of event |
| `EVIDENCED_BY` | Commitment → Episode | Origin conversation / proof |
| `SUPERSEDES` | Commitment → Commitment | New version replaces old intent |
| `SPLIT_FROM` | Commitment → Commitment | Decomposition |
| `TRIGGERS` | Event \| Episode → Commitment | Implementation intention |
| `FULFILLS` | Commitment → Role | Role obligation |
| `PRODUCED` | Commitment → Artifact | Draft created |
| `ATTACHED_TO` | Artifact → Person | Email recipient |

### Cardinality rules

- A commitment may `INVOLVE` 0–N persons.
- A commitment should `PART_OF` 0–1 primary project (optional secondary via `RELATED_TO`).
- `BLOCKS` edges must be acyclic within a project scope (cycle → conflict).
- `SUPERSEDES` forms a chain; only the head is `active` by default.

### Traversal patterns (common queries)

```typescript
// "What matters today?"
commitments
  .where(state in ACTIVE_STATES)
  .orderBy(urgencyScore DESC, priority.stakes DESC)
  .limit(N)

// "Everything involving Rachel"
commitments
  .traverse(INVOLVES → PersonNode where id = Rachel)
  .where(state != closed)

// "What's blocking the job search?"
commitments
  .where(PART_OF → Project "Job Search")
  .traverse(BLOCKED_BY*)
```

---

## 6. State Transitions

### Commitment states

```typescript
type CommitmentState =
  | "latent"       // captured but not yet acknowledged
  | "active"       // user-facing open obligation
  | "waiting"      // blocked on external actor
  | "stalled"      // no progress beyond drift threshold
  | "at_risk"      // deadline proximity + low progress signals
  | "deferred"     // intentionally postponed
  | "delegated"    // owned by someone else (tracked)
  | "completed"    // closure criteria met
  | "abandoned"    // user explicitly released
  | "archived";    // historical, no cognitive load
```

### State machine

```
                    ┌──────────┐
         capture    │  latent  │
        ──────────► │          │
                    └────┬─────┘
                         │ confirm / auto (low-stakes)
                         ▼
                    ┌──────────┐     external block    ┌──────────┐
              ┌────►│  active  │──────────────────────►│ waiting  │
              │     └────┬─────┘                       └────┬─────┘
              │          │                                  │
              │          │ no progress                      │ unblocked
              │          ▼                                  │
              │     ┌──────────┐                            │
              │     │ stalled  │────────────────────────────┘
              │     └────┬─────┘
              │          │ drift + deadline
              │          ▼
              │     ┌──────────┐
              │     │ at_risk  │──► proactive Cora surfacing
              │     └────┬─────┘
              │          │
    resume    │    ┌─────┴─────┬──────────┬───────────┐
    ◄─────────┤    ▼           ▼          ▼           ▼
              │ deferred   delegated  completed  abandoned
              │    │           │          │           │
              └────┘           │          ▼           ▼
                               │      archived ◄───────┘
                               ▼
                            archived
```

### Transition events (append-only)

Every transition emits:

```typescript
type CommitmentEvent = {
  id: string;
  commitmentId: string;
  type: "state_change" | "edge_added" | "priority_updated" | "surfaced" | "snoozed";
  fromState?: CommitmentState;
  toState?: CommitmentState;
  actor: "user" | "cora" | "system" | "sync";
  reason?: string;
  timestamp: ISO8601;
};
```

**Trust principle:** Cora never silently transitions `active → completed`. Completion requires user confirmation or explicit closure criteria met (e.g., email sent with user approval).

---

## 7. Open Loops

An **open loop** is a commitment (or cluster) lacking **closure** — cognitive, social, or operational.

### Open loop kinds

```typescript
type OpenLoopKind =
  | "need_to_do"           // action not started
  | "need_to_decide"       // decision commitment open
  | "need_to_respond"      // inbound social obligation
  | "need_to_follow_up"    // outbound not confirmed
  | "waiting_on_other"     // external dependency
  | "need_to_prepare"      // event horizon approaching
  | "need_to_repair"       // relational tension unresolved
  | "need_to_review";      // user hasn't processed information
```

### Loop closure criteria

| Loop kind | Closure signal |
|-----------|----------------|
| `need_to_do` | User marks done OR artifact produced OR automated verification |
| `need_to_decide` | Decision recorded; downstream commitments spawned |
| `need_to_respond` | Outbound message sent |
| `need_to_follow_up` | Follow-up confirmed or explicitly abandoned |
| `waiting_on_other` | Inbound event OR timeout → re-evaluate |
| `need_to_prepare` | Prep commitment completed OR event passed |
| `need_to_repair` | User confirms relational check-in done |
| `need_to_review` | User acknowledges briefing / input |

### Loop pressure score

Background cognitive load metric:

```
loopPressure = Σ (openLoopWeight × emotional.avoidance × temporal.urgency)
```

Used for "I'm overwhelmed" responses — Cora surfaces **loop clusters**, not task counts.

### Loop chains

Loops often chain:

```
need_to_respond → spawns → need_to_do → blocked_by → waiting_on_other
```

The graph preserves the chain; task apps flatten it into unrelated rows.

---

## 8. Commitment Lifecycle

### Phase 1 — Capture (voice, text, inference)

1. User speaks or system infers from email/calendar.
2. NLP extracts candidate commitments + entities.
3. Entity resolution links to existing Person/Project nodes or creates latent nodes.
4. Candidate enters `latent` with provenance link to Episode.

### Phase 2 — Resolution

1. Deduplicate against existing graph (semantic + structural match).
2. If match: `SUPERSEDES` or touch mention on existing node.
3. If new: propose edges (INVOLVES, PART_OF, SCHEDULED_ON).
4. Low confidence → Cora asks one clarifying question, not a form.

### Phase 3 — Activation

1. User confirms or low-stakes auto-activates.
2. State → `active` or `waiting`.
3. Priority vector computed.
4. Calendar blocks suggested (not auto-created without trust tier).

### Phase 4 — Execution support

1. Cora surfaces at appropriate time/mode (Plan, Act, Review).
2. Artifacts created (drafts) link via `PRODUCED`.
3. Progress events update `_cache` scores.

### Phase 5 — Closure or release

1. User completes, abandons, or defers.
2. Dependent commitments re-evaluated (BLOCKED_BY unlock).
3. Episode recorded for memory.
4. Relationship interaction counts updated.

### Phase 6 — Decay

1. Old completed commitments → `archived`.
2. Stale latent never confirmed → auto-archive after TTL.
3. Embeddings retained for pattern detection; raw transcript per retention policy.

---

## 9. Priority Model

Priority is a **vector**, not a enum. Single-field priority (low/medium/high) is a collapsed projection for legacy UI.

```typescript
type PriorityVector = {
  urgency: number;          // 0–1, time-derived
  importance: number;       // 0–1, goal alignment
  stakes: number;           // 0–1, consequence of failure
  relational: number;       // 0–1, person importance × loop type
  userFocus: number;        // 0–1, explicitly starred / "focus today"
  effort: number;           // 0–1, estimated effort (optional)
  decay: number;            // 0–1, increases as stalled
};
```

### Computation (conceptual)

```
urgency = f(hardDeadline, softTarget, snoozedUntil, now)
importance = max over SUPPORTS→Goal (goal.weight × alignment)
stakes = g(kind, involvedPerson.importance, externalVisibility)
relational = h(loopKind, person.importance, need_to_repair boost)
userFocus = explicit user pin OR "do this first" utterance
decay = daysSince(lastProgress) / driftThreshold
```

### Composite score (for ranking)

```
priorityScore =
  w1×urgency + w2×importance + w3×stakes + w4×relational + w5×userFocus + w6×decay
```

Weights are **personalized over time** — if user consistently completes relational items first, `w4` adapts.

### Anti-pattern

Sorting only by `hardDeadline` produces the guilt archive Cora rejects. **Briefings use priorityScore with diversity constraints** — not pure top-N by date.

---

## 10. Emotional Weight Model

Emotions are not labels for UX color. They drive **surfacing strategy, tone, and timing**.

```typescript
type EmotionalProfile = {
  valence: number;           // -1 (dread) → +1 (excitement)
  arousal: number;           // 0 (calm) → 1 (activated stress)
  avoidance: number;         // 0–1, procrastination signal
  guilt: number;             // 0–1, derived from overdue + stakes
  confidence: number;        // 0–1, user expressed certainty
  labels: EmotionalLabel[];  // optional human-readable
};

type EmotionalLabel =
  | "dread" | "anxiety" | "excitement" | "obligation"
  | "pride" | "shame" | "hope" | "resentment" | "neutral";
```

### Sources

| Source | Signal |
|--------|--------|
| Voice prosody / word choice (future) | "I'm avoiding this" |
| Utterance content | "bro I'm cooked", "I keep putting this off" |
| Behavioral drift | Stalled + high stakes |
| Relational context | `need_to_repair` loops |

### How Cora uses emotional weight

| Condition | Cora behavior |
|-----------|---------------|
| High avoidance + high stakes | Surface gently in Talk mode first, not alarm |
| High guilt + overdue | No shame language; offer renegotiation (defer, decompose) |
| High excitement | Channel into Plan; protect focus |
| Stress cluster (many high arousal) | "What's hitting hardest?" — loop clustering |

**Never:** "You have 12 overdue tasks." **Always:** situational orientation.

---

## 11. Relationship Integration

Relationships are **first-class nodes**, not tags on tasks.

### Integration patterns

1. **Commitment → INVOLVES → Person**
   - "Email Sabrina" → Person(Sabrina), tone from relationship memory.

2. **Person → commitment density metric**
   - `openLoopCount(person)` drives "you haven't talked to Mom in 3 weeks."

3. **Relationship maintenance commitments**
   - Kind=`maintenance`, recurrence=weekly, INVOLVES=Mom.
   - Distinct from one-off `action`.

4. **Relational drift detection**
   - Compare `lastInteractionAt` vs. maintenance commitment cadence.

5. **Trust tier gates autonomy**
   - First email to person: always confirm.
   - 10th email: streamline with `confirmedByUser` edges.

### Relationship health score (internal)

```
relationshipHealth =
  f(cadenceCompliance, openRepairLoops, sentimentTrend, importance)
```

Surfaced only when actionable — not as a dashboard metric.

### Migration from `RelationshipRecord`

```typescript
function migrateRelationship(r: RelationshipRecord): PersonNode {
  return {
    id: r.id.replace(/^rm_/, "pn_"),
    displayName: r.name,
    aliases: [],
    emails: r.email ? [r.email] : [],
    relationshipType: r.relationshipType,
    organization: r.organization,
    role: r.role,
    importance: r.importance,
    trustTier: r.interactionCount > 3 ? "trusted" : "confirmed",
    lastInteractionAt: r.lastInteractionAt,
    interactionCount: r.interactionCount,
    notes: r.notes,
  };
}
```

---

## 12. Project Integration

Projects bundle commitments into **coherent life domains**.

### Project ↔ commitment rules

- Every `active` commitment SHOULD link to ≥0 projects via `PART_OF`.
- Unassigned commitments appear in "Inbox" — Cora suggests project link over time.
- Project `status=paused` → child commitments default to `deferred` (with user confirm).

### Project-level queries

```typescript
type ProjectSnapshot = {
  project: ProjectNode;
  activeCommitments: CommitmentNode[];
  blockedCount: number;
  atRiskCount: number;
  nextBestAction?: CommitmentNode;
  completionRatio: number;
};
```

### "What's the state of my job search?"

Cora traverses Project("Job Search") → active commitments → groups by loop kind → speaks snapshot, not a list.

---

## 13. Calendar Integration

Calendar is **time infrastructure**, not the product center.

### Integration model

| Pattern | Graph encoding |
|---------|----------------|
| Fixed event | EventNode |
| Prep needed | Commitment —PREPARES_FOR→ Event |
| Work block | Commitment —SCHEDULED_ON→ Event (optional) |
| Deadline only | temporal.hardDeadline on Commitment (no Event) |

### Sync semantics

- **Import:** Calendar events → EventNodes (externalRef for idempotency).
- **Infer:** Meeting with Rachel → suggest `need_to_prepare` commitment.
- **Export (future):** User-approved focus blocks → calendar (trust tier gated).
- **Never:** Auto-create calendar events from inferred commitments without confirmation.

### Conflict detection (calendar)

```
overlap(Event A, Event B) AND
  EXISTS commitment PREPARES_FOR A requiring prep window
→ surface: "Interview prep overlaps with lab meeting"
```

---

## 14. Memory Integration

Memory is **episodic evidence** feeding the graph, not a parallel silo.

### Episode ↔ Commitment flow

```
Voice session → EpisodeNode
              → extract CommitmentNode(s) [latent]
              → EVIDENCED_BY edge
              → on confirm → active
```

### Semantic retrieval

- Episodes embed `summary + involved entities`.
- Query: "What did I say about Vanderbilt last week?" → vector search → Episode → linked commitments.

### Four-layer memory (aligned with CORA_VISION)

| Layer | Graph representation |
|-------|---------------------|
| Facts | PersonNode, ArtifactNode properties |
| Preferences | PersonNode.toneProfileId, user prefs node |
| Habits | recurrence on CommitmentNode kind=habit |
| Relationships | PersonNode + INVOLVES edges + health scores |

### Forgetting policy

| Data | Retention |
|------|-----------|
| Raw transcript | User-configurable; default 90 days |
| Episode summary | Indefinite |
| Commitment graph | User-owned until delete |
| Embeddings | Derived; recomputed on delete |

---

## 15. Conflict Detection

Conflicts are **structural tensions** in the graph requiring user judgment.

### Conflict types

| Type | Detection rule |
|------|----------------|
| **Time conflict** | Overlapping SCHEDULED_ON / PREPARES_FOR windows |
| **Resource conflict** | Sum(estimated effort) > available hours in window |
| **Priority conflict** | Two commitments: userFocus=1, same hardDeadline |
| **Dependency cycle** | BLOCKS edges form cycle |
| **Role overload** | Too many at_risk under one RoleNode |
| **Relational conflict** | need_to_repair with person also in high-stakes deadline |
| **Goal misalignment** | High effort commitment with no SUPPORTS→ active Goal |

### Conflict object

```typescript
type ConflictRecord = {
  id: string;
  type: ConflictType;
  commitmentIds: string[];
  severity: number;
  explanation: string;        // human-readable for Cora to speak
  suggestedResolutions: Resolution[];
  detectedAt: ISO8601;
  acknowledgedAt?: ISO8601;
};
```

Cora speaks tradeoffs: *"You can't prep for the interview and finish the notebook tonight without cutting sleep. Which matters more?"*

---

## 16. Risk Detection

**Risk** = probabilistic failure before deadline, distinct from **conflict** (simultaneous incompatibility).

### Risk signals

| Signal | Weight |
|--------|--------|
| `at_risk` state | Base |
| High stakes + high avoidance | Elevated |
| BLOCKED_BY chain depth > 2 | Elevated |
| No progress events in drift window | Elevated |
| Historical pattern: user misses similar commitments | Personalized |
| External dependency past expected response time | Elevated |

### Risk score

```
riskScore = σ(stakes, urgency, (1-progress), avoidance, historicalMissRate)
```

### Cora actions by risk tier

| Tier | Action |
|------|--------|
| Low | Silent tracking |
| Medium | Include in daily briefing |
| High | Proactive voice prompt with decomposition offer |
| Critical | Interrupt (user-configured) |

---

## 17. Drift Detection

**Drift** = gradual decoupling between the user's stated intentions and the graph's reality.

### Drift types

| Type | Definition |
|------|------------|
| **Progress drift** | Active commitment, no touch beyond threshold |
| **Priority drift** | User says "focus on X" but behavior/touches favor Y |
| **Relational drift** | Maintenance commitment cadence violated |
| **Scope drift** | Project growing without completion; commitment fan-out |
| **Capture drift** | User vents about same unresolved topic without graph update |
| **Calendar drift** | Scheduled events repeatedly skipped (future) |

### Drift score (per commitment)

```
driftScore = daysSince(lastProgressEvent) / expectedCadence
           + mentionCountWithoutStateChange × 0.1
```

### Pattern surfacing (constitution-aligned)

*"You've postponed LeetCode twelve times this month"* — requires **evidence chain** from CommitmentEvents, not LLM invention.

---

## 18. Example Graphs

### Example A — "Submit Vanderbilt notebook"

```
[Goal: "Maintain 4.0 GPA"]
         ▲ SUPPORTS
         │
[Commitment: Submit Vanderbilt notebook]
  kind: action
  state: active
  loop: need_to_do
  temporal.hardDeadline: 2026-05-26T23:59
  emotional: { avoidance: 0.7, valence: -0.3 }
  priority: { urgency: 0.9, stakes: 0.85, importance: 0.8 }

  PART_OF ──► [Project: Vanderbilt Spring 2026]
  FULFILLS ──► [Role: Student]
  INVOLVES ──► [Person: Chemistry TA] (weak, optional)
  EVIDENCED_BY ──► [Episode: voice "I still haven't done the notebook"]
```

### Example B — "Follow up with recruiter"

```
[Commitment: Follow up with Kadija about referral]
  kind: action
  state: waiting
  loop: need_to_follow_up

  INVOLVES ──► [Person: Kadija] (relationshipType: recruiter, importance: high)
  PART_OF ──► [Project: Job Search 2026]
  SUPPORTS ──► [Goal: Google STEP internship]

  BLOCKED_BY ──► [Commitment: Wait for Kadija's reply]
    kind: waiting
    loop: waiting_on_other
    temporal.softTarget: 2026-05-28

  EVIDENCED_BY ──► [Episode: email sent 2026-05-10]
  PRODUCED ──► [Artifact: email_draft #142]
```

### Example C — "Call Mom" (maintenance)

```
[Commitment: Stay connected with Mom]
  kind: maintenance
  state: stalled
  loop: need_to_do
  temporal.recurrence: { freq: weekly, lastCompleted: 2026-05-03 }

  INVOLVES ──► [Person: Mom] (relationshipType: family, importance: critical)

  // Drift: 21 days since lastCompleted → relational drift alert
```

### Example D — "I'm overwhelmed" cluster

User utterance spawns no new commitment — Cora **queries** graph:

```
Open loops (sorted by loopPressure):
1. Submit notebook (need_to_do, avoidance 0.7, deadline 2d)
2. Follow up Kadija (waiting_on_other, stakes 0.8)
3. Prepare for interview (need_to_prepare, deadline 4d)
4. Call Mom (maintenance, relational drift 21d)

Conflict detected: notebook prep time vs. interview prep — same evening
```

Cora responds: *"Three things are loud right now — the notebook is due first. Want to protect tonight for that and move interview prep to tomorrow?"*

---

## 19. Migration Path (today → graph)

| Today | Graph |
|-------|-------|
| `TaskRecord` | CommitmentNode kind=action |
| `RelationshipRecord` | PersonNode |
| `MemoryInteraction` | EpisodeNode + edges |
| `DraftEmailIntent` | Latent commitment + Artifact |
| `classifyTopLevelIntent` | Graph query router input |

### Phase 0 (now)

Task memory as projection; episodes logged manually.

### Phase 1

Dual-write: task create → commitment create behind feature flag.

### Phase 2

Briefing and Review read from graph; task UI unchanged.

### Phase 3

Graph is source of truth; tasks are export-only.

---

## 20. API Surface (engineer reference)

```typescript
interface CommitmentGraphService {
  // Mutations
  capture(input: CaptureInput): Promise<CaptureResult>;
  confirm(commitmentId: string): Promise<CommitmentNode>;
  transition(id: string, to: CommitmentState, reason?: string): Promise<void>;
  addEdge(edge: GraphEdge): Promise<void>;

  // Queries
  getOpenLoops(filter?: LoopFilter): Promise<CommitmentNode[]>;
  getProjectSnapshot(projectId: string): Promise<ProjectSnapshot>;
  getTodayOrientation(now?: Date): Promise<OrientationBundle>;
  detectConflicts(window?: TimeWindow): Promise<ConflictRecord[]>;
  detectRisks(threshold?: number): Promise<RiskRecord[]>;
  computeDrift(): Promise<DriftReport>;

  // Memory
  linkEpisode(episodeId: string, commitmentId: string): Promise<void>;
  searchEpisodes(query: string): Promise<EpisodeNode[]>;
}

type OrientationBundle = {
  focusCandidates: CommitmentNode[];
  conflicts: ConflictRecord[];
  risks: RiskRecord[];
  relationalNudges: { person: PersonNode; reason: string }[];
  spokenSummary: string;
};
```

---

## 21. Moat Thesis (5–10 years)

### Why this graph is defensible

1. **Compounding personal context** — Every confirmed edge makes the next inference cheaper and more accurate. A competitor starts at zero for *your* life.

2. **Relationship + obligation encoding** — Gmail has messages; Calendar has events; Notion has pages. None have **commitment topology** — who owes what, to whom, by when, with what emotional weight.

3. **Event-sourced trust** — Append-only history enables auditable autonomy — "why did Cora think this mattered?" — which generic LLM wrappers cannot replicate.

4. **Voice-native capture loop** — Episodes → commitments → closure → episodes creates a flywheel task apps cannot match without rebuilding from scratch.

5. **Personalization without creepiness** — Single-user graph, local-first, confirmed inference — trust architecture as moat.

### What incumbents will try

| Incumbent move | Why it fails |
|----------------|--------------|
| "Add AI tasks to Gmail" | No obligation topology; inbox ≠ life model |
| "ChatGPT memory" | Unstructured, unconfirmed, no loop closure |
| "Notion AI databases" | User maintains schema — maintenance burden |
| "Apple Intelligence" | Broad, shallow, no chief-of-staff relationship |

---

## 22. What Would Facebook's Social Graph Equivalent Be for Cora?

### Short answer

Facebook's social graph maps **people to people** across a network.

Cora's equivalent is the **Life Graph** (also called the **Commitment Graph** or **Coherence Graph**): a single-user graph mapping **obligations to context** — people, projects, time, roles, emotions, and history.

It is not social. It is **personal situational infrastructure**.

### Structural parallel

| Facebook Social Graph | Cora Life Graph |
|----------------------|-----------------|
| User node | User (root) |
| Person profile | PersonNode |
| Friendship edge | INVOLVES, maintenance commitments |
| Page / Group | ProjectNode |
| Event RSVP | EventNode + SCHEDULED_ON |
| Post | EpisodeNode |
| News Feed ranking | Orientation / briefing algorithm |
| Mutual friends | Shared project involvement (same person, multiple commitments) |
| Graph density = engagement | Open loop density = cognitive load |
| Social proof | **Not applicable** — private life graph |

### The category name we own

**The Life Graph** — the accumulated, confirmed model of what matters to one human across time.

Where Facebook asks *"Who is connected to whom?"*, Cora asks:

- *"What is this person committed to?"*
- *"Who is affected?"*
- *"What is unresolved?"*
- *"What conflicts with what?"*
- *"What is drifting?"*
- *"What comes next?"*

### Network effects (single-user)

Facebook's moat is cross-user network effects. Cora's moat is **within-user temporal network effects**:

- Month 1 graph: sparse, many questions.
- Month 12 graph: dense, anticipatory, high switching cost — not because of lock-in, but because **no other system holds the model**.

Export/portability must exist (trust). The moat is **accumulated judgment**, not data hostage.

### One-line positioning for researchers

> **Facebook indexed social identity. Cora indexes personal obligation.**

---

## Appendix A — TypeScript schema bundle

See future `lib/graph/types.ts` — this document is the specification; implementation follows phased migration.

## Appendix B — Open research questions

1. Optimal loop clustering for overwhelm utterances without overwhelming back.
2. Personalized priority weight learning from closure events vs. explicit feedback.
3. Emotional inference from text-only voice (no prosody) — confidence bounds.
4. Multi-commitment extraction accuracy vs. clarification cost tradeoff.
5. Graph compression for users with 10,000+ node decade-long graphs.

---

*This architecture wins when documents conflict on data model and graph semantics. Product behavior defaults to [`CORA_FOUNDATIONS.md`](../CORA_FOUNDATIONS.md) and [`CORA_CONSTITUTION.md`](./CORA_CONSTITUTION.md).*
