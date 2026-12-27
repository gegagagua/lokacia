#!/usr/bin/env bash
# Render one ad in every format.
#   npm run render -- scripts/episodes/lokacia-01-gverdi.json [vertical|square|horizontal]
# Output: out/<id>-vertical.mp4 (1080x1920), out/<id>-square.mp4 (1080x1080), out/<id>-horizontal.mp4 (1920x1080), out/<id>.srt
set -euo pipefail
cd "$(dirname "$0")/.."

SCRIPT="${1:-scripts/episodes/lokacia-01-gverdi.json}"
ONLY="${2:-all}"
[ -f "$SCRIPT" ] || { echo "Script not found: $SCRIPT" >&2; exit 1; }
mkdir -p out

# Original music beds and sound effects, generated in code (nothing to license).
[ public/audio/music-bed-4.wav -nt scripts/make-audio.mjs ] || node scripts/make-audio.mjs

ID=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).id)" "$SCRIPT")

# Subtitle file for YouTube and Facebook (the same text is burned into the picture).
node scripts/make-srt.mjs "$SCRIPT"

render() {
  npx remotion render src/index.ts "$1" "out/${ID}-$2.raw.mp4" --props="$SCRIPT" --codec=h264 --crf=18 --pixel-format=yuv420p --color-space=bt709 --log=error
  # Normalise audio to -14 LUFS with the ffmpeg that ships with Remotion (video stream copied as is).
  npx remotion ffmpeg -loglevel error -y -i "out/${ID}-$2.raw.mp4" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -movflags +faststart "out/${ID}-$2.mp4"
  rm "out/${ID}-$2.raw.mp4"
  echo "✓ out/${ID}-$2.mp4"
}

[ "$ONLY" != all ] && [ "$ONLY" != vertical ] || render Vertical vertical
[ "$ONLY" != all ] && [ "$ONLY" != square ] || render Square square
[ "$ONLY" != all ] && [ "$ONLY" != horizontal ] || render Horizontal horizontal
