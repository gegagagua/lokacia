import * as React from 'react';
import { cn } from '../lib/cn';
import { MARK_SVG_LIGHT } from './svg';

/** Mark: an enamelled address plate with a corner (a place, the letter L) and one dot (the visitor). See docs/BRAND.md. */
export function LogoMark({ size = 28, className, title = 'lokacia.ge' }: { size?: number; className?: string; title?: string }) {
  return (
    <svg width={Math.max(20, size)} height={Math.max(20, size)} viewBox="0 0 32 32" fill="none" {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })} className={className}>
      <rect x="1" y="4" width="30" height="24" rx="5" className="fill-[#123f9c] dark:fill-[#2a62d4]" />
      <rect x="3.1" y="6.1" width="25.8" height="19.8" rx="3.2" stroke="#fff" strokeWidth="1.3" />
      <path d="M10.5 10.2V21H18" stroke="#fff" strokeWidth="3.2" />
      <circle cx="21.6" cy="12.6" r="2.7" fill="var(--c-sulfur)" />
    </svg>
  );
}

export function LogoWordmark({ className, showGeorgian = true }: { className?: string; showGeorgian?: boolean }) {
  return (
    <span className={cn('inline-flex items-baseline gap-2 leading-none', className)}>
      <span className="compact text-[22px] font-semibold tracking-tight">lokacia</span>
      {showGeorgian && <span className="compact text-[15px] text-muted">ლოკაცია</span>}
    </span>
  );
}

/** Lockup with clear space = half the mark height. */
export function Logo({ className, size = 28, showGeorgian = true }: { className?: string; size?: number; showGeorgian?: boolean }) {
  return (
    <span className={cn('inline-flex items-center', className)} style={{ gap: size / 3 }}>
      <LogoMark size={size} className="text-primary" />
      <LogoWordmark showGeorgian={showGeorgian} />
    </span>
  );
}

export const LOGO_SVG = MARK_SVG_LIGHT;
