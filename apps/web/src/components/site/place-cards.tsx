import { getTranslations } from 'next-intl/server';
import Link from '@/i18n/link';
import { getAppLocale } from '@/i18n/server';
import { listPlaces } from '@/lib/places';
import { routeUrl } from '@/lib/route';
import { money, photoSize, photoSrcSet } from '@/lib/when';

/** Home page: the places themselves, each with what a visitor needs to get there or get in touch. */
export async function PlaceCards({ limit = 9 }: { limit?: number }) {
  const [t, locale, all] = await Promise.all([getTranslations('site'), getAppLocale(), listPlaces()]);
  const places = all.slice(0, limit);
  return (
    <section className="container-page py-14 md:py-24">
      <h2 className="max-w-[24ch] text-[28px] leading-[1.2] md:text-[44px]">{t('places.homeTitle')}</h2>
      {places.length === 0 ? (
        <div className="mt-8 rounded-card border border-border bg-surface p-6 md:p-8">
          <h3 className="text-[21px]">{t('city.emptyTitle')}</h3>
          <p className="mt-2 max-w-[55ch] text-muted">{t('city.emptyText')}</p>
          <Link href="/panel/new" prefetch={false} className="btn btn-primary mt-5">
            {t('city.add')}
          </Link>
        </div>
      ) : (
        <>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {places.map((p) => (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-card border border-border bg-surface">
                {p.slug !== null && (
                  <Link href={`/${p.slug}`} prefetch={false} tabIndex={-1} aria-hidden className="block">
                    {p.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
                      <img src={photoSize(p.photo, 'md')} srcSet={photoSrcSet(p.photo)} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" alt="" width={480} height={320} loading="lazy" decoding="async" className="aspect-[3/2] w-full object-cover" />
                    ) : (
                      <div className="hidden aspect-[3/2] w-full place-items-center bg-surface-3 px-6 text-center text-[22px] font-bold text-muted sm:grid">{p.name}</div>
                    )}
                  </Link>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[20px] leading-snug">
                    {p.slug === null ? (
                      p.name
                    ) : (
                      <Link href={`/${p.slug}`} prefetch={false} className="hover:underline hover:underline-offset-4">
                        {p.name}
                      </Link>
                    )}
                  </h3>
                  <p className="mt-1 text-[15px]">
                    {t(`categories.${p.category}`)}
                    {p.fromMinor !== null && <span className="font-bold">, {t('places.from', { price: money(p.fromMinor, locale) })}</span>}
                  </p>
                  <p className="mt-1 text-[15px] text-muted">{p.address}</p>
                  <a href={`tel:${p.phone}`} className="link mt-1 inline-flex min-h-11 items-center self-start text-[16px] tabular" aria-label={`${t('places.call')}: ${p.name}, ${p.phone}`}>
                    {p.phone}
                  </a>
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                    <a href={routeUrl(p)} target="_blank" rel="noopener noreferrer" className="btn btn-quiet" aria-label={`${t('places.route')}: ${p.name}`}>
                      {t('places.route')}
                    </a>
                    {p.slug === null ? (
                      // a directory entry has no page here: the second button calls the place instead of booking it
                      <a href={`tel:${p.phone}`} className="btn btn-primary" aria-label={`${t('places.call')}: ${p.name}`}>
                        {t('places.call')}
                      </a>
                    ) : (
                      <Link href={`/${p.slug}`} prefetch={false} className="btn btn-primary" aria-label={`${t('places.book')}: ${p.name}`}>
                        {t('places.book')}
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {all.length > limit && (
            <Link href="/places" prefetch={false} className="btn btn-quiet mt-8">
              {t('places.seeAll')}
            </Link>
          )}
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
      <Link href="/panel/new" prefetch={false} className="link">
        {t('listedClaim')}
      </Link>
    </p>
  );
}
