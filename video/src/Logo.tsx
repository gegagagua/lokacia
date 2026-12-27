import { C, FONT } from "./theme";

/** The mark from packages/ui/src/brand: a map pin drawn as a leaf. */
export const Pin = ({ size = 44, color = C.accent, hole = C.white }: { size?: number; color?: string; hole?: string }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" style={{ flexShrink: 0, display: "block" }}>
    <path d="M3 29V16A13 13 0 1 1 16 29Z" fill={color} />
    <circle cx="16" cy="16" r="4.9" fill={hole} />
  </svg>
);

export const Logo = ({ size = 44, dark }: { size?: number; dark?: boolean }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, fontFamily: FONT, fontWeight: 500, fontSize: size * 0.82, color: dark ? C.onInk : C.ink, letterSpacing: "-0.01em", lineHeight: 1 }}>
    <Pin size={size} color={dark ? C.accentDark : C.accent} hole={dark ? C.ink : C.white} />
    lokacia
  </div>
);
