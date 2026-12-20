import { getTranslations } from 'next-intl/server';
import Link from '@/i18n/link';

export default async function NotFound() {
  const t = await getTranslations('site.errors');
  return (
    <section className="container-page flex-1 py-16 md:py-24">
      <p className="plate inline-block px-12 py-8 text-[56px] font-bold leading-none tabular md:text-[88px]" aria-hidden>
        404
      </p>
      <h1 className="mt-8 text-[30px] leading-[1.2] md:text-[40px]">{t('notFoundTitle')}</h1>
      <p className="mt-3 max-w-[50ch] text-[18px] text-muted">{t('notFoundText')}</p>
      <Link href="/" className="btn btn-primary mt-6">
        {t('home')}
      </Link>
    </section>
  );
}
