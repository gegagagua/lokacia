import { useTranslations } from 'next-intl';

export type BoardKind = 'salon' | 'cafe' | 'cottage';

const HOURS = [11, 12, 13, 14, 15, 16];
/** [start row, length in rows, chosen] per stylist; a row is half an hour. */
const DAY: [number, number, boolean?][][] = [
  [[0, 2], [3, 4], [8, 2, true]],
  [[1, 3], [6, 2], [9, 3]],
  [[0, 4], [6, 3]],
];
const TINT = ['bg-[#e3e6f5] text-[#2f3565] dark:bg-[#2b3058] dark:text-[#cdd3f7]', 'bg-[#e2eee7] text-[#20513a] dark:bg-[#1f3a2d] dark:text-[#bfe6d0]', 'bg-[#f4ead9] text-[#644512] dark:bg-[#3d3019] dark:text-[#f0d9ae]'];
const PICK = 'bg-accent text-accent-contrast';
const BUSY_SEATS = [1, 2, 5, 9, 12, 14, 18];
const PICK_SEATS = [15, 16, 17];
const BUSY_NIGHTS = [4, 5, 6, 12, 13, 23, 24, 25, 26];

/** Example bookings for the three kinds of places. Illustrations, so screen readers get the caption instead. */
export function Board({ kind }: { kind: BoardKind }) {
  const t = useTranslations('site.boards');
  return (
    <figure className="tilt-in rounded-card bg-surface p-5 shadow-lg sm:p-7">
      <div aria-hidden className="text-[13px] tabular">
        {kind === 'salon' && (
          <div className="grid grid-cols-[44px_repeat(3,1fr)] gap-x-2">
            <span />
            {[0, 1, 2].map((p) => (
              <span key={p} className="flex items-center gap-2 pb-3 text-[14px] font-bold">
                <span className={`grid size-7 place-items-center rounded-full text-[12px] ${TINT[p]}`}>{t(`salon.people.${p}`)[0]}</span>
                {t(`salon.people.${p}`)}
              </span>
            ))}
            <div className="grid grid-rows-6 text-muted">
              {HOURS.map((h) => (
                <span key={h} className="h-[52px] border-t border-border pt-1">
                  {h}:00
                </span>
              ))}
            </div>
            {DAY.map((blocks, p) => (
              <div key={p} className="relative grid grid-rows-12 bg-[repeating-linear-gradient(var(--border)_0_1px,transparent_1px_52px)]">
                {blocks.map(([from, len, pick]) => (
                  <span key={from} style={{ gridRow: `${from + 1} / span ${len}` }} className={`mb-[3px] mt-[3px] flex flex-col rounded-[8px] px-2 py-1.5 ${pick ? PICK : TINT[p]}`}>
                    <span className="font-bold">{`${11 + Math.floor(from / 2)}:${from % 2 ? '30' : '00'}`}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
        {kind === 'cafe' && (
          <div className="grid gap-5">
            {[0, 1, 2].map((row) => (
              <div key={row} className="grid grid-cols-6 gap-1.5 border-b-[3px] border-surface-3 pb-1.5 sm:gap-2">
                {Array.from({ length: 6 }, (_, i) => row * 6 + i + 1).map((n) => (
                  <span key={n} className={`grid h-12 place-items-center rounded-[8px] text-[14px] sm:h-14 ${PICK_SEATS.includes(n) ? PICK : BUSY_SEATS.includes(n) ? 'text-muted line-through decoration-border-strong' : 'bg-surface-2'}`}>
                    {n}
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
        {kind === 'cottage' && (
          <div className="grid grid-cols-7 gap-y-1 text-[15px]">
            {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => (
              <span key={n} className={`grid h-11 place-items-center ${n === 16 ? `${PICK} rounded-l-[10px]` : n === 17 ? 'bg-accent-soft' : n === 18 ? `${PICK} rounded-r-[10px]` : BUSY_NIGHTS.includes(n) ? 'text-muted line-through decoration-border-strong' : ''}`}>
                {n}
              </span>
            ))}
          </div>
        )}
      </div>
      <figcaption className="mt-5 flex flex-wrap justify-between gap-x-5 gap-y-1 text-[14px] text-muted">
        <span>{t('example')}</span>
        {kind !== 'salon' && <span className="font-bold text-text">{t(`${kind}.summary`)}</span>}
      </figcaption>
    </figure>
  );
}
