# Adaptive email workflow — manual tests

Cora learns confirmed contacts and tone preferences over time. Ask when uncertain; act faster when confident.

## Prerequisites

- Demo mode: Gmail disconnected
- Gmail mode: Gmail connected
- Clear memory: DevTools → Application → Local Storage → delete `cora_contact_memory` and `cora_memory` to simulate first-time user

---

## 1. First-time unknown contact

**Say:** `Email Sabrena`

**Expected:**

1. Orb greets: "What can I help you with?" then listens
2. Asks for email: "I couldn't find Sabrena in your contacts. What's their email address?"
3. Enter `sabrena@company.com`
4. Asks: "What would you like to say?"
5. Enter message → ActionCard → review → draft
6. Contact saved in `cora_contact_memory`

---

## 2. Returning contact (medium trust)

**Setup:** Complete test 1 once (usageCount = 1)

**Say:** `Email Sabrena`

**Expected:**

- "We've emailed Sabrena before at sabrena@company.com. Should I use that email?"
- Yes → asks for message (no email re-entry)
- No → asks for correct email, updates memory

---

## 3. High trust (3+ uses)

**Setup:** Email Sabrena successfully 3+ times

**Say:** `Email Sabrena` + message in same command

**Expected:**

- Skips email confirmation
- ActionCard shows **Remembered** badge
- Still requires review before Gmail draft

---

## 4. Wrong remembered email correction

**Setup:** Returning contact exists

**Say:** `Email Sabrena` → **No** → enter new email

**Expected:**

- Memory updated with new email
- Proceeds to message collection

---

## 5. Fuzzy mismatch (Sabrena vs Sabrina)

**Say:** `Email Sabrena` (Gmail connected, no exact Sabrena)

**Expected:**

- Never auto-selects Sabrina
- Disambiguation or ask for email — never `example.com` Gmail draft

---

## 6. Missing message content

**Say:** `Email Sabrina` (demo mode, mock resolves)

**Expected:**

- Does NOT generate email immediately
- Asks: "What would you like to say?"
- No stale subject/body from prior workflow

---

## 7. Tone inferred but editable

**Setup:** Prior emails to same recipient used "friendly" tone

**Say:** Email with message content

**Expected:**

- ActionCard shows inferred tone
- Note: "Inferred from your preferences — edit before sending"
- User can edit body before draft

---

## 8. Stale draft data cleared

**Setup:** Complete one email workflow, return to idle

**Say:** `Email Kadija` (new recipient, no message)

**Expected:**

- New workflow; no previous recipient's message/subject reused

---

## 9. Voice clarification

During contact confirm or message clarify:

- Tap orb → speak yes/no or message
- Text fallback available via Type instead / card input

---

## 10. Gmail vs demo mode

| Mode | Mock contact | Gmail draft |
|------|--------------|-------------|
| Demo | Allowed | Save Demo Draft only |
| Gmail connected | Not for drafts | Real contact + review required |

---

## Memory keys (localStorage)

- `cora_contact_memory` — confirmed contacts (name, email, usageCount, aliases)
- `cora_memory` — interactions + toneByRecipient
- `cora_preference_memory` — default tone preferences
