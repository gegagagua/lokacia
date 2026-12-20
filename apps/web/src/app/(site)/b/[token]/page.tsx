import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { BookingPublicDto } from '@lokacia/contracts/core';
import { CancelBooking } from '@/components/site/cancel-booking';
import { Directions } from '@/components/site/directions';
import Link from '@/i18n/link';
import { ClientMessages } from '@/i18n/messages-provider';
import { getAppLocale } from '@/i18n/server';
import { apiOrNull } from '@/lib/api-server';
import { dayLabel, money, nightsBetween, tbilisiDate, tbilisiTime } from '@/lib/when';

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking.manage');
  return { title: t('title'), robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

/** The private page behind the link in the SMS: when, where, cancel. */
export default async function ManageBooking({ params }: Props) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) notFound();
  const b = await apiOrNull<BookingPublicDto>(`/places/bookings/${token}`);
  if (!b) notFound();
  const [t, tb, locale] = await Promise.all([getTranslations('booking.manage'), getTranslations('booking'), getAppLocale()]);
  const from = tbilisiDate(b.startsAt);
  const to = tbilisiDate(b.endsAt);
  const when = b.daily ? `${dayLabel(from, locale)} – ${dayLabel(to, locale)}, ${tb('nightsCount', { n: nightsBetween(from, to) })}` : `${dayLabel(from, locale)}, ${tbilisiTime(b.startsAt)} – ${tbilisiTime(b.endsAt)}`;
  const rows = [
    [t('what'), b.serviceName],
    [t('who'), b.resourceName],
    [t('price'), b.priceMinor === null ? null : money(b.priceMinor, locale)],
  ].filter((r) => r[1]);
  return (
    <div className="container-page max-w-3xl pb-20 pt-10 md:pt-14">
      <div className={b.status === 'cancelled' ? 'rounded-card border border-border-strong bg-surface px-7 py-8 sm:px-11' : 'plate px-7 py-8 sm:px-11 sm:py-10'}>
        <p>{t(b.status)}</p>
        <h1 className={`mt-1 text-[28px] leading-[1.2] tabular sm:text-[40px] ${b.status === 'cancelled' ? 'line-through decoration-2' : ''}`}>{when}</h1>
        <p className="mt-2 text-[19px]">{b.place.name}</p>
      </div>
      <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-[17px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8">
        {b.status === 'cancelled' ? (
          <>
            <p className="mb-4">{t('cancelledText')}</p>
            <Link href={`/${b.place.slug}`} className="btn btn-primary">
              {t('rebook')}
            </Link>
          </>
        ) : b.canCancel ? (
          <ClientMessages only={['booking']}>
            <CancelBooking token={b.token} />
          </ClientMessages>
        ) : (
          b.status === 'confirmed' && <p className="text-muted">{t('tooLate')}</p>
        )}
      </div>
      <div className="mt-12">
        <Directions place={b.place} />
        <a href={`tel:${b.place.phone}`} className="link mt-6 inline-block py-1 tabular">
          {b.place.phone}
        </a>
      </div>
    </div>
  );
}
