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
import { withBase } from '@/lib/base-path';
import { currentPosition, distanceM, distanceParts, PositionError, type LatLng } from '@/lib/geo';
import { money, photoSize } from '@/lib/when';
import { LocateIcon } from './pin-icon';

const CityMap = dynamic(() => import('@lokacia/ui/map').then((m) => m.CityMap), { ssr: false });
const TABS = ['salon', 'barber', 'internet_cafe'] as const satisfies readonly PlaceCategory[];
const STEP = 12;
/** Flags are page elements, so their number on the map has a ceiling. */
const MAP_PINS = 300;
type Pin = PlacePinDto & { m?: number };
const citySet = (name: string) => [720, 1080].map((w) => `${withBase(`/city/${name}-${w}.webp`)} ${w}w`).concat(`${withBase(`/city/${name}.webp`)} 1440w`).join(', ');
const CITY = { light: citySet('light'), dark: citySet('dark') };
// a phone is told the picture is narrower than it is: it sits behind the page, and 720 px is plenty for it
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const CITY_SIZES = '(min-width: 1024px) 70vw, 55vw';

/** First screen: the 3D city and, on top of it, the list of places. The list is in the HTML, so it is there before the map. */
export function CityHero({ initial }: { initial: PlacePinDto[] }) {
  const t = useTranslations('site.city');
  const n = useTranslations('site.nearby');
  const c = useTranslations('site.categories');
  const p = useTranslations('site.places');
  const locale = toAppLocale(useLocale());
  const router = useRouter();
  const lp = useLocalizedPath();
  const [pins, setPins] = React.useState<Pin[]>(initial);
  const [me, setMe] = React.useState<LatLng | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<'denied' | 'unavailable' | 'network' | null>(null);
  const [cat, setCat] = React.useState<PlaceCategory | null>(null);
  const [shown, setShown] = React.useState(STEP);
  const [active, setActive] = React.useState<string | null>(null);
  const [live, setLive] = React.useState(false);
  const [mapOn, setMapOn] = React.useState(false);

  // The map library is large. On a wide screen it starts once the page itself is ready; on a phone only when the visitor
  // asks for it (the button on the picture, or "near me"), so scrolling the page never loads or runs it.
  React.useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const on = () => setMapOn(true);
    const start = () => (timer = setTimeout(on, 200));
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    const touch = ['pointerdown', 'keydown'] as const;
    touch.forEach((x) => window.addEventListener(x, on, { once: true, passive: true }));
    return () => {
      clearTimeout(timer);
      window.removeEventListener('load', start);
      touch.forEach((x) => window.removeEventListener(x, on));
    };
  }, []);

  const find = async () => {
    setBusy(true);
    setError(null);
    try {
      const [pos, all] = await Promise.all([currentPosition(), apiFetch<PlacePinDto[]>('/places/pins')]);
      setPins(all.map((x) => ({ ...x, m: distanceM(pos, x) })).sort((a, b) => a.m - b.m));
      setMe(pos);
      setActive(null);
      setMapOn(true);
    } catch (e) {
      setError(e instanceof PositionError ? e.reason : 'network');
    }
    setBusy(false);
  };

  const list = React.useMemo(() => pins.filter((x) => !cat || x.category === cat).slice(0, shown), [pins, cat, shown]);
  const total = pins.filter((x) => !cat || x.category === cat).length;
  // the list grows in steps; the map shows every place of the chosen kind at once
  const points = React.useMemo(
    () => pins.filter((x) => !cat || x.category === cat).slice(0, MAP_PINS).map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, label: x.fromMinor === null ? x.name : money(x.fromMinor, locale), title: x.name })),
    [pins, cat, locale],
  );
  const mainId = React.useMemo(() => pins.find((x) => x.main)?.id ?? null, [pins]);
  // a place with a page opens it; a directory entry has none, so its pin opens the place's card on Google Maps
  const open = (id: string) => {
    const x = pins.find((y) => y.id === id);
    if (!x) return;
    track('map_pin', { place: x.name, category: x.category });
    if (x.slug === null) window.open(placeUrl(x), '_blank', 'noopener');
    else router.push(lp(`/${x.slug}`));
  };
  const hints = { windows: t('zoomWindows'), mac: t('zoomMac'), mobile: t('zoomMobile') };

  return (
    <section className="relative isolate overflow-hidden bg-surface-3 lg:h-[calc(100svh-64px)] lg:max-h-[900px] lg:min-h-[620px]">
      <div className={`city-map relative lg:absolute lg:inset-0 lg:left-[min(30vw,420px)] lg:block lg:h-auto ${mapOn ? 'h-[44svh] min-h-[280px]' : 'hidden'}`}>
        <picture>
          {/* a phone opens with the list alone; the map comes when the visitor asks for it, so no picture is downloaded there */}
          <source media="(max-width: 1023px)" srcSet={BLANK} />
          <source media="(prefers-color-scheme: dark)" srcSet={CITY.dark} sizes={CITY_SIZES} />
          {/* eslint-disable-next-line @next/next/no-img-element -- a fixed picture, already the right sizes */}
          <img src={withBase('/city/light.webp')} srcSet={CITY.light} sizes={CITY_SIZES} alt="" width={1440} height={960} fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        {mapOn && (
          <CityMap points={points} me={me} activeId={active} mainId={mainId} onPointClick={open} onReady={() => setLive(true)} ariaLabel={me ? n('map') : t('map')} hints={hints} className={`absolute inset-0 transition-opacity duration-700 ${live ? 'opacity-100' : 'opacity-0'}`} />
        )}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[62vw] bg-[linear-gradient(90deg,var(--bg)_0,var(--bg)_44%,transparent)] lg:block" />

      <div className={`container-page pointer-events-none relative z-10 max-lg:px-0 lg:mt-0 lg:flex lg:h-full lg:items-center lg:py-8 ${mapOn ? '-mt-7' : ''}`}>
        <div className="pointer-events-auto flex min-h-0 flex-col rounded-t-[28px] bg-surface px-5 pb-8 pt-7 lg:max-h-full lg:w-[460px] lg:rounded-[28px] lg:p-8 lg:shadow-lg">
          <h1 className="text-[32px] leading-[1.14] tracking-tight sm:text-[38px] lg:text-[42px]">{t('title')}</h1>
          <p className="mt-3 text-[16px] text-muted">{t('lead')}</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={find} disabled={busy} aria-busy={busy} className="btn btn-accent min-w-0 flex-1" {...ev('near_me', { where: 'hero' })}>
              <LocateIcon />
              {busy ? n('locating') : me ? n('again') : n('button')}
            </button>
            {!mapOn && (
              <button type="button" onClick={() => setMapOn(true)} className="btn btn-quiet px-4 lg:hidden">
                {t('openMap')}
              </button>
            )}
          </div>
          <p role="alert" className={error ? 'mt-3 text-[15px]' : ''}>
            {error && n(error)}
          </p>
          {pins.length > 0 ? (
            <>
              <div role="group" aria-label={t('filter')} className="-mx-5 mt-5 flex gap-1 overflow-x-auto border-b border-border px-5 [scrollbar-width:none] lg:-mx-8 lg:px-8">
                {[null, ...TABS.filter((x) => pins.some((y) => y.category === x))].map((x) => (
                  <button
                    key={x ?? 'all'}
                    type="button"
                    aria-pressed={cat === x}
                    onClick={() => {
                      setCat(x);
                      setActive(null);
                    }}
                    className="-mb-px min-h-11 shrink-0 cursor-pointer whitespace-nowrap border-b-2 border-transparent px-2.5 text-[15px] text-muted hover:text-text aria-pressed:border-accent aria-pressed:text-text"
                  >
                    {x ? t(`tabs.${x}`) : p('all')}
                  </button>
                ))}
              </div>
              <div className="min-h-0 lg:-mx-8 lg:overflow-y-auto lg:px-8" tabIndex={-1}>
                <ol aria-label={me ? n('found') : p('title')} className="divide-y divide-border">
                  {list.map((x) => {
                    const d = x.m === undefined ? null : distanceParts(x.m, locale);
                    return (
                      <li key={x.id} onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(x.id)} onFocus={() => setActive(x.id)} className="group relative flex items-center gap-4 py-4">
                        {x.photo && (
                          // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
                          <img src={photoSize(x.photo, 'sm')} alt="" width={60} height={60} loading="lazy" className="size-[60px] shrink-0 rounded-[12px] object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <h2 className="text-[17px] leading-snug">
                            {x.slug === null ? (
                              <a href={placeUrl(x)} target="_blank" rel="noopener noreferrer" {...ev('place_map', { place: x.name, category: x.category })} aria-label={`${x.name}, ${p('onMapNewTab')}`} className="after:absolute after:inset-0 group-hover:text-link">
                                {x.name}
                              </a>
                            ) : (
                              <Link href={`/${x.slug}`} prefetch={false} {...ev('place_open', { place: x.name, category: x.category })} className="after:absolute after:inset-0 group-hover:text-link">
                                {x.name}
                              </Link>
                            )}
                          </h2>
                          <p className="truncate text-[14.5px] text-muted">
                            {c(x.category)}, {x.address}
                          </p>
                        </div>
                        <p className="shrink-0 text-right text-[15px] tabular">
                          {x.fromMinor !== null && <span className="block font-bold">{p('from', { price: money(x.fromMinor, locale) })}</span>}
                          {x.slug === null && (
                            <a href={`tel:${x.phone}`} {...ev('place_call', { place: x.name, category: x.category })} aria-label={`${p('call')}: ${x.name}, ${x.phone}`} className="link relative z-10 block">
                              {p('call')}
                            </a>
                          )}
                          {d && <span className="block text-muted">{n(d[0], { n: d[1] })}</span>}
                        </p>
                      </li>
                    );
                  })}
                </ol>
                {total > shown && (
                  <button type="button" className="btn btn-quiet mt-3 w-full" onClick={() => setShown((s) => s + STEP)}>
                    {n('more')}
                  </button>
                )}
              </div>
              <p className="mt-4 border-t border-border pt-4 text-[15px] text-muted">
                {t('owner')}{' '}
                <Link href="/panel/new" prefetch={false} className="link" {...ev('cta_create', { where: 'hero_list' })}>
                  {t('add')}
                </Link>
              </p>
            </>
          ) : (
            <div className="mt-6 border-t border-border pt-6">
              <h2 className="text-[19px]">{me ? n('empty') : t('emptyTitle')}</h2>
              <p className="mt-1 text-muted">{t('emptyText')}</p>
              <Link href="/panel/new" prefetch={false} className="btn btn-primary mt-4 w-full" {...ev('cta_create', { where: 'hero_empty' })}>
                {t('add')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
