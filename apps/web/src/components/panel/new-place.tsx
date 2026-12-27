'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { mutate } from 'swr';
import { DEFAULT_HOURS, PLACE_CATEGORIES, TRIAL_MAX_RESOURCES, type PlaceCategory, type PlaceOwnerDto, type ServiceMode } from '@lokacia/contracts/core';
import { slugify } from '@lokacia/contracts/format';
import { useLocalizedPath } from '@/i18n/link';
import { apiFetch } from '@/lib/api-client';
import { RETIRED } from '@/lib/categories';
import { Check, Field, toMinor, useAction } from './ui';

type Row = { key: number; name: string; price: string; duration: string };
const MODE: Partial<Record<PlaceCategory, ServiceMode>> = { internet_cafe: 'hourly', cottage: 'daily', sport: 'hourly', rental: 'hourly', studio: 'hourly' };
const ROUND_THE_CLOCK = Array.from({ length: 7 }, () => ({ from: 0, to: 1440 }));
const slugOf = (name: string) => slugify(name).slice(0, 40).replace(/-$/, '');

export function NewPlace({ name: initialName, category: initialCategory }: { name: string; category: PlaceCategory }) {
  const t = useTranslations('panel.new');
  const c = useTranslations('site.categories');
  const router = useRouter();
  const lp = useLocalizedPath();
  const { busy, run } = useAction();
  const [category, setCategory] = React.useState(initialCategory);
  const [name, setName] = React.useState(initialName);
  const [slug, setSlug] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [resources, setResources] = React.useState('');
  const [seats, setSeats] = React.useState('10');
  const [houseOnly, setHouseOnly] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const mode = MODE[category] ?? 'fixed';
  const cafe = category === 'internet_cafe';
  const cottage = category === 'cottage';
  const defaultService = (k: PlaceCategory) => t(`serviceDefault.${k === 'salon' || k === 'barber' ? 'salon' : k === 'internet_cafe' || k === 'cottage' ? k : 'other'}`);
  const [services, setServices] = React.useState<Row[]>(() => [{ key: 0, name: defaultService(initialCategory), price: '', duration: '60' }]);
  const setRow = (key: number, patch: Partial<Row>) => setServices((s) => s.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const link = slug ?? slugOf(name);

  const [check, setCheck] = React.useState<{ slug: string; ok: boolean; reason?: string } | null>(null);
  React.useEffect(() => {
    if (!link) return;
    let live = true;
    const id = setTimeout(() => {
      apiFetch<{ ok: boolean; reason?: string }>(`/my/places/slug-check?slug=${encodeURIComponent(link)}`).then((r) => live && setCheck({ slug: link, ...r }), () => undefined);
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [link]);
  const current = check?.slug === link ? check : null;

  const names = cafe ? Array.from({ length: Math.min(TRIAL_MAX_RESOURCES, Math.max(0, Number(seats) || 0)) }, (_, i) => t('seatName', { n: i + 1 })) : resources.split(',').map((x) => x.trim()).filter(Boolean);
  const need = (v: string | boolean | number) => (tried && !v ? t('required') : null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const valid = name.trim().length > 1 && link && current?.ok !== false && phone.trim() && address.trim().length > 2 && names.length && services.every((s) => s.name.trim()) && (!cottage || houseOnly);
    if (!valid) return requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    void run(async () => {
      const place = await apiFetch<PlaceOwnerDto>('/my/places', {
        method: 'POST',
        body: {
          name: name.trim(), slug: link, category, phone, address: address.trim(), resources: names,
          hours: cafe || cottage ? ROUND_THE_CLOCK : DEFAULT_HOURS,
          services: services.map((s) => ({ name: s.name.trim(), priceMinor: toMinor(s.price), mode, durationMin: mode === 'daily' ? 1440 : mode === 'hourly' ? 60 : Number(s.duration) || 60 })),
        },
      });
      localStorage.setItem('lk_place', place.id);
      await mutate('/my/places');
      router.push(lp('/panel/page'));
    }, t('created'));
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex max-w-2xl flex-col gap-7">
      <div>
        <h1 className="text-[34px] leading-[1.15] tracking-tight">{t('title')}</h1>
        <p className="mt-2 text-[17px] text-muted">{t('lead')}</p>
      </div>
      <fieldset>
        <legend className="mb-2 text-[15px] font-bold">{t('category')}</legend>
        <div className="flex flex-wrap gap-2">
          {PLACE_CATEGORIES.filter((k) => !RETIRED.includes(k)).map((k) => (
            <label key={k} className="choice flex min-h-11 items-center px-4">
              <input
                type="radio"
                name="category"
                className="sr-only"
                checked={k === category}
                onChange={() => {
                  // keep what the owner typed; replace only our own suggestion
                  setServices((s) => s.map((r) => (r.name === defaultService(category) ? { ...r, name: defaultService(k) } : r)));
                  setCategory(k);
                }}
              />
              {c(k)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t('name')} error={need(name.trim().length > 1)}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" />
      </Field>
      <div>
        <div className="plate px-6 py-5 text-[clamp(18px,4.4vw,28px)] [overflow-wrap:anywhere]" aria-hidden>
          lokacia.ge/<strong>{link || '…'}</strong>
        </div>
        <Field className="mt-3" label={t('slug')} error={current && !current.ok ? t(current.reason === 'taken' ? 'slugTaken' : 'slugInvalid') : need(link)} hint={current?.ok ? t('slugFree') : t('slugInvalid')}>
          <input className="field" value={link} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} maxLength={40} autoCapitalize="none" spellCheck={false} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('phone')} error={need(phone.trim())}>
          <input className="field tabular" type="tel" inputMode="tel" autoComplete="tel" placeholder="555 12 34 56" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label={t('address')} hint={t('addressHint')} error={need(address.trim().length > 2)}>
          <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} autoComplete="street-address" />
        </Field>
      </div>
      {cafe ? (
        <Field label={t('resources.seats')} error={need(names.length)} className="max-w-60">
          <input className="field tabular" type="number" inputMode="numeric" min={1} max={TRIAL_MAX_RESOURCES} value={seats} onChange={(e) => setSeats(e.target.value)} />
        </Field>
      ) : (
        <Field label={t(`resources.${cottage ? 'cottage' : category === 'salon' || category === 'barber' ? 'salon' : 'other'}`)} hint={t(cottage ? 'resourcesHintCottage' : 'resourcesHint')} error={need(names.length)}>
          <input className="field" value={resources} onChange={(e) => setResources(e.target.value)} />
        </Field>
      )}
      <fieldset className="flex flex-col gap-4">
        {services.map((s) => (
          <div key={s.key} className={`grid gap-3 border-t border-border pt-4 ${mode === 'fixed' ? 'sm:grid-cols-[1fr_130px_150px]' : 'sm:grid-cols-[1fr_180px]'}`}>
            <Field label={t('service')} error={need(s.name.trim())}>
              <input className="field" value={s.name} maxLength={80} onChange={(e) => setRow(s.key, { name: e.target.value })} />
            </Field>
            <Field label={t(mode === 'daily' ? 'perNight' : mode === 'hourly' ? 'perHour' : 'servicePrice')}>
              <input className="field tabular" inputMode="decimal" value={s.price} onChange={(e) => setRow(s.key, { price: e.target.value })} />
            </Field>
            {mode === 'fixed' && (
              <Field label={t('duration')}>
                <input className="field tabular" type="number" inputMode="numeric" min={5} max={720} step={5} value={s.duration} onChange={(e) => setRow(s.key, { duration: e.target.value })} />
              </Field>
            )}
            {services.length > 1 && (
              <button type="button" className="link justify-self-start py-1 text-[15px]" onClick={() => setServices((x) => x.filter((r) => r.key !== s.key))}>
                {t('removeService')}
              </button>
            )}
          </div>
        ))}
        {services.length < 20 && (
          <button type="button" className="btn btn-quiet self-start" onClick={() => setServices((x) => [...x, { key: Math.max(...x.map((r) => r.key)) + 1, name: '', price: '', duration: '60' }])}>
            {t('addService')}
          </button>
        )}
      </fieldset>
      {cottage && (
        <div>
          <Check label={t('houseOnly')} checked={houseOnly} onChange={(e) => setHouseOnly(e.target.checked)} aria-invalid={tried && !houseOnly} />
          {tried && !houseOnly && <p className="text-[14px] text-danger">{t('required')}</p>}
        </div>
      )}
      <button type="submit" className="btn btn-primary text-[18px]" disabled={busy} aria-busy={busy}>
        {t('submit')}
      </button>
    </form>
  );
}
