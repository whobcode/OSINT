#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
CONFIG="wrangler.toml"
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login
if grep -q '<KV_NAMESPACE_ID>' "$CONFIG"; then
  echo "==> Creating KV namespace ARF_CACHE"
  ID=$(npx wrangler kv namespace create ARF_CACHE 2>&1 | grep -oE '[a-f0-9]{32}' | head -1)
  [ -n "$ID" ] && sed -i.bak "s/<KV_NAMESPACE_ID>/$ID/" "$CONFIG" && rm -f "$CONFIG.bak" && echo "==> id=$ID" \
    || echo "!! create it manually: npx wrangler kv namespace create ARF_CACHE, then paste id into $CONFIG"
else
  echo "==> KV id already set"
fi
echo "==> Done. Deploy: npm run deploy"
