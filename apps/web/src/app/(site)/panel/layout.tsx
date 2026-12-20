import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PanelShell } from '@/components/panel/shell';
import { localizePath } from '@/i18n/locale';
import { ClientMessages } from '@/i18n/messages-provider';
import { getAppLocale, getRequestPathname } from '@/i18n/server';
import { getSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('panel'))('title'), robots: { index: false, follow: false } };
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) {
    const search = (await headers()).get('x-lk-search') ?? '';
    redirect(`${localizePath('/login', await getAppLocale())}?next=${encodeURIComponent(`${await getRequestPathname()}${search}`)}`);
  }
  return (
    <ClientMessages only={['panel', 'booking', 'site.categories', 'site.nearby', 'site.pricing.plans']}>
      <PanelShell isAdmin={user.role === 'admin'}>{children}</PanelShell>
    </ClientMessages>
  );
}
