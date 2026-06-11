# Sprint 1: Contact Safety — manual test cases

Verify Cora never creates a real Gmail draft to a fake, mock, missing, or uncertain recipient.

## Prerequisites

- **Demo mode:** Gmail disconnected.
- **Gmail mode:** Gmail connected (`README_GMAIL_SETUP.md`).

---

## Test 1 — Gmail connected, no Sabrena contact

**Say:** `Email Sabrena about lunch`

**Expected:**

- Clarify card (email input).
- Message: `I couldn't find Sabrena in your contacts. What's their email address?`
- No ActionCard, no Gmail draft.

---

## Test 2 — Gmail connected, only mock Sabrina exists

**Say:** `Email Sabrina about the meeting`

**Expected (mock Sabrina Moser is not in the Gmail contact list):**

- Same as Test 1 — ask for email.
- Never drafts to `sabrina.moser@example.com`.
- If a similar *real* Gmail contact exists, disambiguation appears instead of auto-select.

---

## Test 3 — Demo mode, mock Sabrina

**Setup:** Gmail disconnected.

**Say:** `Email Sabrina about the meeting`

**Expected:**

- ActionCard with Sabrina Moser, `sabrina.moser@example.com`.
- Source badge: **Demo**.
- Button: **Save Demo Draft** only.
- Saves locally; no Gmail API call.

---

## Test 4 — Gmail connected, real contact

**Setup:** Recipient exists in Gmail contacts or recent sent mail with a real email.

**Say:** `Email [name] about [topic]`

**Expected:**

- ActionCard shows name, email, source **Gmail** or **Memory**.
- Button: **Create Gmail Draft**.
- Draft appears in Gmail.

---

## Test 5 — Multiple similar names

**Setup:** Two real contacts with similar names (e.g. Sabrina Moser and Sabrena Diallo).

**Say:** `Email Sabrena`

**Expected:**

- Disambiguation card: `I found multiple matches. Which one did you mean?`
- Lists each contact with name, email, and source.
- Draft only after user picks one.

---

## Test 6 — Manual email entry

**Say:** `Email Sabrena` (Gmail connected, no match) → enter `sabrena@company.com`

**Expected:**

- Source: **Manual**.
- **Create Gmail Draft** enabled.

---

## Test 7 — API validation (curl)

```bash
# 400 — example.com
curl -s -X POST http://localhost:3000/api/create-draft \
  -H "Content-Type: application/json" \
  -d '{"to":"sabrina.moser@example.com","subject":"Hi","body":"Test"}'

# 400 — missing email
curl -s -X POST http://localhost:3000/api/create-draft \
  -H "Content-Type: application/json" \
  -d '{"to":"","subject":"Hi","body":"Test"}'
```

---

## Resolution rules (reference)

| Mode | Gmail contacts | Memory (real email) | Mock contacts |
|------|----------------|---------------------|---------------|
| Gmail connected | Yes | Yes | **Never** |
| Demo mode | N/A | N/A | Yes (demo draft only) |

Fuzzy name matches (e.g. Sabrena vs Sabrina) never auto-select; user must disambiguate or provide email.
