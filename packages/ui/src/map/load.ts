'use client';

/** MapLibre v6's module worker must be served from public/ (see scripts/copy-maplibre-worker.mjs). */
export async function loadMapLibre() {
  const ml = await import('maplibre-gl');
  if (!ml.getWorkerUrl?.()?.includes('/maplibre/')) ml.setWorkerUrl(`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/maplibre/maplibre-gl-worker.mjs`);
  return ml;
}

export function isDark() {
  if (typeof document === 'undefined') return false;
  const t = document.documentElement.dataset.theme;
  return t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
