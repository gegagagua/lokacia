import type { AppLocale } from '@lokacia/contracts/format';

export type LatLng = { lat: number; lng: number };
const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line distance in metres. */
export function distanceM(a: LatLng, b: LatLng) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** [unit, text] for the `site.nearby.m` / `site.nearby.km` messages. */
export function distanceParts(m: number, locale: AppLocale): ['m' | 'km', string] {
  if (m < 995) return ['m', String(Math.max(10, Math.round(m / 10) * 10))];
  const km = m / 1000;
  return ['km', (km < 10 ? km.toFixed(1).replace(/\.0$/, '') : String(Math.round(km))).replace('.', locale === 'en' ? '.' : ',')];
}

export class PositionError extends Error {
  constructor(readonly reason: 'denied' | 'unavailable') {
    super(reason);
  }
}
export const currentPosition = () =>
  new Promise<LatLng>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new PositionError('unavailable'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new PositionError(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable')),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
