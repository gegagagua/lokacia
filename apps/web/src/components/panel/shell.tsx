'use client';
import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import type { PlaceOwnerDto } from '@lokacia/contracts/core';
import { toAppLocale } from '@lokacia/contracts/format';
import Link, { useLocalizedPath } from '@/i18n/link';
import { splitLocalePath } from '@/i18n/locale';
import { apiFetch, fetcher } from '@/lib/api-client';
import { stripBase, withBase } from '@/lib/base-path';
import { dayLabel, tbilisiDate } from '@/lib/when';
import { downloadPlate } from './qr-plate';
import { NoticeProvider, useNotice } from './ui';

type Ctx = { place: PlaceOwnerDto; places: PlaceOwnerDto[]; reload: () => Promise<unknown>; select: (id: string) => void };
const PlaceCtx = React.createContext<Ctx | null>(null);
export const usePlace = () => {
  const v = React.useContext(PlaceCtx);
  if (!v) throw new Error('usePlace outside the panel');
  return v;
};
const KEY = 'lk_place';

export function PanelShell({ isAdmin, children }: { isAdmin: boolean; children: React.ReactNode }) {
  return (
    <NoticeProvider>
      <Inner isAdmin={isAdmin}>{children}</Inner>
    </NoticeProvider>
  );
}

function Inner({ isAdmin, children }: { isAdmin: boolean; children: React.ReactNode }) {
  const t = useTranslations('panel');
  const b = useTranslations('booking');
  const router = useRouter();
  const lp = useLocalizedPath();
  const path = splitLocalePath(stripBase(usePathname())).path;
  const { data, error, mutate } = useSWR<PlaceOwnerDto[]>('/my/places', fetcher);
  const [id, setId] = React.useState<string | null>(null);
  React.useEffect(() => setId(localStorage.getItem(KEY)), []);
  const select = React.useCallback((v: string) => {
    localStorage.setItem(KEY, v);
    setId(v);
  }, []);
  const standalone = path === '/panel/new' || path === '/panel/admin';
  const empty = data?.length === 0;
  React.useEffect(() => {
    if (empty && !standalone) router.replace(lp(isAdmin ? '/panel/admin' : '/panel/new'));
  }, [empty, standalone, isAdmin, router, lp]);

  const place = data?.find((p) => p.id === id) ?? data?.[0];
  const tabs = [
    ...(place ? ([['/panel', 'calendar'], ['/panel/customers', 'customers'], ['/panel/services', 'services'], ['/panel/page', 'page'], ['/panel/plan', 'plan']] as const) : []),
    ...(isAdmin ? ([['/panel/admin', 'admin']] as const) : []),
  ];
  const logout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    window.location.href = withBase(lp('/'));
  };
  return (
    <div className="container-page pb-24 pt-6">
      {place && path !== '/panel/new' && <PlaceBar place={place} places={data!} onSelect={select} />}
      {tabs.length > 0 && path !== '/panel/new' && (
        <nav aria-label={t('title')} className="-mx-4 mb-8 mt-5 flex gap-1 overflow-x-auto border-b border-border px-4 md:mx-0 md:px-0">
          {tabs.map(([href, key]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className="whitespace-nowrap border-b-[3px] border-transparent px-3 py-3 text-muted hover:text-text aria-[current]:border-primary aria-[current]:font-bold aria-[current]:text-text">
              {t(`tabs.${key}`)}
            </Link>
          ))}
        </nav>
      )}
      {error && !data ? (
        <p role="alert" className="py-10">
          {t('error')}.{' '}
          <button type="button" className="link" onClick={() => mutate()}>
            {b('retry')}
          </button>
        </p>
      ) : standalone ? (
        children
      ) : place ? (
        <PlaceCtx.Provider value={{ place, places: data!, reload: () => mutate(), select }}>
          <React.Fragment key={place.id}>{children}</React.Fragment>
        </PlaceCtx.Provider>
      ) : (
        <p className="py-10 text-muted">{t('loading')}</p>
      )}
      <p className="mt-16 border-t border-border pt-5">
        <button type="button" className="link py-2" onClick={logout}>
          {t('logout')}
        </button>
      </p>
    </div>
  );
}

function PlaceBar({ place, places, onSelect }: { place: PlaceOwnerDto; places: PlaceOwnerDto[]; onSelect: (id: string) => void }) {
  const t = useTranslations('panel');
  const plans = useTranslations('site.pricing.plans');
  const locale = toAppLocale(useLocale());
  const notice = useNotice();
  const url = () => `${window.location.origin}${withBase(`/${place.slug}`)}`;
  const until = place.access === 'paid' ? place.paidUntil : place.trialEndsAt;
  const date = until ? dayLabel(tbilisiDate(until), locale, true) : '';
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        {places.length > 1 ? (
          <select aria-label={t('place')} value={place.id} onChange={(e) => onSelect(e.target.value)} className="field max-w-full text-[20px] font-bold">
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          <h1 className="text-[26px] leading-[1.2]">{place.name}</h1>
        )}
        <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted">
          <span>lokacia.ge/{place.slug}</span>
          <span className={place.access === 'ended' ? 'font-bold text-danger' : ''}>{place.access === 'trial' ? t('trial', { date }) : place.access === 'paid' ? t('paid', { plan: plans(`${place.plan}.name`), date }) : t('ended')}</span>
          {place.smsLimit > 0 && <span className="tabular">{t('smsUsed', { used: place.smsUsed, limit: place.smsLimit })}</span>}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {place.access === 'ended' && (
          <Link href="/panel/plan" className="btn btn-primary min-h-11 px-4 text-[15px]">
            {t('choosePlan')}
          </Link>
        )}
        <Link href={`/${place.slug}`} target="_blank" className="btn btn-quiet min-h-11 px-4 text-[15px]">
          {t('openPage')}
        </Link>
        <button type="button" className="btn btn-quiet min-h-11 px-4 text-[15px]" onClick={() => navigator.clipboard.writeText(url()).then(() => notice(t('copied')), () => notice(url()))}>
          {t('copy')}
        </button>
        <button type="button" className="btn btn-quiet min-h-11 px-4 text-[15px]" onClick={() => downloadPlate(place.name, place.slug, url()).catch(() => notice(t('error'), true))}>
          {t('qr')}
        </button>
        <Link href="/panel/new" className="btn btn-quiet min-h-11 px-4 text-[15px]">
          {t('addPlace')}
        </Link>
      </div>
    </div>
  );
}
