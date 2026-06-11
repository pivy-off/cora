# Gmail & Google Setup for Cora

Cora creates **Gmail drafts only** — never sends email automatically.

## Prerequisites

- Node.js 18+
- A Google account
- Cora running locally (default: `http://localhost:3000`)

> **Port note:** If Next.js uses port 3001, either stop the other app on 3000 or set `NEXT_PUBLIC_APP_URL` and `GOOGLE_REDIRECT_URI` to `http://localhost:3001`.

---

## Step 1 — Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. **Select or create** a project (e.g. `cora-local`)
3. Go to **APIs & Services → Library** and enable:
   - **Gmail API**
   - **Google People API** (read saved contacts for contact resolution)
   - **Google Calendar API** (optional, for calendar foundations)

---

## Step 2 — OAuth consent screen

1. **APIs & Services → OAuth consent screen**
2. User type: **External** (testing) or **Internal** (Workspace)
3. Fill in app name: `Cora`, support email, developer contact
4. **Scopes → Add or remove scopes** — add:
   - `https://www.googleapis.com/auth/gmail.compose`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/userinfo.email`
   - `https://www.googleapis.com/auth/contacts.readonly` (Google Contacts read-only)
   - `https://www.googleapis.com/auth/calendar` (optional)
   - `https://www.googleapis.com/auth/calendar.events` (optional)
5. **Test users** — add your Gmail address while app is in *Testing*

---

## Step 3 — OAuth client credentials

1. **APIs & Services → Credentials → Create credentials → OAuth client ID**
2. Application type: **Web application**
3. Name: `Cora Local`
4. **Authorized redirect URIs** — add exactly:

```
http://localhost:3000/api/auth/google/callback
```

If you use another port:

```
http://localhost:3001/api/auth/google/callback
```

5. Copy **Client ID** and **Client secret**

---

## Step 4 — Environment variables

Create `.env.local` in the project root:

```bash
# App URL — must match the port you use in the browser
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Session encryption (required for OAuth cookies)
# Generate with: openssl rand -base64 32
GOOGLE_SESSION_SECRET=your-32-byte-secret-here

# From Google Cloud Console
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxx

# Must match Authorized redirect URI exactly
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# Optional — smarter drafts
OPENAI_API_KEY=sk-...
```

### Generate `GOOGLE_SESSION_SECRET`

```bash
openssl rand -base64 32
```

Paste the output into `.env.local`. Use a unique value per environment (never commit `.env.local`).

---

## Step 5 — Run and connect

```bash
npm install
npm run dev
```

1. Open `http://localhost:3000` (or your configured port)
2. On onboarding, click **Connect Gmail** (or use the header control after setup)
3. Complete Google sign-in
4. You should see **Gmail · your@email.com** in the header

### Test the workflow

Tap the orb and say:

> "Email Sabrina Moser and tell her I completed the onboarding form. Make it professional."

Review the glass card → **Create Gmail Draft** → check Gmail → **Drafts**.

---

## Troubleshooting

| Symptom | Fix |
|--------|-----|
| `503` on `/api/auth/google` | `GOOGLE_CLIENT_ID` / `SECRET` missing in `.env.local` — restart dev server after adding |
| `redirect_uri_mismatch` | `GOOGLE_REDIRECT_URI` must **exactly** match Console redirect URI (scheme, host, port, path) |
| `access_denied` | Add your Google account under OAuth consent → Test users |
| Connected but no refresh token | Revoke app at [myaccount.google.com/permissions](https://myaccount.google.com/permissions), sign in again (prompt=consent) |
| Drafts save locally only | Not signed in — check header auth badge |
| Works on 3001 but not 3000 | Update `NEXT_PUBLIC_APP_URL` and redirect URI to match actual port |

---

## Security

- Tokens stored in **httpOnly encrypted cookies** (not localStorage)
- Secrets only in server env vars
- V1 never calls Gmail send — only `users.drafts.create`

---

## Demo mode (no Google credentials)

Cora works fully without Google env vars:

- Mock contacts
- Local draft storage
- Voice + AI (optional OpenAI key)

The UI shows a **Demo** pill and explains that Gmail connection enables real drafts.
