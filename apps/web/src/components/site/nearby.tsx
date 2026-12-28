'use client';
import * as React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { PlaceCategory, PlacePinDto } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import Link, { useLocalizedPath } from '@/i18n/link';
import { placeUrl } from '@/lib/place-link';
import { ev, track } from '@/lib/track';
import { apiFetch } from '@/lib/api-client';
import { LocateIcon } from './pin-icon';
import { currentPosition, distanceM, distanceParts, PositionError, type LatLng } from '@/lib/geo';
import { money, photoSize } from '@/lib/when';

const MapView = dynamic(() => import('@lokacia/ui/map').then((m) => m.MapView), { ssr: false, loading: () => <div className="h-full bg-surface-3" /> });
const STEP = 8;

type State = { at: 'idle' } | { at: 'busy' } | { at: 'error'; reason: 'denied' | 'unavailable' | 'network' } | { at: 'ready'; me: LatLng; pins: (PlacePinDto & { m: number })[] };

/** Asks for the visitor's position on a tap, then lists our places from the nearest. The position stays in the browser. */
export function Nearby({ category }: { category?: PlaceCategory }) {
  const t = useTranslations('site.nearby');
  const [state, setState] = React.useState<State>({ at: 'idle' });
  const find = async () => {
    setState({ at: 'busy' });
    try {
      const [me, pins] = await Promise.all([currentPosition(), apiFetch<PlacePinDto[]>('/places/pins')]);
      const near = pins.filter((p) => !category || p.category === category).map((p) => ({ ...p, m: distanceM(me, p) }));
      setState({ at: 'ready', me, pins: near.sort((a, b) => a.m - b.m) });
    } catch (e) {
      setState({ at: 'error', reason: e instanceof PositionError ? e.reason : 'network' });
    }
  };
  if (state.at === 'ready') return <Results me={state.me} pins={state.pins} onAgain={find} />;
  return (
    <div>
      <button type="button" onClick={find} disabled={state.at === 'busy'} aria-busy={state.at === 'busy'} className="btn btn-quiet" {...ev('near_me', { where: 'places' })}>
        <LocateIcon />
        {state.at === 'busy' ? t('locating') : t('button')}
      </button>
      <p role="alert" className={state.at === 'error' ? 'mt-4 max-w-[50ch] font-bold' : ''}>
        {state.at === 'error' && t(state.reason)}
      </p>
    </div>
  );
}

function Results({ me, pins, onAgain }: { me: LatLng; pins: (PlacePinDto & { m: number })[]; onAgain: () => void }) {
  const t = useTranslations('site.nearby');
  const c = useTranslations('site.categories');
  const p = useTranslations('site.places');
  const locale = toAppLocale(useLocale());
  const router = useRouter();
  const lp = useLocalizedPath();
  const [shown, setShown] = React.useState(STEP);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const list = React.useMemo(() => pins.slice(0, shown), [pins, shown]);
  const points = React.useMemo(() => list.map((x, i) => ({ id: x.id, lat: x.lat, lng: x.lng, label: String(i + 1), title: x.name })), [list]);
  // a place with a page opens it; a directory entry has none, so its pin opens the place's card on Google Maps
  const open = (id: string) => {
    const x = list.find((y) => y.id === id);
    if (!x) return;
    track('map_pin', { place: x.name, category: x.category });
    if (x.slug === null) window.open(placeUrl(x), '_blank', 'noopener');
    else router.push(lp(`/${x.slug}`));
  };
  // zoom to what is really near; the rest is found by moving the map
  const close = Math.max(1, list.filter((x) => x.m <= Math.max(5000, (list[0]?.m ?? 0) * 3)).length);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 ref={heading} tabIndex={-1} className="text-[26px] leading-[1.2] outline-none md:text-[34px]">
          {pins.length ? t('found') : t('empty')}
        </h2>
        <button type="button" onClick={onAgain} className="btn btn-quiet min-h-11 px-4 text-[15px]">
          <LocateIcon />
          {t('again')}
        </button>
      </div>
      {pins.length === 0 ? (
        <p className="mt-3 max-w-[55ch] text-muted">{t('emptyText')}</p>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
          <MapView center={[me.lng, me.lat]} zoom={13} me={me} points={points} fitToPoints={close} onPointClick={open} ariaLabel={t('map')} className="h-[300px] w-full overflow-hidden rounded-photo lg:order-2 lg:h-[520px]" />
          <div>
            <ol aria-label={t('found')} className="divide-y divide-border border-y border-border">
              {list.map((x, i) => {
                const [unit, n] = distanceParts(x.m, locale);
                return (
                  <li key={x.id} className="relative flex items-center gap-4 py-3.5">
                    <span aria-hidden className="house-number shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[18px] leading-snug">
                        {x.slug === null ? (
                          <a href={placeUrl(x)} target="_blank" rel="noopener noreferrer" {...ev('place_map', { place: x.name, category: x.category })} aria-label={`${x.name}, ${p('onMapNewTab')}`} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4">
                            {x.name}
                          </a>
                        ) : (
                          <Link href={`/${x.slug}`} prefetch={false} {...ev('place_open', { place: x.name, category: x.category })} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4">
                            {x.name}
                          </Link>
                        )}
                      </h3>
                      <p className="text-[15px] text-muted">
                        {c(x.category)}, {x.address}
                      </p>
                      <p className="text-[15px]">
                        <strong className="tabular">{t(unit, { n })}</strong>
                        {x.fromMinor !== null && <span className="text-muted">, {p('from', { price: money(x.fromMinor, locale) })}</span>}
                        {x.slug === null && (
                          <>
                            {', '}
                            <a href={`tel:${x.phone}`} {...ev('place_call', { place: x.name, category: x.category })} aria-label={`${p('call')}: ${x.name}, ${x.phone}`} className="link relative z-10 tabular">
                              {x.phone}
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                    {x.photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
                      <img src={photoSize(x.photo, 'sm')} alt="" width={72} height={72} loading="lazy" className="size-[72px] shrink-0 rounded-button object-cover" />
                    )}
                  </li>
                );
              })}
            </ol>
            {pins.length > shown && (
              <button type="button" className="btn btn-quiet mt-5" onClick={() => setShown((s) => s + STEP)}>
                {t('more')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
