import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { QueueService } from '../../common/queue.service';
import { ANALYTICS, analyticsClientId, type Analytics, type AnalyticsParams } from './analytics';

type Job = { clientId: string; event: string; params: AnalyticsParams };

/** Server-side Analytics events go through the queue, never inside the request. No client id (no consent) = nothing is sent. */
@Injectable()
export class AnalyticsService implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    @Inject(ANALYTICS) private readonly analytics: Analytics,
  ) {}

  onModuleInit() {
    this.queue.register('analytics.event', (d: Job) => this.analytics.send(d.clientId, d.event, d.params));
  }

  /** The visitor's Analytics id from the request cookies, or null when they have not agreed. */
  clientId(req: { cookies?: Record<string, unknown> }): string | null {
    return analyticsClientId(req.cookies?._ga);
  }

  async track(clientId: string | null | undefined, event: string, params: AnalyticsParams = {}) {
    if (!clientId) return;
    // analytics must never break the action it describes
    await this.queue.add('analytics.event', { clientId, event, params } satisfies Job).catch(() => undefined);
  }
}
