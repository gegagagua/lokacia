'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import type { BookingStatus, PlaceBookingDto } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import { apiFetch, fetcher } from '@/lib/api-client';
import { addDays, dayLabel, money, stayStart, tbilisiDate, tbilisiTime, timeToMinutes, weekdayIndex } from '@/lib/when';
import { usePlace } from './shell';
import { Check, Field, Modal, useAction } from './ui';

type Entry = PlaceBookingDto & { resourceNames: string[] };

/** One visitor with five seats is five rows in the database and one line here. */
function merge(rows: PlaceBookingDto[], name: (id: string) => string): Entry[] {
  const out = new Map<string, Entry>();
  for (const r of rows) {
    const key = r.source === 'online' ? [r.startsAt, r.endsAt, r.serviceId, r.customerPhone, r.status].join() : r.id;
    const e = out.get(key);
    if (e) {
      e.resourceNames.push(name(r.resourceId));
      if (r.priceMinor !== null) e.priceMinor = (e.priceMinor ?? 0) + r.priceMinor;
    } else out.set(key, { ...r, resourceNames: [name(r.resourceId)] });
  }
  return [...out.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function Calendar() {
  const t = useTranslations('panel');
  const b = useTranslations('booking');
  const locale = toAppLocale(useLocale());
  const { place } = usePlace();
  const houses = place.services.length > 0 && place.services.every((s) => s.mode === 'daily');
  const today = tbilisiDate(new Date());
  const [date, setDate] = React.useState(today);
  const [adding, setAdding] = React.useState(false);
  const step = houses ? 30 : 1;
  const to = houses ? addDays(date, step - 1) : date;
  const { data, error, mutate } = useSWR<PlaceBookingDto[]>(`/my/places/${place.id}/bookings?from=${date}&to=${to}`, fetcher, { refreshInterval: 60_000, keepPreviousData: false });
  const entries = React.useMemo(() => merge(data ?? [], (id) => place.resources.find((r) => r.id === id)?.name ?? ''), [data, place.resources]);
  const count = entries.filter((e) => e.kind === 'booking' && e.status !== 'cancelled').length;
  return (
    <section>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="choice size-12 text-[20px]" aria-label={t('calendar.prev')} onClick={() => setDate(addDays(date, -step))}>
          ‹
        </button>
        <label>
          <span className="sr-only">{t('calendar.startDate')}</span>
          <input type="date" className="field tabular" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <button type="button" className="choice size-12 text-[20px]" aria-label={t('calendar.next')} onClick={() => setDate(addDays(date, step))}>
          ›
        </button>
        {date !== today && (
          <button type="button" className="btn btn-quiet" onClick={() => setDate(today)}>
            {t('calendar.today')}
          </button>
        )}
        <button type="button" className="btn btn-primary ml-auto" onClick={() => setAdding(true)}>
          {t('calendar.add')}
        </button>
      </div>
      <h2 className="mt-6 text-[22px]">
        {houses ? `${dayLabel(date, locale)} – ${dayLabel(to, locale)}` : `${b(`weekdays.${weekdayIndex(date)}`)}, ${dayLabel(date, locale)}`}
        {count > 0 && <span className="ml-3 text-[16px] font-normal text-muted">{t('calendar.total', { n: count })}</span>}
      </h2>
      {error && !data ? (
        <p role="alert" className="mt-4">
          {t('error')}.{' '}
          <button type="button" className="link" onClick={() => mutate()}>
            {b('retry')}
          </button>
        </p>
      ) : !data ? (
        <p className="mt-4 text-muted">{t('loading')}</p>
      ) : entries.length === 0 ? (
        <div className="mt-4 rounded-card border border-border bg-surface p-7">
          <p className="text-[18px] font-bold">{t('calendar.empty')}</p>
          <p className="mt-1 text-muted">{t('calendar.emptyText')}</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {entries.map((e) => (
            <EntryRow key={e.id} e={e} houses={houses} onChange={() => mutate()} />
          ))}
        </ul>
      )}
      {adding && (
        <AddEntry
          date={date < today ? today : date}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            void mutate();
          }}
        />
      )}
    </section>
  );
}

function EntryRow({ e, houses, onChange }: { e: Entry; houses: boolean; onChange: () => Promise<unknown> }) {
  const t = useTranslations('panel.calendar');
  const locale = toAppLocale(useLocale());
  const { place } = usePlace();
  const { busy, run } = useAction();
  const [sure, setSure] = React.useState(false);
  const set = (status: BookingStatus) =>
    run(async () => {
      await apiFetch(`/my/places/${place.id}/bookings/${e.id}/status`, { method: 'POST', body: { status } });
      setSure(false);
      await onChange();
    });
  const started = new Date(e.startsAt).getTime() <= Date.now();
  const from = tbilisiDate(e.startsAt);
  const to = tbilisiDate(e.endsAt);
  const act = 'btn btn-quiet min-h-11 px-4 text-[15px]';
  const off = e.status === 'cancelled';
  return (
    <li className={`grid gap-x-6 gap-y-3 p-4 sm:grid-cols-[150px_1fr_auto] sm:p-5 ${off ? 'bg-surface-2 text-muted' : ''}`}>
      <p className={`text-[18px] font-bold tabular ${off ? 'line-through' : ''}`}>
        {houses ? `${dayLabel(from, locale)} – ${dayLabel(to, locale)}` : `${tbilisiTime(e.startsAt)} – ${tbilisiTime(e.endsAt)}`}
        {!houses && to !== from && <span className="block text-[14px] font-normal text-muted">{t('until', { date: dayLabel(to, locale) })}</span>}
      </p>
      <div className="min-w-0">
        <p className="text-[17px] font-bold [overflow-wrap:anywhere]">{e.kind === 'block' ? t('closed') : e.customerName}</p>
        <p className="[overflow-wrap:anywhere]">
          {[e.serviceName, e.resourceNames.length > 3 ? `${e.resourceNames.slice(0, 3).join(', ')} +${e.resourceNames.length - 3}` : e.resourceNames.join(', '), e.priceMinor !== null ? money(e.priceMinor, locale) : null].filter(Boolean).join(', ')}
        </p>
        {e.note && <p className="text-muted [overflow-wrap:anywhere]">{e.note}</p>}
        {e.kind === 'booking' && (
          <p className="text-[14px] text-muted">
            {t(`status.${e.status}`)}, {t(e.source)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:max-w-[330px] sm:justify-end">
        {sure ? (
          <div role="group" className="flex flex-wrap items-center gap-2 sm:justify-end">
            <span className="w-full text-[15px] sm:text-right">{t('cancelSure')}</span>
            <button type="button" className="btn min-h-11 bg-danger px-4 text-[15px] text-bg" disabled={busy} onClick={() => set('cancelled')}>
              {t('markCancel')}
            </button>
            <button type="button" className={act} onClick={() => setSure(false)}>
              {t('undo')}
            </button>
          </div>
        ) : (
          <>
            {e.customerPhone && !off && (
              <a href={`tel:${e.customerPhone}`} className={`${act} tabular`}>
                {e.customerPhone.replace('+995', '')}
              </a>
            )}
            {e.kind === 'block' && !off && (
              <button type="button" className={act} disabled={busy} onClick={() => set('cancelled')}>
                {t('reopen')}
              </button>
            )}
            {e.kind === 'booking' && e.status === 'confirmed' && started && (
              <>
                <button type="button" className={act} disabled={busy} onClick={() => set('done')}>
                  {t('markDone')}
                </button>
                <button type="button" className={act} disabled={busy} onClick={() => set('no_show')}>
                  {t('markNoShow')}
                </button>
              </>
            )}
            {e.kind === 'booking' && e.status === 'confirmed' && !started && (
              <button type="button" className={act} onClick={() => setSure(true)}>
                {t('markCancel')}
              </button>
            )}
            {(e.status === 'done' || e.status === 'no_show') && (
              <button type="button" className={act} disabled={busy} onClick={() => set('confirmed')}>
                {t('undo')}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function AddEntry({ date: initial, onClose, onAdded }: { date: string; onClose: () => void; onAdded: () => void }) {
  const t = useTranslations('panel.calendar');
  const p = useTranslations('panel');
  const { place } = usePlace();
  const { busy, run } = useAction();
  const [kind, setKind] = React.useState<'booking' | 'block'>('booking');
  const [serviceId, setServiceId] = React.useState(place.services[0]?.id ?? '');
  const service = place.services.find((s) => s.id === serviceId);
  const daily = service?.mode === 'daily' || (kind === 'block' && place.category === 'cottage');
  const allowed = place.resources.filter((r) => r.active && (kind === 'block' || !service?.resourceIds.length || service.resourceIds.includes(r.id)));
  const [resource, setResource] = React.useState('');
  const resourceId = allowed.some((r) => r.id === resource) ? resource : (allowed[0]?.id ?? '');
  const [date, setDate] = React.useState(initial);
  const [time, setTime] = React.useState('12:00');
  const [minutes, setMinutes] = React.useState('');
  const [nights, setNights] = React.useState('1');
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [note, setNote] = React.useState('');
  const [sms, setSms] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inMin = service?.checkInMin ?? 840;
    const outMin = service?.checkOutMin ?? 720;
    const durationMin = daily ? Math.max(1, Number(nights) || 1) * 1440 + outMin - inMin : Number(minutes) || service?.durationMin || 60;
    const ok = await run(
      () =>
        apiFetch(`/my/places/${place.id}/bookings`, {
          method: 'POST',
          body: { kind, resourceId, serviceId: kind === 'booking' ? serviceId || null : null, startsAt: stayStart(date, daily ? inMin : timeToMinutes(time)), durationMin, name: name || null, phone: phone || null, note: note || null, sms: kind === 'booking' && sms && !!phone },
        }),
      p('saved'),
    );
    if (ok) onAdded();
  };
  return (
    <Modal title={t('addTitle')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-2">
          {(['booking', 'block'] as const).map((k) => (
            <label key={k} className="choice flex min-h-12 items-center justify-center px-2 text-center">
              <input type="radio" name="kind" className="sr-only" checked={k === kind} onChange={() => setKind(k)} />
              {t(k)}
            </label>
          ))}
        </div>
        {kind === 'booking' && (
          <Field label={t('service')}>
            <Sel value={serviceId} onChange={setServiceId} options={[...place.services.map((s) => [s.id, s.name] as const), ['', t('noService')]]} />
          </Field>
        )}
        <Field label={t('resource')}>
          <Sel value={resourceId} onChange={setResource} options={allowed.map((r) => [r.id, r.name] as const)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('startDate')} className={daily ? '' : 'col-span-2 sm:col-span-1'}>
            <input type="date" required className="field tabular" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {daily ? (
            <Field label={t('nights')}>
              <input type="number" min={1} max={30} inputMode="numeric" className="field tabular" value={nights} onChange={(e) => setNights(e.target.value)} />
            </Field>
          ) : (
            <>
              <Field label={t('start')}>
                <input type="time" required step={300} className="field tabular" value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
              <Field label={t('minutes')}>
                <input type="number" min={5} max={1440} step={5} inputMode="numeric" className="field tabular" value={minutes} placeholder={String(service?.durationMin ?? 60)} onChange={(e) => setMinutes(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        {kind === 'booking' && (
          <>
            <Field label={t('name')}>
              <input className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t('phone')}>
              <input className="field tabular" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </>
        )}
        <Field label={t('note')}>
          <input className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {kind === 'booking' && phone && place.smsLimit > 0 && <Check label={t('sms')} checked={sms} onChange={(e) => setSms(e.target.checked)} />}
        <button type="submit" className="btn btn-primary" disabled={busy || !resourceId} aria-busy={busy}>
          {p('save')}
        </button>
      </form>
    </Modal>
  );
}

/** Select that accepts the props `Field` injects. */
export function Sel({ options, onChange, value, ...rest }: { value: string; onChange: (v: string) => void; options: (readonly [string, string])[] } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  return (
    <select {...rest} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
