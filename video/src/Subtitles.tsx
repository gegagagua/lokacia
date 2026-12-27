import { useCurrentFrame, useVideoConfig } from "remotion";
import { cuesFor } from "./captions";
import { useLayout } from "./layout";
import { C, FONT } from "./theme";

/** Burned-in subtitles: one sentence at a time, words light up as it plays. `onInk` flips the panel for the closing plate. */
export const Subtitles = ({ text, sceneLength, onInk }: { text: string; sceneLength: number; onInk?: boolean }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const { captionBottom, captionSize } = useLayout();
  const cue = cuesFor(text, sceneLength).find((c) => frame >= c.from && frame < c.to);
  if (!cue) return null;
  const words = cue.text.split(" ");
  // All words are lit by 60% of the cue, so the full line can be read before it changes.
  const lit = ((frame - cue.from) / ((cue.to - cue.from) * 0.6)) * words.length;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: captionBottom, display: "flex", justifyContent: "center", padding: "0 48px" }}>
      <div style={{ textWrap: "balance", maxWidth: Math.min(width - 96, 1400), padding: `${captionSize * 0.36}px ${captionSize * 0.66}px`, borderRadius: captionSize * 0.42, background: onInk ? C.white : C.ink, fontFamily: FONT, fontWeight: 500, fontSize: captionSize, lineHeight: 1.28, textAlign: "center", boxShadow: "0 18px 40px -18px rgb(21 23 43 / 0.5)" }}>
        {words
          .map((w, i) => <span key={i} style={{ whiteSpace: "nowrap", color: i < lit ? (onInk ? C.ink : C.white) : C.stone }}>{w}</span>)
          .flatMap((el, i) => (i ? [" ", el] : [el]))}
      </div>
    </div>
  );
};
