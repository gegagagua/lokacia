#!/usr/bin/env bash
# One frame as PNG, to check a layout without rendering the video.
#   npm run still -- scripts/episodes/lokacia-01-gverdi.json Square 150
set -euo pipefail
cd "$(dirname "$0")/.."
SCRIPT="$1"; COMP="${2:-Vertical}"; FRAME="${3:-0}"
[ public/audio/music-bed-4.wav -nt scripts/make-audio.mjs ] || node scripts/make-audio.mjs
ID=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).id)" "$SCRIPT")
mkdir -p out/stills
npx remotion still src/index.ts "$COMP" "out/stills/${ID}-${COMP}-${FRAME}.png" --props="$SCRIPT" --frame="$FRAME" --log=error
echo "✓ out/stills/${ID}-${COMP}-${FRAME}.png"
