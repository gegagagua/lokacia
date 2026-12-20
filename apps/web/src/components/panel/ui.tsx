'use client';
import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ClientApiError } from '@/lib/api-client';

/** Label, control, hint and error with the right aria links. */
export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string | null; children: React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>>; className?: string }) {
  const id = React.useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-bold">
        {label}
      </label>
      {React.cloneElement(children, { id, 'aria-invalid': !!error, 'aria-describedby': error || hint ? `${id}-d` : undefined })}
      {(error || hint) && (
        <p id={`${id}-d`} className={`mt-1 text-[14px] ${error ? 'text-danger' : 'text-muted'}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Check({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" {...p} className="size-5 shrink-0 accent-[var(--primary)]" />
      <span>{label}</span>
    </label>
  );
}

/** Native dialog: focus trap, Escape and inert background come from the browser. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations('panel');
  const ref = React.useRef<HTMLDialogElement>(null);
  const id = React.useId();
  React.useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[92dvh] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-modal bg-surface p-5 text-text backdrop:bg-[var(--overlay)] sm:p-7"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={id} className="text-[23px] leading-[1.25]">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label={t('cancel')} className="choice -mr-1 -mt-1 grid size-11 shrink-0 place-items-center">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden stroke="currentColor" strokeWidth="2.2">
            <path d="m2 2 12 12M14 2 2 14" />
          </svg>
        </button>
      </div>
      {children}
    </dialog>
  );
}

const NoticeCtx = React.createContext<(text: string, bad?: boolean) => void>(() => undefined);
export const useNotice = () => React.useContext(NoticeCtx);
export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [n, setN] = React.useState<{ text: string; bad?: boolean; key: number } | null>(null);
  const push = React.useCallback((text: string, bad?: boolean) => setN({ text, bad, key: Date.now() }), []);
  React.useEffect(() => {
    if (!n) return;
    const id = setTimeout(() => setN(null), n.bad ? 8000 : 3500);
    return () => clearTimeout(id);
  }, [n]);
  return (
    <NoticeCtx.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex justify-center px-4">
        {n && <p className={`rounded-button px-5 py-3 font-bold shadow-lg ${n.bad ? 'bg-danger text-bg' : 'bg-text text-bg'}`}>{n.text}</p>}
      </div>
    </NoticeCtx.Provider>
  );
}

/** Runs a request, shows the server's explanation when it fails. Returns whether it worked. */
export function useAction() {
  const t = useTranslations('panel');
  const notice = useNotice();
  const [busy, setBusy] = React.useState(false);
  const run = React.useCallback(
    async (fn: () => Promise<unknown>, ok?: string) => {
      setBusy(true);
      try {
        await fn();
        if (ok) notice(ok);
        return true;
      } catch (e) {
        const first = e instanceof ClientApiError ? e.problem?.errors?.[0]?.message : undefined;
        notice(first ? first : e instanceof ClientApiError && e.status < 500 ? e.message : t('error'), true);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [notice, t],
  );
  return { busy, run };
}

export const toMinor = (v: string): number | null => {
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return v.trim() === '' || !Number.isFinite(n) || n < 0 ? null : Math.round(n * 100);
};
