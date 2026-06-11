# Cora

**A better Siri for completing workflows.**

Cora is a voice-first AI command layer — not a chatbot. Tap a floating orb, speak naturally, review the result, and confirm. Cora handles email drafts, remembers context, and keeps you in control.

> *Siri can answer questions. Cora completes workflows.*

<p align="center">
  <em>Demo GIF placeholder — add <code>docs/demo.gif</code> for your LinkedIn post</em>
</p>

---

## Features

| Capability | Description |
|------------|-------------|
| **Floating orb** | Draggable, dockable, hideable — the product *is* the orb |
| **Voice-first** | Web Speech API + optional text fallback |
| **Email workflows** | Intent → contact → draft → confirm → save |
| **Gmail integration** | Real OAuth drafts (never auto-send) |
| **Memory** | Recipients, tones, recent interactions (local-first) |
| **Context** | "Follow up with Kadija" uses prior context |
| **Demo mode** | Full experience without Google credentials |
| **Glass UI** | Calm, Apple-inspired translucent design |

---

## Tech stack

- **Next.js 15** (App Router) · **TypeScript** · **Tailwind CSS v4**
- **Framer Motion** · **Zustand**
- **Web Speech API** (STT + synthesis)
- **Google APIs** (Gmail + Calendar foundations)
- **OpenAI** (optional — mock fallbacks without a key)

---

## Architecture

```
app/
  page.tsx                 # Voice workflow shell
  api/                     # Intent, email, draft, auth, contacts
components/                # Orb, cards, onboarding, glass UI
hooks/                     # Speech recognition & synthesis
lib/                       # Memory, context, contacts, storage
services/
  ai/                      # Intent + email generation
  gmail/                   # Draft creation + contact mining
  google/                  # OAuth + encrypted sessions
  calendar/                # Events foundation
  orchestration/           # Workflow runner + tool router
store/                     # Zustand client state
```

**Design principles**

- Orb-first UX — no chat window, no dashboard
- Server-side secrets only
- Drafts require explicit user confirmation
- Modular services ready for multi-agent expansion (`toolRouter.ts`)

---

## Running locally

```bash
git clone <your-repo-url>
cd Cora
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Known dev issue: `Runtime Error [object Event]`

If Next.js shows `Runtime Error [object Event]`, especially after build/dev conflicts, it may be a corrupted `.next` cache or a failed webpack chunk load.

**Fix:**

```bash
# Stop the dev server (Ctrl+C), then:
rm -rf .next && npm run dev
```

**Avoid:** Don't run `npm run build` while `npm run dev` is still running — stop dev first, build, then restart.

Check the browser console for `Cora Debug:` logs if the error persists; they point to the failed chunk or resource.

### Demo mode (no setup)

Works out of the box:

1. Complete onboarding → **Try Demo Mode**
2. Tap the orb or click the sample command
3. Review the glass action card → **Save Demo Draft**

### Optional: smarter AI

```bash
cp .env.example .env.local
# Add OPENAI_API_KEY=sk-...
```

---

## Gmail setup

For real Gmail drafts, see **[README_GMAIL_SETUP.md](./README_GMAIL_SETUP.md)**.

Required variables:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
GOOGLE_SESSION_SECRET=   # openssl rand -base64 32
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
```

---

## Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `OPENAI_API_KEY` | No | Smarter intent + email copy |
| `GOOGLE_CLIENT_ID` | For Gmail | OAuth client |
| `GOOGLE_CLIENT_SECRET` | For Gmail | OAuth secret |
| `GOOGLE_REDIRECT_URI` | For Gmail | Must match Google Console |
| `GOOGLE_SESSION_SECRET` | For Gmail | Encrypt session cookies |
| `NEXT_PUBLIC_APP_URL` | Recommended | OAuth redirect base URL |

Never commit `.env.local`.

---

## Project philosophy

1. **Talk less. Do more.** — Short assistant phrases, not chat threads.
2. **Confirm before action** — Especially email; drafts only in v1.
3. **Ambient until needed** — UI appears for review, then disappears.
4. **Local-first memory** — Privacy-friendly; vector DB ready later.

---

## Future roadmap

- [ ] Calendar scheduling agent ("Schedule with Nicole Tuesday")
- [ ] Google Contacts API
- [ ] Vector memory (embeddings)
- [ ] Multi-agent orchestration (Email, Calendar, Research)
- [ ] Wake word / push-to-talk
- [ ] Mobile native shell

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |

---

## License

Private / MVP — all rights reserved.
