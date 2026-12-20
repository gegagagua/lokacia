import { getTranslations } from 'next-intl/server';
import { PLACE_PLAN_INFO, PLACE_PLANS } from '@lokacia/contracts/core';
import { JsonLd, pageMetadata } from '@/components/portal/seo';
import { Board, type BoardKind } from '@/components/site/boards';
import { CityHero } from '@/components/site/city-hero';
import { Faq } from '@/components/site/faq';
import { NamePlate } from '@/components/site/name-plate';
import { Pricing } from '@/components/site/pricing';
import { Story } from '@/components/site/story';
import Link from '@/i18n/link';
import { ClientMessages } from '@/i18n/messages-provider';
import { withBase } from '@/lib/base-path';
import { listPins } from '@/lib/places';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export async function generateMetadata() {
  const t = await getTranslations('site.meta');
  const meta = await pageMetadata({ title: t('title'), description: t('description'), path: '/' });
  return { ...meta, title: { absolute: `${t('title')} | ${SITE_NAME}` } };
}

const BOARD_LINK: Record<BoardKind, string> = { salon: '/for/salon', cafe: '/for/internet-cafe', cottage: '/for/cottage' };

async function BoardText({ kind }: { kind: BoardKind }) {
  const t = await getTranslations('site.boards');
  return (
    <div>
      <h3 className="text-[24px] leading-[1.25] md:text-[28px]">{t(`${kind}.title`)}</h3>
      <p className="mt-3 max-w-[48ch] text-[17px] text-muted">{t(`${kind}.text`)}</p>
      <Link href={BOARD_LINK[kind]} prefetch={false} className="link mt-3 inline-block py-1">
        {t(`link.${kind}`)}
      </Link>
    </div>
  );
}

export default async function Home() {
  const [t, m] = await Promise.all([getTranslations('site'), getTranslations('site.meta')]);
  return (
    <>
      <ClientMessages only={['site.city', 'site.nearby', 'site.categories', 'site.places']}>
        <CityHero initial={await listPins()} />
      </ClientMessages>

      <section className="container-page py-16 md:py-24">
        <h2 className="max-w-[24ch] text-[30px] leading-[1.2] md:text-[44px]">{t('boards.title')}</h2>
        <div className="mt-10 grid items-center gap-6 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <BoardText kind="salon" />
          <Board kind="salon" />
        </div>
        <div className="mt-16 grid gap-x-10 gap-y-16 md:mt-20 lg:grid-cols-2">
          {(['cafe', 'cottage'] as const).map((kind) => (
            <div key={kind} className="flex flex-col gap-6">
              <BoardText kind={kind} />
              <div className="mt-auto">
                <Board kind={kind} />
              </div>
            </div>
          ))}
        </div>
      </section>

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
        <Pricing />
      </div>
      <div className="border-t border-border">
        <Faq />
      </div>
      <section className="relative isolate overflow-hidden bg-[#0e0f1a]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed picture, already the right size */}
        <img src={withBase('/city/dark.webp')} alt="" width={1440} height={960} loading="lazy" className="city-back absolute inset-0 -z-10 h-full w-full object-cover opacity-70" />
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
            { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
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
