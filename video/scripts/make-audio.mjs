// Generates original music beds and UI sound effects (no samples, nothing to license).
// Output: public/audio/*.wav. Run: node scripts/make-audio.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const SR = 44100;
const OUT = new URL("../public/audio/", import.meta.url);
mkdirSync(OUT, { recursive: true });

function wav(name, ch /* Float32Array[] */) {
  const n = ch[0].length, c = ch.length;
  const buf = Buffer.alloc(44 + n * c * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * c * 2, 4); buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(c, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * c * 2, 28); buf.writeUInt16LE(c * 2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * c * 2, 40);
  let peak = 0;
  for (const a of ch) for (const v of a) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, ch[k][i] * g)) * 32767), 44 + (i * c + k) * 2);
  writeFileSync(new URL(name, OUT), buf);
  console.log("✓ public/audio/" + name);
}

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/* ---------- music beds, 24 s each ---------- */
const BEDS = [
  ["music-bed.wav", 112, [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], [45, 41, 36, 43]], // Am F C G
  ["music-bed-2.wav", 104, [[50, 54, 57], [57, 61, 64], [59, 62, 66], [55, 59, 62]], [38, 45, 47, 43]], // D A Bm G
  ["music-bed-3.wav", 120, [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]], [40, 36, 43, 38]], // Em C G D
  ["music-bed-4.wav", 100, [[48, 52, 55], [57, 60, 64], [53, 57, 60], [55, 59, 62]], [36, 45, 41, 43]], // C Am F G
];
for (const [file, BPM, chords, bassN] of BEDS) {
  const beat = 60 / BPM, len = 24, n = SR * len;
  const L = new Float32Array(n), R = new Float32Array(n);
  const bar = beat * 4;
  let lpL = 0, lpR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const ci = Math.floor(t / bar) % 4, tb = t % bar;
    // pad: detuned saws through a slow-opening low-pass
    let pad = 0;
    for (const m of chords[ci]) for (const d of [-0.08, 0.08]) {
      const f = hz(m + 12) * (1 + d / 100);
      pad += ((t * f) % 1) * 2 - 1;
    }
    pad /= 6;
    const env = Math.min(1, tb / 0.4) * Math.min(1, (bar - tb) / 0.25);
    const cut = 0.035 + 0.02 * Math.sin(t * 0.5);
    lpL += cut * (pad * env - lpL); lpR += (cut * 0.95) * (pad * env - lpR);
    // bass: sine on 8ths with a short envelope
    const e8 = t % (beat / 2);
    const bass = Math.sin(2 * Math.PI * hz(bassN[ci]) * t) * Math.exp(-e8 * 6) * 0.35;
    // kick on 1 & 3, soft
    const kb = t % (beat * 2);
    const kick = Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-kb * 30)) * kb) * Math.exp(-kb * 9) * 0.35;
    // hats on off-beats
    const hb = (t + beat / 2) % beat;
    const hat = rnd() * Math.exp(-hb * 60) * 0.06;
    // pluck arpeggio on 16ths
    const s16 = beat / 4, k16 = Math.floor(t / s16), p16 = t % s16;
    const arpM = chords[ci][k16 % 3] + 24;
    const pluck = Math.sin(2 * Math.PI * hz(arpM) * t) * Math.exp(-p16 * 14) * 0.07 * (k16 % 2 ? 0.6 : 1);
    const fade = Math.min(1, t / 1.5);
    const mono = (bass + kick + hat) * fade;
    L[i] = mono + lpL * 0.9 + pluck * 0.8;
    R[i] = mono + lpR * 0.9 + pluck * 1.1;
  }
  wav(file, [L, R]);
}

/* ---------- sound effects (mono) ---------- */
const sfx = (name, dur, fn) => {
  const a = new Float32Array(Math.floor(SR * dur));
  for (let i = 0; i < a.length; i++) a[i] = fn(i / SR, dur);
  wav(name, [a]);
};

// whoosh: band-passed noise sweep for scene changes
{
  let lp = 0;
  sfx("whoosh.wav", 0.5, (t, d) => {
    const c = 0.02 + 0.25 * Math.sin(Math.PI * t / d);
    lp += c * (rnd() - lp);
    return lp * Math.sin(Math.PI * t / d) ** 2 * 0.9;
  });
}
// pop: chips / bubbles appearing
sfx("pop.wav", 0.12, (t) => Math.sin(2 * Math.PI * (900 - 2500 * t) * t) * Math.exp(-t * 40) * 0.7);
// tick: words / small UI
sfx("tick.wav", 0.05, (t) => Math.sin(2 * Math.PI * 2200 * t) * Math.exp(-t * 120) * 0.5);
// ding: delivered, two-note bell (E6 → A6)
sfx("ding.wav", 0.9, (t) => {
  const bell = (f, s) => (t < s ? 0 : (Math.sin(2 * Math.PI * f * (t - s)) + 0.4 * Math.sin(2 * Math.PI * f * 2.76 * (t - s))) * Math.exp(-(t - s) * 5));
  return (bell(1318.5, 0) + bell(1760, 0.11)) * 0.32;
});
