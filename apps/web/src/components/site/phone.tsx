import { getTranslations } from 'next-intl/server';

const DAYS = [23, 24, 25, 26, 27];
const TIMES = ['12:00', '13:30', '14:00', '15:00', '16:30', '18:00'];
const TAKEN = ['13:30', '16:30'];

/** What a client sees, drawn with the same pieces as the real page. The reminder slides in once after load. */
export async function Phone() {
  const [t, b, people] = await Promise.all([getTranslations('site.phone'), getTranslations('booking'), getTranslations('site.boards.salon.people')]);
  return (
    <figure className="relative mx-auto w-[300px] sm:w-[320px]">
      <figcaption className="sr-only">{t('caption')}</figcaption>
      <div aria-hidden className="rounded-[44px] bg-[#0d1b33] p-[10px] shadow-[0_30px_60px_-20px_rgb(13_27_51/0.55)]">
        <div className="overflow-hidden rounded-[34px] bg-bg px-4 pb-5 pt-5 text-[14px]">
          <div className="rounded-[12px] bg-[#123f9c] p-[3px]">
            <div className="rounded-[9px] border-[1.5px] border-white px-4 py-3 text-white">
              <p className="text-[20px] font-bold leading-tight">{t('name')}</p>
              <p className="text-[13px]">{t('address')}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-button bg-accent px-3.5 py-2.5 text-accent-contrast">
            <span className="font-bold">{t('service')}</span>
            <span className="tabular">50 ₾</span>
          </div>
          <p className="mb-1.5 mt-4 font-bold">{b('who')}</p>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`rounded-button px-3 py-2 ${i === 0 ? 'bg-accent font-bold text-accent-contrast' : 'border border-border-strong bg-surface'}`}>
                {people(String(i))}
              </span>
            ))}
          </div>
          <p className="mb-1.5 mt-4 font-bold">{b('date')}</p>
          <div className="grid grid-cols-5 gap-1.5 text-center tabular">
            {DAYS.map((d, i) => (
              <span key={d} className={`rounded-button py-1.5 leading-tight ${d === 25 ? 'bg-accent text-accent-contrast' : d === 27 ? 'border taken' : 'border border-border-strong bg-surface'}`}>
                <span className="block text-[11px]">{b(`weekdaysShort.${(i + 2) % 7}`)}</span>
                <span className="text-[16px] font-bold">{d}</span>
              </span>
            ))}
          </div>
          <p className="mb-1.5 mt-4 font-bold">{b('time')}</p>
          <div className="grid grid-cols-3 gap-1.5 text-center tabular">
            {TIMES.map((x) => (
              <span key={x} className={`rounded-button py-2 ${x === '15:00' ? 'bg-accent font-bold text-accent-contrast' : TAKEN.includes(x) ? 'border taken' : 'border border-border-strong bg-surface'}`}>
                {x}
              </span>
            ))}
          </div>
          <p className="mt-4 rounded-button bg-primary py-3 text-center text-[15px] font-bold text-primary-contrast">{b('submit')}</p>
        </div>
      </div>
      <p aria-hidden className="sms-in absolute -left-3 bottom-[44px] w-[236px] rounded-[18px] rounded-bl-[5px] border border-border bg-surface px-4 py-3 text-[14px] leading-snug shadow-[0_14px_30px_-10px_rgb(13_27_51/0.45)] lg:-left-24">
        {t('sms')}
      </p>
    </figure>
  );
}
