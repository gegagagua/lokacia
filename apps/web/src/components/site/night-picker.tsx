'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Night } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import { addDays, addMonths, dayLabel, firstOfMonth, monthGrid, monthLabel, nightsBetween } from '@/lib/when';

export type Stay = { from: string; nights: number } | null;
type Props = { today: string; nights: Night[] | null; min: number; max: number; value: Stay; onChange: (s: Stay) => void };

/** Check-in, then check-out. Every night in between must be free in the same house. */
export function NightPicker({ today, nights, min, max, value, onChange }: Props) {
  const t = useTranslations('booking');
  const locale = toAppLocale(useLocale());
  const [month, setMonth] = React.useState(firstOfMonth(today));
  const [start, setStart] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const free = React.useMemo(() => new Map((nights ?? []).map((n) => [n.date, n.resourceIds])), [nights]);
  const last = nights?.at(-1)?.date ?? today;
  const isFree = (d: string) => (free.get(d)?.length ?? 0) > 0;
  const fits = (from: string, n: number) => {
    let ids = free.get(from) ?? [];
    for (let i = 1; i < n && ids.length; i++) ids = ids.filter((id) => free.get(addDays(from, i))?.includes(id));
    return ids.length > 0;
  };
  const end = value ? addDays(value.from, value.nights) : null;

  const pick = (d: string) => {
    setProblem(null);
    if (start && d > start) {
      const n = nightsBetween(start, d);
      if (n < min) return setProblem(t('minNights', { n: min }));
      if (n > max) return setProblem(t('maxNights', { n: max }));
      if (!fits(start, n)) return setProblem(t('gap'));
      onChange({ from: start, nights: n });
      setStart(null);
      return;
    }
    if (!isFree(d)) return;
    onChange(null);
    setStart(d === start ? null : d);
  };

  const nav = 'choice grid size-11 place-items-center disabled:opacity-40';
  return (
    <div aria-busy={!nights}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={nav} disabled={month <= firstOfMonth(today)} onClick={() => setMonth(addMonths(month, -1))} aria-label={t('prevMonth')}>
          <Chevron left />
        </button>
        <p className="font-bold" aria-live="polite">
          {monthLabel(month, locale)}
        </p>
        <button type="button" className={nav} disabled={addMonths(month, 1) > last} onClick={() => setMonth(addMonths(month, 1))} aria-label={t('nextMonth')}>
          <Chevron />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} aria-hidden className="pb-1 text-[13px] text-muted">
            {t(`weekdaysShort.${i}`)}
          </span>
        ))}
        {monthGrid(month).map((d) => {
          if (firstOfMonth(d) !== month) return <span key={d} />;
          // while choosing the check-out day, a taken night can still be the day you leave
          const usable = isFree(d) || (!!start && d > start && isFree(addDays(d, -1)));
          const inRange = d === start || (!!value && d >= value.from && d <= end!);
          const gone = d < today || d > last;
          return (
            <button key={d} type="button" disabled={!nights || !usable} aria-pressed={inRange} aria-label={`${dayLabel(d, locale)}${usable ? '' : `, ${t('taken')}`}`} onClick={() => pick(d)} className={`choice aspect-square min-h-10 tabular ${!nights || gone ? 'border-transparent text-muted opacity-50' : usable ? '' : 'taken'}`}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <p role="status" className={`mt-3 text-[15px] ${problem ? 'font-bold text-danger' : ''}`}>
        {!nights ? t('loading') : (problem ?? (start ? t('pickOut') : value ? '' : t('pickIn')))}
      </p>
    </div>
  );
}

const Chevron = ({ left }: { left?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4">
    <path d={left ? 'M11.5 3 5.5 9l6 6' : 'm6.5 3 6 6-6 6'} />
  </svg>
);
