import { addDays, minutesToTime, tbilisiDate, tbilisiInstant, tbilisiTime, timeToMinutes, weekdayIndex } from '@lokacia/contracts/core';
import { formatMoneyFor, MONTHS_EN, MONTHS_KA, MONTHS_RU_GENITIVE, type AppLocale } from '@lokacia/contracts/format';

/**
 * Dates are `YYYY-MM-DD` strings of the Tbilisi calendar, so a visitor abroad sees the same day and hour as the business.
 * Month names come from our own lists: browsers without Georgian locale data would render a different text than the server.
 */
export const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export function dayLabel(date: string, locale: AppLocale, year = false) {
  const d = Number(date.slice(8, 10));
  const m = Number(date.slice(5, 7)) - 1;
  const y = date.slice(0, 4);
  if (locale === 'en') return `${d} ${MONTHS_EN[m]}${year ? ` ${y}` : ''}`;
  if (locale === 'ru') return `${d} ${MONTHS_RU_GENITIVE[m]}${year ? ` ${y}` : ''}`;
  return `${d} ${MONTHS_KA[m]}${year ? `, ${y}` : ''}`;
}

export function monthLabel(date: string, locale: AppLocale) {
  const m = Number(date.slice(5, 7)) - 1;
  return `${{ ka: MONTHS_KA, en: MONTHS_EN, ru: MONTHS_RU }[locale][m]} ${date.slice(0, 4)}`;
}

export const money = (minor: number, locale: AppLocale) => formatMoneyFor(minor, locale);
export const firstOfMonth = (date: string) => `${date.slice(0, 8)}01`;
export const addMonths = (date: string, n: number) => {
  const d = new Date(`${firstOfMonth(date)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};
/** Six weeks starting on the Monday before the 1st. */
export const monthGrid = (month: string) => {
  const start = addDays(firstOfMonth(month), -weekdayIndex(firstOfMonth(month)));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};
export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const stayStart = (date: string, checkInMin: number) => tbilisiInstant(date, checkInMin).toISOString();
export { addDays, minutesToTime, tbilisiDate, tbilisiTime, timeToMinutes, weekdayIndex };

/** "1.5" / "2" hours or minutes below one hour, as [key, value] for the `booking.hour` / `booking.min` messages. */
export const durationParts = (min: number, locale: AppLocale): ['hour' | 'min', string] =>
  min < 60 || (min % 60 !== 0 && min % 30 !== 0) ? ['min', String(min)] : ['hour', String(min / 60).replace('.', locale === 'en' ? '.' : ',')];

/** Photo sizes produced by the media pipeline next to `full.webp`. */
export const photoSize = (url: string, size: 'sm' | 'md' | 'lg') => (url.endsWith('/full.webp') ? url.replace(/full\.webp$/, `${size}.webp`) : url);
export const photoSrcSet = (url: string) => (url.endsWith('/full.webp') ? `${photoSize(url, 'sm')} 480w, ${photoSize(url, 'md')} 960w, ${photoSize(url, 'lg')} 1600w` : undefined);
