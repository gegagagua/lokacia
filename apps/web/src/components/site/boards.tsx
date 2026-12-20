import { useTranslations } from 'next-intl';

export type BoardKind = 'salon' | 'cafe' | 'cottage';
type State = 'free' | 'busy' | 'pick';
const CELL: Record<State, string> = { free: 'border border-border-strong bg-surface', busy: 'border taken', pick: 'bg-accent text-accent-contrast font-bold' };

const HOURS = ['11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
const SALON: State[][] = [
  ['busy', 'free', 'free', 'busy', 'pick', 'free'],
  ['busy', 'busy', 'busy', 'free', 'free', 'busy'],
  ['free', 'free', 'busy', 'busy', 'free', 'free'],
];
const BUSY_SEATS = [1, 2, 5, 9, 12];
const PICK_SEATS = [6, 7, 8];
const BUSY_NIGHTS = [4, 5, 6, 12, 13, 23, 24, 25, 26];
const PICK_NIGHTS = [16, 17, 18];

/** Example booking boards: the three ways a place can be booked. Illustrations, so screen readers get the caption instead. */
export function Board({ kind }: { kind: BoardKind }) {
  const t = useTranslations('site.boards');
  return (
    <figure className="rounded-card border border-border bg-surface p-4 sm:p-6">
      <div aria-hidden className="tabular">
        {kind === 'salon' && (
          <div className="grid grid-cols-[minmax(64px,auto)_repeat(3,1fr)] gap-1.5 text-[14px] sm:gap-2 sm:text-[15px]">
            <span />
            {[0, 1, 2].map((p) => (
              <span key={p} className="pb-1 text-center font-bold">
                {t(`salon.people.${p}`)}
              </span>
            ))}
            {HOURS.map((h, i) => [
              <span key={h} className="self-center text-muted">
                {h}
              </span>,
              ...SALON.map((row, p) => (
                <span key={`${h}${p}`} className={`grid h-10 place-items-center rounded-button sm:h-11 ${CELL[row[i]!]}`}>
                  {row[i] === 'busy' ? '' : h}
                </span>
              )),
            ])}
          </div>
        )}
        {kind === 'cafe' && (
          <div className="grid grid-cols-4 gap-x-3 gap-y-4 sm:gap-x-5">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <span key={n} className="flex flex-col items-center">
                <span className={`grid aspect-[4/3] w-full place-items-center rounded-[8px] text-[17px] ${CELL[PICK_SEATS.includes(n) ? 'pick' : BUSY_SEATS.includes(n) ? 'busy' : 'free']}`}>{n}</span>
                <span className="h-2 w-2 bg-border-strong" />
                <span className="h-1 w-2/5 rounded-full bg-border-strong" />
              </span>
            ))}
          </div>
        )}
        {kind === 'cottage' && (
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
              <span key={n} className={`grid aspect-square place-items-center rounded-[8px] text-[14px] sm:text-[15px] ${CELL[PICK_NIGHTS.includes(n) ? 'pick' : BUSY_NIGHTS.includes(n) ? 'busy' : 'free']}`}>
                {n}
              </span>
            ))}
          </div>
        )}
      </div>
      <figcaption className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-muted">
        <span>{t('example')}</span>
        {kind !== 'salon' && (
          <span className="flex items-center gap-2 font-bold text-text">
            <span aria-hidden className="size-4 rounded-[4px] bg-accent" />
            {t(`${kind}.summary`)}
          </span>
        )}
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-4 rounded-[4px] border border-border-strong bg-surface" />
          {t('free')}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="taken size-4 rounded-[4px] border" />
          {t('busy')}
        </span>
      </figcaption>
    </figure>
  );
}
