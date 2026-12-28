import type { Analytics, AnalyticsParams } from './analytics';

/** Dev and tests: keeps the events instead of sending them. */
export class MockAnalytics implements Analytics {
  readonly name = 'mock';
  readonly sent: { clientId: string; event: string; params: AnalyticsParams }[] = [];
  async send(clientId: string, event: string, params: AnalyticsParams) {
    this.sent.push({ clientId, event, params });
  }
}
