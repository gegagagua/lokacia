/**
 * Events sent to Google Analytics from the server: the steps an owner takes on pages where the Google tag never runs
 * (login, panel, the payment return), so they would otherwise be missing from the funnel.
 * An event is sent only for a visitor who agreed to Analytics: the id comes from their `_ga` cookie, which exists only after a yes.
 */
export type AnalyticsParams = Record<string, string | number>;
export interface Analytics {
  readonly name: string;
  send(clientId: string, event: string, params: AnalyticsParams): Promise<void>;
}
export const ANALYTICS = Symbol('ANALYTICS');

/** `_ga` cookie (GA1.1.1234567890.1700000000) → the client id Google Analytics knows the browser by; null without consent. */
export function analyticsClientId(cookie: unknown): string | null {
  return typeof cookie === 'string' ? (/^GA\d\.\d+\.(\d{1,20}\.\d{1,20})$/.exec(cookie)?.[1] ?? null) : null;
}
