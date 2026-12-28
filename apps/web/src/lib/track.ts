/**
 * Analytics events (Google Analytics through the Google tag).
 * Nothing is sent unless the visitor agreed to Analytics and the tag is running: `window.lkTrack` is defined by the tag's
 * inline script (components/site/google-tag.tsx) and does nothing before that.
 * Never put a name, a phone number or a booking link into the parameters.
 *
 * Server components mark an element instead: `{...ev('place_call', { place, category })}` adds data attributes and the
 * tag's script reports the click.
 */
export type EventParams = Record<string, string | number | undefined>;

export function track(event: string, params: EventParams = {}): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { lkTrack?: (e: string, p: EventParams) => void }).lkTrack?.(event, params);
}

/** Data attributes that make a click on the element an Analytics event. */
export function ev(event: string, params: EventParams = {}): Record<string, string> {
  const out: Record<string, string> = { 'data-ev': event };
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') out[`data-ev-${k}`] = String(v);
  return out;
}
