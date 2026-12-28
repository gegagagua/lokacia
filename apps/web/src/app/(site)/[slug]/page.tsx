import { ev } from '@/lib/track';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { DayHours } from '@lokacia/contracts/core';
import { JsonLd, pageMetadata } from '@/components/portal/seo';
import { BookingFlow } from '@/components/site/booking-flow';
import { Directions } from '@/components/site/directions';
import Link from '@/i18n/link';
import { ClientMessages } from '@/i18n/messages-provider';
import { getAppLocale } from '@/i18n/server';
import { localizePath } from '@/i18n/locale';
import { SCHEMA_TYPE } from '@/lib/categories';
import { getPlace } from '@/lib/places';
import { absUrl } from '@/lib/site';
import { durationParts, minutesToTime, money, photoSize, photoSrcSet, tbilisiDate, weekdayIndex } from '@/lib/when';

type Props = { params: Promise<{ slug: string }> };

async function load(params: Props['params']) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) notFound();
  const place = await getPlace(slug);
  if (place) return place;
  // old portal addresses such as /cafe
  if (process.env.LEGACY_PORTAL === 'true') redirect(localizePath(`/spaces/${slug}`, await getAppLocale()));
  notFound();
}

export async function generateMetadata({ params }: Props) {
  const place = await load(params);
  const t = await getTranslations();
  return pageMetadata({
    title: t('booking.metaTitle', { name: place.name }),
    description: place.about?.replace(/\s+/g, ' ').slice(0, 155) || t('booking.metaDescription', { category: t(`site.categories.${place.category}`), address: place.address }),
    path: `/${place.slug}`,
    image: place.photos[0] ? photoSize(place.photos[0], 'lg') : undefined,
  });
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default async function BusinessPage({ params }: Props) {
  const place = await load(params);
  const [t, c, locale] = await Promise.all([getTranslations('booking'), getTranslations('site.categories'), getAppLocale()]);
  const today = tbilisiDate(new Date());
  const hours = (h: DayHours) => (!h ? t('closed') : h.from === 0 && h.to === 1440 ? t('allDay') : `${minutesToTime(h.from)} – ${minutesToTime(h.to)}`);
  const duration = (min: number) => {
    const [k, n] = durationParts(min, locale);
    return t(k, { n });
  };
  const url = absUrl(`/${place.slug}`);
  const canBook = place.bookable && place.services.length > 0 && place.resources.length > 0;
  return (
    <div className="container-page pb-20 pt-6 md:pt-10">
      <div className="plate px-7 py-8 sm:px-11 sm:py-11">
        <h1 className="text-[clamp(30px,5.4vw,60px)] leading-[1.1] tracking-tight [overflow-wrap:anywhere]">{place.name}</h1>
        <p className="mt-3 text-[17px] sm:text-[20px]">
          {c(place.category)}, {place.address}
        </p>
      </div>

      {place.photos.length > 0 && (
        <div className="mt-4 flex snap-x gap-3 overflow-x-auto md:grid md:grid-cols-4 md:grid-rows-2 md:overflow-visible">
          {place.photos.slice(0, 5).map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline
            <img key={p} src={photoSize(p, 'md')} srcSet={photoSrcSet(p)} sizes={i === 0 ? '(min-width: 768px) 600px, 85vw' : '(min-width: 768px) 300px, 85vw'} alt={t('photo', { name: place.name, n: i + 1 })} width={960} height={640} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} className={`aspect-[3/2] w-[85vw] shrink-0 snap-center rounded-photo object-cover md:h-full md:w-full ${i === 0 ? 'md:col-span-2 md:row-span-2' : ''}`} />
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_minmax(0,500px)] lg:gap-16">
        <div className="lg:order-2">
          {canBook ? (
            <ClientMessages only={['booking']}>
              <BookingFlow place={{ slug: place.slug, category: place.category, hours: place.hours, maxDaysAhead: place.maxDaysAhead, resources: place.resources, services: place.services }} today={today} />
            </ClientMessages>
          ) : (
            <div className="rounded-card border border-border bg-surface p-6 sm:p-7">
              <h2 className="text-[26px]">{t('closedTitle')}</h2>
              <p className="mt-2 text-muted">{t('closedText')}</p>
              <a href={`tel:${place.phone}`} className="btn btn-primary mt-5 tabular" {...ev('place_call', { place: place.name, category: place.category })}>
                {place.phone}
              </a>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-12">
          {place.about && (
            <section>
              <h2 className="text-[24px]">{t('about')}</h2>
              <p className="mt-2 max-w-[65ch] whitespace-pre-line text-[17px]">{place.about}</p>
            </section>
          )}
          {place.services.length > 0 && (
            <section>
              <h2 className="text-[24px]">{t('services')}</h2>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {place.services.map((s) => (
                  <li key={s.id} className="flex justify-between gap-6 py-3">
                    <div>
                      <p>{s.name}</p>
                      {s.description && <p className="max-w-[50ch] text-[15px] text-muted">{s.description}</p>}
                      {s.mode === 'fixed' && <p className="text-[15px] text-muted">{duration(s.durationMin)}</p>}
                    </div>
                    <p className="shrink-0 text-right font-bold tabular">
                      {s.priceMinor === null ? t('priceAsk') : s.mode === 'fixed' ? money(s.priceMinor, locale) : t('perUnit', { price: money(s.priceMinor, locale), unit: s.mode === 'daily' ? t('perNight') : duration(s.durationMin) })}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Directions place={place} />
          {place.category !== 'cottage' && (
            <section>
              <h2 className="text-[24px]">{t('hours')}</h2>
              <dl className="mt-3 grid max-w-sm grid-cols-[auto_1fr] gap-x-8 gap-y-1.5">
                {place.hours.map((h, i) => (
                  <div key={i} className={`contents ${i === weekdayIndex(today) ? 'font-bold' : ''}`}>
                    <dt>{t(`weekdays.${i}`)}</dt>
                    <dd className="tabular">{hours(h)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <p className="flex flex-wrap gap-x-6 gap-y-2">
            <a href={`tel:${place.phone}`} className="link tabular" {...ev('place_call', { place: place.name, category: place.category })}>
              {place.phone}
            </a>
            {place.instagram && (
              <a href={`https://www.instagram.com/${place.instagram}/`} target="_blank" rel="noopener noreferrer" className="link">
                Instagram
              </a>
            )}
          </p>
        </div>
      </div>

      <p className="mt-16 border-t border-border pt-6">
        <span className="text-muted">{t('poweredTitle')}</span>{' '}
        <Link href="/" prefetch={false} className="link">
          {t('powered')}
        </Link>
      </p>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': SCHEMA_TYPE[place.category],
          '@id': url,
          url,
          name: place.name,
          description: place.about ?? undefined,
          telephone: place.phone,
          image: place.photos.map((p) => absUrl(p)),
          address: { '@type': 'PostalAddress', streetAddress: place.address, addressCountry: 'GE' },
          geo: place.lat !== null && place.lng !== null ? { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lng } : undefined,
          openingHoursSpecification: place.hours.flatMap((h, i) => (h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: DAYS[i], opens: minutesToTime(h.from), closes: h.to === 1440 ? '23:59' : minutesToTime(h.to) }] : [])),
          makesOffer: place.services.filter((s) => s.priceMinor !== null).map((s) => ({ '@type': 'Offer', name: s.name, price: s.priceMinor! / 100, priceCurrency: 'GEL' })),
          potentialAction: canBook ? { '@type': 'ReserveAction', target: url } : undefined,
        }}
      />
    </div>
  );
}
