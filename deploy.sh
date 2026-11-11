#!/usr/bin/env bash
# BreakBite — one-command deploy to Google Cloud Run.
#
# Usage:  ./deploy.sh
#
# The only manual step is the first run: Google asks you to log in with
# your Google account in the browser (one time). Everything else —
# project, APIs, image build, and deployment — happens automatically.
#
# NOTE: if your Google account has no billing account yet, Google requires
# linking one (card) once at https://console.cloud.google.com/billing —
# Cloud Run's free tier comfortably covers a class demo.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Find gcloud: bundled install, or anywhere on PATH.
GCLOUD="$HOME/google-cloud-sdk/bin/gcloud"
command -v "$GCLOUD" >/dev/null 2>&1 || GCLOUD="gcloud"
command -v "$GCLOUD" >/dev/null 2>&1 || {
  echo "gcloud CLI not found. Install it from https://cloud.google.com/sdk/docs/install"
  exit 1
}

# 1) Google login — only needed once (opens the browser).
ACCOUNT="$("$GCLOUD" auth list --filter=status:ACTIVE --format=value\(account\) 2>/dev/null || true)"
if [ -z "$ACCOUNT" ]; then
  echo "==> First run: Google login (browser will open)."
  "$GCLOUD" auth login
  ACCOUNT="$("$GCLOUD" auth list --filter=status:ACTIVE --format=value\(account\) 2>/dev/null || true)"
  [ -n "$ACCOUNT" ] || { echo "Login did not complete."; exit 1; }
fi
echo "==> Logged in as: $ACCOUNT"

# 2) Project — reuse the configured one, or create a fresh one.
PROJECT="$("$GCLOUD" config get-value project 2>/dev/null || true)"
if [ -z "$PROJECT" ] || [ "$PROJECT" = "(unset)" ] || [ "$PROJECT" = "null" ]; then
  PROJECT="breakbite-$(date +%s | tail -c 6)"
  echo "==> Creating new Google Cloud project: $PROJECT"
  "$GCLOUD" projects create "$PROJECT" --name BreakBite
fi
"$GCLOUD" config set project "$PROJECT" >/dev/null
echo "==> Using project: $PROJECT"

# 3) Enable the APIs needed to build and run.
if ! "$GCLOUD" services enable cloudbuild.googleapis.com run.googleapis.com; then
  echo ""
  echo "!! Google requires a billing account linked to the project before"
  echo "!! these APIs can be enabled. Open:"
  echo "!!   https://console.cloud.google.com/billing?project=$PROJECT"
  echo "!! link a billing account (free tier is enough), then re-run ./deploy.sh"
  exit 1
fi

# 4) Build the container image (a few minutes).
REGION="${REGION:-europe-west1}"
IMAGE="gcr.io/$PROJECT/breakbite"
echo "==> Building container image: $IMAGE"
"$GCLOUD" builds submit "$REPO_DIR" --tag "$IMAGE"

# 5) Secrets — admin unlock code + the shop panel's default password.
#
# Both are generated once and remembered in .breakbite-secrets.env (gitignored)
# so re-deploys keep the same values. Override by exporting ADMIN_CODE /
# SHOP_CODE before running, or edit that file.
SECRETS_FILE="$REPO_DIR/.breakbite-secrets.env"
if [ -f "$SECRETS_FILE" ]; then
  # shellcheck disable=SC1090
  . "$SECRETS_FILE"
fi

gen_code() {
  # Uppercase A–Z / 2–9 (no easily confused 0/O/1/I/L), no external tools needed.
  LC_ALL=C tr -dc 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' </dev/urandom | head -c "$1"
}

CHANGED=0
if [ -z "${ADMIN_CODE:-}" ]; then
  ADMIN_CODE="$(gen_code 4)-$(gen_code 4)"
  CHANGED=1
fi
if [ -z "${SHOP_CODE:-}" ]; then
  SHOP_CODE="$(gen_code 12)"
  CHANGED=1
fi
if [ "$CHANGED" = "1" ] || [ ! -f "$SECRETS_FILE" ]; then
  umask 077
  cat >"$SECRETS_FILE" <<EOF
# BreakBite deploy secrets — keep this file private (gitignored).
# Delete it to have deploy.sh generate fresh codes on the next run.
ADMIN_CODE=$ADMIN_CODE
SHOP_CODE=$SHOP_CODE
EOF
fi

# 6) Deploy to Cloud Run.
#
# --max-instances 1 is required: the app keeps its database and its unlock
# throttle in-process, so more than one instance would serve diverging data.
ENV_VARS="BREAKBITE_DB_PATH=/data/breakbite.db"
ENV_VARS="$ENV_VARS,BREAKBITE_ADMIN_CODE=$ADMIN_CODE"
ENV_VARS="$ENV_VARS,BREAKBITE_SHOP_DEFAULT_CODE=$SHOP_CODE"

echo "==> Deploying to Cloud Run ($REGION)..."
"$GCLOUD" run deploy breakbite \
  --image "$IMAGE" \
  --region "$REGION" \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars "$ENV_VARS" \
  --memory 512Mi --cpu 1

echo "==> Note: the SQLite file lives in the container and resets on each"
echo "    revision. Attach a volume mounted at /data (see DEPLOYMENT.md) to"
echo "    keep accounts and orders between deploys."

URL="$("$GCLOUD" run services describe breakbite --region "$REGION" --format 'value(status.url)')"
echo ""
echo "=============================================================="
echo "  BreakBite is LIVE — share this link with your teacher:"
echo "  $URL"
echo ""
echo "  Sign in with an @ofppt-edu.ma account, then:"
echo "    • Admin panel: press Ctrl+Shift+A and enter:  $ADMIN_CODE"
echo "    • Shop panel:  type \"shop\", pick a shop, enter: $SHOP_CODE"
echo "  (both saved in .breakbite-secrets.env)"
echo "=============================================================="
