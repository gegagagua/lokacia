import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { OG_SIZE, ogFonts } from '@/components/portal/og/og-drawing';

export const alt = 'lokacia.ge';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The address plate, as on the home page. */
export default async function Image() {
  const [fonts, t] = await Promise.all([ogFonts(), getTranslations('site')]);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#F3F6FC', padding: 48, fontFamily: 'Noto Sans Georgian' }}>
        <div style={{ flex: 1, display: 'flex', background: '#123F9C', borderRadius: 44, padding: 14 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: '7px solid #fff', borderRadius: 32, padding: '50px 60px', color: '#fff' }}>
            <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, letterSpacing: -2 }}>lokacia.ge</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>{t('hero.title')}</div>
              <div style={{ display: 'flex', fontSize: 30, lineHeight: 1.4 }}>{t('footer.tagline')}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
