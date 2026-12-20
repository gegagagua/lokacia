import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Breadcrumbs, pageMetadata } from '@/components/portal/seo';
import { Board, type BoardKind } from '@/components/site/boards';
import { Faq } from '@/components/site/faq';
import { NamePlate } from '@/components/site/name-plate';
import { Pricing } from '@/components/site/pricing';
import { ClientMessages } from '@/i18n/messages-provider';
import { categoryFromPath, OWNER_PAGES } from '@/lib/categories';

type Props = { params: Promise<{ category: string }> };
const BOARD: Record<(typeof OWNER_PAGES)[number], BoardKind> = { salon: 'salon', barber: 'salon', internet_cafe: 'cafe', cottage: 'cottage' };

async function owner(params: Props['params']) {
  const c = categoryFromPath((await params).category);
  const found = OWNER_PAGES.find((x) => x === c);
  if (!found) notFound();
  return found;
}

export async function generateMetadata({ params }: Props) {
  const c = await owner(params);
  const t = await getTranslations(`site.owners.${c}`);
  return pageMetadata({ title: t('title'), description: t('description'), path: `/for/${(await params).category}` });
}

export default async function OwnerLanding({ params }: Props) {
  const c = await owner(params);
  const [t, o, n] = await Promise.all([getTranslations(`site.owners.${c}`), getTranslations('site.owners'), getTranslations('site.nav')]);
  return (
    <>
      <section className="container-page pb-16 pt-6 md:pb-20">
        <Breadcrumbs items={[{ name: n('home'), href: '/' }, { name: t('title'), href: `/for/${(await params).category}` }]} />
        <h1 className="mt-8 max-w-[20ch] text-[36px] leading-[1.12] tracking-tight md:text-[56px]">{t('title')}</h1>
        <p className="mb-8 mt-5 max-w-[54ch] text-[18px] text-muted md:mb-10 md:text-[20px]">{t('lead')}</p>
        <ClientMessages only={['site.hero']}>
          <NamePlate category={c} />
        </ClientMessages>
      </section>
      <section className="border-y border-border bg-surface-2 py-16 md:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <dl className="flex flex-col gap-8">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <dt className="text-[20px] font-bold">{t(`points.${i}.title`)}</dt>
                <dd className="mt-1 max-w-[50ch] text-muted">{t(`points.${i}.text`)}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h2 className="mb-4 text-[20px]">{o('example')}</h2>
            <Board kind={BOARD[c]} />
          </div>
        </div>
      </section>
      <Pricing />
      <div className="border-t border-border">
        <Faq />
      </div>
    </>
  );
}
