import { ev } from '@/lib/track';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import Link from '@/i18n/link';
import { LogoMark } from '@lokacia/ui/brand';
import { LanguageLinks } from './language-links';

export async function Header() {
  const [t, jar] = await Promise.all([getTranslations('site.nav'), cookies()]);
  // a cookie check is enough to pick the label; the panel itself verifies the session
  const signedIn = jar.has('lk_at') || jar.has('lk_rt');
  const nav = [
    { href: '/places', label: t('places') },
    { href: '/for/salon', label: t('forSalon') },
    { href: '/for/internet-cafe', label: t('forCafe') },
    { href: '/#pricing', label: t('pricing') },
  ];
  const account = signedIn ? { href: '/panel', label: t('panel') } : { href: '/login', label: t('login') };
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="container-page flex min-h-16 items-center gap-6">
        <Link href="/" prefetch={false} className="flex items-center gap-2 py-2 text-[22px] font-bold tracking-tight">
          <LogoMark size={28} title="" />
          lokacia
        </Link>
        <nav aria-label={t('main')} className="hidden gap-6 whitespace-nowrap text-[15px] lg:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} prefetch={false} className="py-3 hover:underline hover:underline-offset-4">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden lg:block">
            <LanguageLinks label={t('language')} />
          </div>
          <Link href={account.href} prefetch={false} className="btn btn-quiet min-h-11 px-4 text-[15px]">
            {account.label}
          </Link>
          <Link href="/panel/new" prefetch={false} className="btn btn-primary min-h-11 whitespace-nowrap px-4 text-[15px] max-xl:hidden" {...ev('cta_create', { where: 'header' })}>
            {t('create')}
          </Link>
          <details className="group relative lg:hidden">
            <summary className="btn btn-quiet min-h-11 list-none px-3 [&::-webkit-details-marker]:hidden" aria-label={t('menu')}>
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden stroke="currentColor" strokeWidth="2">
                <path d="M2 5h16M2 10h16M2 15h16" />
              </svg>
            </summary>
            <div className="absolute right-0 z-50 mt-2 w-72 rounded-card border border-border bg-surface p-2 shadow-lg">
              <nav aria-label={t('main')} className="flex flex-col">
                {nav.map((n) => (
                  <Link key={n.href} href={n.href} prefetch={false} className="rounded-button px-3 py-3 hover:bg-surface-2">
                    {n.label}
                  </Link>
                ))}
              </nav>
              <div className="border-t border-border px-3 pb-2 pt-3">
                <LanguageLinks label={t('language')} />
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
