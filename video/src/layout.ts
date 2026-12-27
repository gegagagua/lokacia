import { useVideoConfig } from "remotion";

export type Format = "vertical" | "square" | "horizontal";

/**
 * One script, three canvases. Vertical keeps clear of the app buttons on TikTok, Reels and Shorts
 * (top 200 px, bottom 380 px). Visuals are drawn in a 640×640 box and scaled by `visual`.
 */
export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const format: Format = height > width ? "vertical" : height === width ? "square" : "horizontal";
  return {
    format,
    ...{
      vertical: { pad: 72, top: 230, logoTop: 116, logo: 54, hook: 104, hookSub: 46, title: 84, visual: 1.3, captionBottom: 390, captionSize: 44, captionRoom: 580, cta: 88 },
      square: { pad: 56, top: 132, logoTop: 48, logo: 44, hook: 84, hookSub: 38, title: 62, visual: 0.93, captionBottom: 40, captionSize: 38, captionRoom: 176, cta: 72 },
      horizontal: { pad: 110, top: 110, logoTop: 60, logo: 48, hook: 100, hookSub: 42, title: 74, visual: 1.08, captionBottom: 52, captionSize: 40, captionRoom: 200, cta: 78 },
    }[format],
  };
};
