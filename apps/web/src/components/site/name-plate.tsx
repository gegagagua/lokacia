'use client';
import * as React from 'react';
import { useTranslations } from 'next-intl';
import { slugify } from '@lokacia/contracts/format';
import { useLocalizedPath } from '@/i18n/link';
import { withBase } from '@/lib/base-path';

/** The address plate: typing a business name engraves it, the button carries the name into the sign-up form. */
export function NamePlate({ category, className = '' }: { category?: string; className?: string }) {
  const t = useTranslations('site.hero');
  const lp = useLocalizedPath();
  const [name, setName] = React.useState('');
  const slug = slugify(name).slice(0, 40).replace(/-$/, '');
  return (
    <form action={withBase(lp('/panel/new'))} method="get" className={`plate px-6 py-8 sm:px-12 sm:py-12 ${className}`}>
      {category && <input type="hidden" name="category" value={category} />}
      <p aria-live="polite" className="text-[clamp(26px,6.6vw,64px)] leading-[1.15] tracking-tight [overflow-wrap:anywhere]">
        lokacia.ge/<wbr />
        <strong>{slug || t('placeholder')}</strong>
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
        <label className="min-w-0 flex-1 sm:max-w-md">
          <span className="sr-only">{t('label')}</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" placeholder={t('inputHint')} className="field h-full border-white bg-white text-[#0d1b33] placeholder:text-[#4b5a76]" />
        </label>
        <button type="submit" className="btn btn-accent">
          {t('cta')}
        </button>
      </div>
      <p className="mt-4 text-[15px]">{t('note')}</p>
    </form>
  );
}
