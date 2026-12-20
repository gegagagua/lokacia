import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { OG_SIZE, ogFonts } from '@/components/portal/og/og-drawing';

export const alt = 'lokacia.ge';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The pin and the promise, as on the home page. */
export default async function Image() {
  const [fonts, t] = await Promise.all([ogFonts(), getTranslations('site')]);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#15172B', padding: '70px 80px', color: '#fff', fontFamily: 'Noto Sans Georgian' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 60 }}>
          <svg width="72" height="72" viewBox="0 0 32 32">
            <path d="M3 29V16A13 13 0 1 1 16 29Z" fill="#FF5C7C" />
            <circle cx="16" cy="16" r="4.9" fill="#15172B" />
          </svg>
          lokacia.ge
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', fontSize: 72, fontWeight: 700, lineHeight: 1.18 }}>{t('city.title')}</div>
          <div style={{ display: 'flex', fontSize: 32, color: '#C9CDE3' }}>{t('footer.tagline')}</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
