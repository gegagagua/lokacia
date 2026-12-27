// Subtitle timing, shared by the video (burned-in) and scripts/make-srt.mjs. Keep free of React/Remotion imports.
export type CaptionScene = { caption?: string };
export type Cue = { from: number; to: number; text: string };

const MAX = 60;

/** Splits a sentence into subtitle lines of at most ~60 characters (two lines on screen), balanced so no line is a lone word. */
export const chunk = (text: string): string[] => {
  const words = text.split(" ");
  const lines = Math.ceil(text.length / MAX);
  const target = text.length / lines;
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && out.length < lines - 1 && next.length > target + 3) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
};

/** Cues in frames relative to the scene; time is shared in proportion to text length. */
export const cuesFor = (text: string, sceneLength: number, lead = 8, tail = 8): Cue[] => {
  const parts = chunk(text);
  const total = parts.reduce((n, p) => n + p.length, 0);
  let at = lead;
  return parts.map((p) => {
    const len = ((sceneLength - lead - tail) * p.length) / total;
    const cue = { from: Math.round(at), to: Math.round(at + len), text: p };
    at += len;
    return cue;
  });
};
