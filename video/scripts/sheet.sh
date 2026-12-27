#!/usr/bin/env bash
# Contact sheets for checking layouts: five frames of every ad in one format, side by side.
#   bash scripts/sheet.sh Square        → out/stills/<id>-Square.png
set -euo pipefail
cd "$(dirname "$0")/.."
COMP="${1:-Vertical}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
mkdir -p out/stills
[ public/audio/music-bed-4.wav -nt scripts/make-audio.mjs ] || node scripts/make-audio.mjs
npx remotion bundle src/index.ts --out-dir out/bundle --log=error >/dev/null
for f in ${2:-scripts/episodes/*.json}; do
  ID=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).id)" "$f")
  IMGS=""
  for fr in 84 198 318 438 548; do
    npx remotion still out/bundle "$COMP" "out/stills/.tmp-$ID-$fr.png" --props="$f" --frame="$fr" --scale=0.5 --log=error >/dev/null
    IMGS+="<img src='.tmp-$ID-$fr.png'>"
  done
  read -r W H < <(node -e "const b=require('fs').readFileSync(process.argv[1]);console.log(b.readUInt32BE(16),b.readUInt32BE(20))" "out/stills/.tmp-$ID-548.png")
  echo "<body style='margin:0;display:flex;background:#888;gap:4px'>$IMGS" > "out/stills/.tmp-$ID.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=$((W * 5 + 16)),$H --screenshot="$PWD/out/stills/${ID}-${COMP}.png" "file://$PWD/out/stills/.tmp-$ID.html" >/dev/null 2>&1
  echo "✓ out/stills/${ID}-${COMP}.png"
done
rm -f out/stills/.tmp-*
