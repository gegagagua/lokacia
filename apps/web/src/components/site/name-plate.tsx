'use client';
import * as React from 'react';
import { useTranslations } from 'next-intl';
import { slugify } from '@lokacia/contracts/format';
import { useLocalizedPath } from '@/i18n/link';
import { ev } from '@/lib/track';
import { withBase } from '@/lib/base-path';

/** Typing a business name writes its link, the button carries the name into the sign-up form. */
export function NamePlate({ category, title }: { category?: string; title?: string }) {
  const t = useTranslations('site.hero');
  const lp = useLocalizedPath();
  const [name, setName] = React.useState('');
  const slug = slugify(name).slice(0, 40).replace(/-$/, '');
  return (
    <form action={withBase(lp('/panel/new'))} method="get" className={"plate px-6 py-9 sm:px-12 sm:py-14"}>
      {category && <input type="hidden" name="category" value={category} />}
      {title && <h2 className="mb-6 max-w-[24ch] text-[26px] leading-[1.2] md:text-[34px]">{title}</h2>}
      <p aria-live="polite" className="text-[clamp(26px,6.6vw,64px)] leading-[1.15] tracking-tight [overflow-wrap:anywhere]">
        <span className="text-[#b4b9d6]">lokacia.ge/</span>
        <wbr />
        <strong className="font-medium">{slug || t('placeholder')}</strong>
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
        <label className="min-w-0 flex-1 sm:max-w-md">
          <span className="sr-only">{t('label')}</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" placeholder={t('inputHint')} className="field h-full border-white bg-white text-[#15172b] placeholder:text-[#565b74]" />
        </label>
        <button type="submit" className="btn btn-accent" {...ev('cta_create', { where: category ? `owner_${category}` : 'hero' })}>
          {t('cta')}
        </button>
      </div>
      <p className="mt-4 text-[15px] text-[#c9cde3]">{t('note')}</p>
    </form>
  );
}
