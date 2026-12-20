/**
 * Framework-free SVG strings for the lokacia.ge mark (docs/BRAND.md: an enamelled address plate with a corner, the plan
 * of a place and the letter L, and one persimmon dot, the visitor). Used for favicons, manifest icons, OG images, emails, PDFs.
 * Regenerate PNG favicons with `pnpm --filter @lokacia/ui brand:assets -- <app public/app dir>`.
 */
export const BRAND_COLORS = { plaster: '#F3F6FC', basalt: '#0D1B33', mtatsminda: '#123F9C', sulfur: '#FF7A45' } as const;

/** Plate drawing in a 32×32 box. */
export const plateG = (plate: string = BRAND_COLORS.mtatsminda, line = '#FFFFFF', dot: string = BRAND_COLORS.sulfur) =>
  `<rect x="1" y="4" width="30" height="24" rx="5" fill="${plate}"/><rect x="3.1" y="6.1" width="25.8" height="19.8" rx="3.2" stroke="${line}" stroke-width="1.3"/><path d="M10.5 10.2V21H18" stroke="${line}" stroke-width="3.2"/><circle cx="21.6" cy="12.6" r="2.7" fill="${dot}"/>`;

export type MarkSvgOptions = {
  /** full-bleed tile behind the drawing; `null` = transparent */
  background?: string | null;
  plate?: string;
  line?: string;
  dot?: string;
  /** inner padding in viewBox units (maskable icons need a safe zone of at least 10%) */
  padding?: number;
};

export function markSvg({ background = null, plate, line, dot, padding = 0 }: MarkSvgOptions = {}): string {
  const s = (32 - padding * 2) / 32;
  const bg = background ? `<rect width="32" height="32" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">${bg}<g transform="translate(${padding} ${padding}) scale(${s})">${plateG(plate, line, dot)}</g></svg>`;
}

export const MARK_SVG_LIGHT = markSvg();
/** Dark surfaces: brighter plate so the edge stays visible. */
export const MARK_SVG_DARK = markSvg({ plate: '#2A62D4' });
export const MARK_SVG_TRANSPARENT = MARK_SVG_LIGHT;
/** Full-bleed icons: the tile itself is the plate. */
export const MARK_SVG_MASKABLE = markSvg({ background: BRAND_COLORS.mtatsminda, padding: 5 });
export const MARK_SVG_APPLE = markSvg({ background: BRAND_COLORS.mtatsminda, padding: 2 });

/** Horizontal lockup for emails/PDFs. Text uses system fonts; outline it for print. */
export function lockupSvg({ dark = false }: { dark?: boolean } = {}): string {
  const text = dark ? '#EBF0FB' : BRAND_COLORS.basalt;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40" fill="none"><g transform="translate(4 4)">${plateG(dark ? '#2A62D4' : undefined)}</g><text x="46" y="28" font-family="'Noto Sans Georgian', system-ui, sans-serif" font-size="23" font-weight="700" fill="${text}">lokacia</text></svg>`;
}
