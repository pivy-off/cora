# Top-Level Intent Router — Manual Tests

Run with `npm run dev`, complete onboarding, tap the orb, and speak each phrase.

## Priority order

```
memory_teaching → thinking_partner → task_capture → daily_briefing
  → calendar → conversation → email → unknown
```

## Hybrid routing (AI + regex)

When `OPENAI_API_KEY` is configured:

1. `POST /api/classify-intent` → OpenAI classifier
2. If confidence ≥ 0.75 → use AI intent
3. Else → regex fallback (`classifyTopLevelIntentRegex`)

If AI errors or key is missing → regex only.

Dev console logs (development only): transcript, AI intent, confidence, fallback used.

---

## AI natural language tests (requires OPENAI_API_KEY)

| Input | Expected intent | Notes |
|-------|-----------------|-------|
| "bro im cooked ngl" | `thinking_partner` | Slang / emotional distress |
| "dude i'm cooked" | `thinking_partner` | |
| "I'm so behind" | `thinking_partner` | |
| "i gotta finish my Vanderbilt notebook" | `task_capture` | Casual commitment |
| "i gotta lock in on my notebook tonight" | `task_capture` | taskTitle + timeframe |
| "don't let me forget to rebook my MLT flight Monday" | `task_capture` | |
| "don't let me forget Rachel tomorrow" | `task_capture` | Not email |
| "can you hit up Sabrina for me" | `email` | Casual outreach |
| "hit up Rachel about the worksheet" | `email` | |
| "what am I forgetting today" | `daily_briefing` | |
| "what's my day looking like" | `daily_briefing` | |
| "remember Rachel is my teaching supervisor" | `memory_teaching` | |
| "remember to email Rachel" | `task_capture` | Not memory teaching |

Without API key, slang cases fall back to regex where patterns exist (e.g. "i gotta", "hit up", "i'm cooked" patterns).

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

## Email — read & summarize (no draft)

| Input | Email sub-intent | Expected behavior |
|-------|------------------|-------------------|
| "Check the email" | `email_read` | Read inbox → summarize → recommend action — **no draft** |
| "What did MLT send?" | `email_read` | Fetch from sender → summarize — **no draft** |
| "Summarize that email" | `email_summarize` | Summarize last read context — **no draft** |
| "What is this email about?" | `email_summarize` | Summary only — **no draft** |

## Email — compose & reply (draft mode)

| Input | Email sub-intent | Expected behavior |
|-------|-----------------|-------------------|
| "Email Sabrina" | `email_compose` | Email workflow + contact resolution |
| "Reply to Rachel" | `email_reply` | Reply draft workflow |
| "Send Rachel a note" | `email_compose` | Email workflow |
| "Follow up with Dr. Lee" | `email_compose` | Email workflow |

---

## Email (legacy table)

| Input | Expected intent | Expected behavior |
|-------|-----------------|-------------------|
| "Reach out to Dr. Lee" | `email` | Email workflow |
| "Write Rachel a note" | `email` | Email workflow |
| "Compose a message to Dr. Lee" | `email` | Email workflow |
| "Draft a note for Sabrina" | `email` | Email workflow |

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
  → classifyTopLevelIntent()  [AI if key + confident, else regex]
  → route by intent:
      memory_teaching / thinking_partner / task_capture / conversation
        / calendar / unknown → speak
      daily_briefing → briefing API + task recall
      email → runAdaptiveEmailWorkflow()
```

Only `email` intents enter contact resolution and the adaptive email workflow.
