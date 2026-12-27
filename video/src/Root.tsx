import { Composition, continueRender, delayRender } from "remotion";
import sample from "../scripts/episodes/lokacia-01-gverdi.json";
import { fontsReady } from "./fonts";
import { durationFor, FPS } from "./theme";
import type { Script } from "./types";
import { Video } from "./Video";

const handle = delayRender("fonts");
fontsReady.then(() => continueRender(handle));

// Remotion merges --props over these, so keep only required fields: an optional one would leak into other episodes.
const { id, hook, points, cta } = sample as Script;
const defaultProps: Script = { id, hook, points, cta };
const meta = ({ props }: { props: Script }) => ({ durationInFrames: durationFor(props.points.length) });

const FORMATS = [
  ["Vertical", 1080, 1920], // Reels, TikTok, Shorts, Stories
  ["Square", 1080, 1080], // Facebook and Instagram feed
  ["Horizontal", 1920, 1080], // YouTube
] as const;

export const Root = () => (
  <>
    {FORMATS.map(([name, width, height]) => (
      <Composition key={name} id={name} component={Video} width={width} height={height} fps={FPS} durationInFrames={durationFor(3)} defaultProps={defaultProps} calculateMetadata={meta} />
    ))}
  </>
);
