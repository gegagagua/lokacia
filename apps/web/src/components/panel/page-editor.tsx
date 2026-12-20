'use client';
import * as React from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { PLACE_CATEGORIES, type PlaceOwnerDto, type WeekHours } from '@lokacia/contracts/core';
import { currentPosition, PositionError } from '@/lib/geo';
import { apiFetch, uploadFile } from '@/lib/api-client';
import { minutesToTime, photoSize, timeToMinutes } from '@/lib/when';
import { Sel } from './calendar';
import { usePlace } from './shell';
import { Check, Field, useAction, useNotice } from './ui';

const MapView = dynamic(() => import('@lokacia/ui/map').then((m) => m.MapView), { ssr: false, loading: () => <div className="h-80 rounded-photo bg-surface-3" /> });
const TBILISI: [number, number] = [44.793, 41.715];

function useSave() {
  const t = useTranslations('panel');
  const { place, reload } = usePlace();
  const { busy, run } = useAction();
  const save = (body: Record<string, unknown>) =>
    run(async () => {
      await apiFetch(`/my/places/${place.id}`, { method: 'PATCH', body });
      await reload();
    }, t('saved'));
  return { busy, save };
}

export function PageEditor() {
  const { place } = usePlace();
  return (
    <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
      <div className="flex flex-col gap-14">
        <Photos place={place} />
        <Info place={place} />
      </div>
      <div className="flex flex-col gap-14">
        <Spot place={place} />
        <Hours place={place} />
        <Rules place={place} />
      </div>
    </div>
  );
}

/** The upload is processed in the background: wait until the resized files exist. */
async function uploadedUrl(id: string) {
  for (let i = 0; i < 40; i++) {
    const m = await apiFetch<{ status: string; url: string | null }>(`/media/${id}`);
    if (m.status === 'ready' && m.url) return m.url;
    if (m.status === 'failed') break;
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error('media');
}

function Photos({ place }: { place: PlaceOwnerDto }) {
  const t = useTranslations('panel.page');
  const p = useTranslations('panel');
  const notice = useNotice();
  const { busy, save } = useSave();
  const [uploading, setUploading] = React.useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const urls: string[] = [];
    try {
      for (const f of [...files].slice(0, 10 - place.photos.length)) urls.push(await uploadedUrl(await uploadFile(f, { kind: 'photo' })));
    } catch {
      notice(t('uploadError'), true);
    }
    if (urls.length) await save({ photos: [...place.photos, ...urls] });
    setUploading(false);
  };
  const wait = busy || uploading;
  return (
    <section>
      <h2 className="text-[22px]">{t('photos')}</h2>
      <p className="text-muted">{t('photosHint')}</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {place.photos.map((u, i) => (
          <li key={u}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized to webp by the media pipeline */}
            <img src={photoSize(u, 'sm')} alt="" width={480} height={320} className="aspect-[3/2] w-full rounded-photo object-cover" />
            <div className="mt-1 flex flex-wrap gap-x-4 text-[14px]">
              {i > 0 && (
                <button type="button" className="link py-1.5" disabled={wait} onClick={() => save({ photos: [u, ...place.photos.filter((x) => x !== u)] })}>
                  {t('makeFirst')}
                </button>
              )}
              <button type="button" className="link py-1.5" disabled={wait} onClick={() => save({ photos: place.photos.filter((x) => x !== u) })}>
                {t('removePhoto')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {place.photos.length < 10 && (
        <label className={`btn btn-quiet mt-4 focus-within:outline-2 focus-within:outline-focus ${wait ? 'pointer-events-none opacity-55' : ''}`}>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            multiple
            className="sr-only"
            disabled={wait}
            onChange={(e) => {
              void add(e.target.files);
              e.target.value = '';
            }}
          />
          {uploading ? p('loading') : t('addPhoto')}
        </label>
      )}
    </section>
  );
}

function Info({ place }: { place: PlaceOwnerDto }) {
  const t = useTranslations('panel.page');
  const n = useTranslations('panel.new');
  const p = useTranslations('panel');
  const c = useTranslations('site.categories');
  const { busy, save } = useSave();
  const [f, setF] = React.useState({ name: place.name, slug: place.slug, category: place.category as string, phone: place.phone, address: place.address, about: place.about ?? '', directions: place.directions ?? '', parking: place.parking ?? '', instagram: place.instagram ?? '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save(f);
      }}
    >
      <h2 className="text-[22px]">{t('info')}</h2>
      <Field label={n('name')}>
        <input className="field" required minLength={2} maxLength={80} value={f.name} onChange={set('name')} />
      </Field>
      <Field label={n('slug')} hint={n('slugInvalid')}>
        <input className="field" required maxLength={40} value={f.slug} onChange={set('slug')} autoCapitalize="none" spellCheck={false} />
      </Field>
      <Field label={n('category')}>
        <Sel value={f.category} onChange={(v) => setF((x) => ({ ...x, category: v }))} options={PLACE_CATEGORIES.map((k) => [k, c(k)] as const)} />
      </Field>
      <Field label={n('phone')}>
        <input className="field tabular" type="tel" required value={f.phone} onChange={set('phone')} />
      </Field>
      <Field label={n('address')}>
        <input className="field" required maxLength={160} value={f.address} onChange={set('address')} />
      </Field>
      <Field label={t('about')}>
        {(<textarea className="field min-h-32" maxLength={1500} value={f.about} onChange={set('about')} />) as never}
      </Field>
      <Field label={t('directions')}>
        <input className="field" maxLength={400} value={f.directions} onChange={set('directions')} />
      </Field>
      <Field label={t('parking')}>
        <input className="field" maxLength={200} value={f.parking} onChange={set('parking')} />
      </Field>
      <Field label={t('instagram')}>
        <input className="field" maxLength={80} value={f.instagram} onChange={set('instagram')} autoCapitalize="none" spellCheck={false} />
      </Field>
      <button type="submit" className="btn btn-primary self-start" disabled={busy} aria-busy={busy}>
        {p('save')}
      </button>
    </form>
  );
}

function Spot({ place }: { place: PlaceOwnerDto }) {
  const t = useTranslations('panel.page');
  const p = useTranslations('panel');
  const { busy, save } = useSave();
  const [pin, setPin] = React.useState(place.lat !== null && place.lng !== null ? { lat: place.lat, lng: place.lng } : null);
  const [center] = React.useState<[number, number]>(pin ? [pin.lng, pin.lat] : TBILISI);
  const notice = useNotice();
  const n = useTranslations('site.nearby');
  const [jump, setJump] = React.useState(0);
  const here = () =>
    currentPosition().then(
      (c) => {
        setPin(c);
        setJump((j) => j + 1);
      },
      (e) => notice(n(e instanceof PositionError ? e.reason : 'unavailable'), true),
    );
  return (
    <section>
      <h2 className="text-[22px]">{t('map')}</h2>
      <p className="text-muted">{t('mapHint')}</p>
      <MapView key={jump} center={jump && pin ? [pin.lng, pin.lat] : center} zoom={pin ? 15 : 11} draggablePin={pin} onPinMove={setPin} onMapClick={setPin} ariaLabel={t('map')} className="mt-4 h-80 w-full overflow-hidden rounded-photo" />
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" disabled={busy || !pin} onClick={() => pin && save({ lat: Number(pin.lat.toFixed(6)), lng: Number(pin.lng.toFixed(6)) })}>
          {p('save')}
        </button>
        <button type="button" className="btn btn-quiet" onClick={here}>
          {t('here')}
        </button>
      </div>
    </section>
  );
}

function Hours({ place }: { place: PlaceOwnerDto }) {
  const t = useTranslations('panel.page');
  const p = useTranslations('panel');
  const b = useTranslations('booking');
  const { busy, save } = useSave();
  const [week, setWeek] = React.useState<WeekHours>(place.hours);
  const set = (i: number, v: WeekHours[number]) => setWeek((w) => w.map((x, k) => (k === i ? v : x)));
  return (
    <section>
      <h2 className="text-[22px]">{t('hours')}</h2>
      <div className="mt-3 divide-y divide-border border-y border-border">
        {week.map((h, i) => {
          const all = !!h && h.from === 0 && h.to === 1440;
          const day = b(`weekdays.${i}`);
          return (
            <div key={i} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
              <div className="w-36">
                <Check label={day} checked={!!h} onChange={(e) => set(i, e.target.checked ? { from: 600, to: 1200 } : null)} />
              </div>
              {h ? (
                <>
                  {!all && (
                    <span className="flex items-center gap-2">
                      <input type="time" aria-label={`${day}, ${t('from')}`} className="field min-h-11 w-28 px-2 tabular" value={minutesToTime(h.from)} onChange={(e) => e.target.value && set(i, { ...h, from: timeToMinutes(e.target.value) })} />
                      –
                      <input type="time" aria-label={`${day}, ${t('to')}`} className="field min-h-11 w-28 px-2 tabular" value={minutesToTime(h.to)} onChange={(e) => e.target.value && set(i, { ...h, to: timeToMinutes(e.target.value) || 1440 })} />
                    </span>
                  )}
                  <Check label={t('allDay')} aria-label={`${day}, ${t('allDay')}`} checked={all} onChange={(e) => set(i, e.target.checked ? { from: 0, to: 1440 } : { from: 600, to: 1200 })} />
                </>
              ) : (
                <span className="text-muted">{b('closed')}</span>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={() => save({ hours: week })}>
        {p('save')}
      </button>
    </section>
  );
}

function Rules({ place }: { place: PlaceOwnerDto }) {
  const t = useTranslations('panel.page');
  const p = useTranslations('panel');
  const { busy, save } = useSave();
  const [f, setF] = React.useState({ step: String(place.slotStepMin), notice: String(place.minNoticeMin / 60), ahead: String(place.maxDaysAhead), remind: String(place.remindHours), ownerSms: place.ownerSms, active: place.active });
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save({ slotStepMin: Number(f.step), minNoticeMin: Math.round(Number(f.notice) * 60), maxDaysAhead: Number(f.ahead), remindHours: Number(f.remind), ownerSms: f.ownerSms, active: f.active });
      }}
    >
      <h2 className="text-[22px]">{t('rules')}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('step')}>
          <Sel value={f.step} onChange={(step) => setF({ ...f, step })} options={['10', '15', '20', '30', '60'].map((v) => [v, v] as const)} />
        </Field>
        <Field label={t('notice')}>
          <input className="field tabular" type="number" min={0} max={48} step={0.5} required value={f.notice} onChange={(e) => setF({ ...f, notice: e.target.value })} />
        </Field>
        <Field label={t('ahead')}>
          <input className="field tabular" type="number" min={1} max={180} required value={f.ahead} onChange={(e) => setF({ ...f, ahead: e.target.value })} />
        </Field>
        <Field label={t('remind')}>
          <input className="field tabular" type="number" min={0} max={48} required value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })} />
        </Field>
      </div>
      <div>
        <Check label={t('ownerSms')} checked={f.ownerSms} onChange={(e) => setF({ ...f, ownerSms: e.target.checked })} />
        <Check label={t('active')} checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
      </div>
      <button type="submit" className="btn btn-primary self-start" disabled={busy}>
        {p('save')}
      </button>
    </form>
  );
}
