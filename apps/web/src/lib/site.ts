export const SITE_URL = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3100';
export const SITE_NAME = 'lokacia.ge';
export const CITY_NAMES_KA: Record<string, string> = { tbilisi: 'თბილისი', batumi: 'ბათუმი', kutaisi: 'ქუთაისი', rustavi: 'რუსთავი' };
export const absUrl = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`);

/** City names per locale (Phase 22). */
export const CITY_NAMES: Record<'ka' | 'en' | 'ru', Record<string, string>> = {
  ka: CITY_NAMES_KA,
  en: { tbilisi: 'Tbilisi', batumi: 'Batumi', kutaisi: 'Kutaisi', rustavi: 'Rustavi' },
  ru: { tbilisi: 'Тбилиси', batumi: 'Батуми', kutaisi: 'Кутаиси', rustavi: 'Рустави' },
};
export const cityName = (slug: string, locale: 'ka' | 'en' | 'ru' | string = 'ka') => (CITY_NAMES[locale as 'ka'] ?? CITY_NAMES_KA)[slug] ?? CITY_NAMES_KA[slug] ?? slug;

/** The site's own pages on social networks (footer links and `sameAs` in the structured data). An empty address is left out. */
export const SOCIAL: { name: string; key: string; url: string }[] = [
  { name: 'Facebook', key: 'facebook', url: 'https://www.facebook.com/profile.php?id=61598065393859' },
  { name: 'Instagram', key: 'instagram', url: '' },
].filter((s) => s.url);

/** The launch video: the same film that is posted on the social pages (video/scripts/episodes/lokacia-05-siakhle.json). */
export const NEWS_VIDEO = { src: '/video/lokacia-siakhle.mp4', poster: '/video/lokacia-siakhle.webp', width: 1280, height: 720, seconds: 19, date: '2027-01-01', facebook: 'https://www.facebook.com/reel/1789078189491906' };
