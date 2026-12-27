import { Footer } from '@/components/site/footer';
import { GoogleTag } from '@/components/site/google-tag';
import { Header } from '@/components/site/header';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <GoogleTag />
    </>
  );
}
