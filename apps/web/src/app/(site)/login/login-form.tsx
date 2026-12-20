'use client';
import * as React from 'react';
import { useTranslations } from 'next-intl';
import { normalizePhone } from '@lokacia/contracts/format';
import { useLocalizedPath } from '@/i18n/link';
import { apiFetch, ClientApiError } from '@/lib/api-client';
import { withBase } from '@/lib/base-path';

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations('panel.login');
  const lp = useLocalizedPath();
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState('');
  const [code, setCode] = React.useState('');
  const [devCode, setDevCode] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const codeRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    // null in production
    apiFetch<{ otpDevCode: string | null }>('/auth/providers').then((r) => setDevCode(r.otpDevCode), () => undefined);
  }, []);
  React.useEffect(() => {
    if (sentTo) codeRef.current?.focus();
  }, [sentTo]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ClientApiError ? (e.status < 500 ? e.message : e.status === 503 ? t('smsFailed') : t('error')) : t('error'));
      setBusy(false);
    }
  };
  const request = () => {
    const to = normalizePhone(phone);
    if (!to) return setError(t('invalid'));
    void run(async () => {
      await apiFetch('/auth/otp/request', { method: 'POST', body: { phone: to } });
      setSentTo(to);
      setBusy(false);
    });
  };
  const verify = () =>
    void run(async () => {
      await apiFetch('/auth/otp/verify', { method: 'POST', body: { phone: sentTo, code } });
      window.location.href = withBase(lp(next));
    });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) (sentTo ? verify : request)();
      }}
    >
      <h1 className="text-[36px] leading-[1.15] tracking-tight">{t('title')}</h1>
      <p className="mt-2 text-[17px] text-muted">{sentTo ? t('sent', { phone: sentTo }) : t('lead')}</p>
      <div className="mt-7">
        {sentTo ? (
          <label>
            <span className="mb-1.5 block font-bold">{t('code')}</span>
            <input ref={codeRef} className="field text-[22px] tracking-[0.3em] tabular" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-invalid={!!error} aria-describedby="login-error" />
          </label>
        ) : (
          <label>
            <span className="mb-1.5 block font-bold">{t('phone')}</span>
            <input className="field text-[18px] tabular" type="tel" inputMode="tel" autoComplete="tel" placeholder="555 12 34 56" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!error} aria-describedby="login-error" />
          </label>
        )}
        <p id="login-error" role="alert" className="mt-2 text-danger">
          {error}
        </p>
        {sentTo && devCode && <p className="mt-2 text-muted">{t('dev', { code: devCode })}</p>}
      </div>
      <button type="submit" disabled={busy || (!!sentTo && code.length !== 6)} aria-busy={busy} className="btn btn-primary mt-4 w-full">
        {sentTo ? t('verify') : t('send')}
      </button>
      {sentTo && (
        <p className="mt-4 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            className="link py-2"
            onClick={() => {
              setSentTo(null);
              setCode('');
              setError(null);
            }}
          >
            {t('change')}
          </button>
          <button type="button" className="link py-2" disabled={busy} onClick={request}>
            {t('resend')}
          </button>
        </p>
      )}
    </form>
  );
}
