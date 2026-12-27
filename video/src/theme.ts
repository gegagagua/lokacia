// Mirrors packages/ui/tokens.css, "city model" (docs/BRAND.md): ink on paper, pomegranate only for the pin and the visitor's choice.
export const C = {
  ink: "#15172b",
  ink2: "#2c3050",
  paper: "#f5f6fa",
  white: "#ffffff",
  surface2: "#eef0f6",
  surface3: "#e2e6ef",
  border: "#e1e4ed",
  borderStrong: "#bfc5d5",
  muted: "#565b74",
  stone: "#858ba3",
  accent: "#cf1f47",
  accentSoft: "#fbe6eb",
  accentDark: "#ff5c7c", // the pin on ink
  success: "#0b7a4b",
  onInk: "#f0f1f8",
  onInkMuted: "#a9aec8",
};

/** FiraGO 400 and 500, never heavier (BRAND.md). */
export const FONT = `"FiraGO", system-ui, sans-serif`;
export const SHADOW = "0 4px 8px rgb(21 23 43 / 0.04), 0 28px 56px -18px rgb(21 23 43 / 0.28)";
export const SHADOW_SM = "0 1px 2px rgb(21 23 43 / 0.05), 0 2px 8px -2px rgb(21 23 43 / 0.08)";

export const FPS = 30;
export const HOOK = 105;
export const POINT = 120;
export const CTA = 110;

export const durationFor = (points: number) => HOOK + points * POINT + CTA;
