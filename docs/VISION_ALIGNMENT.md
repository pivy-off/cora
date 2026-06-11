# Vision Alignment — Current State vs Roadmap

This document maps the [Cora Vision](./CORA_VISION.md) to what exists today and what comes next.  
**All new features should move the product toward fewer questions over time, never more complexity.**

---

## Trust Model

| Vision | Status | Location |
|--------|--------|----------|
| Low → ask | ✅ Shipped | `adaptiveEmailFlow.ts`, clarify states |
| Medium → suggest & confirm | ✅ Shipped | yes/no contact confirmation |
| High → prefill, still review | ✅ Shipped | 3+ uses skip email confirm; ActionCard review required |
| Never guess recipients | ✅ Shipped | `contactResolution.ts`, Sprint 1 safety |

---

## Memory Layers

### Layer 1 — Facts
| Capability | Status |
|------------|--------|
| Contact name + email | ✅ `lib/contactMemory.ts` |
| Aliases, source, usage count | ✅ |
| Confirmed by user | ✅ |
| Organizations, meeting links, locations | 🔲 Roadmap |

### Layer 2 — Preferences
| Capability | Status |
|------------|--------|
| Global default tone | ✅ `lib/storage.ts` preferences |
| Per-recipient tone | ✅ `lib/memory.ts` toneByRecipient |
| Greeting / signoff / concise preference | 🔲 Schema stub in `PreferenceMemory`; not inferred yet |
| Briefing style | 🔲 Partial (daily briefing exists) |

### Layer 3 — Habits
| Capability | Status |
|------------|--------|
| Morning briefing pattern | 🔲 Not tracked |
| Recurring workflow shortcuts | 🔲 Roadmap |
| "Emails professors professionally" | 🔲 Partial via tone inference heuristics |

### Layer 4 — Relationships
| Capability | Status |
|------------|--------|
| Relationship label (advisor, friend, …) | 🔲 Optional field on `ContactMemoryRecord`; no UI to set yet |
| Context-aware "Email Rachel" | 🔲 Needs relationship + habit layers |

---

## Adaptive Workflow Scenarios

| Scenario | Status | Notes |
|----------|--------|-------|
| New user: email → ask email → ask message | ✅ | `ADAPTIVE_EMAIL_TESTS.md` #1 |
| Returning: confirm remembered email | ✅ | Medium trust |
| Experienced: high trust, skip email confirm | ✅ | 3+ confirmed uses |
| Follow-up: "About the form from last week?" | 🟡 Partial | `follow_up` intent + memory context exist; proactive topic suggestion not built |
| Progressive clarification (not form chains) | ✅ | One question at a time |
| Orb greeting: "What can I help you with?" | ✅ | `assistant_greeting` flow |

---

## Personality & Copy

| Item | Status |
|------|--------|
| Centralized warm copy | ✅ `lib/assistantCopy.ts` |
| Robotic error strings removed | ✅ Ongoing via assistantCopy |
| TTS announcements match personality | 🟡 Review as features ship |

---

## What to Build Next (Priority Order)

1. **Relationship labels** — optional field on contact confirm / ActionCard; used in copy ("your advisor Dr. Lee")
2. **Follow-up intelligence** — "About [last message topic]?" for experienced users
3. **Preference learning** — greeting, signoff, concise vs detailed from confirmed drafts
4. **Habit detection** — morning briefing prompt, recurring recipients
5. **Organizations & facts** — meeting links, locations tied to contacts

---

## Decision Checklist (use before every PR)

- [ ] Does this ask *fewer* questions for returning users?
- [ ] Does this increase trust on risky actions (email, external comms)?
- [ ] Does copy sound like a human assistant, not a form?
- [ ] Does this add complexity the user must manage? (If yes, reconsider.)
- [ ] Would Day 100 feel better than Day 1?
