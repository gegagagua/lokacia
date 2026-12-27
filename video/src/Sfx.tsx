import { Audio, Sequence, staticFile } from "remotion";

export type SfxName = "whoosh" | "pop" | "tick" | "ding";

/** Plays a generated sound effect (public/audio, see scripts/make-audio.mjs) at `at` frames into the parent sequence. */
export const Sfx = ({ name, at, volume = 0.6 }: { name: SfxName; at: number; volume?: number }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={30} layout="none">
    <Audio src={staticFile(`audio/${name}.wav`)} volume={volume} />
  </Sequence>
);
