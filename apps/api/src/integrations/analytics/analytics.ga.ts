import type { Analytics, AnalyticsParams } from './analytics';

/** Google Analytics 4 Measurement Protocol. The API secret is made in Analytics: Admin → Data streams → the stream → Measurement Protocol API secrets. */
export class GoogleAnalytics implements Analytics {
  readonly name = 'ga4';
  constructor(
    private readonly measurementId: string,
    private readonly apiSecret: string,
  ) {}

  async send(clientId: string, event: string, params: AnalyticsParams) {
    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(this.measurementId)}&api_secret=${encodeURIComponent(this.apiSecret)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // engagement_time_msec makes the event count for the user in reports; advertising signals stay off, as on the site
      body: JSON.stringify({ client_id: clientId, non_personalized_ads: true, events: [{ name: event, params: { ...params, engagement_time_msec: 1 } }] }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`analytics ${res.status}`);
  }
}
