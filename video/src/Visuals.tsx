import qrcode from "qrcode-generator";
import type { CSSProperties, ReactNode } from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { pop, reveal } from "./anim";
import { Logo, Pin } from "./Logo";
import { Sfx } from "./Sfx";
import { C, FONT, SHADOW, SHADOW_SM } from "./theme";
import type { Visual } from "./types";

/** Every visual is drawn in a 640 px wide box and scaled as a whole, so the three formats share one drawing. */
const BOX = 640;

const Card = ({ children, width = BOX, style }: { children: ReactNode; width?: number; style?: CSSProperties }) => {
  const r = reveal(useCurrentFrame(), 4, 16);
  return (
    <div style={{ width, opacity: r, transform: `translateY(${(1 - r) * 28}px)`, background: C.white, borderRadius: 30, boxShadow: SHADOW, fontFamily: FONT, color: C.ink, overflow: "hidden", ...style }}>{children}</div>
  );
};

const Check = ({ size = 28, color = C.white }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <path d="M4 12.5l5.5 5.5L20 7" />
  </svg>
);

/** The ink panel with the result of a choice ("3 seats, 48 ₾"). */
const Summary = ({ at, left, right }: { at: number; left: string; right: string }) => {
  const r = reveal(useCurrentFrame(), at, 14);
  return (
    <div style={{ opacity: r, transform: `translateY(${(1 - r) * 16}px)`, margin: "0 26px 26px", padding: "22px 26px", borderRadius: 20, background: C.ink, color: C.white, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
      <Sfx name="ding" at={at} volume={0.35} />
      <span style={{ fontSize: 26, color: C.onInk }}>{left}</span>
      <span style={{ fontSize: 36, fontWeight: 500, whiteSpace: "nowrap" }}>{right}</span>
    </div>
  );
};

/* ---------- phone with a business page ---------- */
const Page = ({ v }: { v: Extract<Visual, { type: "page" }> }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = reveal(frame, 2, 18);
  const [tService, tHour, tBook, tDone] = [26, 48, 70, 80];
  const press = interpolate(frame, [tBook, tBook + 4, tBook + 9], [1, 0.95, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = frame >= tDone;
  return (
    <div style={{ opacity: r, transform: `translateY(${(1 - r) * 40}px) rotate(${(1 - r) * 3 - 1.5}deg)`, width: 360, height: 640, borderRadius: 54, background: C.ink, padding: 12, boxShadow: SHADOW, fontFamily: FONT, color: C.ink }}>
      <Sfx name="tick" at={tService} volume={0.45} />
      <Sfx name="tick" at={tHour} volume={0.45} />
      <Sfx name="pop" at={tBook} volume={0.5} />
      <Sfx name="ding" at={tDone} volume={0.4} />
      <div style={{ width: "100%", height: "100%", borderRadius: 43, background: C.paper, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ margin: 12, padding: "20px 18px", borderRadius: 24, background: C.ink, color: C.white }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 28, fontWeight: 500 }}>
            <Pin size={28} color={C.accentDark} hole={C.ink} />
            {v.name}
          </div>
          <div style={{ marginTop: 9, fontSize: 18, color: C.onInkMuted }}>{v.address}</div>
        </div>
        <div style={{ padding: "2px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
          {v.services.map((s, i) => {
            const on = i === v.pickService && frame >= tService;
            return (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "17px 16px", borderRadius: 16, background: on ? C.accentSoft : C.white, boxShadow: on ? `inset 0 0 0 2.5px ${C.accent}` : SHADOW_SM, fontSize: 21, transform: `scale(${on ? 0.97 + 0.03 * pop(frame, fps, tService) : 1})` }}>
                <span>{s.name}</span>
                <span style={{ fontWeight: 500 }}>{s.price}</span>
              </div>
            );
          })}
        </div>
        <div style={{ padding: "16px 12px 0", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 9 }}>
          {v.hours.map((h, i) => {
            const busy = v.busyHours?.includes(i);
            const on = i === v.pickHour && frame >= tHour;
            return (
              <div key={i} style={{ height: 56, display: "grid", placeItems: "center", borderRadius: 14, fontSize: 19, fontWeight: on ? 500 : 400, background: on ? C.accent : busy ? "transparent" : C.white, color: on ? C.white : busy ? C.stone : C.ink, textDecoration: busy ? "line-through" : undefined, boxShadow: on || busy ? undefined : SHADOW_SM, transform: `scale(${on ? 0.9 + 0.1 * pop(frame, fps, tHour) : 1})` }}>{h}</div>
            );
          })}
        </div>
        <div style={{ marginTop: "auto", padding: 12 }}>
          <div style={{ height: 64, borderRadius: 18, background: done ? C.success : C.ink, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, fontSize: 22, fontWeight: 500, transform: `scale(${press})` }}>
            {done && <Check size={24} />}
            {done ? v.done : v.button}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- salon day ---------- */
const TINT = ["#e3e6f5", "#e2eee7", "#f4ead9"];
const TINT_TEXT = ["#2f3565", "#20513a", "#644512"];

const Slots = ({ v }: { v: Extract<Visual, { type: "slots" }> }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const release = v.mode === "release";
  const [tCancel, tPick] = release ? [28, 62] : [-1, 44];
  const ROW = 88;
  return (
    <Card style={{ padding: "26px 26px 22px" }}>
      {release && <Sfx name="whoosh" at={tCancel - 4} volume={0.35} />}
      <Sfx name="pop" at={tPick} volume={0.55} />
      <div style={{ display: "grid", gridTemplateColumns: `84px repeat(${v.people.length}, 1fr)`, columnGap: 12 }}>
        <span />
        {v.people.map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 16, fontSize: 23, fontWeight: 500 }}>
            <span style={{ width: 40, height: 40, borderRadius: 99, background: TINT[i % 3], color: TINT_TEXT[i % 3], display: "grid", placeItems: "center", fontSize: 20 }}>{p[0]}</span>
            {p}
          </div>
        ))}
        {v.hours.map((h, row) => [
          <div key={`h${row}`} style={{ height: ROW, borderTop: `1.5px solid ${C.border}`, paddingTop: 8, fontSize: 20, color: C.muted }}>{h}</div>,
          ...v.people.map((_, col) => {
            const isPick = v.pick[0] === col && v.pick[1] === row;
            const busy = v.busy.some(([c, r]) => c === col && r === row);
            const cell: CSSProperties = { margin: "6px 0", height: ROW - 12, borderRadius: 14, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 14px", fontSize: 19, lineHeight: 1.25 };
            let body: ReactNode = <div style={{ ...cell, border: `1.5px dashed ${C.borderStrong}` }} />;
            if (busy) body = <div style={{ ...cell, background: TINT[col % 3], color: TINT_TEXT[col % 3] }}>{h}</div>;
            if (isPick) {
              const picked = frame >= tPick;
              const cancelled = release && frame >= tCancel && !picked;
              if (picked) body = <div style={{ ...cell, background: C.accent, color: C.white, fontWeight: 500, transform: `scale(${0.86 + 0.14 * pop(frame, fps, tPick)})`, boxShadow: "0 14px 30px -12px rgb(207 31 71 / .7)" }}><span>{h}</span><span style={{ fontWeight: 400, fontSize: 16 }}>{v.pickLabel}</span></div>;
              else if (cancelled) body = <div style={{ ...cell, border: `1.5px dashed ${C.borderStrong}`, color: C.stone, opacity: reveal(frame, tCancel, 8) }}><span style={{ textDecoration: "line-through" }}>{h}</span><span style={{ fontSize: 16 }}>{v.cancelLabel}</span></div>;
              else if (release) body = <div style={{ ...cell, background: TINT[col % 3], color: TINT_TEXT[col % 3] }}>{h}</div>;
            }
            return <div key={`c${row}-${col}`} style={{ borderTop: `1.5px solid ${C.border}` }}>{body}</div>;
          }),
        ])}
      </div>
      <div style={{ marginTop: 10, display: "flex", gap: 22, fontSize: 18, color: C.muted }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}><i style={{ width: 18, height: 18, borderRadius: 6, border: `1.5px dashed ${C.borderStrong}` }} />{v.freeLabel}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}><i style={{ width: 18, height: 18, borderRadius: 6, background: C.accent }} />{v.pickLabel}</span>
      </div>
    </Card>
  );
};

/* ---------- SMS ---------- */
const linkify = (text: string) =>
  text.split(/(lokacia\.ge\S*)/).map((part, i) => (i % 2 ? <span key={i} style={{ color: "#b0173c", textDecoration: "underline", textUnderlineOffset: 5 }}>{part}</span> : part));

const Sms = ({ v }: { v: Extract<Visual, { type: "sms" }> }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <Card style={{ padding: 0, background: C.paper }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "22px 28px", background: C.white, borderBottom: `1.5px solid ${C.border}` }}>
        <span style={{ width: 52, height: 52, borderRadius: 99, background: C.ink, display: "grid", placeItems: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill={C.white}><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /></svg>
        </span>
        <span style={{ fontSize: 28, fontWeight: 500 }}>{v.header}</span>
      </div>
      <div style={{ padding: "26px 28px 30px", display: "flex", flexDirection: "column", gap: 22, minHeight: 240 }}>
        {v.messages.map((m, i) => {
          const at = 20 + i * 40;
          const p = pop(frame, fps, at);
          return (
            <div key={i} style={{ opacity: frame >= at ? 1 : 0, transform: `scale(${0.8 + 0.2 * p})`, transformOrigin: "left bottom", maxWidth: 540 }}>
              <Sfx name="ding" at={at} volume={0.5} />
              <div style={{ fontSize: 18, color: C.muted, margin: "0 0 8px 8px" }}>{m.time}</div>
              <div style={{ padding: "20px 24px", borderRadius: "8px 28px 28px 28px", background: C.white, boxShadow: SHADOW_SM, fontSize: 26, lineHeight: 1.42, overflowWrap: "anywhere" }}>{linkify(m.text)}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

/* ---------- internet cafe seats ---------- */
const Seats = ({ v }: { v: Extract<Visual, { type: "seats" }> }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows = Math.ceil(v.count / v.perRow);
  const tPick = (n: number) => 28 + v.pick.indexOf(n) * 11;
  return (
    <Card>
      <div style={{ padding: "30px 26px 20px", display: "grid", gap: 22 }}>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} style={{ display: "grid", gridTemplateColumns: `repeat(${v.perRow}, 1fr)`, gap: 12, paddingBottom: 12, borderBottom: `5px solid ${C.surface3}` }}>
            {Array.from({ length: v.perRow }, (_, i) => row * v.perRow + i + 1).filter((n) => n <= v.count).map((n) => {
              const busy = v.busy.includes(n);
              const on = v.pick.includes(n) && frame >= tPick(n);
              return (
                <div key={n} style={{ height: 92, borderRadius: 16, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 22, fontWeight: on ? 500 : 400, background: on ? C.accent : busy ? "transparent" : C.surface2, color: on ? C.white : busy ? C.stone : C.ink, textDecoration: busy ? "line-through" : undefined, transform: `scale(${on ? 0.82 + 0.18 * pop(frame, fps, tPick(n)) : 1})`, boxShadow: on ? "0 14px 30px -12px rgb(207 31 71 / .7)" : undefined }}>
                  {v.pick.includes(n) && <Sfx name="pop" at={tPick(n)} volume={0.5} />}
                  <svg width="30" height="26" viewBox="0 0 30 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity={busy ? 0.5 : 1}><rect x="2" y="2" width="26" height="16" rx="3" /><path d="M10 24h10M15 18v6" /></svg>
                  {n}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <Summary at={28 + v.pick.length * 11 + 8} left={v.summary} right={v.total} />
    </Card>
  );
};

/* ---------- cottage nights ---------- */
const Nights = ({ v }: { v: Extract<Visual, { type: "nights" }> }) => {
  const frame = useCurrentFrame();
  const cells = Array.from({ length: v.offset + v.days }, (_, i) => i - v.offset + 1);
  const tDay = (d: number) => 30 + (d - v.from) * 10;
  return (
    <Card>
      <div style={{ padding: "26px 28px 18px" }}>
        <div style={{ fontSize: 28, fontWeight: 500, marginBottom: 14 }}>{v.month}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: 6 }}>
          {v.weekdays.map((w) => <div key={w} style={{ textAlign: "center", fontSize: 18, color: C.muted, paddingBottom: 6 }}>{w}</div>)}
          {cells.map((d, i) => {
            if (d < 1) return <span key={i} />;
            const busy = v.busy.includes(d);
            const inRange = d >= v.from && d <= v.to && frame >= tDay(d);
            const edge = d === v.from || d === v.to;
            return (
              <div key={i} style={{ height: 58, display: "grid", placeItems: "center", fontSize: 24, fontWeight: inRange ? 500 : 400, color: inRange ? (edge ? C.white : C.ink) : busy ? C.stone : C.ink, textDecoration: busy ? "line-through" : undefined, background: inRange ? (edge ? C.accent : C.accentSoft) : undefined, borderRadius: d === v.from ? "14px 0 0 14px" : d === v.to ? "0 14px 14px 0" : 0 }}>
                {d >= v.from && d <= v.to && <Sfx name="tick" at={tDay(d)} volume={0.5} />}
                {d}
              </div>
            );
          })}
        </div>
      </div>
      <Summary at={tDay(v.to) + 12} left={v.summary} right={v.total} />
    </Card>
  );
};

/* ---------- QR sign ---------- */
const Qr = ({ v }: { v: Extract<Visual, { type: "qr" }> }) => {
  const frame = useCurrentFrame();
  const r = reveal(frame, 2, 18);
  const qr = qrcode(0, "M");
  qr.addData(v.encode);
  qr.make();
  const n = qr.getModuleCount();
  const SIZE = 300;
  const m = SIZE / n;
  const scan = interpolate(frame, [36, 84], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ opacity: r, transform: `translateY(${(1 - r) * 30}px) rotate(${-2.5 + (1 - r) * 4}deg)`, width: 430, padding: "34px 34px 30px", borderRadius: 34, background: C.white, boxShadow: SHADOW, fontFamily: FONT, color: C.ink, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
      <Sfx name="tick" at={36} volume={0.4} />
      <Sfx name="ding" at={84} volume={0.4} />
      <Logo size={38} />
      <div style={{ fontSize: 32, fontWeight: 500, textAlign: "center", lineHeight: 1.2 }}>{v.title}</div>
      <div style={{ position: "relative", width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {Array.from({ length: n * n }, (_, i) => {
            const [row, col] = [Math.floor(i / n), i % n];
            return qr.isDark(row, col) ? <rect key={i} x={col * m} y={row * m} width={m + 0.4} height={m + 0.4} fill={C.ink} /> : null;
          })}
        </svg>
        {scan > 0 && scan < 1 && <div style={{ position: "absolute", left: -12, right: -12, top: scan * SIZE - 3, height: 6, borderRadius: 6, background: C.accent, boxShadow: "0 0 24px 4px rgb(207 31 71 / .45)" }} />}
      </div>
      <div style={{ padding: "12px 22px", borderRadius: 99, background: C.surface2, fontSize: 24, fontWeight: 500 }}>{v.url}</div>
    </div>
  );
};

/* ---------- plans ---------- */
const Prices = ({ v }: { v: Extract<Visual, { type: "prices" }> }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ width: BOX, display: "flex", flexDirection: "column", gap: 20, fontFamily: FONT, color: C.ink }}>
      {v.plans.map((p, i) => {
        const at = 8 + i * 14;
        const r = reveal(frame, at, 16);
        return (
          <div key={i} style={{ opacity: r, transform: `translateY(${(1 - r) * 26}px)`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, padding: "28px 30px", borderRadius: 28, background: C.white, boxShadow: p.pick ? `inset 0 0 0 3px ${C.accent}, ${SHADOW}` : SHADOW }}>
            <Sfx name="tick" at={at} volume={0.45} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 32, fontWeight: 500 }}>{p.pick && <Pin size={30} />}{p.name}</div>
              <div style={{ marginTop: 8, fontSize: 21, color: C.muted, lineHeight: 1.35, maxWidth: 410 }}>{p.note}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 56, fontWeight: 500, lineHeight: 1, whiteSpace: "nowrap" }}>{p.price}</div>
              {p.per && <div style={{ marginTop: 6, fontSize: 20, color: C.muted }}>{p.per}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ---------- rows ---------- */
const Rows = ({ v }: { v: Extract<Visual, { type: "rows" }> }) => {
  const frame = useCurrentFrame();
  return (
    <Card>
      {v.title && (
        <div style={{ margin: 14, padding: "20px 22px", borderRadius: 20, background: C.ink, color: C.white, display: "flex", alignItems: "center", gap: 12, fontSize: 28, fontWeight: 500 }}>
          <Pin size={30} color={C.accentDark} hole={C.ink} />
          {v.title}
        </div>
      )}
      <div style={{ padding: "2px 0 10px" }}>
        {v.rows.map((row, i) => {
          const at = 18 + i * 16;
          const r = reveal(frame, at, 14);
          const last = i === v.rows.length - 1;
          return (
            <div key={i} style={{ opacity: r, transform: `translateX(${(1 - r) * -18}px)`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, padding: "22px 30px", borderTop: i ? `1.5px solid ${C.border}` : undefined }}>
              <Sfx name="tick" at={at} volume={0.45} />
              <div>
                <div style={{ fontSize: 27, fontWeight: 500 }}>{row.label}</div>
                {row.note && <div style={{ marginTop: 4, fontSize: 20, color: C.muted }}>{row.note}</div>}
              </div>
              <div style={{ fontSize: 30, fontWeight: 500, whiteSpace: "nowrap", color: last && v.rows.length > 2 ? C.accent : C.ink }}>{row.value}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

const View = ({ visual }: { visual: Visual }) => {
  switch (visual.type) {
    case "page": return <Page v={visual} />;
    case "slots": return <Slots v={visual} />;
    case "sms": return <Sms v={visual} />;
    case "seats": return <Seats v={visual} />;
    case "nights": return <Nights v={visual} />;
    case "qr": return <Qr v={visual} />;
    case "prices": return <Prices v={visual} />;
    case "rows": return <Rows v={visual} />;
  }
};

/** Draws the visual at design size and scales it; the wrapper takes the scaled size so flex layouts see the real box. */
export const VisualView = ({ visual, scale }: { visual: Visual; scale: number }) => (
  <div style={{ width: BOX * scale, height: BOX * scale, flexShrink: 0, position: "relative" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: BOX, height: BOX, transform: `scale(${scale})`, transformOrigin: "0 0", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <View visual={visual} />
    </div>
  </div>
);
