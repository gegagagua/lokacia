import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Breadcrumbs, pageMetadata } from '@/components/portal/seo';

type Props = { params: Promise<{ page: string }> };
const PAGES = ['terms', 'privacy'] as const;
const find = (p: string) => PAGES.find((x) => x === p) ?? notFound();

export async function generateMetadata({ params }: Props) {
  const page = find((await params).page);
  const t = await getTranslations(`legal.${page}`);
  return pageMetadata({ title: t('title'), description: t('sections.0.text').slice(0, 155), path: `/pages/${page}` });
}

export default async function LegalPage({ params }: Props) {
  const page = find((await params).page);
  const [t, l, n] = await Promise.all([getTranslations(`legal.${page}`), getTranslations('legal'), getTranslations('site.nav')]);
  return (
    <article className="container-page pb-20 pt-6">
      <Breadcrumbs items={[{ name: n('home'), href: '/' }, { name: t('title'), href: `/pages/${page}` }]} />
      <h1 className="mt-8 text-[34px] leading-[1.15] tracking-tight md:text-[48px]">{t('title')}</h1>
      <p className="mt-2 text-muted">{l('updated')}</p>
      {(page === 'privacy' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map((i) => (
        <section key={i} className="mt-8 max-w-[68ch]">
          <h2 className="text-[21px]">{t(`sections.${i}.title`)}</h2>
          <p className="mt-2">{t(`sections.${i}.text`)}</p>
        </section>
      ))}
    </article>
  );
}
