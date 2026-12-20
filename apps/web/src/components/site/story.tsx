import { getTranslations } from 'next-intl/server';

const DAYS = [23, 24, 25, 26];
const TIMES = ['12:00', '13:30', '14:00', '15:00', '16:30', '18:00'];
const TAKEN = ['13:30', '16:30'];

/**
 * One booking told by scrolling: the phone starts tilted with its parts floating apart and closes into a finished booking.
 * Pure CSS (scroll timeline in globals.css); browsers without it and people who prefer less motion see a still, tilted phone.
 */
export async function Story() {
  const [t, p, b, people] = await Promise.all([getTranslations('site.story'), getTranslations('site.phone'), getTranslations('booking'), getTranslations('site.boards.salon.people')]);
  return (
    <section className="story bg-surface-2">
      <div className="container-page grid lg:grid-cols-2 lg:gap-16">
        <div className="max-lg:order-2 max-lg:grid max-lg:gap-10 max-lg:pb-16">
          <h2 className="sr-only">{t('title')}</h2>
          {[0, 1, 2].map((i) => (
            <div key={i} className="story-step flex flex-col justify-center lg:min-h-[72vh]">
              <h3 className="max-w-[16ch] text-[28px] leading-[1.18] md:text-[44px]">{t(`items.${i}.title`)}</h3>
              <p className="mt-4 max-w-[42ch] text-[17px] text-muted md:text-[19px]">{t(`items.${i}.text`)}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="flex justify-center py-16 lg:sticky lg:top-0 lg:h-screen lg:items-center lg:py-0">
            <figure className="phone-stage">
              <figcaption className="sr-only">{p('caption')}</figcaption>
              <div aria-hidden className="phone">
                <div className="phone-body" />
                <div className="phone-screen text-[13px]">
                  <div className="lift [--z:34px]">
                    <p className="text-[21px] font-bold leading-tight tracking-tight">{p('name')}</p>
                    <p className="text-muted">{p('address')}</p>
                  </div>
                  <div className="lift mt-4 flex justify-between rounded-[12px] bg-surface-2 px-3.5 py-3 [--z:74px]">
                    <span className="font-bold">
                      {p('service')}, {people('0')}
                    </span>
                    <span className="tabular">50 ₾</span>
                  </div>
                  <p className="mb-2 mt-5 font-bold">{b('date')}</p>
                  <div className="lift grid grid-cols-4 gap-1.5 text-center tabular [--z:108px]">
                    {DAYS.map((d, i) => (
                      <span key={d} className={`rounded-[10px] py-2 leading-tight ${d === 25 ? 'bg-accent text-accent-contrast' : 'bg-surface-2'}`}>
                        <span className="block text-[11px]">{b(`weekdaysShort.${(i + 2) % 7}`)}</span>
                        <span className="text-[15px] font-bold">{d}</span>
                      </span>
                    ))}
                  </div>
                  <p className="mb-2 mt-5 font-bold">{b('time')}</p>
                  <div className="lift grid grid-cols-3 gap-1.5 text-center tabular [--z:150px]">
                    {TIMES.map((x) => (
                      <span key={x} className={`rounded-[10px] py-2.5 ${x === '15:00' ? 'bg-accent text-accent-contrast' : TAKEN.includes(x) ? 'text-muted line-through' : 'bg-surface-2'}`}>
                        {x}
                      </span>
                    ))}
                  </div>
                  <p className="lift mt-5 rounded-[12px] bg-primary py-3 text-center text-[15px] font-bold text-primary-contrast [--z:60px]">{b('submit')}</p>
                </div>
                <p className="phone-sms phone-sms-1">{p('sms')}</p>
                <p className="phone-sms phone-sms-2">{t('reminder')}</p>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
