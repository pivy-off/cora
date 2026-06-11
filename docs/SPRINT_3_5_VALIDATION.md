# Sprint 3.5 — Task Capture & Recall Memory Validation

Validation mode for the Task Capture & Recall sprint.

**Goal:** Break the memory layer — not prove it works.

**Scope:** `lib/taskMemory.ts`, `lib/taskCapture.ts`, `lib/taskRecall.ts`, types in `lib/types.ts`.

**Not in scope:** UI, voice workflow wiring, daily briefing API changes (none were shipped).

---

## Prerequisites

- Cora dev server running (`npm run dev`) or any environment with the repo built
- Browser DevTools open (Console + Application → Local Storage)
- Clear task memory before isolated tests:

```text
Application → Local Storage → delete cora_task_memory
```

**Note:** Task memory is **not wired to voice or UI**. Most tests run via browser console imports or a temporary dev snippet. Protected systems (email, OAuth, briefing UI) must still pass regression checks unchanged.

---

## Part A — Storage & CRUD

### A1. Empty store

**Action:** Delete `cora_task_memory`, then in console (after page load):

```javascript
// If modules aren't exposed, use DevTools snippet or temporary test page.
// Manual verification: localStorage.getItem('cora_task_memory') === null
```

**Expected:**

- No key, or after first operation: `{ "version": 1, "tasks": [] }`
- No console errors on read

---

### A2. Create task persists

**Action:** Create via capture (see Part B) or direct storage write test.

**Expected:**

- Key `cora_task_memory` exists
- JSON parses; `version === 1`
- Task has `id` prefix `tk_`
- `createdAt`, `lastMentionedAt` set
- `status === "open"`

---

### A3. Cap at 1000 entries

**Action:** (Stress test — optional) Bulk create 1001 tasks via script.

**Expected:**

- Store retains at most 1000 tasks
- No throw; oldest trimmed via prepend+slice behavior

---

### A4. Complete and archive lifecycle

**Action:**

1. Create open task
2. `completeTask(id)`
3. Verify `status === "completed"`, `completedAt` set
4. Create another; `archiveTask(id)`
5. Verify `status === "archived"`

**Expected:**

- Completed/archived tasks excluded from `getOpenTasks()`
- Records remain in store (not deleted)

---

### A5. Delete task

**Action:** `deleteTask(id)` on existing id; then on unknown id.

**Expected:**

- Known id → removed, returns `true`
- Unknown id → returns `false`, store unchanged

---

## Part B — Capture (Natural Language)

Run via unit-style console tests or Node script importing capture helpers. Use fixed `referenceDate` where noted for deterministic dates.

### B1. Remind me + tomorrow

**Input:** `Remind me to email Rachel tomorrow.`

**Expected (`buildTaskFromText`):**

| Field | Expected |
|-------|----------|
| title | `Email Rachel` |
| category | `relationship` (keyword `rachel`) |
| priority | `medium` |
| dueAt | Tomorrow ~17:00 local (ISO) |
| reminderAt | Tomorrow ~09:00 local (ISO) |
| source | `voice` (default) |

**Expected (`captureTaskFromText`):**

- `created: true`
- One row in `cora_task_memory`

---

### B2. I need to + no date

**Input:** `I need to finish my Vanderbilt notebook.`

**Expected:**

| Field | Expected |
|-------|----------|
| title | `Finish my Vanderbilt notebook` |
| category | `research` |
| dueAt | undefined |
| reminderAt | undefined |

---

### B3. Career + next week

**Input:** `Apply to Google STEP next week.`

**Expected:**

| Field | Expected |
|-------|----------|
| title | `Apply to Google STEP` |
| category | `career` |
| dueAt | ~7 days from reference date |
| reminderAt | ~7 days from reference date |

---

### B4. Urgent priority

**Input:** `Remind me to send this urgent application ASAP.`

**Expected:**

- `priority === "high"`

---

### B5. Low priority

**Input:** `Maybe finish the notebook sometime.`

**Expected:**

- `priority === "low"`

---

### B6. Re-mention deduplication (memory behavior)

**Setup:** Capture once: `Finish my Vanderbilt notebook.`

**Action:** Capture again: `I need to finish the Vanderbilt notebook.`

**Expected:**

- `created: false`
- `matchedExisting: true`
- Same `id` as first capture
- `lastMentionedAt` updated (newer than first)
- Still **one** open task (no duplicate)

---

### B7. Empty input

**Input:** `""` or whitespace only

**Expected:**

- `captureTaskFromText` returns `null`
- Store unchanged

---

### B8. Prefix stripping

**Inputs (each should yield title `Call Skyla`):**

- `Remind me to call Skyla`
- `Don't forget to call Skyla`
- `I have to call Skyla`
- `Remember to call Skyla`

**Expected:**

- Consistent title after strip
- category `relationship` (keyword `skyla`)

---

### B9. Tomorrow morning variant

**Input:** `Remind me to email Rachel tomorrow morning.`

**Expected:**

- dueAt and reminderAt on tomorrow at ~09:00
- Title does not contain "tomorrow morning"

---

## Part C — Categorization

### C1. Keyword → category matrix

| Input fragment | Expected category |
|----------------|-------------------|
| `Vanderbilt lab notebook` | research |
| `Google STEP application` | career |
| `Fix Cora sprint bug` | cora |
| `Study for exam professor` | school |
| `Call mom birthday` | relationship |
| `Doctor appointment` | health |
| `Pay rent bill` | finance |
| `Buy batteries` | other |

---

### C2. First-match wins (order sensitivity)

**Input:** Text containing both `research` and `career` keywords.

**Expected:**

- Category matches whichever rule appears first in `CATEGORY_RULES` iteration (research before career in current code)
- Document actual result; flag if miscategorization is unacceptable

---

### C3. "assistant" keyword vs Cora category

**Input:** `Improve the AI assistant workflow for Cora.`

**Expected:**

- Likely `cora` (keyword `cora` or `workflow`) — verify no silent wrong bucket

---

## Part D — Recall & Ranking

Use open tasks with known due dates. Inject `referenceDate` in functions that accept it.

### D1. Overdue

**Setup:**

- Task A: due yesterday, open
- Task B: due tomorrow, open

**Action:** `getOverdueTasks(referenceDate = today)`

**Expected:**

- Contains A only
- Sorted oldest overdue first

---

### D2. Today's focus

**Setup:**

- Task due today (open)
- Task high priority, no due date (open)
- Task low priority, no due (open)

**Action:** `getTodaysFocus(today)`

**Expected:**

- Includes due-today task
- Includes all high-priority open tasks
- Excludes low-priority undated task
- No duplicate ids

---

### D3. Upcoming tasks (7-day window)

**Setup:**

- Due in 3 days → included
- Due in 10 days → excluded
- No dueAt → excluded

**Action:** `getUpcomingTasks(7, today)`

**Expected:**

- Only in-window tasks
- Sorted soonest first

---

### D4. Upcoming reminders

**Setup:**

- `reminderAt` in 2 days
- Task with only `dueAt` in 2 days (no reminderAt)

**Action:** `getUpcomingReminders(7, today)`

**Expected:**

- Both included (reminder falls back to dueAt)
- Sorted by reminder/due timestamp

---

### D5. Recent tasks

**Setup:** Mention task B after task A (re-capture B).

**Action:** `getRecentTasks(5)`

**Expected:**

- B appears before A (by `lastMentionedAt`)

---

### D6. Search

**Action:** `searchTasks("vanderbilt")`

**Expected:**

- Matches title/description substring, case insensitive
- Empty query returns all tasks

---

### D7. Similar title false positive (break it)

**Setup:**

- Open task: `Call mom`
- Capture: `Call mom and dad about dinner`

**Expected (current behavior):**

- May match via substring `titlesMatch` — document whether duplicate avoided or false merge
- **Failure acceptable to log:** overly aggressive dedupe

---

## Part E — Daily Briefing Foundation

### E1. generateBriefingTaskSummary structure

**Setup:** Mix of overdue, due today, upcoming, high priority.

**Action:** `generateBriefingTaskSummary(today)`

**Expected shape:**

```typescript
{
  todaysPriorities: TaskRecord[],
  overdue: TaskRecord[],
  upcomingReminders: TaskRecord[]
}
```

- Each array contains only `open` tasks (except if bug)
- Overdue tasks not duplicated incorrectly in all three buckets (document actual overlap)

---

### E2. formatBriefingTaskSummary

**Action:** `formatBriefingTaskSummary(summary)`

**Expected:**

- String array with human-readable lines
- Order: Overdue → Today → Coming up
- Empty sections omitted
- Coming up capped at 5 titles

**Example output:**

```text
Overdue: Call Skyla
Today: Email Rachel, Finish Vanderbilt notebook
Coming up: Apply to Google STEP
```

---

### E3. Briefing UI unchanged (regression)

**Action:** Open Cora → trigger daily briefing (if available in demo/Gmail mode).

**Expected:**

- Briefing card/API behavior **unchanged**
- No task lines appear yet (not wired)
- No errors in console referencing task modules

---

## Part F — Date Parsing Edge Cases

Use `parseTaskTiming(text, referenceDate)` with fixed date e.g. `2026-06-11T12:00:00`.

| Input | Expected |
|-------|----------|
| `tomorrow` | due tomorrow 17:00, reminder tomorrow 09:00 |
| `today` | due today 17:00 |
| `tonight` | due today 20:00 |
| `next week` | due +7 days 09:00 |
| `by Monday` | Date phrase stripped; **dueAt may be undefined** (known gap) |
| `at 3pm` | Time stripped; **dueAt may be undefined** (known gap) |

**Flag failures:** User expects `by Monday` to set due date — not implemented.

---

## Part G — Failure Modes

### G1. Corrupt localStorage

**Action:** Set `cora_task_memory` to `{ "tasks": "not-an-array" }` or invalid JSON.

**Expected:**

- Load returns empty store or safe default
- No uncaught exception on page load (if task code ever imported)

---

### G2. Invalid task record on load

**Action:** Store `{ "version": 1, "tasks": [{ "title": "" }] }`

**Expected:**

- Empty-title record dropped on migrate
- Valid tasks preserved

---

### G3. SSR / no window

**Action:** Import `loadTaskMemoryStore` in Node/SSR context.

**Expected:**

- Returns `{ version: 1, tasks: [] }`
- No throw

---

## Part H — Protected Systems Regression

Confirm Sprint 3.5 did **not** break existing Cora behavior.

| System | Smoke test | Pass? |
|--------|------------|-------|
| Gmail OAuth | Connect/disconnect in settings | ☐ |
| Email workflow | `Email [contact] about [topic]` → ActionCard | ☐ |
| Contact memory | Confirm contact; check `cora_contact_memory` | ☐ |
| Draft creation | Create Gmail draft or demo draft | ☐ |
| Daily briefing | Briefing loads without error | ☐ |
| Voice listen/speak | Orb listens and responds | ☐ |
| Tone memory store | Unchanged; no accidental writes to `cora_tone_memory` | ☐ |
| Relationship memory | Unchanged; no accidental writes | ☐ |

---

## Part I — Build Verification

Run before signing off:

```bash
npm run lint
npm run build
```

**Expected:**

- ESLint: no errors
- Build: compiles successfully

Record results:

| Command | Result | Date |
|---------|--------|------|
| `npm run lint` | | |
| `npm run build` | | |

---

## Validation Sign-Off

| Area | Tester | Date | Pass / Fail | Notes |
|------|--------|------|-------------|-------|
| Storage & CRUD | | | | |
| Capture | | | | |
| Categorization | | | | |
| Recall | | | | |
| Briefing foundation | | | | |
| Date edge cases | | | | |
| Failure modes | | | | |
| Protected regression | | | | |
| Build | | | | |

---

## Known Gaps (expected failures)

These are **not** blockers for Sprint 3.5 infrastructure sign-off:

1. No UI or voice path to capture tasks
2. Briefing API does not consume `generateBriefingTaskSummary`
3. Weekday/time phrases stripped without `dueAt` computation
4. No numeric relevance score — only `lastMentionedAt` + priority
5. Hardcoded names in category rules (`rachel`, `skyla`)
6. No automated unit test file in repo (manual/console only)
7. localStorage-only — no sync

---

## Recommended Follow-Up (not Sprint 3.5)

- Wire `captureTaskFromText` into intent routing for reminder utterances
- Wire `generateBriefingTaskSummary` into `/api/daily-briefing`
- Add `lib/taskMemory.test.ts` for `parseTaskTiming`, `categorizeTask`, `titlesMatch`
- Implement weekday → `dueAt` in `parseTaskTiming`

---

**Related:** [CORA_DEVELOPMENT_OPERATING_SYSTEM.md](./CORA_DEVELOPMENT_OPERATING_SYSTEM.md) · [CORA_DESIGN_PRINCIPLES.md](./CORA_DESIGN_PRINCIPLES.md)
