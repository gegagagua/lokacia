#!/usr/bin/env bash
# Render several ads: npm run render:all -- "scripts/episodes/*.json" [vertical|square|horizontal]
set -euo pipefail
cd "$(dirname "$0")/.."
for f in ${1:-scripts/episodes/*.json}; do bash scripts/render.sh "$f" "${2:-all}"; done
