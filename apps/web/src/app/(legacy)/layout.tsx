import '../globals.css';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { ThemeSync, ToastProvider } from '@lokacia/ui';
import { SiteFooter } from '@/components/shell/site-footer';
import { SiteHeader } from '@/components/shell/site-header';
import { AnalyticsBeacon } from '@/components/v2/analytics-beacon';
import { FeedbackWidget } from '@/components/v2/feedback-widget';
import { ImpersonationBanner } from '@/components/v2/impersonation-banner';
import { getAppLocale } from '@/i18n/server';

/** The earlier commercial-space portal. Every page in this group answers 404 unless LEGACY_PORTAL=true (same switch as the API). */
export default async function LegacyLayout({ children }: { children: React.ReactNode }) {
  if (process.env.LEGACY_PORTAL !== 'true') notFound();
  const [locale, messages] = await Promise.all([getAppLocale(), getMessages()]);
  return (
    <>
      <ThemeSync />
      <NextIntlClientProvider locale={locale} messages={messages}>
        <ToastProvider>
          <ImpersonationBanner />
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <FeedbackWidget />
          <AnalyticsBeacon />
        </ToastProvider>
      </NextIntlClientProvider>
    </>
  );
}
