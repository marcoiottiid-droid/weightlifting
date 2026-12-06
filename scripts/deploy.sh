#!/bin/bash
# Pubblica site/ sul Worker weightlifting-standalone (account weightlifting).
set -euo pipefail
cd "$(dirname "$0")/.."
grep -q '"account_id": "837162012ceec7c7031121e8262bbd48"' wrangler.jsonc || { echo "account_id errato"; exit 1; }
V=$(grep -oE "const APP_VERSION = 'V[0-9.]+'" site/main.js | grep -oE "V[0-9.]+")
C=$(echo "$V" | tr 'V.' 'v-' | tr 'A-Z' 'a-z')
grep -q "weightlifting-standalone-$C" site/sw.js || { echo "sw.js cache non allineata a $V"; exit 1; }
node --check site/main.js
export CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-dummy-token-replaced-by-proxy}"
export WRANGLER_SEND_METRICS=false
npx -y wrangler@4 deploy --config wrangler.jsonc
echo "Pubblicata $V"
