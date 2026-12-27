'use client';
import { useLocale } from 'next-intl';
import { usePathname } from 'next/navigation';
import { LOCALE_COOKIE, LOCALES, localizePath, splitLocalePath } from '@/i18n/locale';

const NAMES = { ka: 'ქართული', en: 'English', ru: 'Русский' } as const;
const SHORT = { ka: 'ქარ', en: 'Eng', ru: 'Рус' } as const;

/** Plain links, so they work without JavaScript. The cookie remembers the choice for addresses without a language prefix. */
export function LanguageLinks({ label }: { label: string }) {
  const locale = useLocale();
  const { path } = splitLocalePath(usePathname());
  return (
    <nav aria-label={label} className="flex gap-1 text-[14px]">
      {LOCALES.map((l) => (
        <a
          key={l}
          href={localizePath(path, l)}
          hrefLang={l}
          lang={l}
          aria-label={NAMES[l]}
          aria-current={l === locale ? 'true' : undefined}
          onClick={() => (document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`)}
          // system font for the Russian label: otherwise three letters make every Georgian page download the Cyrillic font
          style={l === 'ru' && locale !== 'ru' ? { fontFamily: 'system-ui, sans-serif' } : undefined}
          className="rounded-button px-2.5 py-2 text-muted hover:text-text aria-[current]:font-bold aria-[current]:text-text aria-[current]:underline aria-[current]:underline-offset-4"
        >
          {SHORT[l]}
        </a>
      ))}
    </nav>
  );
}
