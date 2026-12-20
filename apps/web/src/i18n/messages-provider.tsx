import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { getAppLocale } from './server';

/** Sends only the listed namespaces to the browser (`site.nav`, `booking`). Server components always see every message. */
export async function ClientMessages({ only, children }: { only: string[]; children: React.ReactNode }) {
  const [locale, all] = await Promise.all([getAppLocale(), getMessages()]);
  const messages: Record<string, unknown> = {};
  for (const key of only) {
    const path = key.split('.');
    let from: unknown = all;
    let to = messages;
    path.forEach((k, i) => {
      from = (from as Record<string, unknown> | undefined)?.[k];
      if (i === path.length - 1) to[k] = from;
      else to = (to[k] ??= {}) as Record<string, unknown>;
    });
  }
  return (
    <NextIntlClientProvider locale={locale} messages={messages as AbstractIntlMessages}>
      {children}
    </NextIntlClientProvider>
  );
}
