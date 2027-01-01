import { getTranslations } from 'next-intl/server';
import Link from '@/i18n/link';
import { SOCIAL } from '@/lib/site';
import { ev } from '@/lib/track';
import { tagId } from './google-tag';

export async function Footer() {
  const [t, n, c] = await Promise.all([getTranslations('site.footer'), getTranslations('site.nav'), getTranslations('site.categoriesPlural')]);
  const cols = [
    { title: t('owners'), links: [['/for/salon', n('forSalon')], ['/for/barber', c('barber')], ['/for/internet-cafe', n('forCafe')], ['/#pricing', n('pricing')]] },
    { title: t('clients'), links: [['/places', n('places')], ['/places/salon', c('salon')], ['/places/internet-cafe', c('internet_cafe')]] },
    { title: t('company'), links: [['/pages/terms', t('terms')], ['/pages/privacy', t('privacy')]] },
  ] as const;
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="text-[21px] font-bold tracking-tight">lokacia.ge</p>
          <p className="mt-1 max-w-[30ch] text-muted">{t('tagline')}</p>
          {SOCIAL.length > 0 && (
            <ul aria-label={t('social')} className="mt-3 flex flex-wrap gap-x-5">
              {SOCIAL.map((x) => (
                <li key={x.key}>
                  <a href={x.url} target="_blank" rel="noopener me" {...ev('social_open', { network: x.key, where: 'footer' })} className="inline-flex min-h-11 items-center text-[15px] text-muted hover:text-text hover:underline hover:underline-offset-4">
                    {x.name} ↗
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        {cols.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-[15px]">{col.title}</h2>
            <ul className="mt-2">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} prefetch={false} className="inline-block py-1.5 text-[15px] text-muted hover:text-text hover:underline hover:underline-offset-4">
                    {label}
                  </Link>
                </li>
              ))}
              {col.title === t('company') && tagId() && (
                <li>
                  <button type="button" data-consent="ask" className="inline-block cursor-pointer py-1.5 text-left text-[15px] text-muted hover:text-text hover:underline hover:underline-offset-4">
                    {t('cookies')}
                  </button>
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
