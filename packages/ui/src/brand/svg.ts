/**
 * Framework-free SVG strings for the lokacia.ge mark (docs/BRAND.md: a map pin standing upright as a leaf:
 * the square corner is the place, the round opening is the visitor). Used for favicons, manifest icons, OG images, emails, PDFs.
 * Regenerate PNG favicons with `pnpm --filter @lokacia/ui brand:assets -- <app public/app dir>`.
 */
export const BRAND_COLORS = { plaster: '#F5F6FA', basalt: '#15172B', mtatsminda: '#15172B', sulfur: '#CF1F47' } as const;

/** The pin in a 32×32 box. */
export const pinG = (pin: string = BRAND_COLORS.sulfur, hole = '#FFFFFF') => `<path d="M3 29V16A13 13 0 1 1 16 29Z" fill="${pin}"/><circle cx="16" cy="16" r="4.9" fill="${hole}"/>`;

export type MarkSvgOptions = {
  /** full-bleed tile behind the drawing; `null` = transparent */
  background?: string | null;
  pin?: string;
  hole?: string;
  /** inner padding in viewBox units (maskable icons need a safe zone of at least 10%) */
  padding?: number;
};

export function markSvg({ background = null, pin, hole, padding = 0 }: MarkSvgOptions = {}): string {
  const s = (32 - padding * 2) / 32;
  const bg = background ? `<rect width="32" height="32" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">${bg}<g transform="translate(${padding} ${padding}) scale(${s})">${pinG(pin, hole)}</g></svg>`;
}

export const MARK_SVG_LIGHT = markSvg();
/** Dark surfaces: a lighter pomegranate. */
export const MARK_SVG_DARK = markSvg({ pin: '#FF5C7C', hole: '#15172B' });
export const MARK_SVG_TRANSPARENT = MARK_SVG_LIGHT;
/** Full-bleed icons: a white pin on a pomegranate tile. */
export const MARK_SVG_MASKABLE = markSvg({ background: BRAND_COLORS.sulfur, pin: '#FFFFFF', hole: BRAND_COLORS.sulfur, padding: 8 });
export const MARK_SVG_APPLE = markSvg({ background: BRAND_COLORS.sulfur, pin: '#FFFFFF', hole: BRAND_COLORS.sulfur, padding: 6 });

/** Horizontal lockup for emails/PDFs. Text uses system fonts; outline it for print. */
export function lockupSvg({ dark = false }: { dark?: boolean } = {}): string {
  const text = dark ? '#F0F1F8' : BRAND_COLORS.basalt;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40" fill="none"><g transform="translate(4 4)">${dark ? pinG('#FF5C7C', '#15172B') : pinG()}</g><text x="46" y="28" font-family="'Noto Sans Georgian', system-ui, sans-serif" font-size="23" font-weight="500" fill="${text}">lokacia</text></svg>`;
}
