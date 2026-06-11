# Top-Level Intent Router — Manual Tests

Run with `npm run dev`, complete onboarding, tap the orb, and speak each phrase.

## Priority order

```
memory_teaching → thinking_partner → task_capture → daily_briefing
  → calendar → conversation → email → unknown
```

---

## Memory teaching

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Remember that Rachel is my supervisor" | `memory_teaching` | Acknowledges relationship memory |
| "For next time, I prefer professional emails" | `memory_teaching` | Saves tone preference |
| "Remember this: Dr. Lee is my advisor" | `memory_teaching` | Acknowledges relationship memory |
| "Rachel is my Vanderbilt chemistry supervisor" | `memory_teaching` | Acknowledges relationship memory |

## Memory teaching vs reminders (must not confuse)

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Remember to email Rachel" | `task_capture` | Task/reminder saved — **not** memory teaching |
| "Remember to finish my notebook" | `task_capture` | Task saved |
| "Don't forget to apply to Google" | `task_capture` | Task saved |

---

## Thinking partner

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "I'm overwhelmed" | `thinking_partner` | "I'm here. What's weighing on you most?" — no task, no email |
| "Should I work on Cora or LeetCode?" | `thinking_partner` | Decision-partner response — no task, no email |
| "I need advice" | `thinking_partner` | Warm reasoning response |
| "What should I do tonight?" | `thinking_partner` | Decision-partner response — **not** daily briefing |
| "Can we brainstorm?" | `thinking_partner` | "Of course. Tell me what's going on." |
| "I'm stressed" | `thinking_partner` | Empathetic response |

## Thinking vs task capture (must not confuse)

| Input | Expected intent |
|-------|-----------------|
| "I need to think through my priorities" | `thinking_partner` |
| "I need advice on recruiting" | `thinking_partner` |
| "I need to finish my Vanderbilt notebook" | `task_capture` |

---

## Task capture

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "I need to finish my Vanderbilt notebook" | `task_capture` | Task saved (research category) |
| "Don't let me forget to apply to Google" | `task_capture` | Task saved |
| "Remind me to email Sabrina tomorrow" | `task_capture` | Reminder saved — **not** email workflow |

---

## Email

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Email Sabrina" | `email` | Email workflow + contact resolution |
| "Send Rachel a note" | `email` | Email workflow |
| "Reach out to Dr. Lee" | `email` | Email workflow |
| "Write Rachel a note" | `email` | Email workflow |
| "Compose a message to Dr. Lee" | `email` | Email workflow |
| "Draft a note for Sabrina" | `email` | Email workflow |
| "Follow up with Dr. Lee" | `email` | Email workflow |

---

## Daily briefing

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "What do I have today?" | `daily_briefing` | Briefing card + spoken intro |
| "What's my schedule" | `daily_briefing` | Briefing card |

---

## Conversation

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Hello Cora" | `conversation` | Warm greeting — no contact lookup |
| "How are you" | `conversation` | Friendly response |
| "What's up" | `conversation` | Warm greeting |

---

## Calendar

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Schedule a meeting with Dr. Lee" | `calendar` | "Coming soon" stub message |

---

## Unknown

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| Random ambiguous phrase | `unknown` | Clarification prompt |

---

## Stale state

1. Start "Email Sabrina" and stop mid-clarify (do not finish).
2. Tap orb again and say "Hello Cora".
3. **Expected:** Greeting only — no Sabrina draft, no "Who should I email?" from prior session.

---

## Architecture

```
Voice transcript
  → routeTranscript()
  → (if CLARIFY_FLOWS → handleClarifyAnswer, else processTranscript)
  → clearStaleWorkflowState() on fresh commands
  → classifyTopLevelIntent()
  → route by intent:
      memory_teaching / thinking_partner / task_capture / conversation
        / calendar / unknown → speak
      daily_briefing → briefing API + task recall
      email → runAdaptiveEmailWorkflow()
```

Only `email` intents enter contact resolution and the adaptive email workflow.
