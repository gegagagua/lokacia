'use client';
import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SERVICE_MODES, type PlaceServiceDto, type ServiceMode } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import { apiFetch } from '@/lib/api-client';
import { durationParts, minutesToTime, money, timeToMinutes } from '@/lib/when';
import { Sel } from './calendar';
import { usePlace } from './shell';
import { Check, Field, Modal, toMinor, useAction } from './ui';

export function ServicesEditor() {
  const t = useTranslations('panel.services');
  const b = useTranslations('booking');
  const locale = toAppLocale(useLocale());
  const { place } = usePlace();
  const [edit, setEdit] = React.useState<PlaceServiceDto | 'new' | null>(null);
  const unit = (s: PlaceServiceDto) => {
    if (s.mode === 'daily') return b('perNight');
    const [k, n] = durationParts(s.durationMin, locale);
    return b(k, { n });
  };
  return (
    <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[1.3fr_1fr]">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px]">{t('title')}</h2>
          <button type="button" className="btn btn-primary" onClick={() => setEdit('new')}>
            {t('add')}
          </button>
        </div>
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {place.services.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-bold [overflow-wrap:anywhere]">{s.name}</p>
                <p className="text-muted">
                  {s.priceMinor === null ? b('priceAsk') : money(s.priceMinor, locale)}, {unit(s)}
                </p>
              </div>
              <button type="button" className="btn btn-quiet min-h-11 px-4 text-[15px]" aria-label={`${t('edit')}: ${s.name}`} onClick={() => setEdit(s)}>
                {t('edit')}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Resources />
      {edit && <ServiceForm service={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ServiceForm({ service, onClose }: { service: PlaceServiceDto | null; onClose: () => void }) {
  const t = useTranslations('panel.services');
  const p = useTranslations('panel');
  const { place, reload } = usePlace();
  const { busy, run } = useAction();
  const [f, setF] = React.useState({
    name: service?.name ?? '', description: service?.description ?? '', mode: service?.mode ?? place.services[0]?.mode ?? ('fixed' as ServiceMode), price: service?.priceMinor == null ? '' : String(service.priceMinor / 100),
    duration: String(service?.durationMin ?? 60), min: String(service?.minUnits ?? 1), max: String(service?.maxUnits ?? 6), checkIn: minutesToTime(service?.checkInMin ?? 840), checkOut: minutesToTime(service?.checkOutMin ?? 720), who: service?.resourceIds ?? [],
  });
  const [sure, setSure] = React.useState(false);
  const url = `/my/places/${place.id}/services`;
  const done = (fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      await reload();
    }, p('saved')).then((ok) => ok && onClose());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fixed = f.mode === 'fixed';
    void done(() =>
      apiFetch(service ? `${url}/${service.id}` : url, {
        method: service ? 'PUT' : 'POST',
        body: { name: f.name, description: f.description || null, mode: f.mode, priceMinor: toMinor(f.price), durationMin: f.mode === 'daily' ? 1440 : Number(f.duration) || 60, minUnits: fixed ? 1 : Number(f.min) || 1, maxUnits: fixed ? 1 : Number(f.max) || 1, checkInMin: timeToMinutes(f.checkIn), checkOutMin: timeToMinutes(f.checkOut), resourceIds: f.who, active: true },
      }),
    );
  };
  const text = (k: 'name' | 'description' | 'price' | 'duration' | 'min' | 'max' | 'checkIn' | 'checkOut') => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value })) });
  return (
    <Modal title={service ? service.name : t('add')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label={t('name')}>
          <input className="field" required maxLength={80} {...text('name')} />
        </Field>
        <Field label={t('description')}>
          <input className="field" maxLength={300} {...text('description')} />
        </Field>
        <Field label={t('mode')}>
          <Sel value={f.mode} onChange={(v) => setF({ ...f, mode: v as ServiceMode })} options={SERVICE_MODES.map((m) => [m, t(`modes.${m}`)] as const)} />
        </Field>
        <Field label={t('price')}>
          <input className="field tabular" inputMode="decimal" {...text('price')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {f.mode !== 'daily' && (
            <Field label={t(f.mode === 'fixed' ? 'duration' : 'unit')} className="col-span-2">
              <input className="field tabular" type="number" min={5} max={1440} step={5} required {...text('duration')} />
            </Field>
          )}
          {f.mode !== 'fixed' && (
            <>
              <Field label={t('min')}>
                <input className="field tabular" type="number" min={1} max={30} required {...text('min')} />
              </Field>
              <Field label={t('max')}>
                <input className="field tabular" type="number" min={1} max={30} required {...text('max')} />
              </Field>
            </>
          )}
          {f.mode === 'daily' && (
            <>
              <Field label={t('checkIn')}>
                <input className="field tabular" type="time" required {...text('checkIn')} />
              </Field>
              <Field label={t('checkOut')}>
                <input className="field tabular" type="time" required {...text('checkOut')} />
              </Field>
            </>
          )}
        </div>
        {place.resources.length > 1 && (
          <fieldset>
            <legend className="text-[15px] font-bold">{t('who')}</legend>
            <p className="text-[14px] text-muted">{t('whoHint')}</p>
            <div className="mt-1 grid max-h-56 grid-cols-2 gap-x-4 overflow-y-auto">
              {place.resources.map((r) => (
                <Check key={r.id} label={r.name} checked={f.who.includes(r.id)} onChange={(e) => setF({ ...f, who: e.target.checked ? [...f.who, r.id] : f.who.filter((x) => x !== r.id) })} />
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
            {p('save')}
          </button>
          {service &&
            (sure ? (
              <button type="button" autoFocus className="btn bg-danger text-bg" disabled={busy} onClick={() => done(() => apiFetch(`${url}/${service.id}`, { method: 'DELETE' }))}>
                {t('deleteSure', { name: service.name })}
              </button>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={() => setSure(true)}>
                {t('delete')}
              </button>
            ))}
        </div>
      </form>
    </Modal>
  );
}

function Resources() {
  const t = useTranslations('panel.services');
  const p = useTranslations('panel');
  const { place, reload } = usePlace();
  const { busy, run } = useAction();
  const [name, setName] = React.useState('');
  const [edit, setEdit] = React.useState<{ id: string; name: string; active: boolean } | null>(null);
  const url = `/my/places/${place.id}/resources`;
  const act = (fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      await reload();
    }, p('saved'));
  return (
    <section>
      <h2 className="text-[22px]">{t('resources')}</h2>
      <p className="text-muted">
        {t('resourcesHint')} {t('limit', { n: place.resources.filter((r) => r.active).length, max: place.maxResources })}
      </p>
      <ul className="mt-4 max-h-[480px] divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface">
        {place.resources.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-2">
            <span className={`[overflow-wrap:anywhere] ${r.active ? '' : 'text-muted'}`}>
              {r.name}
              {!r.active && `, ${t('hidden')}`}
            </span>
            <button type="button" className="link py-2 text-[15px]" aria-label={`${t('edit')}: ${r.name}`} onClick={() => setEdit(r)}>
              {t('edit')}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void act(() => apiFetch(url, { method: 'POST', body: { name } })).then((ok) => ok && setName(''));
        }}
      >
        <input aria-label={t('resourceName')} placeholder={t('resourceName')} className="field" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn btn-quiet shrink-0" disabled={busy}>
          {t('addResource')}
        </button>
      </form>
      {edit && (
        <Modal title={t('edit')} onClose={() => setEdit(null)}>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void act(() => apiFetch(`${url}/${edit.id}`, { method: 'PUT', body: { name: edit.name, active: edit.active } })).then((ok) => ok && setEdit(null));
            }}
          >
            <Field label={t('resourceName')}>
              <input className="field" required maxLength={60} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Check label={p('page.active')} checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {p('save')}
              </button>
              <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => act(() => apiFetch(`${url}/${edit.id}`, { method: 'DELETE' })).then((ok) => ok && setEdit(null))}>
                {t('delete')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
