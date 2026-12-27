// Writes out/<id>.srt (upload to YouTube as the caption file). Usage: node scripts/make-srt.mjs <episode.json>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cuesFor } from "../src/captions.ts";
import { CTA, FPS, HOOK, POINT } from "../src/theme.ts";

const ep = JSON.parse(readFileSync(process.argv[2], "utf8"));
const scenes = [
  { text: ep.hookCaption, from: 0, len: HOOK },
  ...ep.points.map((p, i) => ({ text: p.caption, from: HOOK + i * POINT, len: POINT })),
  { text: ep.cta.caption, from: HOOK + ep.points.length * POINT, len: CTA },
].filter((s) => s.text);
if (!scenes.length) process.exit(0);

const ts = (frame) => new Date((frame / FPS) * 1000).toISOString().slice(11, 23).replace(".", ",");
const cues = scenes.flatMap((s) => cuesFor(s.text, s.len).map((c) => ({ ...c, from: c.from + s.from, to: c.to + s.from })));
mkdirSync("out", { recursive: true });
writeFileSync(`out/${ep.id}.srt`, cues.map((c, i) => `${i + 1}\n${ts(c.from)} --> ${ts(c.to)}\n${c.text}\n`).join("\n"));
console.log(`✓ out/${ep.id}.srt`);
