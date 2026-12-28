import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/portal/seo';

const COUNT = 4;

export async function Faq() {
  const t = await getTranslations('site.faq');
  const items = Array.from({ length: COUNT }, (_, i) => ({ q: t(`items.${i}.q`), a: t(`items.${i}.a`) }));
  return (
    <section className="container-page grid gap-8 py-16 md:py-24 lg:grid-cols-[1fr_1.8fr]">
      <h2 className="text-[30px] leading-[1.2] md:text-[40px]">{t('title')}</h2>
      <div className="divide-y divide-border border-y border-border">
        {items.map((x) => (
          <details key={x.q} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[18px] font-bold [&::-webkit-details-marker]:hidden">
              {x.q}
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="shrink-0 text-primary transition-transform group-open:rotate-45" stroke="currentColor" strokeWidth="2.4">
                <path d="M9 2v14M2 9h14" />
              </svg>
            </summary>
            <p className="max-w-[65ch] pb-5 text-muted">{x.a}</p>
          </details>
        ))}
      </div>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }} />
    </section>
  );
}
