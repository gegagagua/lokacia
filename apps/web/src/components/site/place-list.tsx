import { getTranslations } from 'next-intl/server';
import type { PlaceCategory } from '@lokacia/contracts/core';
import { Breadcrumbs, JsonLd } from '@/components/portal/seo';
import Link from '@/i18n/link';
import { getAppLocale } from '@/i18n/server';
import { ClientMessages } from '@/i18n/messages-provider';
import { Nearby } from './nearby';
import { categoryPath, OWNER_PAGES, SCHEMA_TYPE } from '@/lib/categories';
import { absUrl } from '@/lib/site';
import { listPlaces } from '@/lib/places';
import { ListedNote, PlaceCard } from './place-cards';
import { ev } from '@/lib/track';
import { money, photoSize, photoSrcSet } from '@/lib/when';

const FILTERS = ['salon', 'barber', 'internet_cafe', 'sport', 'rental', 'studio'] as const;

export async function PlaceList({ category }: { category?: PlaceCategory }) {
  const [t, locale, places] = await Promise.all([getTranslations('site'), getAppLocale(), listPlaces(category)]);
  const title = category ? (t.has(`places.seoName.${category}`) ? t(`places.seoName.${category}`) : t(`categoriesPlural.${category}`)) : t('places.title');
  const chip = 'choice inline-flex min-h-11 items-center px-4 text-[15px] aria-[current]:border-primary aria-[current]:bg-primary aria-[current]:text-primary-contrast';
  const ownerPage = OWNER_PAGES.find((x) => x === category);
  // places with a page keep their photo cards; directory entries follow as compact cards
  const own = places.filter((x) => x.slug !== null);
  const listed = places.filter((x) => x.slug === null);
  return (
    <div className="container-page pb-20 pt-6">
      <Breadcrumbs items={[{ name: t('nav.home'), href: '/' }, { name: t('nav.places'), href: '/places' }, ...(category ? [{ name: title, href: `/places/${categoryPath(category)}` }] : [])]} />
      <h1 className="mt-8 text-[34px] leading-[1.15] tracking-tight md:text-[48px]">{title}</h1>
      <p className="mt-3 max-w-[60ch] text-[18px] text-muted">{category ? t('places.categoryLead', { category: title }) : t('places.lead')}</p>
      <nav aria-label={t('nav.places')} className="mt-6 flex flex-wrap gap-2">
        <Link href="/places" prefetch={false} aria-current={category ? undefined : 'page'} className={chip}>
          {t('places.all')}
        </Link>
        {FILTERS.map((c) => (
          <Link key={c} href={`/places/${categoryPath(c)}`} prefetch={false} aria-current={c === category ? 'page' : undefined} className={chip}>
            {t(`categoriesPlural.${c}`)}
          </Link>
        ))}
      </nav>
      {places.length > 0 && (
        <div className="mt-6">
          <ClientMessages only={['site.nearby', 'site.categories', 'site.places']}>
            <Nearby key={category} category={category} />
          </ClientMessages>
        </div>
      )}
      {places.length === 0 ? (
        <div className="mt-10 rounded-card border border-border bg-surface p-8">
          <h2 className="text-[22px]">{t('places.empty')}</h2>
          <p className="mt-2 max-w-[55ch] text-muted">{t('places.emptyText')}</p>
          <Link href={ownerPage ? `/for/${categoryPath(ownerPage)}` : '/panel/new'} prefetch={false} className="btn btn-primary mt-5" {...ev('cta_create', { where: 'places_empty' })}>
            {t('nav.create')}
          </Link>
        </div>
      ) : (
        <>
          {own.length > 0 && (
            <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {own.map((p, i) => (
                <li key={p.id} className="relative">
                  {p.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
                    <img src={photoSize(p.photo, 'md')} srcSet={photoSrcSet(p.photo)} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" alt="" width={480} height={320} loading={i < 2 ? 'eager' : 'lazy'} className="aspect-[3/2] w-full rounded-photo object-cover" />
                  ) : (
                    <div aria-hidden className="grid aspect-[3/2] w-full place-items-center rounded-photo bg-surface-3 px-6 text-center text-[22px] font-bold text-muted">
                      {p.name}
                    </div>
                  )}
                  <h2 className="mt-3 text-[19px]">
                    <Link href={`/${p.slug}`} prefetch={false} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4" {...ev('place_open', { place: p.name, category: p.category })}>
                      {p.name}
                    </Link>
                  </h2>
                  <p className="text-[15px] text-muted">{p.address}</p>
                  <p className="mt-1 text-[15px]">
                    {t(`categories.${p.category}`)}
                    {p.fromMinor !== null && <span className="font-bold">, {t('places.from', { price: money(p.fromMinor, locale) })}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {listed.length > 0 && (
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
              {listed.map((x) => (
                <PlaceCard key={x.id} place={x} heading="h2" />
              ))}
            </ul>
          )}
        </>
      )}
      {listed.length > 0 && <ListedNote className="mt-6" />}
      {places.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: title,
            numberOfItems: places.length,
            itemListElement: places.map((x, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              item: {
                '@type': SCHEMA_TYPE[x.category],
                name: x.name,
                telephone: x.phone,
                address: { '@type': 'PostalAddress', streetAddress: x.address, addressCountry: 'GE' },
                geo: x.lat !== null && x.lng !== null ? { '@type': 'GeoCoordinates', latitude: x.lat, longitude: x.lng } : undefined,
                // a place with a page here is linked to it; a directory entry to its card on Google Maps
                url: x.slug === null ? undefined : absUrl(`/${x.slug}`),
                hasMap: x.slug === null ? x.mapUrl : undefined,
              },
            })),
          }}
        />
      )}
    </div>
  );
}
