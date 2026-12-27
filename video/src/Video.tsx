import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { exit, pop, reveal } from "./anim";
import { City } from "./City";
import { useLayout } from "./layout";
import { Logo, Pin } from "./Logo";
import { Sfx } from "./Sfx";
import { Subtitles } from "./Subtitles";
import { C, CTA, FONT, HOOK, POINT, SHADOW } from "./theme";
import type { Point, Script } from "./types";
import { VisualView } from "./Visuals";

/** Splits a line into words that rise in one after another. */
const Words = ({ text, start = 0, size, color = C.ink, center }: { text: string; start?: number; size: number; color?: string; center?: boolean }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: center ? "center" : undefined, columnGap: size * 0.26, rowGap: size * 0.06, fontFamily: FONT, fontSize: size, fontWeight: 500, color, lineHeight: 1.16, letterSpacing: "-0.015em" }}>
      {text.split(" ").map((w, i) => {
        const r = reveal(frame, start + i * 2.5, 14);
        return <span key={i} style={{ opacity: r, transform: `translateY(${(1 - r) * 0.4 * size}px)`, display: "inline-block" }}>{w}</span>;
      })}
    </div>
  );
};

/** The address being typed: "lokacia.ge/" in ink, the business's own part in pomegranate. */
const Address = ({ url, at, size, dark }: { url: string; at: number; size: number; dark?: boolean }) => {
  const frame = useCurrentFrame();
  const r = reveal(frame, at - 10, 14);
  const [host, ...rest] = url.split("/");
  const path = rest.join("/");
  const typed = path.slice(0, Math.max(0, Math.floor((frame - at) / 2.2)));
  const typing = path && frame >= at && typed.length < path.length;
  return (
    <div style={{ opacity: r, transform: `translateY(${(1 - r) * 18}px)`, display: "inline-flex", alignItems: "center", gap: size * 0.32, padding: `${size * 0.42}px ${size * 0.7}px ${size * 0.42}px ${size * 0.5}px`, borderRadius: size * 0.6, background: C.white, boxShadow: SHADOW, fontFamily: FONT, fontSize: size, fontWeight: 500, color: C.ink, lineHeight: 1 }}>
      <Pin size={size * 1.05} color={dark ? C.accent : C.accent} />
      <span>
        {host}
        {path && "/"}
        <span style={{ color: C.accent }}>{typed}</span>
        {path && <span style={{ display: "inline-block", width: size * 0.07, height: size * 0.95, marginLeft: 3, verticalAlign: "-12%", background: C.ink, opacity: typing || Math.floor(frame / 8) % 2 ? 1 : 0 }} />}
      </span>
    </div>
  );
};

const Hook = ({ script }: { script: Script }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useLayout();
  const drop = pop(frame, fps, 2);
  const sub = reveal(frame, 26, 16);
  return (
    <AbsoluteFill style={{ padding: L.pad, paddingTop: L.top, paddingBottom: script.hookCaption ? L.captionRoom : L.pad, justifyContent: "center", opacity: exit(frame, HOOK) }}>
      <div style={{ maxWidth: L.format === "horizontal" ? 1350 : 940 }}>
        <div style={{ transform: `translateY(${(1 - drop) * -260}px)`, opacity: Math.min(1, frame / 4), marginBottom: L.hook * 0.34, width: L.hook * 1.1 }}>
          <Pin size={L.hook * 1.1} />
          <div style={{ margin: "6px auto 0", marginLeft: L.hook * 0.02, width: L.hook * 0.5 * drop, height: L.hook * 0.09, borderRadius: "50%", background: "rgb(21 23 43 / .16)" }} />
        </div>
        <Words text={script.hook} start={6} size={L.hook} />
        {script.hookSub && <div style={{ marginTop: L.hook * 0.3, opacity: sub, transform: `translateY(${(1 - sub) * 14}px)`, fontFamily: FONT, fontSize: L.hookSub, color: C.muted, lineHeight: 1.4, maxWidth: 900 }}>{script.hookSub}</div>}
        {script.hookUrl && <div style={{ marginTop: L.hook * 0.46 }}><Address url={script.hookUrl} at={40} size={L.hookSub * 1.05} /></div>}
      </div>
    </AbsoluteFill>
  );
};

const PointScene = ({ point }: { point: Point }) => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const row = L.format === "horizontal";
  return (
    <AbsoluteFill style={{ padding: L.pad, paddingTop: L.top, paddingBottom: point.caption ? L.captionRoom : L.pad, opacity: exit(frame, POINT), flexDirection: row ? "row" : "column", alignItems: "center", justifyContent: row ? "space-between" : "flex-start", gap: row ? 70 : L.title * 0.42 }}>
      <div style={{ alignSelf: row ? "center" : "flex-start", maxWidth: row ? 820 : undefined, flexShrink: row ? 1 : 0 }}>
        <Words text={point.title} start={2} size={L.title} />
      </div>
      <div style={{ flex: row ? "0 0 auto" : 1, minHeight: 0, alignSelf: row ? "center" : "stretch", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualView visual={point.visual} scale={L.visual} />
      </div>
    </AbsoluteFill>
  );
};

/** The closing call on the ink plate (BRAND.md: one plate per screen). */
const Cta = ({ cta }: { cta: Script["cta"] }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const L = useLayout();
  const cover = interpolate(frame, [0, 16], [0, 1], { extrapolateRight: "clamp", easing: (t) => 1 - Math.pow(1 - t, 3) });
  const logo = pop(frame, fps, 8);
  const sub = reveal(frame, 26, 14);
  return (
    <AbsoluteFill style={{ background: C.ink, clipPath: `circle(${cover * Math.hypot(width, height)}px at 50% 100%)` }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center", gap: L.cta * 0.58, padding: L.pad, paddingTop: L.format === "vertical" ? L.top : L.pad, paddingBottom: cta.caption ? L.captionRoom : L.pad }}>
        <div style={{ transform: `scale(${0.7 + 0.3 * logo})`, opacity: Math.min(1, logo * 1.5) }}><Logo size={L.cta * 1.15} dark /></div>
        <div style={{ maxWidth: 1300 }}><Words center text={cta.title} start={14} size={L.cta} color={C.white} /></div>
        {cta.sub && <div style={{ opacity: sub, fontFamily: FONT, fontSize: L.hookSub, color: C.onInkMuted }}>{cta.sub}</div>}
        <Address url={cta.url} at={34} size={L.hookSub * 1.2} dark />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Chrome = ({ hideLogoFrom }: { hideLogoFrom: number }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const L = useLayout();
  const logo = Math.min(reveal(frame, 0, 14), interpolate(frame, [hideLogoFrom - 8, hideLogoFrom], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: L.logoTop, left: L.pad, opacity: logo }}><Logo size={L.logo} /></div>
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 8, width: `${(frame / durationInFrames) * 100}%`, background: frame >= hideLogoFrom + 16 ? C.accentDark : C.accent }} />
    </AbsoluteFill>
  );
};

export const Video = (script: Script) => {
  const { durationInFrames } = useVideoConfig();
  const ctaFrom = HOOK + script.points.length * POINT;
  const music = script.music === false ? null : (script.music ?? "audio/music-bed.wav");
  return (
    <AbsoluteFill style={{ fontFamily: FONT, background: C.paper }}>
      <City />
      <Sequence durationInFrames={HOOK}>
        <Hook script={script} />
        {script.hookCaption && <Subtitles text={script.hookCaption} sceneLength={HOOK} />}
      </Sequence>
      {script.points.map((p, i) => (
        <Sequence key={i} from={HOOK + i * POINT} durationInFrames={POINT}>
          <PointScene point={p} />
          {p.caption && <Subtitles text={p.caption} sceneLength={POINT} />}
        </Sequence>
      ))}
      <Sequence from={ctaFrom} durationInFrames={CTA}>
        <Cta cta={script.cta} />
        {script.cta.caption && <Subtitles text={script.cta.caption} sceneLength={CTA} onInk />}
      </Sequence>
      <Chrome hideLogoFrom={ctaFrom} />
      {music && <Audio src={staticFile(music)} volume={(f) => (script.musicVolume ?? 0.4) * Math.min(1, f / 15, (durationInFrames - f) / 30)} />}
      {script.sfx !== false && (
        <>
          <Sfx name="pop" at={6} volume={0.5} />
          {script.hookUrl && <Sfx name="tick" at={40} volume={0.35} />}
          {script.points.map((_, i) => <Sfx key={i} name="whoosh" at={HOOK + i * POINT - 6} volume={0.45} />)}
          <Sfx name="whoosh" at={ctaFrom - 4} volume={0.55} />
          <Sfx name="pop" at={ctaFrom + 10} volume={0.5} />
          <Sfx name="ding" at={ctaFrom + 36} volume={0.4} />
        </>
      )}
    </AbsoluteFill>
  );
};
