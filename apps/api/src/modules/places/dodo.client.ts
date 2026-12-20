import { Inject, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ENV, type Env } from '../../config/env';

export type DodoEvent = { type: string; orderId: string | null; paymentId: string | null };
/**
 * Our own metadata key. Other products on the same Dodo account receive our events too and look for `order_id`,
 * so that name must never be used here.
 */
export const DODO_ORDER_KEY = 'lokacia_order';

/** Dodo Payments hosted checkout: one product per plan priced per month, quantity = months. */
@Injectable()
export class DodoClient {
  constructor(@Inject(ENV) private readonly env: Env) {}

  get configured() {
    return !!(this.env.DODO_API_KEY && this.env.DODO_WEBHOOK_SECRET && this.env.DODO_PRODUCT_STANDARD && this.env.DODO_PRODUCT_BUSINESS);
  }

  async createCheckout(o: { orderId: string; plan: 'standard' | 'business'; months: number }) {
    const base = this.env.DODO_MODE === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
    const res = await fetch(`${base}/checkouts`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.env.DODO_API_KEY}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        product_cart: [{ product_id: o.plan === 'business' ? this.env.DODO_PRODUCT_BUSINESS : this.env.DODO_PRODUCT_STANDARD, quantity: o.months }],
        return_url: `${this.env.APP_URL}/panel/plan?paid=1`,
        metadata: { [DODO_ORDER_KEY]: o.orderId },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => null)) as { session_id?: string; checkout_url?: string; message?: string } | null;
    if (!res.ok || !json?.checkout_url?.startsWith('https://')) throw new Error(`Dodo ${res.status} ${json?.message ?? ''}`.trim());
    return { sessionId: json.session_id ?? null, url: json.checkout_url };
  }

  /** Standard Webhooks: base64 HMAC-SHA256 over `id.timestamp.body`, at most 5 minutes old. Null = reject. */
  verifyWebhook(headers: Record<string, string | string[] | undefined>, rawBody: string): DodoEvent | null {
    const h = (n: string) => String(headers[n] ?? '');
    const [id, ts, sigs] = [h('webhook-id'), h('webhook-timestamp'), h('webhook-signature')];
    if (!this.env.DODO_WEBHOOK_SECRET || !id || !/^\d+$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return null;
    const key = Buffer.from(this.env.DODO_WEBHOOK_SECRET.replace(/^whsec_/, ''), 'base64');
    const expected = createHmac('sha256', key).update(`${id}.${ts}.${rawBody}`).digest();
    const valid = sigs.split(/\s+/).some((part) => {
      const [version, sig = ''] = part.split(',', 2);
      const given = Buffer.from(sig, 'base64');
      return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
    });
    if (!valid) return null;
    try {
      const body = JSON.parse(rawBody) as { type?: unknown; data?: { payment_id?: unknown; metadata?: Record<string, unknown> } };
      const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
      return { type: str(body.type) ?? '', orderId: str(body.data?.metadata?.[DODO_ORDER_KEY]), paymentId: str(body.data?.payment_id) };
    } catch {
      return null;
    }
  }
}
