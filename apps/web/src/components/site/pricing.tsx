import { getTranslations } from 'next-intl/server';
import { ev } from '@/lib/track';
import { PLACE_PLAN_INFO, PLACE_PLANS } from '@lokacia/contracts/core';
import Link from '@/i18n/link';
import { getAppLocale } from '@/i18n/server';
import { money } from '@/lib/when';

const ITEMS = { free: 5, standard: 4, business: 3 } as const;

export async function Pricing() {
  const [t, locale] = await Promise.all([getTranslations('site.pricing'), getAppLocale()]);
  return (
    <section id="pricing" className="container-page scroll-mt-6 py-16 md:py-24">
      <h2 className="text-[30px] leading-[1.2] md:text-[40px]">{t('title')}</h2>
      <p className="mt-3 max-w-[60ch] text-[18px] text-muted">{t('lead')}</p>
      <div className="mt-8 grid overflow-hidden rounded-card border border-border bg-surface lg:grid-cols-[1fr_1.15fr_1fr]">
        {PLACE_PLANS.map((p) => {
          const info = PLACE_PLAN_INFO[p];
          return (
            <div key={p} className={`flex flex-col p-6 sm:p-8 ${p === 'standard' ? 'bg-primary-soft' : 'max-lg:border-border'} max-lg:[&:not(:first-child)]:border-t`}>
              <h3 className="text-[20px]">{t(`plans.${p}.name`)}</h3>
              <p className="text-muted">{t(`plans.${p}.for`)}</p>
              <p className="mt-5 flex items-baseline gap-2">
                <span className="text-[40px] font-bold leading-none tracking-tight">{money(info.priceMinor, locale)}</span>
                {info.priceMinor > 0 && <span className="text-muted">{t('month')}</span>}
              </p>
              <ul className="mb-8 mt-6 flex flex-col gap-2.5">
                {Array.from({ length: ITEMS[p] }, (_, i) => (
                  <li key={i} className="flex gap-3">
                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="mt-1 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M3 9.5 7.2 14 15 4.5" />
                    </svg>
                    {t(`plans.${p}.items.${i}`, { sms: info.smsPerMonth, resources: info.maxResources })}
                  </li>
                ))}
              </ul>
              <Link href="/panel/new" prefetch={false} className={`btn mt-auto ${p === 'standard' ? 'btn-primary' : 'btn-quiet'}`} {...ev('select_plan', { plan: p })}>
                {t('start')}
              </Link>
            </div>
          );
        })}
      </div>
      <p className="mt-5 max-w-[70ch] text-[15px] text-muted">{t('noRenew')}</p>
    </section>
  );
}
