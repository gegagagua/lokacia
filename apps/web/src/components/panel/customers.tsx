'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import type { PlaceCustomerDto } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import { fetcher } from '@/lib/api-client';
import { dayLabel, tbilisiDate } from '@/lib/when';
import { usePlace } from './shell';

export function Customers() {
  const t = useTranslations('panel.customers');
  const p = useTranslations('panel');
  const locale = toAppLocale(useLocale());
  const { place } = usePlace();
  const [q, setQ] = React.useState('');
  const query = React.useDeferredValue(q.trim());
  const { data, error } = useSWR<PlaceCustomerDto[]>(`/my/places/${place.id}/customers${query ? `?q=${encodeURIComponent(query)}` : ''}`, fetcher, { keepPreviousData: true });
  const day = (v: string | null) => (v ? dayLabel(tbilisiDate(v), locale) : '');
  return (
    <section>
      <label className="block max-w-md">
        <span className="sr-only">{t('search')}</span>
        <input type="search" className="field" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {error ? (
        <p role="alert" className="mt-6">
          {p('error')}
        </p>
      ) : !data ? (
        <p className="mt-6 text-muted">{p('loading')}</p>
      ) : data.length === 0 ? (
        <div className="mt-6 rounded-card border border-border bg-surface p-7">
          <p className="text-[18px] font-bold">{t('empty')}</p>
          {!query && <p className="mt-1 text-muted">{t('emptyText')}</p>}
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-card border border-border bg-surface" tabIndex={0} role="region" aria-label={p('tabs.customers')}>
          <table className="w-full min-w-[640px] text-left">
            <thead className="border-b border-border text-[14px] text-muted">
              <tr>
                {(['name', 'visits', 'noShows', 'last', 'next'] as const).map((k) => (
                  <th key={k} scope="col" className="px-4 py-3 font-normal">
                    {t(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((c) => (
                <tr key={c.phone}>
                  <td className="px-4 py-3">
                    <span className="block font-bold">{c.name}</span>
                    <a href={`tel:${c.phone}`} className="link tabular">
                      {c.phone}
                    </a>
                  </td>
                  <td className="px-4 py-3 tabular">{c.visits}</td>
                  <td className={`px-4 py-3 tabular ${c.noShows ? 'font-bold text-danger' : ''}`}>{c.noShows}</td>
                  <td className="px-4 py-3">{day(c.lastAt)}</td>
                  <td className="px-4 py-3">{day(c.nextAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
