'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import Link from '@/i18n/link';

export default function ErrorPage({ error, retry, reset }: { error: Error & { digest?: string }; retry?: () => void; reset?: () => void }) {
  const t = useTranslations('site.errors');
  useEffect(() => console.error(error), [error]);
  return (
    <section className="container-page flex-1 py-16 md:py-24" role="alert">
      <h1 className="text-[30px] leading-[1.2] md:text-[40px]">{t('errorTitle')}</h1>
      <p className="mt-3 max-w-[50ch] text-[18px] text-muted">{t('errorText')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={() => (retry ?? reset)?.()}>
          {t('retry')}
        </button>
        <Link href="/" className="btn btn-quiet">
          {t('home')}
        </Link>
      </div>
    </section>
  );
}
