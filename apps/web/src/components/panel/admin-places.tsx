'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import { PLACE_PLANS, type AdminPlaceRow } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import Link from '@/i18n/link';
import { apiFetch, ClientApiError, fetcher } from '@/lib/api-client';
import { dayLabel, tbilisiDate } from '@/lib/when';
import { Sel } from './calendar';
import { Field, Modal, useAction } from './ui';

export function AdminPlaces() {
  const t = useTranslations('panel.admin');
  const p = useTranslations('panel');
  const c = useTranslations('site.categories');
  const plans = useTranslations('site.pricing.plans');
  const locale = toAppLocale(useLocale());
  const { busy, run } = useAction();
  const [q, setQ] = React.useState('');
  const query = React.useDeferredValue(q.trim());
  const { data, error, mutate } = useSWR<AdminPlaceRow[]>(`/admin/places?limit=200${query ? `&q=${encodeURIComponent(query)}` : ''}`, fetcher, { keepPreviousData: true });
  const [row, setRow] = React.useState<AdminPlaceRow | null>(null);
  const [plan, setPlan] = React.useState('standard');
  const [months, setMonths] = React.useState('1');
  if (error) return <p role="alert">{error instanceof ClientApiError && error.status === 403 ? t('forbidden') : p('error')}</p>;
  return (
    <section>
      <h1 className="text-[26px]">{t('title')}</h1>
      <input type="search" aria-label={t('search')} placeholder={t('search')} className="field mt-4 max-w-md" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-5 overflow-x-auto rounded-card border border-border bg-surface" tabIndex={0} role="region" aria-label={t('title')}>
        <table className="w-full min-w-[920px] text-left text-[15px]">
          <thead className="border-b border-border text-[14px] text-muted">
            <tr>
              {[p('place'), t('owner'), t('access'), t('until'), t('bookings'), t('sms')].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-normal">
                  {h}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">{t('grant')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <Link href={`/${r.slug}`} target="_blank" className="link font-bold">
                    {r.name}
                  </Link>
                  <span className="block text-muted">{c(r.category)}</span>
                </td>
                <td className="px-4 py-3 tabular">{r.ownerPhone}</td>
                <td className="px-4 py-3">
                  {t(`states.${r.access}`)}
                  {r.access === 'paid' && `, ${plans(`${r.plan}.name`)}`}
                </td>
                <td className="px-4 py-3">{r.until ? dayLabel(tbilisiDate(r.until), locale, true) : ''}</td>
                <td className="px-4 py-3 tabular">{r.bookings30d}</td>
                <td className="px-4 py-3 tabular">
                  {r.smsMonth} ({r.smsSegmentsMonth})
                </td>
                <td className="px-4 py-3">
                  <button type="button" className="btn btn-quiet min-h-11 px-4 text-[15px]" onClick={() => setRow(r)}>
                    {t('grant')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {row && (
        <Modal title={row.name} onClose={() => setRow(null)}>
          <form
            className="flex flex-col gap-5"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(async () => {
                await apiFetch(`/admin/places/${row.id}/plan`, { method: 'POST', body: { plan, months: Number(months) || 1 } });
                await mutate();
              }, p('saved'));
              if (ok) setRow(null);
            }}
          >
            <Field label={p('tabs.plan')}>
              <Sel value={plan} onChange={setPlan} options={PLACE_PLANS.map((x) => [x, plans(`${x}.name`)] as const)} />
            </Field>
            {plan !== 'free' && (
              <Field label={t('months')}>
                <input className="field tabular" type="number" min={1} max={24} required value={months} onChange={(e) => setMonths(e.target.value)} />
              </Field>
            )}
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {t('grant')}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
