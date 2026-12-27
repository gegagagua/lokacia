import { getTranslations } from 'next-intl/server';
import type { PlaceCategory } from '@lokacia/contracts/core';
import { Breadcrumbs } from '@/components/portal/seo';
import Link from '@/i18n/link';
import { getAppLocale } from '@/i18n/server';
import { ClientMessages } from '@/i18n/messages-provider';
import { Nearby } from './nearby';
import { categoryPath, OWNER_PAGES } from '@/lib/categories';
import { listPlaces } from '@/lib/places';
import { routeUrl } from '@/lib/route';
import { ListedNote } from './place-cards';
import { money, photoSize, photoSrcSet } from '@/lib/when';

const FILTERS = ['salon', 'barber', 'internet_cafe', 'cottage', 'sport', 'rental', 'studio'] as const;

export async function PlaceList({ category }: { category?: PlaceCategory }) {
  const [t, locale, places] = await Promise.all([getTranslations('site'), getAppLocale(), listPlaces(category)]);
  const title = category ? t(`categoriesPlural.${category}`) : t('places.title');
  const chip = 'choice inline-flex min-h-11 items-center px-4 text-[15px] aria-[current]:border-primary aria-[current]:bg-primary aria-[current]:text-primary-contrast';
  const ownerPage = OWNER_PAGES.find((x) => x === category);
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
          <Link href={ownerPage ? `/for/${categoryPath(ownerPage)}` : '/panel/new'} prefetch={false} className="btn btn-primary mt-5">
            {t('nav.create')}
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((p, i) =>
            p.slug === null ? (
              // a directory entry: no page here, so the card itself carries the route and the number
              <li key={p.id} className="flex flex-col rounded-card border border-border bg-surface p-5">
                <h2 className="text-[19px]">{p.name}</h2>
                <p className="mt-1 text-[15px]">{t(`categories.${p.category}`)}</p>
                <p className="mt-1 text-[15px] text-muted">{p.address}</p>
                <a href={`tel:${p.phone}`} className="link mt-1 inline-flex min-h-11 items-center self-start text-[16px] tabular" aria-label={`${t('places.call')}: ${p.name}, ${p.phone}`}>
                  {p.phone}
                </a>
                <a href={routeUrl(p)} target="_blank" rel="noopener noreferrer" className="btn btn-quiet mt-auto" aria-label={`${t('places.route')}: ${p.name}`}>
                  {t('places.route')}
                </a>
              </li>
            ) : (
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
                <Link href={`/${p.slug}`} prefetch={false} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4">
                  {p.name}
                </Link>
              </h2>
              <p className="text-[15px] text-muted">{p.address}</p>
              <p className="mt-1 text-[15px]">
                {t(`categories.${p.category}`)}
                {p.fromMinor !== null && <span className="font-bold">, {t('places.from', { price: money(p.fromMinor, locale) })}</span>}
              </p>
            </li>
            ),
          )}
        </ul>
      )}
      {places.some((p) => p.slug === null) && <ListedNote className="mt-8" />}
    </div>
  );
}
