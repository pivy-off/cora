#!/usr/bin/env bash
# Verify Cora environment variables before OAuth / OpenAI testing.
# Usage: ./scripts/verify-env.sh
# Does not modify application state.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/.env.local"

red() { printf '\033[0;31m%s\033[0m\n' "$1"; }
green() { printf '\033[0;32m%s\033[0m\n' "$1"; }
yellow() { printf '\033[0;33m%s\033[0m\n' "$1"; }

if [[ ! -f "$ENV_FILE" ]]; then
  red "Missing .env.local"
  echo "Create it from the template:"
  echo "  cp .env.local.example .env.local"
  exit 1
fi

# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

missing=()
placeholder=()
ok=()

check_required() {
  local name="$1"
  local val="${!name:-}"
  if [[ -z "${val// }" ]]; then
    missing+=("$name")
  elif [[ "$val" == your_* ]] || [[ "$val" == *your_*_key* ]] || [[ "$val" == *your_*_id* ]] || [[ "$val" == *your_*_secret* ]]; then
    placeholder+=("$name")
  else
    ok+=("$name")
  fi
}

check_optional() {
  local name="$1"
  local val="${!name:-}"
  if [[ -z "${val// }" ]] || [[ "$val" == your_* ]]; then
    yellow "  optional $name — not set (mock AI fallback will be used)"
  else
    ok+=("$name")
  fi
}

echo "Cora environment check"
echo "======================"
echo "File: $ENV_FILE"
echo

check_required NEXT_PUBLIC_APP_URL
check_required GOOGLE_SESSION_SECRET
check_required GOOGLE_CLIENT_ID
check_required GOOGLE_CLIENT_SECRET
check_required GOOGLE_REDIRECT_URI

if ((${#missing[@]})); then
  red "Missing required variables:"
  printf '  - %s\n' "${missing[@]}"
fi

if ((${#placeholder[@]})); then
  yellow "Still using placeholder values:"
  printf '  - %s\n' "${placeholder[@]}"
fi

check_optional_named() {
  local name="$1"
  local hint="$2"
  local val="${!name:-}"
  if [[ -z "${val// }" ]] || [[ "$val" == your_* ]]; then
    yellow "  optional $name — not set ($hint)"
  else
    ok+=("$name")
    green "  $name — set"
  fi
}

echo
echo "Optional:"
check_optional OPENAI_API_KEY

echo
echo "Optional AWS (cloud tasks — authenticated Google users only):"
echo "  Keys are NOT required when using the default AWS credential chain."
check_optional_named AWS_REGION "cloud tasks disabled without this"
check_optional_named CORA_TASKS_TABLE_NAME "cloud tasks disabled without this"
check_optional_named AWS_ACCESS_KEY_ID "optional if using default credential chain"
check_optional_named AWS_SECRET_ACCESS_KEY "optional if using default credential chain"

aws_key="${AWS_ACCESS_KEY_ID:-}"
aws_secret="${AWS_SECRET_ACCESS_KEY:-}"
if [[ -n "${aws_key// }" && -z "${aws_secret// }" ]]; then
  yellow "  AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is empty"
fi
if [[ -z "${aws_key// }" && -n "${aws_secret// }" ]]; then
  yellow "  AWS_SECRET_ACCESS_KEY is set but AWS_ACCESS_KEY_ID is empty"
fi
if [[ -n "${AWS_REGION// }" && -n "${CORA_TASKS_TABLE_NAME// }" ]]; then
  green "Cloud task env looks present (table + region). Connect Google to verify end-to-end."
else
  yellow "Cloud tasks not configured — demo mode still uses localStorage."
fi

echo
if ((${#missing[@]})) || ((${#placeholder[@]})); then
  red "Gmail OAuth is NOT ready. Fix the items above, then restart: npm run dev"
  exit 1
fi

green "Required Google OAuth variables look set."

if [[ -n "${OPENAI_API_KEY// }" ]] && [[ "$OPENAI_API_KEY" != your_* ]]; then
  green "OpenAI key is set — intent and email will use gpt-4o-mini."
else
  yellow "OpenAI not set — intent/email will use local mock fallbacks."
fi

echo
echo "Redirect URI: $GOOGLE_REDIRECT_URI"
echo "App URL:      $NEXT_PUBLIC_APP_URL"
echo
echo "Next steps:"
echo "  1. Confirm redirect URI matches Google Cloud Console exactly"
echo "  2. Enable Gmail API + Google Calendar API in Google Cloud"
echo "  3. Add yourself as OAuth test user (if app is in Testing)"
echo "  4. npm run dev → Connect Gmail → test voice draft"
echo
green "Configuration check passed."
