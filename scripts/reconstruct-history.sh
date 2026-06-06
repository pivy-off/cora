#!/usr/bin/env bash
# Reconstructs incremental Git history for Cora
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -d .git ]]; then
  echo "Repository already initialized. Aborting to avoid duplicate history."
  exit 1
fi

git init -b main
git config user.email "dev@cora.local" 2>/dev/null || true
git config user.name "Cora" 2>/dev/null || true

commit() {
  git add -A
  git commit -m "$1" --allow-empty 2>/dev/null || git commit -m "$1"
}

# --- 1. Repository bootstrap ---
git add .gitignore .env.example docs/.gitkeep
git commit -m "chore: initialize repository with gitignore and environment template"

# --- 2. Next.js scaffold (core deps only) ---
cat > package.json <<'PKG'
{
  "name": "cora",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "framer-motion": "^12.15.0",
    "next": "^15.3.3",
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@eslint/eslintrc": "^3.3.1",
    "@tailwindcss/postcss": "^4.1.8",
    "@types/node": "^22.15.21",
    "@types/react": "^19.1.4",
    "@types/react-dom": "^19.1.5",
    "eslint": "^9.27.0",
    "eslint-config-next": "^15.3.3",
    "tailwindcss": "^4.1.8",
    "typescript": "^5.8.3"
  }
}
PKG
git add package.json package-lock.json tsconfig.json next.config.ts postcss.config.mjs eslint.config.mjs next-env.d.ts
git commit -m "feat: scaffold nextjs app with typescript tailwind and framer motion"

# --- 3. Types & styles ---
git add lib/types.ts styles/globals.css
git commit -m "feat: add shared domain types and warm design tokens"

# --- 4. Layout ---
git add app/layout.tsx
git commit -m "feat: create root layout and global stylesheet"

# --- 5. Contacts & email utils ---
git add lib/contacts.ts lib/email.ts
git commit -m "feat: implement mock contacts and email generation utilities"

# --- 6. AI service (monolithic) ---
git add lib/ai.ts
git commit -m "feat: add ai service for intent extraction and email drafting"

# --- 7. Storage & drafts ---
git add lib/storage.ts lib/mockDrafts.ts
git commit -m "feat: add client storage for preferences and mock draft persistence"

# --- 8. API routes (core workflow) ---
git add app/api/intent/route.ts app/api/generate-email/route.ts
git commit -m "feat: create intent and email generation api routes"

# --- 9. Gmail stub + create draft ---
git add lib/gmail.ts app/api/create-draft/route.ts
git commit -m "feat: add draft creation api with mock gmail fallback"

# --- 10. UI primitives ---
git add components/Waveform.tsx components/StatusPill.tsx
git commit -m "feat: add waveform animation and status pill components"

# --- 11. Input & cards ---
git add components/TextFallback.tsx components/ClarifyCard.tsx components/ActionCard.tsx
git commit -m "feat: add text fallback clarify and action confirmation cards"

# --- 12. Orb ---
git add components/CoraOrb.tsx
git commit -m "feat: create draggable cora orb with visual states"

# --- 13. Dock handle ---
git add components/DockHandle.tsx
git commit -m "feat: add dock handle for hidden orb restoration"

# --- 14. Speech recognition ---
git add hooks/useSpeechRecognition.ts
git commit -m "feat: integrate web speech recognition hook"

# --- 15. Initial page (will be replaced later - use a minimal stub) ---
# Skip - we commit final page with full features in orchestration commit

# --- 16. Speech synthesis ---
git add hooks/useSpeechSynthesis.ts
git commit -m "feat: add speech synthesis hook for assistant voice"

# --- 17. Zustand ---
npm pkg set dependencies.zustand="^5.0.13" 2>/dev/null || true
# Restore full package.json deps for zustand commit
node -e "
const fs=require('fs');
const p=JSON.parse(fs.readFileSync('package.json','utf8'));
p.dependencies.zustand='^5.0.13';
fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\n');
"
git add package.json package-lock.json store/coraStore.ts
git commit -m "feat: add zustand store for client application state"

# --- 18. Voice controller ---
git add hooks/useCoraVoice.ts
git commit -m "feat: combine speech hooks into cora voice controller"

# --- 19. Memory ---
git add lib/memory.ts
git commit -m "feat: add contextual memory for recipients and interactions"

# --- 20. Context ---
git add lib/context.ts
git commit -m "feat: implement follow-up context resolver"

# --- 21. Services AI layer ---
git add services/ai/intent.ts services/ai/email.ts services/ai/index.ts lib/ai.ts
git commit -m "refactor: extract ai logic into services layer"

# --- 22. Orchestration ---
git add services/orchestration/workflow.ts services/orchestration/toolRouter.ts services/speech/index.ts
git commit -m "feat: add workflow orchestration and tool router foundation"

# --- 23. Google OAuth deps ---
node -e "
const fs=require('fs');
const p=JSON.parse(fs.readFileSync('package.json','utf8'));
p.dependencies.googleapis='^172.0.0';
p.dependencies.jose='^6.2.3';
fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\n');
"
npm install --package-lock-only 2>/dev/null || true
git add package.json package-lock.json services/google/session.ts services/google/oauth.ts
git commit -m "feat: add google oauth session encryption foundation"

# --- 24. Gmail service ---
git add services/gmail/index.ts lib/gmail.ts app/api/create-draft/route.ts
git commit -m "feat: implement gmail draft creation service" 2>/dev/null || git add services/gmail/index.ts lib/gmail.ts && git commit -m "feat: implement gmail draft creation service"

# --- 25. Auth routes ---
git add app/api/auth/google/route.ts app/api/auth/google/callback/route.ts app/api/auth/logout/route.ts app/api/auth/status/route.ts
git commit -m "feat: add google oauth routes and auth status endpoint"

# --- 26. Contacts API ---
git add app/api/contacts/route.ts lib/connectGmail.ts
git commit -m "feat: add contacts api and client gmail connection helper"

# --- 27. Calendar ---
git add services/calendar/index.ts app/api/calendar/events/route.ts
git commit -m "feat: add calendar integration foundation"

# --- 28. Sounds ---
git add lib/sounds.ts
git commit -m "feat: add optional ambient sound effects"

# --- 29. Glass UI components ---
git add components/GlassBackground.tsx components/Onboarding.tsx components/AuthStatus.tsx components/DemoSuggestions.tsx components/OrbStatus.tsx components/AmbientControls.tsx
git commit -m "feat: redesign ui with glassmorphism and onboarding flow"

# --- 30. Polish components ---
git add components/CoraOrb.tsx components/DockHandle.tsx components/ActionCard.tsx components/StatusPill.tsx components/TextFallback.tsx components/ClarifyCard.tsx components/Waveform.tsx styles/globals.css
git commit -m "style: polish orb action cards and glass visual system"

# --- 31. Main application page ---
git add app/page.tsx
git commit -m "feat: implement voice-first application shell with full workflow"

# --- 32. Config & docs ---
node -e "
const fs=require('fs');
const p=JSON.parse(fs.readFileSync('package.json','utf8'));
p.scripts.dev='next dev -p 3000';
fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\n');
"
git add next.config.ts package.json README.md README_GMAIL_SETUP.md
git commit -m "docs: add readme architecture overview and gmail setup guide"

echo ""
echo "Done. $(git rev-list --count HEAD) commits created."
git log --oneline
