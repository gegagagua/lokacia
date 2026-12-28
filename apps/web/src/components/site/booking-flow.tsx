'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { BookingPublicDto, Night, PlacePublicDto, PlaceServiceDto } from '@lokacia/contracts/core';
import { MAX_SEATS } from '@lokacia/contracts/core';
import { normalizePhone, toAppLocale } from '@lokacia/contracts/format';
import Link, { useLocalizedPath } from '@/i18n/link';
import { withBase } from '@/lib/base-path';
import { apiFetch, ClientApiError } from '@/lib/api-client';
import { track } from '@/lib/track';
import { addDays, dayLabel, durationParts, money, stayStart, tbilisiDate, weekdayIndex } from '@/lib/when';
import { NightPicker } from './night-picker';

type SlotView = { startsAt: string; time: string; nextDay: boolean; free: number };
type Props = { place: Pick<PlacePublicDto, 'slug' | 'category' | 'hours' | 'maxDaysAhead' | 'resources' | 'services'>; today: string };
type Load<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: T };

/** Loads data for `url`; an answer for an older url is dropped. */
function useLoad<T>(url: string | null, version: number): Load<T> {
  const [result, setResult] = React.useState<{ key: string; load: Load<T> }>({ key: '', load: { state: 'loading' } });
  const key = `${url}#${version}`;
  React.useEffect(() => {
    if (!url) return;
    let live = true;
    apiFetch<T>(url).then(
      (data) => live && setResult({ key, load: { state: 'ready', data } }),
      () => live && setResult({ key, load: { state: 'error' } }),
    );
    return () => void (live = false);
  }, [url, key]);
  return result.key === key ? result.load : { state: 'loading' };
}

/** The API answers at most 62 nights at once; a longer booking window is loaded in pieces. */
function useNights(url: string | null, from: string, daysAhead: number, version: number): Load<Night[]> {
  const [result, setResult] = React.useState<{ key: string; load: Load<Night[]> }>({ key: '', load: { state: 'loading' } });
  const key = `${url}#${version}`;
  React.useEffect(() => {
    if (!url) return;
    let live = true;
    const pages = Array.from({ length: Math.ceil((daysAhead + 1) / 62) }, (_, i) => apiFetch<{ nights: Night[] }>(`${url}&from=${addDays(from, i * 62)}&days=62`));
    Promise.all(pages).then(
      (r) => live && setResult({ key, load: { state: 'ready', data: r.flatMap((x) => x.nights) } }),
      () => live && setResult({ key, load: { state: 'error' } }),
    );
    return () => void (live = false);
  }, [url, key, from, daysAhead]);
  return result.key === key ? result.load : { state: 'loading' };
}

function Stepper({ label, value, text, min, max, onChange }: { label: string; value: number; text: string; min: number; max: number; onChange: (n: number) => void }) {
  const t = useTranslations('booking');
  const btn = 'choice grid size-11 shrink-0 place-items-center text-[22px] font-bold leading-none disabled:opacity-40';
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-[15px] font-bold">{label}</p>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={t('less')}>
          −
        </button>
        <output className="min-w-20 text-center tabular">{text}</output>
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={t('more')}>
          +
        </button>
      </div>
    </div>
  );
}

export function BookingFlow({ place, today }: Props) {
  const t = useTranslations('booking');
  const locale = toAppLocale(useLocale());
  const lp = useLocalizedPath();
  const services = place.services;
  const [serviceId, setServiceId] = React.useState(services[0]!.id);
  const service = services.find((s) => s.id === serviceId)!;
  const daily = service.mode === 'daily';
  const resources = place.resources.filter((r) => !service.resourceIds.length || service.resourceIds.includes(r.id));
  const [resourceId, setResourceId] = React.useState('');
  const [units, setUnits] = React.useState(service.minUnits);
  const [seats, setSeats] = React.useState(1);
  const days = React.useMemo(() => Array.from({ length: Math.min(place.maxDaysAhead, 60) + 1 }, (_, i) => addDays(today, i)), [place.maxDaysAhead, today]);
  const open = (d: string) => !!place.hours[weekdayIndex(d)];
  const [date, setDate] = React.useState(() => days.find(open) ?? today);
  const [startsAt, setStartsAt] = React.useState<string | null>(null);
  const [stay, setStay] = React.useState<{ from: string; nights: number } | null>(null);
  const [version, setVersion] = React.useState(0);
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [note, setNote] = React.useState('');
  const [errors, setErrors] = React.useState<{ name?: string; phone?: string; form?: string }>({});
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState<BookingPublicDto | null>(null);
  const doneRef = React.useRef<HTMLHeadingElement>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const base = `/places/by-slug/${place.slug}`;
  const who = resourceId ? `&resourceId=${resourceId}` : '';
  const slots = useLoad<{ slots: SlotView[] }>(daily ? null : `${base}/slots?serviceId=${service.id}&date=${date}&units=${units}&seats=${seats}${who}`, version);
  const nights = useNights(daily ? `${base}/nights?serviceId=${service.id}${who}` : null, today, place.maxDaysAhead, version);

  const reset = () => {
    setStartsAt(null);
    setStay(null);
    setErrors({});
  };
  const pickService = (s: PlaceServiceDto) => {
    setServiceId(s.id);
    setResourceId('');
    setUnits(s.minUnits);
    setSeats(1);
    reset();
  };
  const duration = (min: number) => {
    const [k, n] = durationParts(min, locale);
    return t(k, { n });
  };
  const price = (s: PlaceServiceDto) => {
    if (s.priceMinor === null) return t('priceAsk');
    const p = money(s.priceMinor, locale);
    return s.mode === 'daily' ? t('perUnit', { price: p, unit: t('perNight') }) : s.mode === 'hourly' ? t('perUnit', { price: p, unit: duration(s.durationMin) }) : p;
  };

  const chosen = daily ? stay && { startsAt: stayStart(stay.from, service.checkInMin), units: stay.nights } : startsAt && { startsAt, units };
  // once per visit: the visitor picked a time, the step before the name and number
  const picked = !!chosen;
  const started = React.useRef(false);
  React.useEffect(() => {
    if (!picked || started.current) return;
    started.current = true;
    track('booking_start', { place: place.slug, category: place.category });
  }, [picked, place.slug, place.category]);
  const total = chosen && service.priceMinor !== null ? service.priceMinor * chosen.units * seats : null;
  const slot = slots.state === 'ready' ? slots.data.slots.find((s) => s.startsAt === startsAt) : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen || busy) return;
    const normalized = normalizePhone(phone);
    const next = { name: name.trim().length < 2 ? t('nameError') : undefined, phone: normalized ? undefined : t('phoneError') };
    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.phone) return phoneRef.current?.focus();
    setBusy(true);
    try {
      const made = await apiFetch<BookingPublicDto>(`${base}/bookings`, { method: 'POST', body: { serviceId: service.id, resourceId: resourceId || null, startsAt: chosen.startsAt, units: chosen.units, seats, name: name.trim(), phone: normalized, note } });
      // the booking itself, without the client's name, number or link
      track('booking_complete', { place: place.slug, category: place.category, service: service.name, currency: 'GEL', value: made.priceMinor == null ? undefined : made.priceMinor / 100 });
      setDone(made);
    } catch (err) {
      const known = err instanceof ClientApiError && err.status >= 400 && err.status < 500;
      setErrors({ form: known ? err.message : t('error') });
      if (known && err.status === 409) {
        // somebody was faster: show what is free now
        setStartsAt(null);
        setStay(null);
        setVersion((v) => v + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="plate px-7 py-9 sm:px-10">
        <h2 ref={doneRef} tabIndex={-1} className="text-[28px] leading-[1.2] outline-none">
          {daily ? t('doneDaily') : t('doneTitle')}
        </h2>
        <p className="mt-3 text-[20px] font-bold tabular">
          {dayLabel(tbilisiDate(done.startsAt), locale)}
          {daily ? `, ${t('nightsCount', { n: stay?.nights ?? 1 })}` : slot ? `, ${slot.time}` : ''}
        </p>
        {done.resourceName && <p className="mt-1">{done.resourceName}</p>}
        <p className="mt-4">{t('doneText')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {/* a full page load, not a client transition: the page behind this link must start without the Google tag */}
          <a href={withBase(lp(`/b/${done.token}`))} className="btn btn-accent">
            {t('details')}
          </a>
          <button
            type="button"
            className="btn border border-white text-white"
            onClick={() => {
              setDone(null);
              reset();
              setVersion((v) => v + 1);
            }}
          >
            {t('again')}
          </button>
        </div>
      </div>
    );
  }

  const heading = 'mb-2 text-[17px] font-bold';
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-7 rounded-card border border-border bg-surface p-5 sm:p-7">
      <h2 className="text-[26px] leading-[1.2]">{place.category === 'cottage' || daily ? t('titleDaily') : t('title')}</h2>
      {services.length > 1 && (
        <fieldset>
          <legend className={heading}>{services.every((s) => s.mode === 'daily') ? t('house') : t('service')}</legend>
          <div className="flex flex-col gap-2">
            {services.map((s) => (
              <label key={s.id} className="choice flex items-center justify-between gap-4 px-4 py-3">
                <input type="radio" name="service" className="sr-only" checked={s.id === service.id} onChange={() => pickService(s)} />
                <span>
                  <span className="block font-bold">{s.name}</span>
                  {s.mode === 'fixed' && <span className="text-[14px]">{duration(s.durationMin)}</span>}
                </span>
                <span className="shrink-0 text-right tabular">{price(s)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {(service.mode === 'hourly' || resources.length > 1) && (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
          {service.mode === 'hourly' && (
            <Stepper
              label={t('duration')}
              value={units}
              text={duration(units * service.durationMin)}
              min={service.minUnits}
              max={service.maxUnits}
              onChange={(n) => {
                setUnits(n);
                setStartsAt(null);
              }}
            />
          )}
          {service.mode === 'hourly' && resources.length > 1 && (
            <Stepper
              label={t('seats')}
              value={seats}
              text={t('seatsCount', { n: seats })}
              min={1}
              max={Math.min(MAX_SEATS, resources.length)}
              onChange={(n) => {
                setSeats(n);
                if (n > 1) setResourceId('');
                setStartsAt(null);
              }}
            />
          )}
          {resources.length > 1 && seats === 1 && (
            <label className="min-w-44 flex-1">
              <span className="mb-1.5 block text-[15px] font-bold">{service.mode === 'fixed' ? t('who') : t('which')}</span>
              <select
                className="field"
                value={resourceId}
                onChange={(e) => {
                  setResourceId(e.target.value);
                  reset();
                }}
              >
                <option value="">{service.mode === 'fixed' ? t('anyone') : t('any')}</option>
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {daily ? (
        <fieldset>
          <legend className={heading}>{t('nights')}</legend>
          {nights.state === 'error' ? (
            <LoadError onRetry={() => setVersion((v) => v + 1)} />
          ) : (
            <NightPicker today={today} nights={nights.state === 'ready' ? nights.data : null} min={service.minUnits} max={service.maxUnits} value={stay} onChange={setStay} />
          )}
          <p className="mt-3 text-[15px] text-muted">{t('checkInOut', { in: hhmm(service.checkInMin), out: hhmm(service.checkOutMin) })}</p>
        </fieldset>
      ) : (
        <>
          <fieldset>
            <legend className={heading}>{t('date')}</legend>
            <div className="flex snap-x gap-2 overflow-x-auto p-0.5 pb-2">
              {days.map((d) => (
                <label key={d} className={`choice flex w-[68px] shrink-0 snap-start flex-col items-center px-1 py-2 ${open(d) ? '' : 'taken'}`}>
                  <input
                    type="radio"
                    name="day"
                    className="sr-only"
                    checked={d === date}
                    disabled={!open(d)}
                    onChange={() => {
                      setDate(d);
                      setStartsAt(null);
                    }}
                    aria-label={`${t(`weekdays.${weekdayIndex(d)}`)}, ${dayLabel(d, locale)}${open(d) ? '' : `, ${t('closed')}`}`}
                  />
                  <span className="text-[13px]" aria-hidden>
                    {t(`weekdaysShort.${weekdayIndex(d)}`)}
                  </span>
                  <span className="text-[20px] font-bold leading-tight tabular" aria-hidden>
                    {Number(d.slice(8))}
                  </span>
                  <span className="text-[12px]" aria-hidden>
                    {dayLabel(d, locale).split(' ')[1]!.slice(0, 3)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset aria-busy={slots.state === 'loading'}>
            <legend className={heading}>{t('time')}</legend>
            <div aria-live="polite" className="min-h-[104px]">
              {slots.state === 'loading' && <p className="py-3 text-muted">{t('loading')}</p>}
              {slots.state === 'error' && <LoadError onRetry={() => setVersion((v) => v + 1)} />}
              {slots.state === 'ready' && slots.data.slots.length === 0 && <p className="py-3 text-muted">{t('noTimes')}</p>}
              {slots.state === 'ready' &&
                [false, true].map((late) => {
                  const list = slots.data.slots.filter((s) => s.nextDay === late);
                  return (
                    list.length > 0 && (
                      <div key={String(late)} className={late ? 'mt-4' : ''}>
                        {late && <p className="mb-2 text-[15px] text-muted">{t('nextDay')}</p>}
                        <div className="grid max-h-[248px] grid-cols-4 gap-2 overflow-y-auto p-0.5 sm:grid-cols-5">
                          {list.map((s) => (
                            <button key={s.startsAt} type="button" aria-pressed={s.startsAt === startsAt} onClick={() => setStartsAt(s.startsAt)} className="choice min-h-11 tabular">
                              {s.time}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  );
                })}
            </div>
          </fieldset>
        </>
      )}

      {errors.form && (
        <p role="alert" className="rounded-button bg-danger/10 px-4 py-3 font-bold text-danger">
          {errors.form}
        </p>
      )}

      {chosen && (
        <div className="flex flex-col gap-4 border-t border-border pt-6">
          <p className="text-[19px] font-bold tabular">
            {daily ? `${dayLabel(stay!.from, locale)} – ${dayLabel(addDays(stay!.from, stay!.nights), locale)}, ${t('nightsCount', { n: stay!.nights })}` : `${dayLabel(tbilisiDate(chosen.startsAt), locale)}, ${slot?.time ?? ''}`}
            {total !== null && <span className="block text-[17px]">{money(total, locale)}</span>}
          </p>
          <div>
            <label className="mb-1.5 block text-[15px] font-bold" htmlFor="bk-name">
              {t('name')}
            </label>
            <input ref={nameRef} id="bk-name" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'bk-name-e' : undefined} />
            {errors.name && (
              <p id="bk-name-e" role="alert" className="mt-1 text-[15px] text-danger">
                {errors.name}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-[15px] font-bold" htmlFor="bk-phone">
              {t('phone')}
            </label>
            <input ref={phoneRef} id="bk-phone" className="field tabular" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="555 12 34 56" maxLength={24} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'bk-phone-e' : undefined} />
            {errors.phone && (
              <p id="bk-phone-e" role="alert" className="mt-1 text-[15px] text-danger">
                {errors.phone}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-[15px] font-bold" htmlFor="bk-note">
              {t('note')}
            </label>
            <input id="bk-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </div>
          <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-primary text-[18px]">
            {daily ? t('submitDaily') : t('submit')}
          </button>
          <p className="text-[14px] text-muted">
            {t.rich('consent', {
              terms: (c) => (
                <Link href="/pages/terms" target="_blank" className="link">
                  {c}
                </Link>
              ),
              privacy: (c) => (
                <Link href="/pages/privacy" target="_blank" className="link">
                  {c}
                </Link>
              ),
            })}
          </p>
        </div>
      )}
    </form>
  );
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('booking');
  return (
    <p role="alert" className="py-3">
      {t('loadError')}{' '}
      <button type="button" className="link" onClick={onRetry}>
        {t('retry')}
      </button>
    </p>
  );
}
