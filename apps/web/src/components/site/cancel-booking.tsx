'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { apiFetch, ClientApiError } from '@/lib/api-client';

export function CancelBooking({ token }: { token: string }) {
  const t = useTranslations('booking');
  const router = useRouter();
  const [ask, setAsk] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/places/bookings/${token}/cancel`, { method: 'POST' });
      router.refresh();
    } catch (e) {
      setError(e instanceof ClientApiError && e.status < 500 ? e.message : t('error'));
      setBusy(false);
    }
  };
  if (!ask)
    return (
      <button type="button" className="btn btn-quiet" onClick={() => setAsk(true)}>
        {t('manage.cancel')}
      </button>
    );
  return (
    <div role="group" aria-label={t('manage.sure')}>
      <p className="mb-3 text-[18px] font-bold">{t('manage.sure')}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" autoFocus className="btn btn-primary" onClick={() => setAsk(false)}>
          {t('manage.no')}
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy} aria-busy={busy} onClick={cancel}>
          {t('manage.yes')}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
