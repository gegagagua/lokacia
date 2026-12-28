import { ArrowRight, ArrowUpRight, Gamepad2, MapPin, Phone, Scissors } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { PlaceCardDto, PlaceCategory } from '@lokacia/contracts/core';
import Link from '@/i18n/link';
import { getAppLocale } from '@/i18n/server';
import { phoneLabel, placeUrl } from '@/lib/place-link';
import { listPlaces } from '@/lib/places';
import { ev } from '@/lib/track';
import { money, photoSize } from '@/lib/when';

const ICON: Partial<Record<PlaceCategory, typeof MapPin>> = {
  salon: Scissors,
  barber: Scissors,
  internet_cafe: Gamepad2,
};
/** Salons and game rooms get their own tile colour, so the two kinds are told apart at a glance. */
const TILE: Partial<Record<PlaceCategory, string>> = {
  internet_cafe: 'bg-primary-soft text-primary-soft-text',
};

/**
 * One place as a compact card; the whole card is one link.
 * A place with a page here opens it. A directory entry has none, so it opens the place's card on Google Maps in a new tab;
 * its number stays a separate link for calling straight away.
 */
export async function PlaceCard({
  place: p,
  heading: H = 'h3',
}: {
  place: PlaceCardDto;
  heading?: 'h2' | 'h3';
}) {
  const [t, locale] = await Promise.all([getTranslations('site'), getAppLocale()]);
  const Icon = ICON[p.category] ?? MapPin;
  const listed = p.slug === null;
  const name = 'after:absolute after:inset-0 after:rounded-card';
  // what Analytics learns about a click: which place and which kind, never who clicked
  const where = { place: p.name, category: p.category };
  return (
    <li className="group relative flex gap-4 rounded-card border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong hover:bg-surface-2 has-[a:focus-visible]:border-border-strong">
      {p.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
        <img
          src={photoSize(p.photo, 'sm')}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          className="size-12 shrink-0 rounded-[14px] object-cover"
        />
      ) : (
        <span
          aria-hidden
          className={`grid size-12 shrink-0 place-items-center rounded-[14px] ${TILE[p.category] ?? 'bg-accent-soft text-accent'}`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-[13px] leading-tight text-muted">
          {t(`categories.${p.category}`)}
          {p.fromMinor !== null && (
            <span className="font-bold text-text">
              , {t('places.from', { price: money(p.fromMinor, locale) })}
            </span>
          )}
        </p>
        <H className="mt-1 text-[18px] leading-snug">
          {listed ? (
            <a href={placeUrl(p)} target="_blank" rel="noopener noreferrer" className={name} {...ev('place_map', where)}>
              {p.name}
              <span className="sr-only">, {t('places.onMapNewTab')}</span>
            </a>
          ) : (
            <Link href={`/${p.slug}`} prefetch={false} className={name} {...ev('place_open', where)}>
              {p.name}
            </Link>
          )}
        </H>
        <p className="mt-0.5 line-clamp-2 text-balance text-[14.5px] leading-snug text-muted">{p.address}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <a
            href={`tel:${p.phone}`}
            {...ev('place_call', where)}
            aria-label={`${t('places.call')}: ${p.name}, ${phoneLabel(p.phone)}`}
            className="relative z-10 -my-1 inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-[15px] font-medium tabular hover:text-link hover:underline hover:underline-offset-4"
          >
            <Phone size={15} aria-hidden className="text-muted" />
            {phoneLabel(p.phone)}
          </a>
          <span
            aria-hidden
            className={`inline-flex shrink-0 items-center gap-1 text-[13.5px] ${listed ? 'text-muted group-hover:text-link' : 'font-bold text-link'}`}
          >
            {listed ? t('places.onMap') : t('places.book')}
            {listed ? (
              <ArrowUpRight
                size={15}
                className="transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            ) : (
              <ArrowRight
                size={15}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            )}
          </span>
        </div>
      </div>
    </li>
  );
}

/** Home page: the places themselves, each one tap away from its page, its map card or a call. */
export async function PlaceCards({ limit = 12 }: { limit?: number }) {
  const [t, all] = await Promise.all([getTranslations('site'), listPlaces()]);
  const places = all.slice(0, limit);
  return (
    <section className="container-page py-14 md:py-24">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 className="max-w-[24ch] text-[28px] leading-[1.2] md:text-[40px]">{t('places.homeTitle')}</h2>
        {all.length > limit && (
          <Link
            href="/places"
            prefetch={false}
            className="link inline-flex min-h-11 items-center gap-1.5 text-[16px]"
            {...ev('see_all_places')}
          >
            {t('places.seeAll')}
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      {places.length === 0 ? (
        <div className="mt-8 rounded-card border border-border bg-surface p-6 md:p-8">
          <h3 className="text-[21px]">{t('city.emptyTitle')}</h3>
          <p className="mt-2 max-w-[55ch] text-muted">{t('city.emptyText')}</p>
          <Link href="/panel/new" prefetch={false} className="btn btn-primary mt-5" {...ev('cta_create', { where: 'list_empty' })}>
            {t('city.add')}
          </Link>
        </div>
      ) : (
        <>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {places.map((p) => (
              <PlaceCard key={p.id} place={p} />
            ))}
          </ul>
          {all.some((p) => p.slug === null) && <ListedNote className="mt-6" />}
        </>
      )}
    </section>
  );
}

/** Shown wherever directory entries are: where the details come from and how the business takes its entry over. */
export async function ListedNote({ className = '' }: { className?: string }) {
  const t = await getTranslations('site.places');
  return (
    <p className={`max-w-[70ch] text-[15px] text-muted ${className}`}>
      {t('listedNote')}{' '}
      <Link href="/panel/new" prefetch={false} className="link" {...ev('cta_create', { where: 'listed_note' })}>
        {t('listedClaim')}
      </Link>
    </p>
  );
}
