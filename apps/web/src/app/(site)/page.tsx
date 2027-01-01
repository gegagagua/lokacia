import { getTranslations } from 'next-intl/server';
import { PLACE_PLAN_INFO, PLACE_PLANS } from '@lokacia/contracts/core';
import { JsonLd, pageMetadata } from '@/components/portal/seo';
import { CityHero } from '@/components/site/city-hero';
import { Faq } from '@/components/site/faq';
import { NamePlate } from '@/components/site/name-plate';
import { NewsVideo } from '@/components/site/news-video';
import { PlaceCards } from '@/components/site/place-cards';
import { Pricing } from '@/components/site/pricing';
import { Story } from '@/components/site/story';
import { ClientMessages } from '@/i18n/messages-provider';
import { withBase } from '@/lib/base-path';
import { listPins } from '@/lib/places';
import { SITE_NAME, SITE_URL, SOCIAL } from '@/lib/site';

export async function generateMetadata() {
  const t = await getTranslations('site.meta');
  const meta = await pageMetadata({ title: t('title'), description: t('description'), path: '/' });
  return { ...meta, title: { absolute: `${t('title')} | ${SITE_NAME}` } };
}

export default async function Home() {
  const [t, m] = await Promise.all([getTranslations('site'), getTranslations('site.meta')]);
  return (
    <>
      <ClientMessages only={['site.city', 'site.nearby', 'site.categories', 'site.places']}>
        <CityHero initial={await listPins()} />
      </ClientMessages>

      <PlaceCards />

      <Story />

      <section className="container-page py-16 md:py-24">
        <h2 className="text-[30px] leading-[1.2] md:text-[44px]">{t('steps.title')}</h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
          {[0, 1, 2].map((i) => (
            <li key={i} className="border-t border-border-strong pt-5">
              <span aria-hidden className="text-[44px] leading-none text-accent tabular">
                {i + 1}
              </span>
              <h3 className="mt-4 text-[21px]">{t(`steps.items.${i}.title`)}</h3>
              <p className="mt-1 max-w-[42ch] text-muted">{t(`steps.items.${i}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="border-t border-border">
        <NewsVideo />
      </div>
      <div className="border-t border-border">
        <Pricing />
      </div>
      <div className="border-t border-border">
        <Faq />
      </div>
      <section className="relative isolate overflow-hidden bg-[#0e0f1a]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed picture, already the right size */}
        <img src={withBase('/city/dark.webp')} srcSet={`${withBase('/city/dark-720.webp')} 720w, ${withBase('/city/dark-1080.webp')} 1080w, ${withBase('/city/dark.webp')} 1440w`} sizes="100vw" alt="" width={1440} height={960} loading="lazy" decoding="async" className="city-back absolute inset-0 -z-10 h-full w-full object-cover opacity-70" />
        <div className="container-page py-20 md:py-32">
          <ClientMessages only={['site.hero']}>
            <NamePlate title={t('final.title')} />
          </ClientMessages>
        </div>
      </section>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png`, ...(SOCIAL.length ? { sameAs: SOCIAL.map((x) => x.url) } : {}) },
            { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, inLanguage: ['ka', 'en', 'ru'], publisher: { '@id': `${SITE_URL}/#org` } },
            {
              '@type': 'SoftwareApplication',
              name: SITE_NAME,
              description: m('description'),
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web',
              offers: PLACE_PLANS.map((p) => ({ '@type': 'Offer', name: t(`pricing.plans.${p}.name`), price: PLACE_PLAN_INFO[p].priceMinor / 100, priceCurrency: 'GEL' })),
            },
          ],
        }}
      />
    </>
  );
}
