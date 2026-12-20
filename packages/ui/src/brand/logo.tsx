import * as React from 'react';
import { cn } from '../lib/cn';
import { MARK_SVG_LIGHT } from './svg';

/** Mark: a map pin as a leaf; the square corner is the place, the opening is the visitor. See docs/BRAND.md. */
export function LogoMark({ size = 28, className, title = 'lokacia.ge' }: { size?: number; className?: string; title?: string }) {
  return (
    <svg width={Math.max(20, size)} height={Math.max(20, size)} viewBox="0 0 32 32" fill="none" {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })} className={className}>
      <path d="M3 29V16A13 13 0 1 1 16 29Z" fill="var(--accent)" />
      <circle cx="16" cy="16" r="4.9" fill="var(--surface)" />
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
