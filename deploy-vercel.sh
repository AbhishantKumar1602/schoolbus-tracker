#!/usr/bin/env bash
set -euo pipefail

PROJECT_NAME="${1:-schoolbus-tracker}"

echo "1) Building production bundle..."
npm run build

echo "2) Checking Vercel login..."
npx vercel whoami >/dev/null 2>&1 || npx vercel login

echo "3) Linking Vercel project: $PROJECT_NAME"
npx vercel link --yes --project "$PROJECT_NAME"

if [ ! -f ".env.local" ]; then
  echo "Error: .env.local not found. Please make sure your 6 VITE_FIREBASE_* keys are in .env.local."
  exit 1
fi

echo "4) Uploading 6 Firebase environment variables from .env.local..."
while IFS='=' read -r key value; do
  [[ "$key" != VITE_FIREBASE_* ]] && continue
  value="${value%$'\r'}"
  value="${value#\"}"
  value="${value%\"}"
  for env in production preview development; do
    npx vercel env rm "$key" --environment "$env" --yes >/dev/null 2>&1 || true
    printf "%s" "$value" | npx vercel env add "$key" --environment "$env" --type config >/dev/null
  done
  echo "   ✓ Synced $key"
done < .env.local

echo "5) Deploying to Vercel production..."
npx vercel --prod

echo "Done! Your app is live on Vercel with Firebase connected."
