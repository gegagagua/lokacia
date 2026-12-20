import { getTranslations } from 'next-intl/server';
import { PLACE_PLAN_INFO, PLACE_PLANS } from '@lokacia/contracts/core';
import { JsonLd, pageMetadata } from '@/components/portal/seo';
import { Board, type BoardKind } from '@/components/site/boards';
import { Faq } from '@/components/site/faq';
import { NamePlate } from '@/components/site/name-plate';
import { Nearby } from '@/components/site/nearby';
import { Phone } from '@/components/site/phone';
import { Pricing } from '@/components/site/pricing';
import { StreetMap } from '@/components/site/street-map';
import Link from '@/i18n/link';
import { ClientMessages } from '@/i18n/messages-provider';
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
      <section className="overflow-hidden">
        <div className="container-page grid pt-10 md:pt-16 lg:grid-cols-[1fr_320px] lg:gap-x-16">
          <div className="lg:pb-24">
            <h1 className="max-w-[13ch] text-[44px] leading-[1.06] tracking-tight sm:text-[60px] xl:text-[76px]">{t('hero.title')}</h1>
            <p className="mb-8 mt-5 max-w-[44ch] text-[18px] text-muted md:mb-12 md:text-[21px] md:leading-[1.55]">{t('hero.lead')}</p>
            {/* on wide screens the plate runs behind the phone, like a sign on the wall behind it */}
            <div className="lg:-mr-[384px]">
              <ClientMessages only={['site.hero']}>
                <NamePlate className="lg:pr-[424px] lg:[&>p:first-of-type]:text-[clamp(34px,3.7vw,48px)]" />
              </ClientMessages>
            </div>
          </div>
          <div className="relative z-10 -mb-6 mt-12 lg:mb-[-40px] lg:mt-2">
            <Phone />
          </div>
        </div>
      </section>

      <section className="relative z-20 border-y border-border bg-surface">
        <div className="container-page py-14 md:py-20">
          <ClientMessages only={['site.nearby', 'site.categories', 'site.places']}>
            <Nearby>
              <StreetMap />
            </Nearby>
          </ClientMessages>
        </div>
      </section>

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

      <section className="border-y border-border bg-surface-2">
        <div className="container-page py-16 md:py-24">
          <h2 className="text-[30px] leading-[1.2] md:text-[44px]">{t('steps.title')}</h2>
          {/* three doors on one street */}
          <ol className="mt-10 grid gap-8 max-md:border-l-2 max-md:border-border-strong max-md:pl-8 md:grid-cols-3 md:gap-10 md:border-t-2 md:border-border-strong">
            {[0, 1, 2].map((i) => (
              <li key={i} className="relative md:pt-10">
                <span aria-hidden className="house-number absolute max-md:-left-[55px] max-md:top-0 md:-top-[19px] md:left-0">
                  {i + 1}
                </span>
                <h3 className="text-[21px]">{t(`steps.items.${i}.title`)}</h3>
                <p className="mt-1 max-w-[42ch] text-muted">{t(`steps.items.${i}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-b border-border bg-surface">
        <div className="container-page grid items-center gap-8 py-16 md:grid-cols-2 md:gap-16 md:py-20">
          <div>
            <h2 className="text-[30px] leading-[1.2] md:text-[36px]">{t('sms.title')}</h2>
            <p className="mt-4 max-w-[50ch] text-[17px] text-muted">{t('sms.text')}</p>
          </div>
          <figure className="md:justify-self-end">
            <blockquote className="max-w-[360px] rounded-[22px] rounded-bl-[6px] bg-surface-3 px-5 py-4 text-[17px]">{t('sms.sample')}</blockquote>
            <figcaption className="mt-2 text-[14px] text-muted">{t('sms.sampleLabel')}</figcaption>
          </figure>
        </div>
      </section>

      <Pricing />
      <div className="border-t border-border">
        <Faq />
      </div>
      <section className="container-page pb-20">
        <div className="plate flex flex-col items-start gap-6 px-7 py-9 md:flex-row md:items-center md:justify-between md:px-12 md:py-12">
          <h2 className="max-w-[22ch] text-[26px] leading-[1.25] md:text-[36px]">{t('final.title')}</h2>
          <Link href="/panel/new" prefetch={false} className="btn btn-accent shrink-0">
            {t('nav.create')}
          </Link>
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
