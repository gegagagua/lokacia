import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { localizePath } from '@/i18n/locale';
import { ClientMessages } from '@/i18n/messages-provider';
import { getAppLocale } from '@/i18n/server';
import { getSession } from '@/lib/session';
import { LoginForm } from './login-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('panel.login');
  return { title: t('title'), robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/panel';
  if (await getSession()) redirect(localizePath(safeNext, await getAppLocale()));
  return (
    <div className="container-page max-w-lg py-12 md:py-20">
      <ClientMessages only={['panel.login']}>
        <LoginForm next={safeNext} />
      </ClientMessages>
    </div>
  );
}
