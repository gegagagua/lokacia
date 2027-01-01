import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/portal/seo';
import { withBase } from '@/lib/base-path';
import { NEWS_VIDEO, SITE_NAME, SITE_URL, absUrl } from '@/lib/site';
import { ev } from '@/lib/track';

/**
 * The launch news with its video. Nothing of the film is fetched until the visitor presses play (`preload="none"`), so the
 * section costs one small poster picture. The film has no speech and its captions are part of the picture.
 */
export async function NewsVideo() {
  const t = await getTranslations('site.news');
  const v = NEWS_VIDEO;
  return (
    <section className="container-page grid items-center gap-8 py-16 md:grid-cols-[1fr_1.2fr] md:gap-14 md:py-24">
      <div>
        <p className="text-[15px] text-accent">{t('label')}</p>
        <h2 className="mt-2 max-w-[18ch] text-[30px] leading-[1.2] md:text-[44px]">{t('title')}</h2>
        <p className="mt-4 max-w-[46ch] text-[17px] text-muted">{t('text')}</p>
        <a href={v.facebook} target="_blank" rel="noopener" {...ev('social_open', { network: 'facebook', where: 'news' })} className="mt-5 inline-flex min-h-11 items-center text-[15px] underline underline-offset-4 hover:text-accent">
          {t('onFacebook')} ↗
        </a>
      </div>
      <video controls playsInline preload="none" poster={withBase(v.poster)} width={v.width} height={v.height} aria-label={t('title')} {...ev('news_video')} className="aspect-video h-auto w-full rounded-[14px] border border-border bg-surface-2">
        <source src={withBase(v.src)} type="video/mp4" />
      </video>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'VideoObject',
          name: t('title'),
          description: t('text'),
          thumbnailUrl: absUrl(v.poster),
          contentUrl: absUrl(v.src),
          uploadDate: `${v.date}T00:00:00+04:00`,
          duration: `PT${v.seconds}S`,
          publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        }}
      />
    </section>
  );
}
