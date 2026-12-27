import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "./theme";

// The architect's model from BRAND.md: a pale city of blocks, drawn once and moved slowly.
const TW = 150;
const TH = 86;
const N = 9;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

type Block = { x: number; y: number; h: number; w: number; park: boolean };
const blocks: Block[] = [];
for (let s = -2 * N; s <= 2 * N; s++) {
  for (let gx = -N; gx <= N; gx++) {
    const gy = s - gx;
    if (gy < -N || gy > N) continue;
    const r = rnd();
    const tall = rnd();
    const street = gx % 4 === 0 || gy % 5 === 0;
    if (street) continue;
    blocks.push({ x: ((gx - gy) * TW) / 2, y: ((gx + gy) * TH) / 2, h: r < 0.14 ? 0 : 26 + tall * tall * 150, w: 0.8, park: r < 0.14 });
  }
}

const face = (pts: [number, number][]) => pts.map((p) => p.join(",")).join(" ");
const CITY = blocks.map((b, i) => {
  const hw = (TW / 2) * b.w;
  const hh = (TH / 2) * b.w;
  const top: [number, number][] = [[b.x, b.y - hh - b.h], [b.x + hw, b.y - b.h], [b.x, b.y + hh - b.h], [b.x - hw, b.y - b.h]];
  if (b.park) return <polygon key={i} points={face(top)} fill="#dce7df" />;
  return (
    <g key={i}>
      <polygon points={face([[b.x - hw, b.y - b.h], [b.x, b.y + hh - b.h], [b.x, b.y + hh], [b.x - hw, b.y]])} fill="#e3e7f0" />
      <polygon points={face([[b.x + hw, b.y - b.h], [b.x, b.y + hh - b.h], [b.x, b.y + hh], [b.x + hw, b.y]])} fill="#d3d9e6" />
      <polygon points={face(top)} fill="#ffffff" />
    </g>
  );
});

/** Paper background with the city model in the lower part of the frame; the top stays clear for text. */
export const City = () => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [0, 1]);
  const scale = Math.max(width, height) / 1500;
  const fade = "linear-gradient(to bottom, transparent 0%, transparent 30%, #000 62%, #000 100%)";
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <AbsoluteFill style={{ maskImage: fade, WebkitMaskImage: fade }}>
        <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
          <g transform={`translate(${-60 + drift * 120} ${height * 0.2 - drift * 40}) scale(${scale * (1 + drift * 0.06)})`}>{CITY}</g>
        </svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(to bottom, ${C.paper} 0%, rgba(245,246,250,0) 45%)` }} />
    </AbsoluteFill>
  );
};
