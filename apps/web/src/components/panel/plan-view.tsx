'use client';
import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { PLACE_PLAN_INFO, PLAN_MONTHS } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import { apiFetch } from '@/lib/api-client';
import { dayLabel, money, tbilisiDate } from '@/lib/when';
import { usePlace } from './shell';
import { useAction } from './ui';

export function PlanView() {
  const t = useTranslations('panel');
  const plans = useTranslations('site.pricing.plans');
  const locale = toAppLocale(useLocale());
  const { place, reload } = usePlace();
  const { busy, run } = useAction();
  const [months, setMonths] = React.useState<number>(1);
  const returned = useSearchParams().get('paid') === '1';
  const paid = place.access === 'paid';
  React.useEffect(() => {
    // back from the payment page: the plan switches on when Dodo notifies our server, usually within seconds
    if (!returned) return;
    let n = 0;
    const id = setInterval(() => (++n > 20 ? clearInterval(id) : void reload()), 3000);
    return () => clearInterval(id);
  }, [returned, reload]);
  const until = paid ? place.paidUntil : place.trialEndsAt;
  const date = until ? dayLabel(tbilisiDate(until), locale, true) : '';
  const pay = (plan: 'standard' | 'business') =>
    run(async () => {
      const { url } = await apiFetch<{ url: string }>(`/my/places/${place.id}/checkout`, { method: 'POST', body: { plan, months } });
      window.location.assign(url);
    });
  return (
    <section className="max-w-4xl">
      {returned && (
        <p role="status" className="mb-6 rounded-button bg-primary-soft px-5 py-4 font-bold text-primary-soft-text">
          {paid ? t('plan.thanks') : t('plan.waiting')}
        </p>
      )}
      <h2 className="text-[22px]">{t('plan.current')}</h2>
      <p className="mt-1 text-[18px]">{place.access === 'trial' ? t('trial', { date }) : paid ? t('paid', { plan: plans(`${place.plan}.name`), date }) : t('ended')}</p>
      <fieldset className="mt-8">
        <legend className="mb-2 font-bold">{t('plan.months')}</legend>
        <div className="flex flex-wrap gap-2">
          {PLAN_MONTHS.map((m) => (
            <label key={m} className="choice flex min-h-12 items-center px-5">
              <input type="radio" name="months" className="sr-only" checked={m === months} onChange={() => setMonths(m)} />
              {t('plan.monthsCount', { n: m })}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 grid overflow-hidden rounded-card border border-border bg-surface md:grid-cols-2 md:divide-x md:divide-border">
        {(['standard', 'business'] as const).map((p) => {
          const info = PLACE_PLAN_INFO[p];
          return (
            <div key={p} className="flex flex-col p-6 max-md:[&:not(:first-child)]:border-t max-md:[&:not(:first-child)]:border-border">
              <h3 className="text-[20px]">{plans(`${p}.name`)}</h3>
              <p className="text-muted">{plans(`${p}.for`)}</p>
              <ul className="mb-6 mt-4 flex flex-col gap-1.5">
                {Array.from({ length: p === 'standard' ? 4 : 3 }, (_, i) => (
                  <li key={i}>{plans(`${p}.items.${i}`, { sms: info.smsPerMonth, resources: info.maxResources })}</li>
                ))}
              </ul>
              <button type="button" className="btn btn-primary mt-auto" disabled={busy || !place.canPay} onClick={() => pay(p)}>
                {t('plan.pay', { price: money(info.priceMinor * months, locale) })}
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-4 max-w-[65ch] text-[15px] text-muted">{place.canPay ? t('plan.paidBy') : t('plan.soon')}</p>
    </section>
  );
}
