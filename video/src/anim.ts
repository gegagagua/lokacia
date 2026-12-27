import { interpolate, spring } from "remotion";

const EASE = (t: number) => 1 - Math.pow(1 - t, 3);

/** 0→1 reveal starting at `start`, lasting `dur` frames. */
export const reveal = (frame: number, start = 0, dur = 18) =>
  interpolate(frame, [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: EASE });

/** Fade out over the last `dur` frames of a scene of length `len`. */
export const exit = (frame: number, len: number, dur = 10) =>
  interpolate(frame, [len - dur, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

export const pop = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 160, mass: 0.7 } });
